import { PageHeader } from "@/app/admin/components/ui";
import { RecipeForm } from "@/features/recipes/components/RecipeForm";
import { getIngredientProductOptions } from "@/features/recipes/lib/admin";

export default async function AdminNewRecipePage() {
  const products = await getIngredientProductOptions();
  return (
    <div>
      <PageHeader back={{ href: "/admin/przepisy", label: "Przepisy" }} title="Nowy przepis" />
      <RecipeForm products={products} />
    </div>
  );
}
