// Puts an import image into the media store on the VPS (nginx serves it at
// wellbotany.pl/media/) over ssh, and returns its public URL. The name carries
// a content hash: a changed photo gets a new URL, a rerun finds its file there.
import { execFileSync } from "node:child_process";
import sharp from "sharp";
import { isSafeMediaPath, mediaUrl } from "../../src/lib/media/media-path";
import { contentHash } from "../../src/lib/media/store";
import { isUploadFormat } from "../../src/lib/media/upload-name";

const HOST = process.env.MEDIA_SSH_HOST ?? "wb-vps";
const REMOTE_DIR = "/srv/wellbotany/shared/media";
const EXT: Record<string, string> = { jpeg: "jpg" };

/** "products/norsa" + "590123" + bytes -> "products/norsa/590123-3f9a0c1b.jpg" */
export async function importMediaPath(
  folder: string,
  name: string,
  bytes: Buffer,
): Promise<string> {
  const meta = await sharp(bytes).metadata();
  // sharp reports AVIF as heif with av1 compression
  const format = meta.format === "heif" && meta.compression === "av1" ? "avif" : meta.format;
  if (!isUploadFormat(format)) throw new Error(`${name}: unsupported image format ${format}`);
  const path = `${folder}/${name}-${contentHash(bytes).slice(0, 8)}.${EXT[format] ?? format}`;
  if (!isSafeMediaPath(path)) throw new Error(`unsafe media path ${path}`);
  return path;
}

export async function uploadMedia(folder: string, name: string, bytes: Buffer): Promise<string> {
  const path = await importMediaPath(folder, name, bytes);
  // isSafeMediaPath allows only [A-Za-z0-9._/-], so the path is safe in the shell
  const target = `${REMOTE_DIR}/${path}`;
  execFileSync(
    "ssh",
    [
      HOST,
      `mkdir -p "$(dirname ${target})" && cat > ${target}.tmp && chmod 644 ${target}.tmp && mv ${target}.tmp ${target}`,
    ],
    { input: bytes },
  );
  return mediaUrl(path);
}
