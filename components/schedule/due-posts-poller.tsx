"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function DuePostsPoller() {
  const queryClient = useQueryClient();
  const isRunningRef = useRef(false);

  useEffect(() => {
    let active = true;

    const checkDuePosts = async () => {
      if (!active || isRunningRef.current) return;
      isRunningRef.current = true;
      try {
        const res = await fetch("/api/post/process-due", { method: "POST" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          publishedCount?: number;
          failedCount?: number;
        };

        const published = Number(data?.publishedCount ?? 0);
        const failed = Number(data?.failedCount ?? 0);

        if (published > 0 || failed > 0) {
          queryClient.invalidateQueries({
            predicate: (query) => {
              const key = String(query.queryKey[0] ?? "");
              return (
                key === "posts" ||
                key === "postTotals" ||
                key === "analyticsPosts" ||
                key === "analyticsLive" ||
                key === "dashboardPosts"
              );
            },
          });

          if (published > 0) {
            toast.success(
              `${published} publication${published > 1 ? "s" : ""} programmée${published > 1 ? "s" : ""} diffusée${published > 1 ? "s" : ""} !`
            );
          }
          if (failed > 0) {
            toast.error(
              `${failed} publication${failed > 1 ? "s" : ""} programmée${failed > 1 ? "s ont" : " a"} échoué. Consultez l'historique.`
            );
          }
        }
      } catch {
        // Silent retry on next tick
      } finally {
        isRunningRef.current = false;
      }
    };

    void checkDuePosts();

    const interval = setInterval(() => {
      void checkDuePosts();
    }, 25_000);

    const onFocus = () => {
      void checkDuePosts();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [queryClient]);

  return null;
}

