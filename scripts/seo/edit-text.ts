// One SEO text change on the live site, through /api/seo-text (no database access).
//   pnpm tsx scripts/seo/edit-text.ts <product|post|brand> <slug>                  show the texts
//   pnpm tsx scripts/seo/edit-text.ts <product|post|brand> <slug> <field> "<text>"  change one
// The old text goes to ~/Backups/wellbotany/seo-text.jsonl before the change.
// Secret: ~/.config/wellbotany/seo-text-secret, the same value as SEO_TEXT_SECRET on the server.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const SITE = process.env.SITE_URL ?? "https://wellbotany.pl";
const [type, slug, field, after] = process.argv.slice(2);
if (!type || !slug || (field && !after)) {
  throw new Error('usage: edit-text.ts <product|post|brand> <slug> [<field> "<text>"]');
}

const secret = readFileSync(join(homedir(), ".config/wellbotany/seo-text-secret"), "utf8").trim();

async function call(query: string, body?: unknown) {
  const res = await fetch(`${SITE}/api/seo-text${query}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 500)}`);
  return JSON.parse(text);
}

async function main() {
  const { texts } = await call(`?${new URLSearchParams({ type, slug })}`);
  if (!field) {
    console.log(JSON.stringify(texts, null, 2));
  } else {
    if (!(field in texts)) throw new Error(`no field ${field}: ${Object.keys(texts).join(", ")}`);
    const edit = { type, slug, field, before: texts[field], after };
    const dir = join(homedir(), "Backups/wellbotany");
    mkdirSync(dir, { recursive: true });
    const line = JSON.stringify({ at: new Date().toISOString(), ...edit });
    appendFileSync(join(dir, "seo-text.jsonl"), `${line}\n`);
    await call("", edit);
    console.log(`changed ${type}/${slug} ${field}\n- ${edit.before}\n+ ${after}`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
