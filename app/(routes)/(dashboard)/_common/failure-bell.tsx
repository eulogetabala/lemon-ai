"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Bell } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { normalizeSocialPostText } from "@/lib/rich-text";
import type { PostType } from "@/types/post.type";

export default function FailureBell() {
  const { data } = useQuery({
    queryKey: ["posts", "failed"],
    queryFn: async () => {
      const res = await fetch("/api/post?status=failed");
      if (!res.ok) throw new Error("Failed to load failures");
      return res.json() as Promise<{ posts?: PostType[] }>;
    },
    refetchInterval: 60_000,
  });
  const failed = data?.posts ?? [];

  return (
    <Popover>
      <PopoverTrigger
        aria-label={failed.length ? `${failed.length} publication(s) en échec` : "Aucune alerte"}
        className="relative grid size-10 shrink-0 place-items-center rounded-full hover:bg-mist"
      >
        <Bell className="size-5" />
        {failed.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white">
            {failed.length}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <p className="px-2 py-1.5 text-sm font-bold">
          {failed.length ? "Ces publications ne sont pas parties" : "Tout est parti comme prévu."}
        </p>
        {failed.slice(0, 5).map((post) => (
          <Link key={post.id} href={`/schedule/history/${post.id}`} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-mist">
            <span className="min-w-0 flex-1 truncate">{normalizeSocialPostText(post.content || "") || "Sans texte"}</span>
            <ArrowUpRight className="size-4 shrink-0" />
          </Link>
        ))}
      </PopoverContent>
    </Popover>
  );
}
