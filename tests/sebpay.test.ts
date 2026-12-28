import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { verifySebpayWebhookSignature } from "../lib/sebpay.ts";

const SECRET = "whsec_test";
const BODY = JSON.stringify({ event: "checkout.approved", status: "approved" });
const now = () => Math.floor(Date.now() / 1000);
const sign = (t: number, body = BODY, secret = SECRET) =>
  crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");

test("accepts a signed webhook, including during a secret rotation", () => {
  const t = now();
  assert.equal(verifySebpayWebhookSignature(BODY, `t=${t},v1=${sign(t)}`, SECRET), true);
  assert.equal(verifySebpayWebhookSignature(BODY, `t=${t},v1=${sign(t, BODY, "new")},v1=${sign(t)}`, SECRET), true);
});

test("rejects an altered body, a wrong secret, an old or malformed header", () => {
  const t = now();
  const header = `t=${t},v1=${sign(t)}`;
  assert.equal(verifySebpayWebhookSignature(BODY + " ", header, SECRET), false);
  assert.equal(verifySebpayWebhookSignature(BODY, header, "other"), false);
  assert.equal(verifySebpayWebhookSignature(BODY, `t=${t - 600},v1=${sign(t - 600)}`, SECRET), false);
  assert.equal(verifySebpayWebhookSignature(BODY, sign(t), SECRET), false);
  assert.equal(verifySebpayWebhookSignature(BODY, null, SECRET), false);
});
