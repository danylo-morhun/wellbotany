import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Panel } from "@/app/admin/components/ui";
import { StockTable } from "@/features/products/components/StockTable";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Magazyn" };

export default async function AdminMagazynPage() {
  const waiting = await waitingForStock();
  const variants = await prisma.productVariant.findMany({
    where: { isActive: true, trackStock: true },
    orderBy: [{ stock: "asc" }, { sku: "asc" }],
    select: {
      id: true,
      sku: true,
      stock: true,
      lowStockThreshold: true,
      optionValue: true,
      product: {
        select: {
          id: true,
          namePl: true,
          status: true,
          brand: { select: { name: true } },
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        },
      },
    },
  });

  const rows = variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    stock: v.stock,
    lowStockThreshold: v.lowStockThreshold,
    optionValue: v.optionValue,
    productId: v.product.id,
    productName: v.product.namePl,
    productActive: v.product.status === "ACTIVE",
    brand: v.product.brand?.name ?? null,
    image: v.product.images[0]?.url ?? null,
  }));

  return (
    <div>
      <PageHeader
        title="Magazyn"
        description="Stany wariantów ze śledzeniem magazynu. Zmień liczby i zapisz wszystkie naraz."
      />
      {waiting.length > 0 && (
        <Panel title="Czekają na dostawę (powiadom o dostępności)" className="mb-6">
          <ul className="divide-y text-sm">
            {waiting.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-4 py-2">
                <Link href={`/admin/produkty/${w.productId}`} className="hover:underline">
                  {w.name}
                  {w.option && <span className="text-muted-foreground"> · {w.option}</span>}
                </Link>
                <span className="shrink-0 tabular-nums">
                  {w.count} {w.count === 1 ? "osoba" : "os."} · stan {w.stock}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <StockTable variants={rows} />
    </div>
  );
}

/** Variants people asked to be told about (confirmed alerts), most awaited first. */
async function waitingForStock() {
  const groups = await prisma.stockAlert.groupBy({
    by: ["variantId"],
    where: { confirmedAt: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { variantId: "desc" } },
    take: 20,
  });
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: groups.map((g) => g.variantId) } },
    select: {
      id: true,
      stock: true,
      optionValue: true,
      product: { select: { id: true, namePl: true } },
    },
  });
  const byId = new Map(variants.map((v) => [v.id, v]));
  return groups.flatMap((g) => {
    const v = byId.get(g.variantId);
    return v
      ? [
          {
            id: v.id,
            productId: v.product.id,
            name: v.product.namePl,
            option: v.optionValue,
            stock: v.stock,
            count: g._count._all,
          },
        ]
      : [];
  });
}
