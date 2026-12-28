import { sendFailureEmail } from "@/lib/alerts";
import { getSupabaseAdminClient } from "@/lib/supabase-server";
import { ImageObject, PostType } from "@/types/post.type";
import { decrypt, encrypt } from "@/lib/encryption";
import { normalizeSocialPostText } from "@/lib/rich-text";
import { refreshOauthToken } from "@/lib/social-oauth";
import { ChannelTypeEnum } from "@/constants/channels";
import {
  getMediaPublishingStrategy,
  resolveLinkedInAuthorUrn,
  validatePlatformPublishingTarget,
} from "@/lib/social-publishing";

export type PublishResult =
  | { published: true; skipped?: false; postId: string; provider: string; publishedUrl: string | null }
  | { published: false; skipped?: false; postId: string; provider?: string; error: string }
  | { published: false; skipped: true; postId: string; reason: string };

export type ProcessDueResult = {
  processedCount: number;
  publishedCount: number;
  failedCount: number;
  results: PublishResult[];
};

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

type GlobalSchedulerState = typeof globalThis & {
  __lemonInFlightPostIds?: Set<string>;
  __lemonPostTimers?: Map<string, ReturnType<typeof setTimeout>>;
  __lemonSchedulerInterval?: ReturnType<typeof setInterval>;
};

const globalState = globalThis as GlobalSchedulerState;

function getInFlightSet(): Set<string> {
  if (!globalState.__lemonInFlightPostIds) {
    globalState.__lemonInFlightPostIds = new Set<string>();
  }
  return globalState.__lemonInFlightPostIds;
}

function getTimerMap(): Map<string, ReturnType<typeof setTimeout>> {
  if (!globalState.__lemonPostTimers) {
    globalState.__lemonPostTimers = new Map<string, ReturnType<typeof setTimeout>>();
  }
  return globalState.__lemonPostTimers;
}

const defaultLogger = {
  info: (msg: string, meta?: Record<string, unknown>) =>
    console.info(`[publish-runner] ${msg}`, meta ?? ""),
  error: (msg: unknown, meta?: Record<string, unknown>) =>
    console.error(`[publish-runner]`, msg, meta ?? ""),
};

const CLOCK_TOLERANCE_MS = 2_000;
const ABANDONED_CLAIM_MS = 10 * 60 * 1000;

// A server that stopped mid-publication leaves its claim behind. The post may or
// may not be online, so it is marked failed for the user to check, never re-sent.
async function failIfAbandoned(postId: string) {
  const { data } = await getSupabaseAdminClient()
    .from("scheduled_posts")
    .select("status, provider_response")
    .eq("id", postId)
    .maybeSingle();
  const claimedAt = (data?.provider_response as { claimedAt?: string } | null)?.claimedAt;
  if (data?.status !== "queue" || !claimedAt) return;
  if (Date.now() - new Date(claimedAt).getTime() < ABANDONED_CLAIM_MS) return;
  await markPostFailed(
    postId,
    "Publication interrompue. Vérifiez sur le réseau qu'elle n'est pas déjà en ligne avant de réessayer."
  );
}

export async function publishSingleScheduledPost(
  postId: string,
  logger: { info: (msg: string, meta?: Record<string, unknown>) => void; error: (msg: unknown, meta?: Record<string, unknown>) => void } = defaultLogger
): Promise<PublishResult> {
  const inFlight = getInFlightSet();
  if (inFlight.has(postId)) {
    return { published: false, skipped: true, postId, reason: "already_in_flight" };
  }

  inFlight.add(postId);
  try {
    const supabase = getSupabaseAdminClient();

    // Atomic claim: only one server can take a post, and only once it is due
    // (an old timer or Inngest run must not publish a post that was moved later).
    const { data: claimed, error: claimError } = await supabase
      .from("scheduled_posts")
      .update({ provider_response: { claimedAt: new Date().toISOString() } })
      .eq("id", postId)
      .eq("status", "queue")
      .lte("scheduled_at", new Date(Date.now() + CLOCK_TOLERANCE_MS).toISOString())
      .is("provider_response->>claimedAt", null)
      .select("id");

    if (claimError) {
      logger.error("Claim failed", { postId, message: claimError.message });
      return { published: false, skipped: true, postId, reason: "claim_failed" };
    }
    if (!claimed?.length) {
      await failIfAbandoned(postId);
      return { published: false, skipped: true, postId, reason: "not_due_or_already_claimed" };
    }

    const { data, error } = await supabase
      .from("scheduled_posts")
      .select("*, user_channels(*, channel_types(id, type, name))")
      .eq("id", postId)
      .eq("status", "queue")
      .single();

    if (error || !data) {
      return { published: false, skipped: true, postId, reason: "post_not_found_or_not_queued" };
    }

    const post = data as PostType;
    const userChannel = post.user_channels;
    if (!userChannel) {
      await markPostFailed(post.id, "Canal utilisateur introuvable.");
      return { published: false, postId: post.id, error: "Canal utilisateur introuvable." };
    }

    const channelType = userChannel.channel_types;
    if (!channelType) {
      await markPostFailed(post.id, "Type de réseau social introuvable.");
      return { published: false, postId: post.id, error: "Type de réseau social introuvable." };
    }

    const providerType = (channelType.type ?? "").toUpperCase();
    const accessToken = decrypt(userChannel.access_token);
    const refreshToken = decrypt(userChannel.refresh_token);
    const tokenExpiresAt = userChannel.token_expires_at
      ? new Date(userChannel.token_expires_at).getTime()
      : null;
    const callbackUrl = `${APP_URL}/api/channel/callback`;
    const shouldRefreshBeforePublish =
      Boolean(refreshToken) &&
      tokenExpiresAt !== null &&
      !Number.isNaN(tokenExpiresAt) &&
      tokenExpiresAt <= Date.now();

    if (!providerType || !accessToken) {
      const msg = "Jeton d'accès manquant ou invalide. Veuillez reconnecter ce canal.";
      logger.error(msg, { postId: post.id, providerType });
      await markPostFailed(post.id, msg);
      return { published: false, postId: post.id, provider: providerType, error: msg };
    }

    let currentAccessToken = accessToken;

    if (shouldRefreshBeforePublish && refreshToken) {
      try {
        const refreshed = await refreshOauthToken(
          providerType as ChannelTypeEnum,
          refreshToken,
          callbackUrl
        );
        await saveRefreshedToken(
          userChannel.id,
          refreshed.accessToken,
          refreshed.refreshToken ?? refreshToken,
          refreshed.expiresAt ?? null
        );
        currentAccessToken = refreshed.accessToken;
      } catch (refreshError) {
        const message =
          refreshError instanceof Error ? refreshError.message : "Échec du rafraîchissement du jeton OAuth";
        logger.error("Token refresh failed", { postId: post.id, providerType, message });
        await markPostFailed(
          post.id,
          `Jeton expiré (${message}). Veuillez reconnecter votre compte ${channelType.name || providerType}.`
        );
        return { published: false, postId: post.id, provider: providerType, error: message };
      }
    }

    const publishTarget = validatePlatformPublishingTarget(
      providerType,
      userChannel.provider_account_id,
      userChannel.profile_url,
      userChannel.handle
    );

    if (!publishTarget.ok) {
      logger.error("Publish target validation failed", { providerType, error: publishTarget.error });
      await markPostFailed(post.id, publishTarget.error);
      return { published: false, postId: post.id, provider: providerType, error: publishTarget.error };
    }

    try {
      let publishedUrl: string | null = null;
      const mediaStrategy = getMediaPublishingStrategy(providerType);
      const firstImage = post.images?.[0]?.url ?? null;
      const socialText = normalizeSocialPostText(post.content || "");

      if (providerType === ChannelTypeEnum.TWITTER) {
        publishedUrl = await publishToTwitter({
          accessToken: currentAccessToken,
          content: socialText,
          handle: userChannel.handle,
          images: post.images,
          logger,
        });
      } else if (providerType === ChannelTypeEnum.LINKEDIN) {
        publishedUrl = await publishToLinkedIn({
          accessToken: currentAccessToken,
          text: formatLinkedInText(socialText),
          authorId: userChannel.provider_account_id,
          profileUrl: userChannel.profile_url,
          images: mediaStrategy.supportsMedia && firstImage ? post.images?.slice(0, 1) : [],
          logger,
        });
      } else if (providerType === ChannelTypeEnum.FACEBOOK) {
        publishedUrl = await publishToFacebook({
          accessToken: currentAccessToken,
          pageId: userChannel.provider_account_id,
          message: socialText,
          images: mediaStrategy.supportsMedia && firstImage ? post.images?.slice(0, 1) : [],
          logger,
        });
      } else if (providerType === ChannelTypeEnum.INSTAGRAM) {
        publishedUrl = await publishToInstagram({
          accessToken: currentAccessToken,
          accountId: userChannel.provider_account_id,
          caption: socialText,
          images: mediaStrategy.supportsMedia && firstImage ? post.images?.slice(0, 1) : [],
          logger,
        });
      } else {
        throw new Error(`La publication automatique n'est pas encore prise en charge pour ${providerType}.`);
      }

      await markPostPublished(
        post.id,
        publishedUrl,
        publishTarget.ownerType,
        publishTarget.ownerId,
        { provider: providerType, ownerLabel: publishTarget.ownerLabel }
      );

      return {
        published: true,
        postId: post.id,
        provider: providerType,
        publishedUrl,
      };
    } catch (publishError) {
      const message = publishError instanceof Error ? publishError.message : "Erreur de publication inconnue";
      logger.error("Provider publish failed", { postId: post.id, providerType, message });
      await markPostFailed(
        post.id,
        message,
        publishTarget.ownerType,
        publishTarget.ownerId,
        { provider: providerType, ownerLabel: publishTarget.ownerLabel }
      );
      return { published: false, postId: post.id, provider: providerType, error: message };
    }
  } finally {
    inFlight.delete(postId);
  }
}

export async function publishDueScheduledPosts(userId?: string): Promise<ProcessDueResult> {
  const supabase = getSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  let query = supabase
    .from("scheduled_posts")
    .select("id")
    .eq("status", "queue")
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(25);

  if (userId) {
    query = query.eq("user_id", userId);
  }

  const { data: duePosts, error } = await query;
  if (error || !duePosts || duePosts.length === 0) {
    return { processedCount: 0, publishedCount: 0, failedCount: 0, results: [] };
  }

  const results: PublishResult[] = [];
  let publishedCount = 0;
  let failedCount = 0;

  for (const row of duePosts) {
    const res = await publishSingleScheduledPost(row.id);
    results.push(res);
    if (res.published) {
      publishedCount++;
    } else if (!res.skipped) {
      failedCount++;
    }
  }

  return {
    processedCount: results.filter((r) => !r.skipped).length,
    publishedCount,
    failedCount,
    results,
  };
}

export function scheduleExactPostTimer(postId: string, scheduledAtIso: string): void {
  const timers = getTimerMap();
  const existing = timers.get(postId);
  if (existing) {
    clearTimeout(existing);
    timers.delete(postId);
  }

  const targetMs = new Date(scheduledAtIso).getTime();
  if (Number.isNaN(targetMs)) return;

  const delayMs = targetMs - Date.now();
  // Node setTimeout caps at ~24.8 days; only set exact timer for <= 24h (interval sweeps older ones)
  if (delayMs > 24 * 60 * 60 * 1000) return;

  const timer = setTimeout(() => {
    timers.delete(postId);
    void publishSingleScheduledPost(postId);
  }, Math.max(50, delayMs));

  if (typeof timer.unref === "function") {
    timer.unref();
  }
  timers.set(postId, timer);
}

export function ensureLocalSchedulerStarted(): void {
  if (globalState.__lemonSchedulerInterval) return;

  const interval = setInterval(() => {
    void publishDueScheduledPosts().catch((err) => {
      console.error("[local-scheduler] sweep error:", err);
    });
  }, 25_000);

  if (typeof interval.unref === "function") {
    interval.unref();
  }
  globalState.__lemonSchedulerInterval = interval;
}

// ── Provider Helpers ──────────────────────────────────────────────────────────

async function publishToTwitter({
  accessToken,
  content,
  handle,
  images,
  logger,
}: {
  accessToken: string;
  content: string;
  handle?: string | null;
  images?: ImageObject[];
  logger: { info: (msg: string, meta?: Record<string, unknown>) => void; error: (msg: unknown, meta?: Record<string, unknown>) => void };
}) {
  const mediaIds = images?.length
    ? await uploadImagesToTwitter({
        accessToken,
        images,
        logger,
      })
    : [];

  const response = await fetch("https://api.x.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: content,
      ...(mediaIds.length > 0
        ? {
            media: {
              media_ids: mediaIds,
            },
          }
        : {}),
    }),
  });

  const responseText = await response.text();
  let data: { data?: { id?: string }; detail?: string; title?: string; errors?: Array<{ message?: string }> } | null = null;
  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch (error) {
    logger.error("Failed to parse Twitter response", { error, responseText });
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail || data?.title || data?.errors?.[0]?.message || responseText;
    throw new Error(`Échec publication X/Twitter (HTTP ${response.status})${detail ? `: ${detail}` : ""}`);
  }

  const postId = data?.data?.id;
  if (!postId) throw new Error("Failed to get post ID from Twitter response");

  return handle ? `https://x.com/${handle}/status/${postId}` : null;
}

async function uploadImagesToTwitter({
  accessToken,
  images,
  logger,
}: {
  accessToken: string;
  images: ImageObject[];
  logger: { info: (msg: string, meta?: Record<string, unknown>) => void; error: (msg: unknown, meta?: Record<string, unknown>) => void };
}) {
  const mediaIds: string[] = [];

  for (const image of images) {
    const fileResponse = await fetch(image.url);
    if (!fileResponse.ok) throw new Error("Failed to fetch image");

    const bytes = await fileResponse.arrayBuffer();
    const contentType = fileResponse.headers.get("content-type")?.split(";")[0].trim();
    const pathname = new URL(image.url).pathname.toLowerCase();

    const mediaType =
      contentType &&
      contentType !== "binary/octet-stream" &&
      contentType !== "application/octet-stream"
        ? contentType
        : pathname.endsWith(".png")
          ? "image/png"
          : pathname.endsWith(".webp")
            ? "image/webp"
            : "image/jpeg";

    const formData = new FormData();
    const blob = new Blob([bytes], { type: mediaType });
    formData.append("media", blob);
    formData.append("media_category", "tweet_image");
    formData.append("media_type", mediaType);

    const uploadRes = await fetch("https://api.x.com/2/media/upload", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    const response = await uploadRes.text();
    logger.info("Twitter media upload response", { response });
    let data: { data?: { id?: string; media_key?: string } } | null = null;
    try {
      data = JSON.parse(response);
    } catch {
      logger.error("Failed to parse Twitter media upload response", { response });
      data = null;
    }

    if (!uploadRes.ok) {
      throw new Error(`Failed to upload media to Twitter: ${response}`);
    }

    const mediaId = data?.data?.id || data?.data?.media_key;
    if (!mediaId) throw new Error("Failed to get media ID from Twitter response");
    mediaIds.push(mediaId);
  }
  return mediaIds;
}

async function publishToInstagram({
  accessToken,
  accountId,
  caption,
  images,
  logger,
}: {
  accessToken: string;
  accountId?: string | null;
  caption: string;
  images?: { url: string; key: string }[];
  logger: { info: (msg: string, meta?: Record<string, unknown>) => void; error: (msg: unknown, meta?: Record<string, unknown>) => void };
}) {
  const firstImage = images?.[0]?.url ?? null;
  if (!firstImage) {
    throw new Error("Instagram nécessite au moins une image pour publier.");
  }

  const useInstagramLogin = !(process.env.INSTAGRAM_TOKEN_URL || "").includes("graph.facebook.com");
  const graphBase = useInstagramLogin
    ? "https://graph.instagram.com/v21.0"
    : "https://graph.facebook.com/v19.0";

  // With Instagram Login (`graph.instagram.com`), resolve the true `user_id` via `/me`
  // because `/me` `id` can differ from the IG professional `user_id` used for publishing.
  let targetAccountId = accountId ?? null;
  if (useInstagramLogin) {
    try {
      const meRes = await fetch(
        `${graphBase}/me?fields=user_id,username&access_token=${encodeURIComponent(accessToken)}`
      );
      if (meRes.ok) {
        const meData = (await meRes.json().catch(() => null)) as { user_id?: string; id?: string } | null;
        if (meData?.user_id || meData?.id) {
          targetAccountId = String(meData.user_id ?? meData.id);
        }
      }
    } catch {
      // Fall back to stored provider_account_id
    }
  }

  if (!targetAccountId) {
    throw new Error("Identifiant du compte professionnel Instagram manquant. Reconnectez Instagram.");
  }

  const createResponse = await fetch(`${graphBase}/${encodeURIComponent(targetAccountId)}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      access_token: accessToken,
      image_url: firstImage,
      caption,
    }).toString(),
  });

  const createText = await createResponse.text();
  let createData: {
    id?: string;
    error?: { message?: string; error_user_msg?: string; code?: number };
  } | null = null;
  try {
    createData = createText ? JSON.parse(createText) : null;
  } catch {
    logger.error("Failed to parse Instagram media-creation response", { createText });
  }

  logger.info("Instagram container create response", {
    status: createResponse.status,
    body: createData ?? createText,
  });

  if (!createResponse.ok) {
    throw new Error(
      createData?.error?.error_user_msg ||
        createData?.error?.message ||
        `Échec de création du média Instagram (HTTP ${createResponse.status}).`
    );
  }

  const creationId = createData?.id ?? null;
  if (!creationId) {
    throw new Error("Instagram n'a pas renvoyé d'identifiant de conteneur média.");
  }

  // Wait for Instagram to download & finish processing the image container before publishing
  for (let attempt = 0; attempt < 8; attempt++) {
    const statusRes = await fetch(
      `${graphBase}/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
    );
    const statusData = (await statusRes.json().catch(() => null)) as {
      status_code?: string;
      status?: string;
    } | null;

    const code = statusData?.status_code;
    if (code === "FINISHED") break;
    if (code === "ERROR" || code === "EXPIRED") {
      throw new Error(
        `Traitement média Instagram échoué (${code}${statusData?.status ? `: ${statusData.status}` : ""}). Vérifiez que l'image est au format JPG/PNG accessible publiquement.`
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }

  const publishResponse = await fetch(`${graphBase}/${encodeURIComponent(targetAccountId)}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      access_token: accessToken,
      creation_id: creationId,
    }).toString(),
  });

  const publishText = await publishResponse.text();
  let publishData: {
    id?: string;
    error?: { message?: string; error_user_msg?: string };
  } | null = null;
  try {
    publishData = publishText ? JSON.parse(publishText) : null;
  } catch {
    logger.error("Failed to parse Instagram publish response", { publishText });
  }

  logger.info("Instagram publish response", {
    status: publishResponse.status,
    body: publishData ?? publishText,
  });

  if (!publishResponse.ok) {
    throw new Error(
      publishData?.error?.error_user_msg ||
        publishData?.error?.message ||
        `Échec de publication sur Instagram (HTTP ${publishResponse.status}).`
    );
  }

  const publishedMediaId = publishData?.id;
  if (!publishedMediaId) return null;

  // Fetch the real shortcode permalink (instagram.com/p/<shortcode>/)
  try {
    const mediaRes = await fetch(
      `${graphBase}/${encodeURIComponent(publishedMediaId)}?fields=permalink&access_token=${encodeURIComponent(accessToken)}`
    );
    if (mediaRes.ok) {
      const mediaData = (await mediaRes.json().catch(() => null)) as { permalink?: string } | null;
      if (mediaData?.permalink) {
        return mediaData.permalink;
      }
    }
  } catch {
    // Non-fatal: fall back below
  }

  return `https://www.instagram.com/p/${publishedMediaId}`;
}

async function publishToFacebook({
  accessToken,
  pageId,
  message,
  images,
  logger,
}: {
  accessToken: string;
  pageId?: string | null;
  message: string;
  images?: { url: string; key: string }[];
  logger: { info: (msg: string, meta?: Record<string, unknown>) => void; error: (msg: unknown, meta?: Record<string, unknown>) => void };
}) {
  if (!pageId) {
    throw new Error("Facebook page identifier is missing.");
  }

  const firstImage = images?.[0]?.url ?? null;

  const endpoint = firstImage
    ? `https://graph.facebook.com/v19.0/${pageId}/photos`
    : `https://graph.facebook.com/v19.0/${pageId}/feed`;

  const params = new URLSearchParams({
    access_token: accessToken,
    message,
  });
  if (firstImage) {
    params.append("url", firstImage);
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const responseText = await response.text();
  let data: { id?: string; post_id?: string; error?: { message?: string } } | null = null;
  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch {
    logger.error("Failed to parse Facebook publish response", { responseText });
  }

  logger.info("Facebook publish response", {
    status: response.status,
    statusText: response.statusText,
    body: data ?? responseText,
  });

  if (!response.ok) {
    throw new Error(data?.error?.message || `Failed to publish to Facebook (HTTP ${response.status}).`);
  }

  const postId = data?.post_id ?? data?.id ?? null;
  return postId ? `https://www.facebook.com/${postId}` : null;
}

async function publishToLinkedIn({
  accessToken,
  text,
  authorId,
  profileUrl,
  images,
  logger,
}: {
  accessToken: string;
  text: string;
  authorId?: string | null;
  profileUrl?: string | null;
  images?: { url: string; key: string }[];
  logger: { info: (msg: string, meta?: Record<string, unknown>) => void; error: (msg: unknown, meta?: Record<string, unknown>) => void };
}) {
  const authorResolution = resolveLinkedInAuthorUrn(authorId, profileUrl, "auto");
  if (!authorResolution.ok) {
    throw new Error(authorResolution.error);
  }

  const ownerUrn = authorResolution.urn;
  logger.info("Publishing to LinkedIn with author URN", { ownerUrn, kind: authorResolution.kind });
  const imageUrn = images?.[0]?.url
    ? await uploadLinkedInImage({
        accessToken,
        ownerUrn,
        imageUrl: images[0].url,
      })
    : null;
  const body: Record<string, unknown> = {
    author: ownerUrn,
    commentary: text,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  };

  if (imageUrn) {
    body.content = {
      media: {
        id: imageUrn,
      },
    };
  }
  const response = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": "202604",
    },
    body: JSON.stringify(body),
  });

  const responseText = await response.text();
  let data: { id?: string; message?: string } | null = null;
  try {
    data = responseText ? JSON.parse(responseText) : null;
  } catch {
    logger.error("Failed to parse LinkedIn response", { responseText });
  }

  logger.info("LinkedIn publish response", {
    status: response.status,
    statusText: response.statusText,
    body: data ?? responseText,
    xRestliId: response.headers.get("x-restli-id"),
  });

  if (!response.ok) {
    throw new Error(data?.message || `Failed to publish to LinkedIn (HTTP ${response.status}).`);
  }
  const restliId = response.headers.get("x-restli-id") || data?.id || null;
  return restliId ? `https://www.linkedin.com/feed/update/${encodeURIComponent(restliId)}` : null;
}

async function uploadLinkedInImage({
  accessToken,
  ownerUrn,
  imageUrl,
}: {
  accessToken: string;
  ownerUrn: string;
  imageUrl: string;
}) {
  const initResponse = await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": "202604",
    },
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: ownerUrn,
      },
    }),
  });
  const initResponseText = await initResponse.text();
  let initData: { message?: string; value?: { uploadUrl?: string; image?: string } } | null = null;
  try {
    initData = initResponseText ? JSON.parse(initResponseText) : null;
  } catch {
    throw new Error("Failed to parse LinkedIn image initialization response.");
  }

  if (!initResponse.ok) {
    throw new Error(initData?.message || "Failed to initialize LinkedIn image upload.");
  }
  const uploadUrl = initData?.value?.uploadUrl;
  const imageUrn = initData?.value?.image;
  if (!uploadUrl || !imageUrn) {
    throw new Error("LinkedIn image upload initialization did not return an upload URL.");
  }
  const imageResponse = await fetch(imageUrl);
  if (!imageResponse.ok) {
    throw new Error("Failed to fetch image for LinkedIn upload.");
  }
  const contentType = imageResponse.headers.get("content-type") || "image/jpeg";
  const imageBuffer = await imageResponse.arrayBuffer();
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
    },
    body: imageBuffer,
  });
  if (!uploadResponse.ok) {
    throw new Error("Failed to upload image to LinkedIn.");
  }

  return imageUrn as string;
}

async function saveRefreshedToken(
  userChannelId: string | undefined,
  accessToken: string,
  refreshToken: string,
  expiresAt: string | null
) {
  if (!userChannelId) {
    throw new Error("User channel ID is missing");
  }
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("user_channels")
    .update({
      access_token: encrypt(accessToken),
      refresh_token: encrypt(refreshToken),
      token_expires_at: expiresAt,
    })
    .eq("id", userChannelId);

  if (error) throw error;
}

async function markPostPublished(
  postId: string,
  published_url: string | null,
  ownerType?: string,
  ownerId?: string,
  providerResponse?: Record<string, unknown>
) {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("scheduled_posts")
    .update({
      status: "published",
      publish_status: "published",
      visibility_status: "unknown",
      provider_owner_type: ownerType ?? null,
      provider_owner_id: ownerId ?? null,
      provider_response: providerResponse ?? {},
      published_at: new Date().toISOString(),
      published_url,
    })
    .eq("id", postId);
  if (error) throw error;
}

async function markPostFailed(
  postId: string,
  errorMessage: string,
  ownerType?: string,
  ownerId?: string,
  providerResponse?: Record<string, unknown>
) {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("scheduled_posts")
    .update({
      status: "failed",
      publish_status: "failed",
      visibility_status: "hidden",
      provider_owner_type: ownerType ?? null,
      provider_owner_id: ownerId ?? null,
      provider_response: providerResponse ?? {},
      error_message: errorMessage,
    })
    .eq("id", postId)
    .select("user_id, content");

  if (error) throw error;
  const post = data?.[0];
  if (post) await sendFailureEmail(post.user_id, postId, normalizeSocialPostText(post.content || ""), errorMessage);
}

function formatLinkedInText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/(\d+\.)\s{2}/g, "\n\n$1 ")
    .trim()
    .slice(0, 3000);
}

