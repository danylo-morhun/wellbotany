import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { POSTS_TAG } from "@/features/blog/lib/queries";
import { SHIPPING_RATES_TAG } from "@/features/checkout/lib/shipping-rates";
import { GIFT_SETS_TAG } from "@/features/gift-sets/lib/homepage";
import { GLOSSARY_TAG } from "@/features/glossary/lib/queries";
import { HOME_BANNERS_TAG } from "@/features/home/lib/banners";
import { RECIPES_TAG } from "@/features/recipes/lib/queries";
import { SHOP_SETTINGS_TAG } from "@/features/settings/lib/shop-settings";
import { auth } from "@/lib/auth";
import { safeCompare } from "@/lib/timing-safe-equal";

// Every catalog cache tag — used after bulk DB changes made outside the admin
// (imports, content scripts), which don't revalidate on their own
const TAGS = [
  "products",
  "categories",
  "brands",
  "tags",
  "redirects",
  SHOP_SETTINGS_TAG,
  GLOSSARY_TAG,
  POSTS_TAG,
  RECIPES_TAG,
  HOME_BANNERS_TAG,
  SHIPPING_RATES_TAG,
  GIFT_SETS_TAG,
];

// An open endpoint would let anyone force every cached page to rebuild.
// Accepted: the cron secret, a dedicated REVALIDATE_SECRET (scripts), or a
// logged-in admin opening the URL in the browser.
async function isAuthorized(req: NextRequest): Promise<boolean> {
  const header = req.headers.get("authorization") ?? "";
  for (const secret of [process.env.CRON_SECRET, process.env.REVALIDATE_SECRET]) {
    if (secret && safeCompare(header, `Bearer ${secret}`)) return true;
  }
  const session = await auth();
  return session?.user?.role === "ADMIN";
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  // Expire right away — scripts call this after bulk edits and expect fresh pages
  for (const tag of TAGS) revalidateTag(tag, { expire: 0 });
  return NextResponse.json({ ok: true, revalidated: TAGS });
}
