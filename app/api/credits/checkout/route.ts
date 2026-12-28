import { areCreditsEnabled, CREDIT_PACKS } from "@/lib/credits";
import { createSebpayCheckoutSession } from "@/lib/sebpay";
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL!;

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await request.json();
    const { packId, phone, operator } = body as {
      packId: string;
      phone?: string;
      operator?: string;
    };

    if (!packId) {
      return NextResponse.json({ error: "packId est requis" }, { status: 400 });
    }

    const pack = CREDIT_PACKS.find((p) => p.id === packId);
    if (!pack) {
      return NextResponse.json({ error: "Pack de crédits introuvable" }, { status: 404 });
    }

    // Never take money for credits that cannot be recorded.
    if (!(await areCreditsEnabled())) {
      return NextResponse.json({ error: "La recharge de crédits n'est pas encore activée." }, { status: 503 });
    }

    const externalReference = `credits_${userId}_${packId}_${Date.now()}`;

    const { sessionId, checkoutUrl } = await createSebpayCheckoutSession({
      amount: pack.fcfa,
      currency: "XAF",
      externalReference,
      callbackUrl: `${APP_URL}/api/credits/webhook`,
      redirectUrl: `${APP_URL}/dashboard?credits=success`,
      description: `${pack.name} — ${pack.credits} crédits de publication`,
      customer: phone ? { phone } : undefined,
      metadata: {
        packId,
        credits: pack.credits,
        userId,
        operator: operator ?? null,
      },
    });

    return NextResponse.json({ checkoutUrl, sessionId, externalReference }, { status: 200 });
  } catch (error) {
    console.error("[credits/checkout] POST error:", error);
    const message = error instanceof Error ? error.message : "Erreur interne du serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
