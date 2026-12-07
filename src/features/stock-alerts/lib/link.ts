import { createHmac, timingSafeEqual } from "node:crypto";

// Signed links in the e-mails: no token column, and nobody can confirm or
// cancel an alert they don't hold the e-mail for

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://wellbotany.pl";

function sign(id: string): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`stock-alert:${id}`).digest("base64url");
}

export function isValidAlertToken(id: string, token: string): boolean {
  const expected = Buffer.from(sign(id));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Page with a button — link scanners that prefetch it don't confirm anyone */
export function confirmAlertUrl(id: string): string {
  return `${SITE_URL}/powiadomienie?id=${encodeURIComponent(id)}&t=${sign(id)}`;
}

export function cancelAlertUrl(id: string): string {
  return `${confirmAlertUrl(id)}&anuluj=1`;
}
