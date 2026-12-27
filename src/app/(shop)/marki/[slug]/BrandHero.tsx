import Image from "next/image";
import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";

const pill =
  "rounded-full bg-card px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground";

type Props = {
  title: string;
  brand: {
    name: string;
    slug: string;
    description: string | null;
    logo: string | null;
    website: string | null;
  };
  lines: { slug: string; name: string }[];
  photos: { slug: string; name: string; url: string }[];
  categories: { slug: string; name: string; count: number }[];
};

/** Top of a brand page: who the brand is, what it is strong in, and what its products look like. */
export function BrandHero({ title, brand, lines, photos, categories }: Props) {
  return (
    <section className="mt-6 grid gap-6 rounded-3xl bg-secondary p-5 md:p-8 lg:grid-cols-2 lg:items-center lg:gap-10">
      <div>
        {brand.logo && (
          // Always white: most logos are dark ink and would vanish in the dark theme
          <span className="mb-4 inline-flex max-w-full rounded-2xl bg-white p-3">
            <Image
              src={brand.logo}
              alt={`Logo ${brand.name}`}
              width={384}
              height={96}
              className="h-10 w-auto max-w-full object-contain"
            />
          </span>
        )}
        <PageTitle>{title}</PageTitle>
        {brand.description && (
          <p className="mt-3 max-w-prose text-secondary-foreground">{brand.description}</p>
        )}
        {lines.length > 0 && (
          <nav aria-label={`Linie marki ${brand.name}`} className="mt-5 flex flex-wrap gap-2">
            {lines.map((l) => (
              <Link key={l.slug} href={`/marki/${l.slug}`} className={pill}>
                {l.name}
              </Link>
            ))}
          </nav>
        )}
        {categories.length > 0 && (
          <nav aria-label={`Kategorie marki ${brand.name}`} className="mt-5 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Link
                key={c.slug}
                href={`/marki/${brand.slug}?kategoria=${c.slug}`}
                rel="nofollow"
                className={pill}
              >
                {c.name} <span className="tabular-nums opacity-70">{c.count}</span>
              </Link>
            ))}
          </nav>
        )}
        {brand.website && (
          <a
            href={brand.website}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-block text-sm font-medium text-primary-ink underline underline-offset-4"
          >
            Strona producenta
          </a>
        )}
      </div>
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 md:gap-4">
          {photos.map((p, i) => (
            <li key={p.slug}>
              <Link
                href={`/produkt/${p.slug}`}
                className="relative block aspect-square overflow-hidden rounded-2xl bg-card"
              >
                <Image
                  src={p.url}
                  alt={p.name}
                  fill
                  priority={i === 0}
                  loading={i === 0 ? undefined : "eager"}
                  sizes="(max-width: 1024px) 30vw, 200px"
                  className="object-contain"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
