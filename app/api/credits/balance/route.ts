import { areCreditsEnabled, getCreditsBalance } from "@/lib/credits";
import { getPlanConfig } from "@/lib/plan-limits";
import { resolvePlanForUserId } from "@/lib/plan-limits-server";
import { countMonthlyUsage } from "@/lib/quota";
import { getSupabaseAdminClient } from "@/lib/supabase-server";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

/** Credit balance and this month's publication quota. */
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const config = getPlanConfig(await resolvePlanForUserId(userId));
    const [balance, enabled, used] = await Promise.all([
      getCreditsBalance(userId),
      areCreditsEnabled(),
      countMonthlyUsage(getSupabaseAdminClient(), userId, new Date()),
    ]);
    const max = Number.isFinite(config.maxScheduledPostsPerMonth) ? config.maxScheduledPostsPerMonth : null;
    return NextResponse.json({ balance, enabled, used, max, plan: config.id });
  } catch (error) {
    console.error("[credits/balance] GET error:", error);
    return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
  }
}
