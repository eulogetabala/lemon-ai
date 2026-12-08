import { getSupabaseAdminClient } from "@/lib/supabase-server";

// ─── Credit Packs ─────────────────────────────────────────────────────────────

export type CreditPack = {
  id: string;
  name: string;
  fcfa: number;
  credits: number;
  description: string;
  popular?: boolean;
};

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "starter",
    name: "Pack Starter",
    fcfa: 1000,
    credits: 5,
    description: "Idéal pour tester",
  },
  {
    id: "standard",
    name: "Pack Standard",
    fcfa: 2000,
    credits: 12,
    description: "Pour une activité régulière",
    popular: true,
  },
  {
    id: "pro",
    name: "Pack Pro",
    fcfa: 5000,
    credits: 35,
    description: "Pour les créateurs actifs",
  },
  {
    id: "business",
    name: "Pack Business",
    fcfa: 10000,
    credits: 80,
    description: "Pour une présence maximale",
  },
];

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

/**
 * Add credits to a user's balance and log the transaction.
 * Uses an upsert so the user_credits row is created if it doesn't exist.
 */
export async function addCredits(
  userId: string,
  amount: number,
  description: string,
  paymentRef: string
): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient();

    // Upsert balance row
    const { data: existing } = await supabase
      .from("user_credits")
      .select("balance")
      .eq("user_id", userId)
      .single();

    const currentBalance = existing?.balance ?? 0;
    const newBalance = currentBalance + amount;

    const { error: upsertError } = await supabase
      .from("user_credits")
      .upsert(
        { user_id: userId, balance: newBalance, updated_at: new Date().toISOString() },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      console.error("[credits] addCredits upsert error:", upsertError);
      throw upsertError;
    }

    // Log the transaction
    const { error: txError } = await supabase
      .from("user_credit_transactions")
      .insert({
        user_id: userId,
        amount,
        type: "top_up" as CreditTransactionType,
        description,
        payment_ref: paymentRef,
      });

    if (txError) {
      console.error("[credits] addCredits transaction log error:", txError);
      // Don't throw — balance was already updated
    }
  } catch (err) {
    console.error("[credits] addCredits unexpected error:", err);
    throw err;
  }
}

/**
 * Deduct 1 credit from the user's balance for a published post.
 * Returns false if the balance is 0 or on error.
 */
export async function deductCredit(userId: string, postId: string): Promise<boolean> {
  try {
    const supabase = getSupabaseAdminClient();

    const { data: existing, error: fetchError } = await supabase
      .from("user_credits")
      .select("balance")
      .eq("user_id", userId)
      .single();

    if (fetchError) {
      console.error("[credits] deductCredit fetch error:", fetchError);
      return false;
    }

    const currentBalance = existing?.balance ?? 0;
    if (currentBalance <= 0) return false;

    const newBalance = currentBalance - 1;

    const { error: updateError } = await supabase
      .from("user_credits")
      .update({ balance: newBalance, updated_at: new Date().toISOString() })
      .eq("user_id", userId);

    if (updateError) {
      console.error("[credits] deductCredit update error:", updateError);
      return false;
    }

    // Log the debit transaction
    const { error: txError } = await supabase
      .from("user_credit_transactions")
      .insert({
        user_id: userId,
        amount: -1,
        type: "debit" as CreditTransactionType,
        description: "Publication de post",
        post_id: postId,
      });

    if (txError) {
      console.error("[credits] deductCredit transaction log error:", txError);
    }

    return true;
  } catch (err) {
    console.error("[credits] deductCredit unexpected error:", err);
    return false;
  }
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

/**
 * Check whether a payment reference has already been processed (idempotency).
 */
export async function isPaymentRefAlreadyProcessed(paymentRef: string): Promise<boolean> {
  try {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from("user_credit_transactions")
      .select("id")
      .eq("payment_ref", paymentRef)
      .limit(1);

    if (error) return false;
    return (data?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

// ─── Formatting ───────────────────────────────────────────────────────────────

export function formatFCFA(amount: number): string {
  return new Intl.NumberFormat("fr-CG", {
    style: "currency",
    currency: "XOF",
    maximumFractionDigits: 0,
  }).format(amount);
}
