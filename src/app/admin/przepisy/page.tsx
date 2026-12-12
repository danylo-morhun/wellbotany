import { CookingPot } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/app/admin/components/ui";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Przepisy" };

// Recipes can also be written by scripts — always read fresh
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium" });

export default async function AdminRecipesPage() {
  const recipes = await prisma.recipe.findMany({
    orderBy: [{ isPublished: "asc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      slug: true,
      titlePl: true,
      isPublished: true,
      publishedAt: true,
      updatedAt: true,
      images: true,
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Przepisy"
        description="Przepisy na /przepisy. Tylko prawdziwe zdjęcia potraw, bez oświadczeń zdrowotnych."
        actions={
          <Link href="/admin/przepisy/nowy" className={buttonVariants({ size: "lg" })}>
            + Dodaj
          </Link>
        }
      />
      {recipes.length === 0 ? (
        <div className="rounded-2xl bg-card shadow-card">
          <EmptyState icon={CookingPot} title="Brak przepisów" />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
          {recipes.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <Link href={`/admin/przepisy/${r.id}`} className="font-medium hover:underline">
                  {r.titlePl}
                </Link>
                <p className="truncate text-xs text-muted-foreground">
                  /przepisy/{r.slug} · zmieniono {dateFormat.format(r.updatedAt)}
                  {r.images.length === 0 && " · brak zdjęcia"}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${r.isPublished ? "bg-secondary text-primary" : "bg-muted text-muted-foreground"}`}
              >
                {r.isPublished && r.publishedAt
                  ? `Opublikowany ${dateFormat.format(r.publishedAt)}`
                  : "Szkic"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
