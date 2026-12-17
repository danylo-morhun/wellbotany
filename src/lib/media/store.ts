import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import sharp, { type Sharp } from "sharp";
import { mediaUrl } from "./media-path";
import type { Step, Variant } from "./variants";
import { variantSteps } from "./variants";

// Disk side of the media store. MEDIA_DIR is /srv/wellbotany/shared/media on
// the VPS; unset (dev) = uploads are off and sources come over HTTPS.
const MEDIA_DIR = process.env.MEDIA_DIR;

export const mediaStoreEnabled = () => !!MEDIA_DIR;

/** A media file's bytes: from disk, else from the public URL (dev, or a file not pulled yet). */
export async function readMedia(path: string): Promise<Buffer | null> {
  if (MEDIA_DIR) {
    try {
      return await readFile(join(MEDIA_DIR, path));
    } catch {}
  }
  const res = await fetch(mediaUrl(path), { headers: { Accept: "*/*" } });
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

/** Writes a file into the store (atomically) and returns its public URL. */
export async function writeMedia(path: string, bytes: Buffer): Promise<string> {
  if (!MEDIA_DIR) throw new Error("MEDIA_DIR is not set");
  const target = join(MEDIA_DIR, path);
  await mkdir(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  await writeFile(tmp, bytes);
  await rename(tmp, target);
  return mediaUrl(path);
}

export const contentHash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

/** JPEG rendition of a source image (see variants.ts). */
export async function renderVariant(source: Buffer, variant: Variant): Promise<Buffer> {
  // rotate() applies EXIF orientation before any crop
  const oriented = await sharp(source).rotate().toBuffer({ resolveWithObject: true });
  let image = sharp(oriented.data);
  for (const step of variantSteps(variant, oriented.info.width, oriented.info.height))
    image = sharp(await applyStep(image, step).toBuffer());
  return image.flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

function applyStep(image: Sharp, step: Step): Sharp {
  switch (step.op) {
    case "crop":
      return image.extract({ left: 0, top: step.top, width: step.width, height: step.height });
    case "pad":
      return image.resize(step.size, step.size, { fit: "contain", background: "#ffffff" });
    case "limit":
      return image.resize({ width: step.width, withoutEnlargement: true });
    case "fill":
      return image.resize(step.width, step.height, {
        fit: "cover",
        position: sharp.strategy.attention,
      });
  }
}
