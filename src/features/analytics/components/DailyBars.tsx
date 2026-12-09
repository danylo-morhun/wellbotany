import { addDays } from "@/features/analytics/lib/period";

type Point = { date: string; value: number };

/**
 * One-series daily bar chart (inline SVG, no client JS). Every day of the
 * range gets a slot, missing days are zero. Hover: native tooltip per bar.
 */
export function DailyBars({
  points,
  from,
  to,
  unit,
  label,
}: {
  points: Point[];
  from: string;
  to: string;
  /** e.g. "kliknięć" — used in the tooltip and the summary */
  unit: string;
  /** Accessible name of the chart */
  label: string;
}) {
  const byDate = new Map(points.map((p) => [p.date, p.value]));
  const days: Point[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push({ date: d, value: byDate.get(d) ?? 0 });
  const max = Math.max(1, ...days.map((d) => d.value));
  const H = 64;
  const slot = 8;
  const bar = 6;
  const W = days.length * slot;
  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-16 w-full"
        role="img"
        aria-label={`${label}: najwięcej ${max} ${unit} dziennie`}
      >
        {days.map((d, i) => {
          const h = d.value === 0 ? 0 : Math.max(2, (d.value / max) * (H - 2));
          return (
            <g key={d.date}>
              <title>{`${d.date}: ${d.value} ${unit}`}</title>
              {/* Full-height hit target, bigger than the mark */}
              <rect x={i * slot} y={0} width={slot} height={H} fill="transparent" />
              <rect
                x={i * slot + (slot - bar) / 2}
                y={H - h}
                width={bar}
                height={h}
                rx={1.5}
                className="fill-primary"
              />
            </g>
          );
        })}
        <line x1={0} x2={W} y1={H - 0.5} y2={H - 0.5} className="stroke-border" strokeWidth={1} />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span>{from.slice(5).split("-").reverse().join(".")}</span>
        <span>{to.slice(5).split("-").reverse().join(".")}</span>
      </figcaption>
    </figure>
  );
}
