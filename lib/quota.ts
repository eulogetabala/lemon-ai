import type { SupabaseClient } from "@supabase/supabase-js";
import { applyCredit, getCreditsBalance, hasCreditMovement } from "@/lib/credits";
import { getPlanConfig, postsOverQuota, type PlanId } from "@/lib/plan-limits";

// Drafts are free: a post counts once it is meant to be sent.
const COUNTED = ["queue", "published", "failed"];

const monthStart = (date: Date, shift = 0) => new Date(date.getFullYear(), date.getMonth() + shift, 1);
const sameMonth = (a: Date, b: Date) => monthStart(a).getTime() === monthStart(b).getTime();

/** Publications of the whole account in the month of `date`. */
export async function countMonthlyUsage(db: SupabaseClient, userId: string, date: Date, excludeId?: string) {
  let query = db
    .from("scheduled_posts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("status", COUNTED)
    .gte("scheduled_at", monthStart(date).toISOString())
    .lt("scheduled_at", monthStart(date, 1).toISOString());
  if (excludeId) query = query.neq("id", excludeId);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

/** `creditsNeeded` is what goes past the plan's quota for the targeted month. */
export async function checkQuota(
  db: SupabaseClient,
  userId: string,
  planId: PlanId,
  date: Date,
  incoming: number,
  excludeId?: string
): Promise<{ allowed: boolean; creditsNeeded: number; message?: string }> {
  const { name, maxScheduledPostsPerMonth: max } = getPlanConfig(planId);
  if (!Number.isFinite(max)) return { allowed: true, creditsNeeded: 0 };

  const used = await countMonthlyUsage(db, userId, date, excludeId);
  const creditsNeeded = postsOverQuota(used, incoming, max);
  if (creditsNeeded === 0 || (await getCreditsBalance(userId)) >= creditsNeeded) {
    return { allowed: true, creditsNeeded };
  }
  return {
    allowed: false,
    creditsNeeded,
    message: `Le forfait ${name} permet ${max} publications par mois (${used} déjà utilisées). Rechargez des crédits ou passez au forfait Pro.`,
  };
}

/** One credit per post, never twice for the same post. All or nothing. */
export async function chargeCredits(userId: string, postIds: string[]) {
  const charged: string[] = [];
  try {
    for (const id of postIds) {
      if (await applyCredit(userId, -1, `post:${id}`, "Publication au-delà du quota", id)) charged.push(id);
    }
    return true;
  } catch (error) {
    console.error("[quota] charge failed:", error);
    for (const id of charged) await refundCredit(userId, id);
    return false;
  }
}

/** Gives the credit back when a paid post is removed without having been sent. */
export async function refundCredit(userId: string, postId: string) {
  try {
    if (!(await hasCreditMovement(`post:${postId}`))) return;
    await applyCredit(userId, 1, `refund:${postId}`, "Publication supprimée avant envoi", postId);
  } catch (error) {
    console.error("[quota] refund failed:", { postId, error });
  }
}

/** Before an existing post is (re)queued at `target`. Returns an error message, or null. */
export async function reserveForPost(
  db: SupabaseClient,
  userId: string,
  planId: PlanId,
  post: { id: string; status: string; scheduled_at: string },
  target: Date
): Promise<string | null> {
  // Already counted in that month.
  if (COUNTED.includes(post.status) && sameMonth(new Date(post.scheduled_at), target)) return null;
  const quota = await checkQuota(db, userId, planId, target, 1, post.id);
  if (quota.creditsNeeded === 0) return null;
  if (await hasCreditMovement(`post:${post.id}`)) return null;
  if (quota.allowed && (await chargeCredits(userId, [post.id]))) return null;
  return quota.message ?? "Crédits insuffisants pour programmer cette publication.";
}
