import { motion } from "motion/react";
import { cx } from "~/components/ui";
import { CATALOG_INDEX, SLOTS } from "../catalog";
import { useBT } from "../i18n";
import { useBuilder, useBuilderStore } from "../store";
import { Thumb } from "./Thumb";

/** Outliner: every part on the bench, top of the board first, with show / hide toggles. */
export function Layers() {
  const store = useBuilderStore();
  const { t, tx } = useBT();
  const cfg = useBuilder((s) => s.current);
  const sel = useBuilder((s) => s.selection?.slot ?? null);
  const slots = [...SLOTS].reverse().filter((s) => cfg.parts[s]);

  return (
    <div className="flex flex-col gap-2">
      <h2 className="m-0 flex items-center justify-between text-sm font-semibold">
        {t("layers.title")}
        <span className="font-mono text-[11px] font-normal text-faint">{slots.length}</span>
      </h2>
      {slots.length === 0 && <p className="m-0 rounded-lg bg-raise px-3 py-3 text-[12.5px] text-muted">{t("layers.empty")}</p>}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {slots.map((slot) => {
          const p = cfg.parts[slot];
          if (!p) return null;
          const on = sel === slot;
          const name = tx(`slot.${slot}`);
          return (
            <motion.li key={slot} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
              <div className={cx("flex items-center gap-2 rounded-lg border px-1.5 py-1", on ? "border-lime bg-chip" : "border-transparent hover:bg-raise")}>
                <button type="button" onClick={() => store.select({ slot })} className="flex min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left">
                  <Thumb item={CATALOG_INDEX[p.id]} slot={slot} color={p.color} size={30} />
                  <span className="min-w-0 flex-1">
                    <span className={cx("block truncate text-[12.5px] font-medium", !p.visible && "text-faint line-through")}>{name}</span>
                    <span className="block truncate text-[11px] text-faint">{p.name}</span>
                  </span>
                  <span className={cx("shrink-0 rounded px-1.5 py-0.5 text-[10px]", p.installed ? "bg-lime/15 text-lime" : "bg-cyan/15 text-cyan")}>
                    {p.installed ? t("layers.installed") : t("layers.preview")}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={!p.visible}
                  aria-label={p.visible ? t("layers.hide", { name }) : t("layers.show", { name })}
                  title={p.visible ? t("layers.hide", { name }) : t("layers.show", { name })}
                  onClick={() => store.toggleVisible(slot)}
                  className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-md border-0 bg-transparent", p.visible ? "text-muted" : "text-faint")}
                >
                  {p.visible ? (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1" /></svg>
                  )}
                </button>
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
