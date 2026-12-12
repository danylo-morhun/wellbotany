import type { PickerOption } from "@/features/products/components/editor/Pickers";
import { prisma } from "@/lib/prisma";

/** Products an ingredient can link to (active and drafts, archived left out). */
export async function getIngredientProductOptions(): Promise<PickerOption[]> {
  const products = await prisma.product.findMany({
    where: { status: { not: "ARCHIVED" } },
    orderBy: { namePl: "asc" },
    select: { id: true, namePl: true },
  });
  return products.map((p) => ({ id: p.id, label: p.namePl }));
}
