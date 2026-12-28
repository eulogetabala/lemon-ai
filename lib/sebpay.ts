import crypto from "crypto";

export type SebpayCustomer = {
  email?: string | null;
  name?: string | null;
  phone?: string | null;
};

export type CreateSessionParams = {
  amount: number;
  currency?: string;
  externalReference: string;
  callbackUrl: string;
  redirectUrl: string;
  description?: string;
  customer?: SebpayCustomer;
  metadata?: Record<string, any>;
};

export type SebpaySession = {
  id: string;
  checkout_url?: string;
  transaction_status?: "approved" | "pending" | "rejected" | "failed" | string;
  status?: string;
  amount?: number;
  currency?: string;
  external_reference?: string;
  transaction_id?: string;
  customer?: SebpayCustomer;
  metadata?: Record<string, any>;
  created_at?: string;
  paid_at?: string;
};

function getApiConfig() {
  const apiBase =
    process.env.SEBPAY_API_BASE?.replace(/\/+$/, "") || "https://newapi.sebpay.bj/api/v1";
  const publicKey = process.env.SEBPAY_PUBLIC_KEY;
  const secretKey = process.env.SEBPAY_SECRET_KEY;

  return { apiBase, publicKey, secretKey };
}

function getHeaders(includeSecret = false): Record<string, string> {
  const { publicKey, secretKey } = getApiConfig();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  if (publicKey) {
    headers["X-Public-Key"] = publicKey;
  }
  if (includeSecret && secretKey) {
    headers["X-Secret-Key"] = secretKey;
    headers["Authorization"] = `Bearer ${secretKey}`;
  }

  return headers;
}

/**
 * Create a Sebpay hosted checkout session.
 */
export async function createSebpayCheckoutSession(
  params: CreateSessionParams
): Promise<{ sessionId: string; checkoutUrl: string; raw: any }> {
  const { apiBase, secretKey } = getApiConfig();
  if (!secretKey) {
    throw new Error("SEBPAY_SECRET_KEY non configurée. Impossible d'initier le paiement Sebpay.");
  }

  const payload = {
    amount: params.amount,
    currency: params.currency || "XAF",
    external_reference: params.externalReference,
    callback_url: params.callbackUrl,
    redirect_url: params.redirectUrl,
    description: params.description,
    customer_name: params.customer?.name || undefined,
    customer_email: params.customer?.email || undefined,
    customer_phone: internationalPhone(params.customer?.phone),
    metadata: params.metadata,
  };

  const url = `${apiBase}/checkout/sessions`;
  const response = await fetch(url, {
    method: "POST",
    headers: getHeaders(true),
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg =
      body?.message || body?.error || `Sebpay API error (${response.status} ${response.statusText})`;
    throw new Error(`Échec création session Sebpay: ${errorMsg}`);
  }

  const data = body?.data || body;
  const checkoutUrl = data?.checkout_url || data?.payment_url || data?.url;
  const sessionId = data?.checkout_session_id || data?.session_id || data?.id;

  if (!checkoutUrl) {
    throw new Error("Sebpay n'a pas retourné d'URL de paiement valide.");
  }

  return { sessionId, checkoutUrl, raw: data };
}

/**
 * Retrieve a checkout session by ID from Sebpay API.
 */
export async function getSebpayCheckoutSession(sessionId: string): Promise<SebpaySession> {
  const { apiBase, secretKey } = getApiConfig();
  if (!secretKey) {
    throw new Error("SEBPAY_SECRET_KEY non configurée.");
  }

  const url = `${apiBase}/checkout/sessions/${encodeURIComponent(sessionId)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: getHeaders(true),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg =
      body?.message || body?.error || `Sebpay API error (${response.status} ${response.statusText})`;
    throw new Error(`Échec récupération session Sebpay (${sessionId}): ${errorMsg}`);
  }

  const data = body?.data || body;
  return {
    id: data?.id || data?.checkout_session_id || sessionId,
    checkout_url: data?.checkout_url,
    transaction_status: data?.transaction_status || data?.status,
    status: data?.status || data?.transaction_status,
    amount: data?.amount,
    currency: data?.currency || "XAF",
    external_reference: data?.external_reference,
    transaction_id: data?.transaction_id || data?.reference,
    customer: data?.customer,
    metadata: data?.metadata,
    created_at: data?.created_at,
    paid_at: data?.paid_at,
  };
}

/**
 * Verify a Sebpay webhook (https://app.sebpay.africa/fr/docs/webhooks).
 * Header X-SebPay-Webhook-Signature: "t=<unix>,v1=<hex>", HMAC-SHA256 of "t.<raw body>"
 * with the whsec_ secret. Two v1 values can be present for 24 h after the secret changes.
 */
export function verifySebpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret = process.env.SEBPAY_WEBHOOK_SECRET
): boolean {
  if (!secret || !signatureHeader) return false;

  const parts = signatureHeader.split(",").map((part) => part.trim().split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  // Older than five minutes is refused, so a captured request cannot be replayed later.
  if (!timestamp || !(Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300)) return false;

  const computed = Buffer.from(crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"));
  return parts.some(([key, value]) => {
    if (key !== "v1" || !value) return false;
    const received = Buffer.from(value.toLowerCase());
    return received.length === computed.length && crypto.timingSafeEqual(received, computed);
  });
}

/** Sebpay pre-fills the phone only when it starts with the country prefix. */
function internationalPhone(phone?: string | null): string | undefined {
  const digits = phone?.replace(/\D/g, "").replace(/^00/, "");
  if (!digits) return undefined;
  return `+${digits.startsWith("242") ? digits : `242${digits}`}`;
}
