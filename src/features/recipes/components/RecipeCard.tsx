import { Clock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { RECIPE_TAGS, type RecipeTag } from "../schema";

type Props = {
  recipe: {
    slug: string;
    titlePl: string;
    excerptPl: string;
    images: string[];
    tags: string[];
    prepMinutes: number | null;
    cookMinutes: number | null;
  };
  headingLevel?: 2 | 3;
};

export function totalMinutes(r: { prepMinutes: number | null; cookMinutes: number | null }) {
  const total = (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0);
  return total > 0 ? total : null;
}

export function RecipeCard({ recipe, headingLevel = 2 }: Props) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const minutes = totalMinutes(recipe);
  const tags = recipe.tags.filter((t): t is RecipeTag => t in RECIPE_TAGS);
  return (
    <Link
      href={`/przepisy/${recipe.slug}`}
      className="flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-card transition-shadow hover:shadow-card-hover"
    >
      {recipe.images[0] && (
        <div className="relative aspect-[4/3]">
          <Image
            src={recipe.images[0]}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 360px"
            className="object-cover"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <Heading className="text-lg font-semibold text-foreground">{recipe.titlePl}</Heading>
        <p className="mt-2 flex-1 text-sm text-muted-foreground">{recipe.excerptPl}</p>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {minutes && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {minutes} min
            </span>
          )}
          {tags.map((t) => (
            <span key={t}>{RECIPE_TAGS[t]}</span>
          ))}
        </p>
      </div>
    </Link>
  );
}
