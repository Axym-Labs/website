import type { ReactNode } from "react";

export interface HoverState {
  x: number;
  y: number;
  content: ReactNode;
}

/** Hover card positioned inside the chart area. */
export function ChartTooltip({ hover, width }: { hover: HoverState | null; width: number }) {
  if (!hover) return null;
  const left = Math.min(Math.max(hover.x, 8), width - 8);
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 w-max max-w-[15rem] -translate-x-1/2 -translate-y-full rounded-md border border-border bg-white px-2.5 py-1.5 text-[0.75rem] leading-snug text-foreground shadow-md"
      style={{ left, top: hover.y - 8 }}
    >
      {hover.content}
    </div>
  );
}

interface CardProps {
  title: string;
  note?: string;
  /** No frame: for the charts that have a row of their own. */
  plain?: boolean;
  children: ReactNode;
}

/** A chart card: title, optional one-line note, the chart. */
export function ChartCard({ title, note, plain, children }: CardProps) {
  return (
    <section className={`flex min-w-0 flex-col ${plain ? "" : "rounded-xl border border-border bg-white p-4 sm:p-6"}`}>
      <header className="min-w-0">
        <h3 className="flex items-center gap-2 font-serif text-[1.25rem] leading-tight text-foreground">
          <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-foreground" />
          {title}
        </h3>
        {note ? <p className="mt-1 text-[0.9rem] leading-snug text-muted-foreground">{note}</p> : null}
      </header>
      <div className="mt-5 min-w-0">{children}</div>
    </section>
  );
}
