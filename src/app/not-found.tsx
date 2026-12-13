import { Search } from "lucide-react";
import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { ctaClass } from "@/components/ui/cta";

// Renders inside the shop layout's <main> (see (shop)/[...missing]); keep it small:
// Next ships this tree in the payload of every page.
export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-4 py-16 text-center">
      <p aria-hidden className="text-7xl font-extrabold tracking-tight text-primary/20">
        404
      </p>
      <PageTitle className="mt-4">Nie znaleziono strony</PageTitle>
      <p className="mt-2 max-w-md text-muted-foreground">
        Strona, której szukasz, nie istnieje lub została przeniesiona.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={ctaClass({ size: "lg" })}>
          Strona główna
        </Link>
        <Link href="/katalog" className={ctaClass({ tone: "secondary", size: "lg" })}>
          <Search className="size-4" />
          Przeglądaj katalog
        </Link>
      </div>
    </div>
  );
}
