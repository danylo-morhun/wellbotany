// Moves stored image URLs from Cloudinary to the media store on the VPS
// (2026-12-17, Cloudinary's free plan ran over its credits):
//   node --env-file=.env.prod node_modules/tsx/dist/cli.mjs scripts/cloudinary-to-media.ts [--list | --apply]
// --list   prints "<cloudinary url>\t<media path>" for every stored URL, the
//          input of deploy/vps/wb-media-pull
// (none)   dry run: counts per field, and URLs whose file is not on the VPS yet
// --apply  refuses while any file is missing; otherwise writes the old values
//          to ../internal/docs/catalog/cloudinary-to-media-backup-<ts>.json,
//          rewrites them and expires the live site's caches.
// Covers every String and String[] column of every model with an `id`.
import { writeFileSync } from "node:fs";
import { Prisma } from "@prisma/client";
import { MEDIA_ORIGIN, mediaPathOf, migrateUrlsInText } from "@/lib/media/media-path";
import { prisma } from "@/lib/prisma";
import { refreshSite } from "./lib/refresh-site";

const CLOUDINARY = "res.cloudinary.com";
const CLOUDINARY_URL = /https:\/\/res\.cloudinary\.com\/[^\s"')\]]+/g;

type Change = { model: string; id: string; field: string; old: unknown; new: unknown };

function migrate(value: unknown): unknown {
  if (typeof value === "string") return migrateUrlsInText(value);
  if (Array.isArray(value))
    return value.map((v) => (typeof v === "string" ? migrateUrlsInText(v) : v));
  return value;
}

const urlsIn = (value: unknown): string[] =>
  [value].flat().flatMap((v) => (typeof v === "string" ? (v.match(CLOUDINARY_URL) ?? []) : []));

// nginx marks where a /media/ file came from: "disk", or "cloudinary" (fallback)
async function onDisk(path: string): Promise<boolean> {
  const res = await fetch(`${MEDIA_ORIGIN}/media/${path}`, { method: "HEAD" });
  return res.ok && res.headers.get("x-media-source") === "disk";
}

// tsx runs this file as CommonJS, so no top-level await
async function main() {
  const list = process.argv.includes("--list");
  const apply = process.argv.includes("--apply");
  const changes: Change[] = [];

  for (const model of Prisma.dmmf.datamodel.models) {
    if (!model.fields.some((f) => f.name === "id")) continue;
    const fields = model.fields.filter((f) => f.kind === "scalar" && f.type === "String");
    // biome-ignore lint/suspicious/noExplicitAny: model delegates are picked by name at runtime
    const delegate = (prisma as any)[model.name[0].toLowerCase() + model.name.slice(1)];

    for (const field of fields) {
      const rows: Record<string, unknown>[] = field.isList
        ? (await delegate.findMany({ select: { id: true, [field.name]: true } })).filter(
            (r: Record<string, unknown>) => urlsIn(r[field.name]).length > 0,
          )
        : await delegate.findMany({
            where: { [field.name]: { contains: CLOUDINARY } },
            select: { id: true, [field.name]: true },
          });
      for (const row of rows) {
        const next = migrate(row[field.name]);
        if (JSON.stringify(next) !== JSON.stringify(row[field.name]))
          changes.push({
            model: model.name,
            id: String(row.id),
            field: field.name,
            old: row[field.name],
            new: next,
          });
      }
    }
  }

  const urls = [...new Set(changes.flatMap((c) => urlsIn(c.old)))];
  const files = urls.flatMap((url) => {
    const path = mediaPathOf(url);
    return path ? [{ url, path }] : [];
  });

  if (list) {
    for (const f of files) console.log(`${f.url}\t${f.path}`);
    return;
  }

  const perField = new Map<string, number>();
  for (const c of changes)
    perField.set(`${c.model}.${c.field}`, (perField.get(`${c.model}.${c.field}`) ?? 0) + 1);
  console.table(Object.fromEntries(perField));
  console.log(
    `${changes.length} values, ${files.length} files (${urls.length - files.length} foreign URLs stay)`,
  );

  const missing: string[] = [];
  for (let i = 0; i < files.length; i += 16) {
    const batch = files.slice(i, i + 16);
    const present = await Promise.all(batch.map((f) => onDisk(f.path)));
    batch.forEach((f, j) => {
      if (!present[j]) missing.push(f.path);
    });
  }
  console.log(`${missing.length} files not on the VPS yet`);
  for (const m of missing.slice(0, 20)) console.log("MISSING", m);

  if (!apply) return console.log("dry run — pass --apply to write");
  if (missing.length) throw new Error("pull the missing files first (deploy/vps/wb-media-pull)");

  const backup = `../internal/docs/catalog/cloudinary-to-media-backup-${Date.now()}.json`;
  writeFileSync(backup, JSON.stringify(changes, null, 1));
  console.log(`backup → ${backup}`);
  for (const c of changes) {
    const key = c.model[0].toLowerCase() + c.model.slice(1);
    // biome-ignore lint/suspicious/noExplicitAny: see above
    await (prisma as any)[key].update({ where: { id: c.id }, data: { [c.field]: c.new } });
  }
  console.log(`rewrote ${changes.length} values`);
  // Cached pages and the product feed still carry the old URLs until expired
  await refreshSite({ merchant: false });
}

main().finally(() => prisma.$disconnect());
