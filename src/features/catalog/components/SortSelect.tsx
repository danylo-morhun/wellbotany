"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { inputClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";

type Props = {
  basePath?: string;
};

export function SortSelect({ basePath = "/katalog" }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sort = searchParams.get("sortuj") ?? "recommended";

  const handleChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "recommended") {
      params.delete("sortuj");
    } else {
      params.set("sortuj", value);
    }
    params.delete("strona");
    router.push(`${basePath}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="flex shrink-0 items-center gap-2">
      <label htmlFor="sortuj" className="whitespace-nowrap text-sm text-muted-foreground">
        Sortuj:
      </label>
      <select
        id="sortuj"
        value={sort}
        onChange={(e) => handleChange(e.target.value)}
        className={cn(inputClass, "w-auto")}
      >
        <option value="recommended">Polecane</option>
        <option value="newest">Najnowsze</option>
        <option value="price_asc">Cena rosnąco</option>
        <option value="price_desc">Cena malejąco</option>
        <option value="name_asc">Nazwa A–Z</option>
        <option value="name_desc">Nazwa Z–A</option>
      </select>
    </div>
  );
}
