import { PAGE_EDGE } from "@/components/PageContainer";
import { cn } from "@/lib/utils";

type Props = {
  children: React.ReactNode;
  /** Mint (bg-secondary) bands alternate with plain ones for page rhythm (DESIGN.md §5) */
  tone?: "plain" | "mint";
  className?: string;
};

/**
 * Full-bleed homepage band; the content sits in the page container.
 * One section gap (docs/ui-rules.md rule 1): a plain band pads half the gap on each side, so two
 * plain bands in a row are one gap apart (32 px, 56 px from md); a mint band pads the full gap.
 */
export function HomeBand({ children, tone = "plain", className }: Props) {
  return (
    // A section that renders nothing (no posts, no brands…) takes its band's padding with it
    <div className={cn("[&:not(:has(section))]:hidden", tone === "mint" && "bg-secondary")}>
      <div className={cn(PAGE_EDGE, tone === "mint" ? "py-8 md:py-14" : "py-4 md:py-7", className)}>
        {children}
      </div>
    </div>
  );
}
