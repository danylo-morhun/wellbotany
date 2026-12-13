"use client";

import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { SeeAllLink } from "@/components/SectionHeading";
import { cn } from "@/lib/utils";

export type HomeTab = {
  id: string;
  label: string;
  /** Server-rendered. Only the active panel goes into the HTML; the rest wait in
   * the RSC payload, so switching stays instant without tripling the page.
   * Left out when `loadPanel` fetches it on first use instead. */
  panel?: ReactNode;
  link?: { href: string; label: string };
};

type Props = {
  tabs: HomeTab[];
  /** Accessible name of the tab list */
  label: string;
  /** Server action that renders a tab's panel left out of the page */
  loadPanel?: (id: string) => Promise<ReactNode>;
};

/** Pill tabs over server-rendered panels (WAI-ARIA tabs: arrows, Home/End, roving tabindex). */
export function HomeTabs({ tabs, label, loadPanel }: Props) {
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState<Record<string, ReactNode>>({});
  // Last panel shown: stays (dimmed) while the next one loads, so the page doesn't jump
  const [lastShown, setLastShown] = useState<ReactNode>(tabs[0]?.panel ?? null);
  const pending = useRef(new Set<string>());

  const panelOf = (i: number) => tabs[i]?.panel ?? loaded[tabs[i]?.id ?? ""];

  // Starts on hover/focus too, so the panel is usually there by the click
  const prefetch = (i: number) => {
    const tab = tabs[i];
    if (!tab || !loadPanel || panelOf(i) !== undefined || pending.current.has(tab.id)) return;
    pending.current.add(tab.id);
    loadPanel(tab.id)
      .then((node) => setLoaded((prev) => ({ ...prev, [tab.id]: node })))
      .catch(() => pending.current.delete(tab.id));
  };

  const select = (i: number) => {
    const current = panelOf(active);
    if (current !== undefined) setLastShown(current);
    setActive(i);
    prefetch(i);
  };
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const link = tabs[active]?.link;

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight"
        ? active === last
          ? 0
          : active + 1
        : e.key === "ArrowLeft"
          ? active === 0
            ? last
            : active - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    select(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        {/* Scrolls sideways on phones instead of wrapping into a second row */}
        <div
          role="tablist"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab, i) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${i}`}
              aria-selected={i === active}
              aria-controls={i === active ? `${baseId}-panel-${i}` : undefined}
              tabIndex={i === active ? 0 : -1}
              onClick={() => select(i)}
              onPointerEnter={() => prefetch(i)}
              onFocus={() => prefetch(i)}
              className={cn(
                "h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none",
                i === active
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:bg-primary/15",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {link && (
          <span className="max-sm:hidden">
            <SeeAllLink href={link.href} label={link.label} />
          </span>
        )}
      </div>
      {tabs[active] && (
        <div
          key={tabs[active].id}
          role="tabpanel"
          id={`${baseId}-panel-${active}`}
          aria-labelledby={`${baseId}-tab-${active}`}
          aria-busy={panelOf(active) === undefined}
          className={panelOf(active) === undefined ? "opacity-50" : undefined}
        >
          {panelOf(active) ?? lastShown}
        </div>
      )}
      {link && (
        <div className="flex justify-end sm:hidden">
          <SeeAllLink href={link.href} label={link.label} />
        </div>
      )}
    </div>
  );
}
