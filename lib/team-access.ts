import { canCollaborate } from "@/lib/plan-limits";
import { resolvePlanForUserId } from "@/lib/plan-limits-server";
import { getSupabaseAdminClient } from "@/lib/supabase-server";
import { getMembership } from "@/lib/workspace";
import { roleAtLeast, type WorkspaceRole } from "@/lib/workspace-types";

/*
 * A workspace's data belongs to its owner (rows carry the owner's user_id).
 * Members reach it through their role; these helpers are the gate in front of
 * the service-role client, which ignores row-level security.
 */

/** Why this user may not change the workspace's content, or null if they may. */
export async function writeRefusal(
  workspace: { owner_id: string; role: WorkspaceRole },
  userId: string
): Promise<string | null> {
  if (workspace.owner_id === userId) return null;
  if (!roleAtLeast(workspace.role, "editor")) return "Votre rôle permet seulement de consulter cet espace.";
  if (!canCollaborate(await resolvePlanForUserId(workspace.owner_id))) {
    return "L'abonnement Équipe du propriétaire n'est plus actif.";
  }
  return null;
}

/** A post the user may see, with their role on it. Null when they have no access. */
export async function findPost(userId: string, postId: string) {
  const db = getSupabaseAdminClient();
  const { data: post } = await db
    .from("scheduled_posts")
    .select("id, user_id, workspace_id, status, scheduled_at, provider_response")
    .eq("id", postId)
    .maybeSingle();
  if (!post) return null;
  if (post.user_id === userId) return { db, post, ownerId: post.user_id as string, role: "owner" as WorkspaceRole };
  if (!post.workspace_id) return null;
  const membership = await getMembership(db, post.workspace_id, userId);
  if (!membership) return null;
  return { db, post, ownerId: post.user_id as string, role: membership.role };
}
