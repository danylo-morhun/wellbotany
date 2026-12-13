import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The shop's one page edge (docs/ui-rules.md rule 14): header, footer and every page share it. */
export const PAGE_EDGE = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

const WIDTHS = {
  prose: "max-w-prose",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
} as const;

type Props = {
  children: ReactNode;
  className?: string;
  /** A narrower reading column. It starts on the page edge; it is not centred on its own. */
  width?: keyof typeof WIDTHS;
};

export function PageContainer({ children, className, width }: Props) {
  return (
    <div className={cn(PAGE_EDGE, className)}>
      {width ? <div className={WIDTHS[width]}>{children}</div> : children}
    </div>
  );
}
