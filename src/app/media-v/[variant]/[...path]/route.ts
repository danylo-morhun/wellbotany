import { isSafeMediaPath } from "@/lib/media/media-path";
import { readMedia, renderVariant } from "@/lib/media/store";
import { isVariant } from "@/lib/media/variants";

// JPEG renditions of media images for crawlers and feeds (lib/media/variants.ts).
// nginx caches every response, so each rendition is made once.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ variant: string; path: string[] }> },
) {
  const { variant, path: segments } = await params;
  const path = segments.join("/");
  if (!isVariant(variant) || !isSafeMediaPath(path)) return notFound();

  const source = await readMedia(path);
  if (!source) return notFound();

  const jpeg = await renderVariant(source, variant);
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const notFound = () => new Response("Not found", { status: 404 });
