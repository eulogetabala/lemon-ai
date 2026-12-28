import { clerkClient } from "@clerk/nextjs/server";
import { getSupabaseAdminClient } from "@/lib/supabase-server";
import { computePlanExpiry, type PlanId, type PlanInterval } from "@/lib/plan-limits";

export type FulfillSubscriptionParams = {
  userId: string;
  planId: PlanId;
  interval: PlanInterval;
  amountFCFA: number;
  externalReference: string;
  checkoutSessionId?: string | null;
  transactionId?: string | null;
  transactionStatus: string;
  metadata?: Record<string, any>;
};

export type FulfillResult = {
  success: boolean;
  message: string;
  plan?: PlanId;
  expiresAt?: string;
};

export async function fulfillSubscription(
  params: FulfillSubscriptionParams
): Promise<FulfillResult> {
  const {
    userId,
    planId,
    interval,
    amountFCFA,
    externalReference,
    checkoutSessionId,
    transactionId,
    transactionStatus,
    metadata,
  } = params;

  const isApproved =
    transactionStatus.toLowerCase() === "approved" ||
    transactionStatus.toLowerCase() === "success" ||
    transactionStatus.toLowerCase() === "completed";

  const supabase = getSupabaseAdminClient();

  if (!isApproved) {
    // Record rejected/pending attempt in payments table
    try {
      await supabase.from("payments").upsert(
        {
          user_id: userId,
          plan_id: planId,
          interval,
          amount_fcfa: amountFCFA,
          currency: "XAF",
          status: transactionStatus.toLowerCase() === "pending" ? "pending" : "rejected",
          external_reference: externalReference,
          checkout_session_id: checkoutSessionId,
          transaction_id: transactionId,
          metadata: metadata || {},
          updated_at: new Date().toISOString(),
        },
        { onConflict: "external_reference", ignoreDuplicates: true }
      );
    } catch (e) {
      console.warn("[fulfillSubscription] Failed to log non-approved payment:", e);
    }

    return {
      success: false,
      message: `Paiement non approuvé (statut: ${transactionStatus})`,
    };
  }

  // 1. Claim the payment. The webhook and the return URL both land here, and the
  // return URL can be reloaded: a given reference must extend the plan only once.
  const record = {
    user_id: userId,
    plan_id: planId,
    interval,
    amount_fcfa: amountFCFA,
    currency: "XAF",
    status: "approved",
    external_reference: externalReference,
    checkout_session_id: checkoutSessionId,
    transaction_id: transactionId,
    metadata: metadata || {},
    paid_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { data: claimed, error: claimError } = await supabase
    .from("payments")
    .update(record)
    .eq("external_reference", externalReference)
    .neq("status", "approved")
    .select("id");
  if (claimError) throw claimError;

  if (!claimed?.length) {
    const { error: insertError } = await supabase.from("payments").insert(record);
    // 23505: unique_violation, the reference is already approved.
    if (insertError?.code === "23505") {
      return { success: true, message: "Paiement déjà pris en compte", plan: planId };
    }
    if (insertError) throw insertError;
  }

  // 2. Activate or extend the plan
  let planExpiresAt: string;
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const currentMeta = (user.publicMetadata || {}) as Record<string, any>;

    let baseDate = new Date();
    if (currentMeta.plan === planId && currentMeta.planExpiresAt) {
      const curExp = new Date(currentMeta.planExpiresAt);
      if (!isNaN(curExp.getTime()) && curExp.getTime() > Date.now()) {
        baseDate = curExp; // extend from current expiration date
      }
    }

    planExpiresAt = computePlanExpiry(interval, baseDate);

    await client.users.updateUser(userId, {
      publicMetadata: {
        ...currentMeta,
        plan: planId,
        planInterval: interval,
        planExpiresAt,
        sebpayLastPaymentRef: externalReference,
        tier: "premium",
        is_premium: true,
      },
    });
  } catch (error) {
    // Release the claim so that the next call can activate the plan.
    await supabase
      .from("payments")
      .update({ status: "pending", paid_at: null })
      .eq("external_reference", externalReference);
    throw error;
  }

  return {
    success: true,
    message: `Abonnement ${planId} activé jusqu'au ${planExpiresAt}`,
    plan: planId,
    expiresAt: planExpiresAt,
  };
}

