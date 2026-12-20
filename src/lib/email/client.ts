import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Resend } from "resend";

let client: Resend | null = null;

/**
 * EMAIL_PREVIEW_DIR (scripts/email-preview.ts): every e-mail is written there as
 * an HTML file instead of being sent. Never set on the server.
 */
function previewClient(dir: string): Resend {
  mkdirSync(dir, { recursive: true });
  const send = async (payload: {
    subject: string;
    html?: string;
    to: string | string[];
    attachments?: { filename?: string; content?: string | Buffer }[];
  }) => {
    const slug = (process.env.EMAIL_PREVIEW_NAME ?? payload.subject)
      .normalize("NFD")
      .replace(/[^\w]+/g, "-")
      .toLowerCase();
    writeFileSync(join(dir, `${slug}.html`), payload.html ?? "");
    const files = (payload.attachments ?? []).map((a) => {
      const name = `${slug}--${a.filename ?? "attachment"}`;
      if (a.content) writeFileSync(join(dir, name), a.content);
      return name;
    });
    writeFileSync(
      join(dir, `${slug}.json`),
      JSON.stringify({ subject: payload.subject, to: payload.to, attachments: files }),
    );
    return { data: { id: "preview" }, error: null };
  };
  return { emails: { send } } as unknown as Resend;
}

/** Lazy singleton — avoids throwing at import time in environments without the key set. */
export function resendClient(): Resend | null {
  if (process.env.EMAIL_PREVIEW_DIR) return previewClient(process.env.EMAIL_PREVIEW_DIR);
  if (!process.env.RESEND_API_KEY) return null;
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
}

export const EMAIL_FROM = process.env.RESEND_FROM_EMAIL ?? "Well Botany <zamowienia@wellbotany.pl>";

/**
 * The SDK resolves with `{ error }` instead of throwing (bad key, unverified
 * domain, rate limit) — throw so callers' catch-and-log actually sees it.
 */
export async function sendEmail(
  resend: Resend,
  payload: Parameters<Resend["emails"]["send"]>[0],
): Promise<void> {
  const { error } = await resend.emails.send(payload);
  if (error) throw new Error(`Resend ${error.name}: ${error.message}`);
}

/** Shop inbox(es) for order notifications — SHOP_NOTIFY_EMAIL may list several, comma-separated. */
export function shopInbox(): string[] {
  const list = (process.env.SHOP_NOTIFY_EMAIL ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  return list.length > 0 ? list : ["kontakt@wellbotany.pl"];
}
