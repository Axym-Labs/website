import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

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
  note: string;
  definition?: string;
  accent?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** A chart card: title, one-line note, optional definition behind an info icon, the chart. */
export function ChartCard({ title, note, definition, accent = "#18161F", actions, children }: CardProps) {
  return (
    <section className="flex min-w-0 flex-col rounded-xl border border-border bg-white p-4 sm:p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-serif text-[1.2rem] leading-tight text-foreground">
            <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: accent }} />
            {title}
            {definition ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" aria-label={`Definition of ${title}`} className="text-muted-foreground hover:text-foreground">
                    <Info className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-[18rem] text-[0.78rem] leading-snug">{definition}</TooltipContent>
              </Tooltip>
            ) : null}
          </h3>
          <p className="mt-1 text-[0.78rem] leading-snug text-muted-foreground">{note}</p>
        </div>
        {actions}
      </header>
      <div className="mt-3 min-w-0">{children}</div>
    </section>
  );
}
