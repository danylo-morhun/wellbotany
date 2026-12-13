import Link from "next/link";
import { type BreadcrumbItem, buildBreadcrumbJsonLd, toJsonLdScript } from "@/lib/seo";

type Props = {
  items: BreadcrumbItem[];
};

/** BreadcrumbList only — for pages without a visible trail (info pages, gift sets). */
export function BreadcrumbJsonLd({ items }: Props) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: toJsonLdScript(buildBreadcrumbJsonLd(items)) }}
    />
  );
}

export function Breadcrumbs({ items }: Props) {
  return (
    <>
      <BreadcrumbJsonLd items={items} />
      <nav aria-label="Ścieżka nawigacji">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={item.href} className="flex items-center gap-1">
                {index > 0 && <span aria-hidden="true">/</span>}
                {isLast ? (
                  <span className="text-foreground" aria-current="page">
                    {item.name}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    // Home's payload preloads its own fonts and images: not while
                    // this page's LCP image is loading
                    prefetch={item.href === "/" ? false : undefined}
                    className="inline-flex min-h-6 items-center hover:text-foreground"
                  >
                    {item.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
