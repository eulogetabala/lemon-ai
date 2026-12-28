import { clerkClient } from "@clerk/nextjs/server";

/**
 * E-mails the author when a publication fails. Does nothing without RESEND_API_KEY,
 * and never throws: an alert must not change the outcome of a publication.
 */
export async function sendFailureEmail(userId: string, postId: string, content: string, reason: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_FROM_EMAIL;
  if (!key || !from) return;
  try {
    const user = await (await clerkClient()).users.getUser(userId);
    const to = user.primaryEmailAddress?.emailAddress ?? user.emailAddresses?.[0]?.emailAddress;
    if (!to) return;
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        from,
        to,
        subject: "Votre publication n’est pas partie",
        text: [
          "Bonjour,",
          "",
          "Cette publication n’a pas pu être envoyée :",
          `« ${content.slice(0, 200)} »`,
          "",
          `Raison : ${reason}`,
          "",
          `Corriger et réessayer : ${appUrl}/schedule/history/${postId}`,
        ].join("\n"),
      }),
    });
    if (!response.ok) console.error("[alerts] e-mail refused:", response.status);
  } catch (error) {
    console.error("[alerts] e-mail failed:", error);
  }
}
