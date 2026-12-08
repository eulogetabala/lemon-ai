import { CREDIT_PACKS, addCredits, isPaymentRefAlreadyProcessed } from "@/lib/credits";
import { verifySebpayWebhookSignature } from "@/lib/sebpay";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: "Corps de requête invalide" }, { status: 400 });
  }

  // Verify Sebpay webhook signature
  const signature =
    request.headers.get("X-SebPay-Signature") ??
    request.headers.get("X-Sebpay-Signature") ??
    request.headers.get("x-sebpay-signature");

  if (!verifySebpayWebhookSignature(rawBody, signature)) {
    console.warn("[credits/webhook] Invalid webhook signature");
    return NextResponse.json({ error: "Signature invalide" }, { status: 401 });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 });
  }

  const transactionStatus: string =
    payload?.transaction_status ?? payload?.status ?? "";
  const externalReference: string =
    payload?.external_reference ?? payload?.data?.external_reference ?? "";
  const transactionId: string =
    payload?.transaction_id ?? payload?.data?.transaction_id ?? payload?.id ?? "";

  // Only process approved payments
  if (transactionStatus !== "approved") {
    return NextResponse.json(
      { received: true, skipped: true, reason: "not_approved", status: transactionStatus },
      { status: 200 }
    );
  }

  // Parse external_reference: "credits_${userId}_${packId}_${timestamp}"
  const parts = externalReference.split("_");
  if (parts.length < 4 || parts[0] !== "credits") {
    console.warn("[credits/webhook] Unrecognised external_reference:", externalReference);
    return NextResponse.json({ received: true, skipped: true, reason: "unrecognised_reference" }, { status: 200 });
  }

  // userId may contain underscores (Clerk format: user_xxxxxxxx), packId is a simple word
  // Format: credits_<userId>_<packId>_<timestamp>
  // packId is always the second-to-last segment, timestamp is last
  const timestamp = parts[parts.length - 1];
  const packId = parts[parts.length - 2];
  const userId = parts.slice(1, parts.length - 2).join("_");

  if (!userId || !packId) {
    console.warn("[credits/webhook] Could not parse userId/packId from:", externalReference);
    return NextResponse.json({ received: true, skipped: true, reason: "parse_error" }, { status: 200 });
  }

  const pack = CREDIT_PACKS.find((p) => p.id === packId);
  if (!pack) {
    console.warn("[credits/webhook] Unknown packId:", packId);
    return NextResponse.json({ received: true, skipped: true, reason: "unknown_pack" }, { status: 200 });
  }

  // Idempotency: skip if payment reference was already processed
  const paymentRef = transactionId || externalReference;
  const alreadyProcessed = await isPaymentRefAlreadyProcessed(paymentRef);
  if (alreadyProcessed) {
    return NextResponse.json({ received: true, skipped: true, reason: "already_processed" }, { status: 200 });
  }

  try {
    await addCredits(
      userId,
      pack.credits,
      `Achat ${pack.name} (${pack.credits} crédits)`,
      paymentRef
    );
    console.info(`[credits/webhook] Added ${pack.credits} credits to user ${userId} (pack: ${packId})`);
  } catch (err) {
    console.error("[credits/webhook] addCredits failed:", err);
    return NextResponse.json({ error: "Échec de l'ajout des crédits" }, { status: 500 });
  }

  return NextResponse.json({ received: true, credited: pack.credits, userId }, { status: 200 });
}
