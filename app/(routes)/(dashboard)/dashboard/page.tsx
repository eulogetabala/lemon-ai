"use client";

import { useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import CreatePostDialog from "@/components/schedule/create-post-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ChannelTypeEnum, getChannelIcon } from "@/constants/channels";
import type { ConnectedAccountType } from "@/types/channel.type";
import type { PostType } from "@/types/post.type";
import HomeRecap from "../_common/home-recap";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Erreur ${res.status}`);
  return res.json();
}

export default function DashboardPage() {
  const { user } = useUser();
  const [createDate, setCreateDate] = useState<Date | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  // A new key remounts the composer so that it starts from the chosen draft.
  const [draft, setDraft] = useState({ key: 0, text: "" });

  const channels = useQuery({
    queryKey: ["channels"],
    queryFn: () => getJson<{ accounts?: ConnectedAccountType[] }>("/api/channel"),
  });
  const postsQuery = useQuery({
    queryKey: ["dashboardPosts"],
    queryFn: () => getJson<{ posts?: PostType[] }>("/api/post"),
  });

  const openCreate = (date?: Date, text = "") => {
    setDraft(({ key }) => ({ key: key + 1, text }));
    setCreateDate(date);
    setCreateOpen(true);
  };

  const accounts = channels.data?.accounts ?? [];
  const posts = postsQuery.data?.posts ?? [];

  if (channels.isError || postsQuery.isError) {
    return (
      <div role="alert" className="rounded-[2rem] bg-white p-8">
        <h1 className="text-2xl font-bold">Vos données sont injoignables</h1>
        <p className="mt-2 max-w-prose text-mute">
          Elles ne sont pas perdues : le serveur ou la base de données n’a pas répondu.
        </p>
        <button
          type="button"
          onClick={() => {
            channels.refetch();
            postsQuery.refetch();
          }}
          className="mt-4 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (channels.isLoading || postsQuery.isLoading) {
    return <Skeleton className="h-96 rounded-[2rem]" />;
  }

  return (
    <>
      {accounts.length === 0 ? (
        <div className="rounded-[2rem] bg-ink p-8 text-center text-white sm:p-16">
          <ul aria-hidden className="mb-8 flex justify-center gap-3">
            {[ChannelTypeEnum.LINKEDIN, ChannelTypeEnum.FACEBOOK, ChannelTypeEnum.INSTAGRAM, ChannelTypeEnum.TWITTER].map((type, i) => (
              <li
                key={type}
                className="grid size-14 place-items-center rounded-full bg-white text-ink motion-safe:animate-bounce"
                style={{ animationDelay: `${i * 0.15}s`, animationDuration: "1.6s" }}
              >
                <HugeiconsIcon icon={getChannelIcon(type)!} className="size-6" />
              </li>
            ))}
          </ul>
          <h1 className="text-3xl font-extrabold">Connectez un premier compte</h1>
          <p className="mx-auto mt-3 max-w-md text-white/70">
            Votre prochaine publication, le bilan de la semaine et vos alertes s’afficheront ici.
          </p>
          <Link href="/settings" className="mt-6 inline-block rounded-full bg-lemon px-6 py-3 font-semibold text-ink">
            Connecter un compte
          </Link>
        </div>
      ) : (
        <HomeRecap name={user?.firstName} accounts={accounts} posts={posts} onCreate={openCreate} />
      )}
      <CreatePostDialog key={draft.key} initialText={draft.text} open={createOpen} onOpenChange={setCreateOpen} selectedDate={createDate} />
    </>
  );
}
