// Where an admin upload is stored. The name carries a content hash, so a URL
// never changes meaning and nginx may cache it forever.

export const UPLOAD_FOLDERS = [
  "products",
  "blog",
  "recipes",
  "banners",
  "gift-sets",
  "brands",
] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export function isUploadFolder(name: string): name is UploadFolder {
  return (UPLOAD_FOLDERS as readonly string[]).includes(name);
}

const EXTENSIONS = { jpeg: "jpg", png: "png", webp: "webp", avif: "avif", gif: "gif" } as const;
export type UploadFormat = keyof typeof EXTENSIONS;

export function isUploadFormat(format: string | undefined): format is UploadFormat {
  return !!format && format in EXTENSIONS;
}

/** "Zdjęcie Główne (1).JPG" + hash -> "uploads/products/zdjecie-glowne-1-3f9a0c1b.jpg" */
export function uploadPath(
  folder: UploadFolder,
  originalName: string,
  format: UploadFormat,
  hash: string,
): string {
  const base =
    originalName
      .replace(/\.[^.]*$/, "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ł/g, "l")
      .replace(/Ł/g, "L")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60)
      .replace(/-+$/, "") || "zdjecie";
  return `uploads/${folder}/${base}-${hash.slice(0, 8)}.${EXTENSIONS[format]}`;
}
