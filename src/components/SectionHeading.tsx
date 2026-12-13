import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const BASE = "text-balance font-heading font-bold tracking-tight text-foreground";

/** Home page sections: 24 px, 30 px from md. */
export const sectionTitleClass = `${BASE} text-2xl md:text-3xl`;
/** Sections of other pages, one step under their PageTitle: 20 px, 24 px from md. */
export const pageSectionTitleClass = `${BASE} text-xl md:text-2xl`;

type Props = {
  id?: string;
  title: ReactNode;
  link?: { href: string; label: string };
  /** `home` on the home page, `page` everywhere else (docs/ui-rules.md rule 5). */
  size?: "home" | "page";
  className?: string;
};

/** A top-level section title: Onest H2 + one "see all" link style for every section. */
export function SectionHeading({ id, title, link, size = "home", className }: Props) {
  const titleClass = size === "home" ? sectionTitleClass : pageSectionTitleClass;
  if (!link) {
    return (
      <h2 id={id} className={cn(titleClass, className)}>
        {title}
      </h2>
    );
  }
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <h2 id={id} className={titleClass}>
        {title}
      </h2>
      {link && <SeeAllLink href={link.href} label={link.label} />}
    </div>
  );
}

export function SeeAllLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="group inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-primary-deep hover:underline"
    >
      {label}
      <ArrowRight
        className="size-4 transition-transform spring-snappy group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
        aria-hidden
      />
    </Link>
  );
}
