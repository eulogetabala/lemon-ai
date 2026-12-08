import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { getWorkspaceFromRequest } from "@/lib/request-workspace";
import { decrypt, encrypt } from "@/lib/encryption";
import { refreshOauthToken } from "@/lib/social-oauth";
import { ChannelTypeEnum } from "@/constants/channels";

export type LiveChannelMetric = {
  channelId: string;
  type: string;
  handle: string | null;
  followersCount: number | null;
  audienceAvailable: boolean;
};

export type LivePostMetric = {
  likes: number;
  comments: number;
  shares: number;
  views: number | null;
};

type RawChannelRow = {
  id: string;
  channel_type_id: string;
  provider_account_id: string | null;
  handle: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_expires_at: string | null;
  is_connected: boolean;
  channel_types?: {
    type?: string | null;
  } | null;
};

type RawPostRow = {
  id: string;
  user_channel_id: string | null;
  status: string;
  published_url: string | null;
};

async function safeJsonFetch(url: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(6000),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

function extractFacebookPostId(url?: string | null): string | null {
  if (!url) return null;
  const match = /facebook\.com\/([^/?#]+)/i.exec(url);
  return match?.[1] ?? null;
}

function extractInstagramMediaId(url?: string | null): string | null {
  if (!url) return null;
  const match = /instagram\.com\/p\/(\d+)/i.exec(url);
  return match?.[1] ?? null;
}

function extractTweetId(url?: string | null): string | null {
  if (!url) return null;
  const match = /(?:x\.com|twitter\.com)\/[^/]+\/status\/(\d+)/i.exec(url);
  return match?.[1] ?? null;
}

async function getValidAccessToken(
  supabase: Awaited<ReturnType<typeof getSupabaseServerClient>>["supabase"],
  channel: RawChannelRow,
  providerType: string
): Promise<string | null> {
  const accessToken = decrypt(channel.access_token);
  const refreshToken = decrypt(channel.refresh_token);
  if (!accessToken) return null;

  const expiresAtMs = channel.token_expires_at
    ? new Date(channel.token_expires_at).getTime()
    : null;
  const isExpired = expiresAtMs !== null && !Number.isNaN(expiresAtMs) && expiresAtMs <= Date.now();

  if (isExpired && refreshToken) {
    try {
      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
      const refreshed = await refreshOauthToken(
        providerType as ChannelTypeEnum,
        refreshToken,
        `${appUrl}/api/channel/callback`
      );
      if (refreshed.accessToken) {
        await supabase
          .from("user_channels")
          .update({
            access_token: encrypt(refreshed.accessToken),
            refresh_token: encrypt(refreshed.refreshToken ?? refreshToken),
            token_expires_at: refreshed.expiresAt ?? null,
          })
          .eq("id", channel.id);
        return refreshed.accessToken;
      }
    } catch {
      return accessToken;
    }
  }

  return accessToken;
}

export async function GET(request: NextRequest) {
  try {
    const { supabase, userId } = await getSupabaseServerClient();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspace = await getWorkspaceFromRequest(request, supabase, userId);

    const [channelsRes, postsRes] = await Promise.all([
      supabase
        .from("user_channels")
        .select(
          "id, channel_type_id, provider_account_id, handle, access_token, refresh_token, token_expires_at, is_connected, channel_types(type)"
        )
        .eq("user_id", userId)
        .eq("workspace_id", workspace.id)
        .eq("is_connected", true),
      supabase
        .from("scheduled_posts")
        .select("id, user_channel_id, status, published_url")
        .eq("user_id", userId)
        .eq("workspace_id", workspace.id)
        .eq("status", "published"),
    ]);

    if (channelsRes.error || postsRes.error) {
      return NextResponse.json(
        { error: "Failed to load live analytics context" },
        { status: 500 }
      );
    }

    const rawChannels = (channelsRes.data ?? []) as unknown as RawChannelRow[];
    const publishedPosts = (postsRes.data ?? []) as unknown as RawPostRow[];

    const channelMetrics: Record<string, LiveChannelMetric> = {};
    const postMetrics: Record<string, LivePostMetric> = {};

    await Promise.all(
      rawChannels.map(async (channel) => {
        const typeObj = Array.isArray(channel.channel_types)
          ? channel.channel_types[0]
          : channel.channel_types;
        const type = (typeObj?.type ?? "").toUpperCase();
        if (!type) return;

        const baseMetric: LiveChannelMetric = {
          channelId: channel.id,
          type,
          handle: channel.handle ?? null,
          followersCount: null,
          audienceAvailable: false,
        };

        const token = await getValidAccessToken(supabase, channel, type);
        if (!token) {
          channelMetrics[channel.id] = baseMetric;
          return;
        }

        const channelPosts = publishedPosts.filter(
          (p) => p.user_channel_id === channel.id && Boolean(p.published_url)
        );

        try {
          if (type === ChannelTypeEnum.FACEBOOK && channel.provider_account_id) {
            const pageRes = await safeJsonFetch(
              `https://graph.facebook.com/v19.0/${encodeURIComponent(channel.provider_account_id)}?fields=followers_count,fan_count&access_token=${encodeURIComponent(token)}`
            );
            if (pageRes.ok && pageRes.data) {
              const count = pageRes.data.followers_count ?? pageRes.data.fan_count;
              if (typeof count === "number") {
                baseMetric.followersCount = count;
                baseMetric.audienceAvailable = true;
              }
            }

            await Promise.all(
              channelPosts.slice(0, 20).map(async (post) => {
                const postId = extractFacebookPostId(post.published_url);
                if (!postId) return;
                const res = await safeJsonFetch(
                  `https://graph.facebook.com/v19.0/${encodeURIComponent(postId)}?fields=likes.summary(true),comments.summary(true),shares&access_token=${encodeURIComponent(token)}`
                );
                if (res.ok && res.data && !res.data.error) {
                  postMetrics[post.id] = {
                    likes: Number(res.data?.likes?.summary?.total_count ?? 0),
                    comments: Number(res.data?.comments?.summary?.total_count ?? 0),
                    shares: Number(res.data?.shares?.count ?? 0),
                    views: null,
                  };
                }
              })
            );
          } else if (type === ChannelTypeEnum.INSTAGRAM) {
            const igMe = await safeJsonFetch(
              `https://graph.instagram.com/v21.0/me?fields=followers_count,media_count&access_token=${encodeURIComponent(token)}`
            );
            if (igMe.ok && typeof igMe.data?.followers_count === "number") {
              baseMetric.followersCount = igMe.data.followers_count;
              baseMetric.audienceAvailable = true;
            } else if (channel.provider_account_id) {
              const fbIg = await safeJsonFetch(
                `https://graph.facebook.com/v19.0/${encodeURIComponent(channel.provider_account_id)}?fields=followers_count&access_token=${encodeURIComponent(token)}`
              );
              if (fbIg.ok && typeof fbIg.data?.followers_count === "number") {
                baseMetric.followersCount = fbIg.data.followers_count;
                baseMetric.audienceAvailable = true;
              }
            }

            const mediaListRes = await safeJsonFetch(
              `https://graph.instagram.com/v21.0/me/media?fields=id,permalink,like_count,comments_count&limit=50&access_token=${encodeURIComponent(token)}`
            );
            const igMediaItems: Array<{
              id?: string;
              permalink?: string;
              like_count?: number;
              comments_count?: number;
            }> = Array.isArray(mediaListRes.data?.data) ? mediaListRes.data.data : [];

            for (const post of channelPosts) {
              const normalizedUrl = (post.published_url || "").replace(/\/+$/, "");
              const mediaId = extractInstagramMediaId(post.published_url);
              const matched = igMediaItems.find(
                (item) =>
                  (item.permalink && item.permalink.replace(/\/+$/, "") === normalizedUrl) ||
                  (mediaId && item.id === mediaId)
              );
              if (matched) {
                postMetrics[post.id] = {
                  likes: Number(matched.like_count ?? 0),
                  comments: Number(matched.comments_count ?? 0),
                  shares: 0,
                  views: null,
                };
              } else if (mediaId) {
                const res = await safeJsonFetch(
                  `https://graph.instagram.com/v21.0/${encodeURIComponent(mediaId)}?fields=like_count,comments_count&access_token=${encodeURIComponent(token)}`
                );
                if (res.ok && res.data && !res.data.error) {
                  postMetrics[post.id] = {
                    likes: Number(res.data.like_count ?? 0),
                    comments: Number(res.data.comments_count ?? 0),
                    shares: 0,
                    views: null,
                  };
                }
              }
            }
          } else if (type === ChannelTypeEnum.TWITTER) {
            const meRes = await safeJsonFetch(
              "https://api.x.com/2/users/me?user.fields=public_metrics",
              { headers: { Authorization: `Bearer ${token}` } }
            );
            const followers = meRes.data?.data?.public_metrics?.followers_count;
            if (meRes.ok && typeof followers === "number") {
              baseMetric.followersCount = followers;
              baseMetric.audienceAvailable = true;
            }

            const tweetPairs = channelPosts
              .map((p) => ({ postId: p.id, tweetId: extractTweetId(p.published_url) }))
              .filter((item): item is { postId: string; tweetId: string } => Boolean(item.tweetId))
              .slice(0, 50);

            if (tweetPairs.length > 0) {
              const idsParam = tweetPairs.map((t) => t.tweetId).join(",");
              const tweetsRes = await safeJsonFetch(
                `https://api.x.com/2/tweets?ids=${encodeURIComponent(idsParam)}&tweet.fields=public_metrics`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              const tweetRows: Array<{
                id: string;
                public_metrics?: {
                  like_count?: number;
                  reply_count?: number;
                  retweet_count?: number;
                  quote_count?: number;
                  impression_count?: number;
                };
              }> = tweetsRes.data?.data ?? [];

              for (const row of tweetRows) {
                const match = tweetPairs.find((p) => p.tweetId === row.id);
                if (!match || !row.public_metrics) continue;
                postMetrics[match.postId] = {
                  likes: Number(row.public_metrics.like_count ?? 0),
                  comments: Number(row.public_metrics.reply_count ?? 0),
                  shares:
                    Number(row.public_metrics.retweet_count ?? 0) +
                    Number(row.public_metrics.quote_count ?? 0),
                  views:
                    typeof row.public_metrics.impression_count === "number"
                      ? row.public_metrics.impression_count
                      : null,
                };
              }
            }
          } else if (type === ChannelTypeEnum.YOUTUBE) {
            const ytRes = await safeJsonFetch(
              "https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true",
              { headers: { Authorization: `Bearer ${token}` } }
            );
            const subs = ytRes.data?.items?.[0]?.statistics?.subscriberCount;
            if (ytRes.ok && subs !== undefined) {
              baseMetric.followersCount = Number(subs);
              baseMetric.audienceAvailable = true;
            }
          }
        } catch {
          // Leave baseMetric with audienceAvailable: false if provider fails
        }

        channelMetrics[channel.id] = baseMetric;
      })
    );

    return NextResponse.json({
      channels: channelMetrics,
      posts: postMetrics,
      syncedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[api/analytics/live] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch live analytics" },
      { status: 500 }
    );
  }
}

