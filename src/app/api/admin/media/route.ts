import sharp from "sharp";
import { auth } from "@/lib/auth";
import { contentHash, mediaStoreEnabled, writeMedia } from "@/lib/media/store";
import { isUploadFolder, isUploadFormat, uploadPath } from "@/lib/media/upload-name";

// Admin image upload into the media store on the VPS (replaced Cloudinary's
// unsigned upload on 2026-12-17). nginx allows 20 MB bodies here.
const MAX_BYTES = 15_000_000;

export async function POST(req: Request) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return error(403, "Brak uprawnień");
  if (!mediaStoreEnabled()) return error(503, "Przesyłanie zdjęć jest wyłączone (brak MEDIA_DIR)");

  const form = await req.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "");
  if (!(file instanceof File) || !isUploadFolder(folder)) return error(400, "Złe żądanie");
  if (file.size > MAX_BYTES) return error(413, "Zdjęcie jest większe niż 15 MB");

  const bytes = Buffer.from(await file.arrayBuffer());
  const format = await sharp(bytes)
    .metadata()
    .then((m) => m.format as string | undefined)
    .catch(() => undefined);
  // HEIF covers iPhone HEIC too: browsers can't show it, so ask for JPEG
  if (!isUploadFormat(format)) return error(415, "Dozwolone formaty: JPG, PNG, WebP, AVIF, GIF");

  const url = await writeMedia(uploadPath(folder, file.name, format, contentHash(bytes)), bytes);
  return Response.json({ url });
}

const error = (status: number, message: string) => Response.json({ error: message }, { status });
