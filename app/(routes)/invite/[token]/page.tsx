"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { WORKSPACE_COOKIE } from "@/lib/workspace-types";

const ROLES: Record<string, string> = {
  admin: "administrer",
  editor: "créer et programmer des publications",
  viewer: "consulter",
};

async function readJson(res: Response) {
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || "Invitation indisponible.");
  return body;
}

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const invite = useQuery({
    queryKey: ["invite", token],
    queryFn: async () => readJson(await fetch(`/api/invite/${token}`)),
    retry: false,
  });
  const accept = useMutation({
    mutationFn: async () => readJson(await fetch(`/api/invite/${token}`, { method: "POST" })),
    onSuccess: ({ workspaceId }) => {
      document.cookie = `${WORKSPACE_COOKIE}=${workspaceId}; path=/; max-age=31536000`;
      window.location.assign("/dashboard");
    },
  });
  const invitation = invite.data?.invitation;
  const error = invite.error ?? accept.error;

  return (
    <main className="grid min-h-screen place-items-center bg-[#F7F5F3] p-6 text-[#16110f]">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center">
        {invite.isLoading && <p>Chargement de l’invitation…</p>}
        {invitation && (
          <>
            <h1 className="text-2xl font-extrabold">Rejoindre « {invitation.workspace?.name} »</h1>
            <p className="mt-3 text-sm text-neutral-600">
              Vous pourrez {ROLES[invitation.role] ?? "consulter"} dans cet espace KORAPULSE.
            </p>
            <button
              type="button"
              disabled={accept.isPending}
              onClick={() => accept.mutate()}
              className="mt-6 w-full rounded-full bg-[#FF5722] px-6 py-3 font-semibold disabled:opacity-50"
            >
              Accepter l’invitation
            </button>
          </>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error.message}</p>}
        <Link href="/dashboard" className="mt-5 inline-block text-sm underline">Aller à mon tableau de bord</Link>
      </div>
    </main>
  );
}
