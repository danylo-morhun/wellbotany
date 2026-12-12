import { notFound } from "next/navigation";
import { PageHeader } from "@/app/admin/components/ui";
import { RecipeForm } from "@/features/recipes/components/RecipeForm";
import { getIngredientProductOptions } from "@/features/recipes/lib/admin";
import { prisma } from "@/lib/prisma";

export default async function AdminEditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [recipe, products] = await Promise.all([
    prisma.recipe.findUnique({
      where: { id },
      include: { ingredients: { orderBy: { position: "asc" } } },
    }),
    getIngredientProductOptions(),
  ]);
  if (!recipe) notFound();

  return (
    <div>
      <PageHeader back={{ href: "/admin/przepisy", label: "Przepisy" }} title={recipe.titlePl} />
      <RecipeForm key={recipe.updatedAt.toISOString()} recipe={recipe} products={products} />
    </div>
  );
}
