import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ACCENT } from "~/keyverse/config";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** A toggle in a grid of options: matcha border when on. */
export function Option({ on, onClick, children, className, left }: { on: boolean; onClick: () => void; children: ReactNode; className?: string; left?: boolean }) {
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className={cx(
        "min-h-10 rounded-lg border px-3 transition-colors duration-150",
        left ? "text-left" : "text-center",
        on ? "border-lime bg-chip text-fg" : "border-edge bg-raise text-muted",
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

/** A segmented control whose highlight slides between choices. */
export function Segmented<T extends string>({ id, value, options, onChange, label, size = "md" }: {
  id: string; value: T; options: [T, string][]; onChange: (v: T) => void; label: string; size?: "sm" | "md";
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-1 rounded-[10px] bg-raise p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(v)}
            className={cx("relative rounded-[7px] border-0 bg-transparent", size === "sm" ? "min-h-9 text-[13px]" : "min-h-9", on ? "text-fg" : "text-muted")}
          >
            {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[7px] bg-chip" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">{text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Slider({ label, value, text, min, max, step = 0.05, onChange }: {
  label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (v: number) => void;
}) {
  return (
    <label className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[13px]">
      <span>{label}</span>
      <span className="font-mono text-muted">{text}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="col-span-full m-0 h-6 w-full"
        style={{ accentColor: ACCENT }}
      />
    </label>
  );
}

export function ColorField({ value, onChange, children, className }: { value: string; onChange: (v: string) => void; children: ReactNode; className?: string }) {
  return (
    <label className={cx("flex min-h-10 flex-1 items-center gap-2.5 rounded-lg bg-raise px-2.5 text-[13px]", className)}>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-[26px] w-7" />
      {children}
    </label>
  );
}

export function PanelTitle({ children }: { children: ReactNode }) {
  return <h1 className="m-0 text-[30px] leading-[1.05] font-extrabold tracking-[-0.03em]">{children}</h1>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="m-0 text-sm font-semibold">{children}</h2>;
}

export function GhostButton({ onClick, children, className, disabled }: { onClick: () => void; children: ReactNode; className?: string; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={cx("min-h-10 rounded-lg border-0 bg-edge px-3 disabled:opacity-50", className)}
    >
      {children}
    </motion.button>
  );
}

export function OutlineButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <motion.button type="button" onClick={onClick} whileTap={{ scale: 0.97 }} className="min-h-11 rounded-lg border border-chip bg-transparent">
      {children}
    </motion.button>
  );
}

/** Small swatch grid used by the brush and the key popover. */
export function Swatches({ list, current, onPick, size = 28 }: { list: [string, string][]; current?: string; onPick: (hex: string) => void; size?: number }) {
  return (
    <div className="grid grid-cols-8 gap-[5px]">
      {list.map(([hex, name]) => {
        const on = current?.toLowerCase() === hex.toLowerCase();
        return (
          <motion.button
            key={hex}
            type="button"
            aria-label={name}
            title={name}
            onClick={() => onPick(hex)}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.9 }}
            className="rounded-md p-0"
            style={{ height: size, background: hex, border: `2px solid ${on ? "#F5F7FA" : "rgba(255,255,255,.18)"}` }}
          />
        );
      })}
    </div>
  );
}
