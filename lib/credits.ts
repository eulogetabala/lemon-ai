import { getSupabaseAdminClient } from "@/lib/supabase-server";
export * from "@/lib/credit-packs";

// ─── Types ────────────────────────────────────────────────────────────────────

export type CreditTransactionType = "top_up" | "debit";

export type CreditTransaction = {
  id: string;
  user_id: string;
  amount: number;
  type: CreditTransactionType;
  description: string;
  post_id: string | null;
  payment_ref: string | null;
  created_at: string;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Get the current credit balance for a user.
 * Returns 0 if the table doesn't exist yet or on any error.
 */
export async function getCreditsBalance(userId: string): Promise<number> {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("user_credits")
      .select("balance")
      .eq("user_id", userId)
      .single();

    if (error) {
      // Row might not exist yet — that's fine, balance is 0
      if (error.code === "PGRST116" || error.code === "42P01") return 0;
      console.error("[credits] getCreditsBalance error:", error);
      return 0;
    }

    return data?.balance ?? 0;
  } catch (err) {
    console.error("[credits] getCreditsBalance unexpected error:", err);
    return 0;
  }
}

/** False until the credits migration has been applied to the database. */
export async function areCreditsEnabled(): Promise<boolean> {
  const { error } = await getSupabaseAdminClient().from("user_credits").select("user_id").limit(1);
  return !error;
}

/** Positive or negative movement. Returns false if this reference was already applied. */
export async function applyCredit(
  userId: string,
  amount: number,
  ref: string,
  description: string,
  postId: string | null = null
): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient().rpc("apply_credit", {
    p_user_id: userId,
    p_amount: amount,
    p_ref: ref,
    p_description: description,
    p_post_id: postId,
  });
  // Also raised when the balance would go below zero.
  if (error) throw error;
  return Boolean(data);
}

export async function hasCreditMovement(ref: string): Promise<boolean> {
  const { data } = await getSupabaseAdminClient()
    .from("user_credit_transactions")
    .select("id")
    .eq("payment_ref", ref)
    .limit(1);
  return Boolean(data?.length);
}

/**
 * Get the last N credit transactions for a user.
 */
export async function getCreditTransactions(
  userId: string,
  limit = 20
): Promise<CreditTransaction[]> {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("user_credit_transactions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("[credits] getCreditTransactions error:", error);
      return [];
    }

    return (data ?? []) as CreditTransaction[];
  } catch (err) {
    console.error("[credits] getCreditTransactions unexpected error:", err);
    return [];
  }
}
