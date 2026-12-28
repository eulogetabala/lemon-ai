"use client";

/* eslint-disable @next/next/no-img-element -- post images come from several remote hosts */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import ChannelAvatar from "@/components/channel-avatar";
import CreatePostDialog from "@/components/schedule/create-post-dialog";
import { EditPostDialog } from "@/components/schedule/edit-post-dialog";
import { stripRichTextFormatting } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import type { PostType } from "@/types/post.type";

type Post = PostType & { error_message?: string | null };

const TABS = [
  { status: "published", label: "Publiées", empty: "Aucune publication envoyée pour le moment." },
  { status: "queue", label: "Programmées", empty: "Rien de programmé." },
  { status: "draft", label: "Brouillons", empty: "Aucun brouillon." },
  { status: "failed", label: "Échecs", empty: "Aucun échec." },
] as const;

const PRIMARY = "flex items-center gap-2 rounded-full bg-lemon px-6 py-3 text-sm font-semibold text-ink";
const ACTION = "flex items-center gap-1.5 rounded-full bg-mist px-4 py-2 text-xs font-semibold text-ink hover:bg-hairline";

export default function PublicationsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["status"]>("published");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Post | null>(null);

  const { data, isLoading, error, refetch } = useQuery<{ posts: Post[] }>({
    queryKey: ["posts", "publications"],
    queryFn: async () => {
      const res = await fetch("/api/post");
      if (!res.ok) throw new Error("Impossible de charger vos publications.");
      return res.json();
    },
  });

  const all = data?.posts ?? [];
  const current = TABS.find((t) => t.status === tab)!;
  // The API returns the latest date first; what is coming up reads better soonest first.
  const posts = all.filter((post) => post.status === tab);
  if (tab === "queue") posts.reverse();

  return (
    <div className="flex flex-col gap-4 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Publications</h1>
          <p className="mt-1 text-mute">Créez une publication et retrouvez tout ce qui est parti ou va partir.</p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className={PRIMARY}>
          <Plus className="size-4" /> Nouvelle publication
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.status}
            type="button"
            aria-pressed={tab === t.status}
            onClick={() => setTab(t.status)}
            className={cn("rounded-full px-4 py-2 text-sm font-semibold", tab === t.status ? "bg-ink text-white" : "bg-white text-mute hover:text-ink")}
          >
            {t.label} {!isLoading && !error && <span className="tabular-nums">({all.filter((p) => p.status === t.status).length})</span>}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-mute">Chargement…</p>
      ) : error ? (
        <div role="alert" className="rounded-[2rem] bg-white p-8">
          <p>{error.message}</p>
          <button type="button" onClick={() => refetch()} className={cn(ACTION, "mt-3")}>Réessayer</button>
        </div>
      ) : !posts.length ? (
        <p className="rounded-[2rem] bg-white p-8 text-mute">{current.empty}</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {posts.map((post) => {
            const channel = post.user_channels?.channel_types;
            const image = post.images?.[0]?.url;
            return (
              <li key={post.id} className="flex flex-col gap-3 rounded-[2rem] bg-white p-5">
                <div className="flex items-center gap-3">
                  {channel && (
                    <ChannelAvatar type={channel.type} color={channel.color} profileImage={post.user_channels?.profile_image} size="sm" />
                  )}
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold">{post.user_channels?.handle || channel?.name || "Canal retiré"}</p>
                    <p className="text-xs text-mute">{format(new Date(post.scheduled_at), "d MMMM yyyy 'à' HH:mm", { locale: fr })}</p>
                  </div>
                </div>
                {image && <img src={image} alt="" className="aspect-video w-full rounded-2xl object-cover" />}
                <p className="line-clamp-4 whitespace-pre-line text-sm">{stripRichTextFormatting(post.content ?? "")}</p>
                {post.status === "failed" && post.error_message && (
                  <p className="rounded-2xl bg-stamp/10 px-4 py-2 text-xs text-stamp">{post.error_message}</p>
                )}
                <div className="mt-auto flex">
                  {post.status === "published" ? (
                    post.published_url && (
                      <a href={post.published_url} target="_blank" rel="noopener noreferrer" className={ACTION}>
                        <ExternalLink className="size-3.5" /> Voir sur {channel?.name ?? "le réseau"}
                      </a>
                    )
                  ) : (
                    <button type="button" onClick={() => setEditing(post)} className={ACTION}>
                      <Pencil className="size-3.5" /> {post.status === "failed" ? "Corriger et reprogrammer" : "Modifier"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <CreatePostDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EditPostDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        post={
          editing && {
            id: editing.id,
            content: editing.content,
            images: editing.images ?? [],
            userChannelId: editing.user_channel_id ?? "",
            scheduledDate: editing.scheduled_at,
            channel: editing.user_channels?.channel_types,
          }
        }
      />
    </div>
  );
}
