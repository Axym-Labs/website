import type { KeyboardEvent } from "react";

export interface ToggleOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  label: string;
  options: ToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Small segmented control (a radio group) for the leaderboard's global switches. */
export default function Toggle<T extends string>({ label, options, value, onChange }: Props<T>) {
  const active = Math.max(0, options.findIndex((o) => o.value === value));
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (active + step + options.length) % options.length;
    onChange(options[next].value);
    (event.currentTarget.querySelectorAll("button")[next] as HTMLButtonElement | undefined)?.focus();
  };
  return (
    <div className="flex items-center gap-2">
      <span className="text-[0.75rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
      <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="inline-flex rounded-full border border-border bg-white p-0.5">
        {options.map((o, i) => {
          const checked = i === active;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(o.value)}
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[0.8rem] font-medium leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                checked ? "bg-primary text-primary-foreground" : "text-foreground/70 hover:text-foreground"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
