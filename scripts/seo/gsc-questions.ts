// Question queries (jak/co/czy/ile...) the site already shows for in Google,
// with the ranking page. Use them as FAQ / H2 on that page.
//
//   npx tsx scripts/seo/gsc-questions.ts [--days 90]
import { googleToken, SCOPES } from "./google-auth";

const SITE = "https://wellbotany.pl/";
const REGEX =
  "^(jak|co|czy|ile|kiedy|gdzie|dlaczego|po co|na co|który|która|które|jaki|jaka|jakie|what|how|why|is|can|does)\\b";

type Row = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

const args = process.argv.slice(2);
const daysIdx = args.indexOf("--days");
const days = daysIdx >= 0 ? Number(args[daysIdx + 1]) : 90;
const iso = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  const token = await googleToken(SCOPES.searchConsole);
  const end = new Date(Date.now() - 2 * 86_400_000);
  const start = new Date(end.getTime() - (days - 1) * 86_400_000);
  const res = await fetch(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        startDate: iso(start),
        endDate: iso(end),
        dimensions: ["query", "page"],
        dimensionFilterGroups: [
          { filters: [{ dimension: "query", operator: "includingRegex", expression: REGEX }] },
        ],
        rowLimit: 1000,
      }),
    },
  );
  if (!res.ok) throw new Error(`GSC: ${res.status} ${await res.text()}`);
  const rows = ((await res.json()) as { rows?: Row[] }).rows ?? [];
  rows.sort((a, b) => b.impressions - a.impressions);
  console.log(`${iso(start)}..${iso(end)}  ${rows.length} rows`);
  console.log("impr\tclicks\tpos\tquery\tpage");
  for (const r of rows) {
    console.log(
      `${r.impressions}\t${r.clicks}\t${r.position.toFixed(1)}\t${r.keys[0]}\t${r.keys[1].replace(SITE, "/")}`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
