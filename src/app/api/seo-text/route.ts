// Search texts for the daily SEO job (wb-tasks): GET reads them, POST changes one field.
// Own secret, so the job gets this and no other access. The caller must send the current
// text as `before`: it always holds a copy to restore, and never overwrites an admin's edit.
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { POSTS_TAG } from "@/features/blog/lib/queries";
import { seoTextEdit, seoTextTarget } from "@/features/seo-text/schema";
import { prisma } from "@/lib/prisma";
import { safeCompare } from "@/lib/timing-safe-equal";

export const dynamic = "force-dynamic";

const TAG = { product: "products", post: POSTS_TAG, brand: "brands" };

function isAuthorized(req: Request): boolean {
  const secret = process.env.SEO_TEXT_SECRET;
  return !!secret && safeCompare(req.headers.get("authorization") ?? "", `Bearer ${secret}`);
}

const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function GET(req: Request) {
  if (!isAuthorized(req)) return fail(401, "Unauthorized");
  const q = seoTextTarget.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!q.success) return fail(400, q.error.message);
  const { type, slug } = q.data;
  const meta = { where: { slug }, select: { metaTitlePl: true, metaDescPl: true } };
  const texts =
    type === "product"
      ? await prisma.product.findUnique(meta)
      : type === "post"
        ? await prisma.post.findUnique(meta)
        : await prisma.brand.findUnique({ where: { slug }, select: { description: true } });
  return texts ? NextResponse.json({ ok: true, texts }) : fail(404, "Not found");
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) return fail(401, "Unauthorized");
  const body = seoTextEdit.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, body.error.message);
  const { type, slug, field, before, after } = body.data;
  const edit = { where: { slug, [field]: before }, data: { [field]: after } };
  const { count } =
    type === "product"
      ? await prisma.product.updateMany(edit)
      : type === "post"
        ? await prisma.post.updateMany(edit)
        : await prisma.brand.updateMany(edit);
  if (!count) return fail(409, "Not found, or the text has changed: read it again");
  revalidateTag(TAG[type], { expire: 0 });
  return NextResponse.json({ ok: true });
}
