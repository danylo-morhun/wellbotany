// Product photos and other uploads live on the VPS disk and nginx serves them
// at <site>/media/<path>. They moved off Cloudinary on 2026-12-17: its free
// plan ran over its credits. A migrated file keeps its Cloudinary public id as
// its path, so `.../image/upload/v123/products/x.jpg` is `/media/products/x.jpg`.

export const MEDIA_ORIGIN = process.env.NEXT_PUBLIC_MEDIA_ORIGIN ?? "https://wellbotany.pl";

const CLOUDINARY_CLOUD = "mziv7pqu";
const CLOUDINARY_UPLOAD = new RegExp(
  `^https://res\\.cloudinary\\.com/${CLOUDINARY_CLOUD}/image/upload/(?:[a-z]{1,3}_[^/]+/)*(?:v\\d+/)?(.+)$`,
);

/** Public URL of a file in the media store. */
export function mediaUrl(path: string): string {
  return `${MEDIA_ORIGIN}/media/${path}`;
}

/**
 * Path inside the media store for one of our image URLs (the media store or a
 * Cloudinary upload of our cloud), or null for anything else.
 */
export function mediaPathOf(url: string): string | null {
  const prefix = `${MEDIA_ORIGIN}/media/`;
  const cloudinaryId = url.match(CLOUDINARY_UPLOAD)?.[1];
  const path = url.startsWith(prefix)
    ? url.slice(prefix.length)
    : cloudinaryId && plainPath(cloudinaryId);
  return path && isSafeMediaPath(path) ? path : null;
}

// A few Cloudinary ids hold spaces or Polish letters ("%C5%9AWIN%20BL.jpg");
// on disk they get plain ASCII names ("SWIN-BL.jpg"), so the path reads the
// same to nginx, Next and the shell.
function plainPath(id: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    return null;
  }
  return decoded
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .replace(/[^A-Za-z0-9._/-]+/g, "-");
}

/** The media URL that replaces a stored Cloudinary URL, or null if it is not one. */
export function migratedUrl(url: string): string | null {
  if (!CLOUDINARY_UPLOAD.test(url)) return null;
  const path = mediaPathOf(url);
  return path ? mediaUrl(path) : null;
}

/** Every Cloudinary URL inside a text (blog markdown), moved to the media store. */
export function migrateUrlsInText(text: string): string {
  return text.replace(
    /https:\/\/res\.cloudinary\.com\/[^\s"')\]]+/g,
    (url) => migratedUrl(url) ?? url,
  );
}

// Folders and file names: letters, digits, dot, dash, underscore. No "..", no
// leading dot, so a path never leaves the media directory or names a hidden file.
const SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

export function isSafeMediaPath(path: string): boolean {
  const segments = path.split("/");
  return (
    segments.length <= 6 &&
    segments.every((s) => SEGMENT.test(s) && !s.includes("..")) &&
    /\.(jpe?g|png|webp|avif|gif)$/i.test(path)
  );
}
