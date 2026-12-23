import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cx } from "~/components/ui";
import { CATEGORIES, itemsIn } from "../catalog";
import { checkItem, isHiddenAccessory } from "../compat";
import { useBT } from "../i18n";
import { getLayout, keyCount } from "../layout";
import { useBuilder, useBuilderStore } from "../store";
import type { CatalogItem, Category, KeyboardConfiguration, SpecValue } from "../types";
import { Thumb } from "./Thumb";

const CAT_ICON: Record<Category, string> = {
  cases: "M3 15h18l-2 4H5Zm1-6h16v6H4Z",
  pcbs: "M4 5h16v14H4Zm3 3h2v2H7Zm4 0h2v2h-2Zm4 0h2v2h-2ZM7 13h10",
  plates: "M3 6h18v12H3Zm3 3h3v3H6Zm5 0h3v3h-3Zm5 0h2v3h-2Z",
  switches: "M8 4h8v5H8Zm-3 5h14l-2 7H7Zm4 7h6v4H9Z",
  stabs: "M4 8h4v8H4Zm12 0h4v8h-4ZM6 18h12",
  foams: "M3 9h18v6H3Zm3 3h.01M10 11h.01M14 13h.01M18 11h.01",
  keycaps: "M5 19 7 5h10l2 14Zm4-10h6",
  knobs: "M12 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm0 2v4M6 20h12",
  cables: "M4 18c4 0 4-6 8-6s4-6 8-6M18 4h4v4",
};

/** Left sidebar in assemble mode: categories, search, and part cards with compatibility state. */
export function Library() {
  const store = useBuilderStore();
  const { t } = useBT();
  const category = useBuilder((s) => s.category);
  const search = useBuilder((s) => s.search);
  const cfg = useBuilder((s) => s.current);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = q
      ? CATEGORIES.flatMap((c) => itemsIn(c.id))
      : itemsIn(category);
    return base.filter((i) => !isHiddenAccessory(cfg, i)).filter((i) => !q || `${i.name} ${i.slot} ${Object.values(i.specs).join(" ")}`.toLowerCase().includes(q));
  }, [category, search, cfg]);
  const knobHidden = category === "knobs" && itemsIn("knobs").some((i) => isHiddenAccessory(cfg, i));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-sm font-semibold">{t("lib.title")}</h2>
      </div>
      <div role="tablist" aria-label={t("lib.title")} className="grid grid-cols-3 gap-1">
        {CATEGORIES.map((c) => {
          const on = c.id === category && !search;
          const filled = c.slots.some((s) => cfg.parts[s]?.installed);
          return (
            <button
              key={c.id}
              role="tab"
              aria-selected={on}
              type="button"
              onClick={() => { store.setSearch(""); store.setCategory(c.id); }}
              className={cx(
                "relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-lg border px-1 text-[11px] leading-tight transition-colors",
                on ? "border-lime bg-chip text-fg" : "border-edge bg-raise text-muted",
              )}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={CAT_ICON[c.id]} /></svg>
              <span className="max-w-full truncate">{t(`cat.${c.id}`)}</span>
              {filled && <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <label className="relative block">
        <span className="sr-only">{t("lib.search")}</span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search"
          value={search}
          placeholder={t("lib.search")}
          onChange={(e) => store.setSearch(e.target.value)}
          className="h-10 w-full rounded-lg border border-edge bg-raise pr-3 pl-9 text-[13px] outline-none focus:border-lime"
        />
      </label>
      {knobHidden && <p className="m-0 rounded-lg bg-raise px-3 py-2 text-xs text-muted">{t("lib.knobHidden")}</p>}
      <div className="thin-scrollbar -mr-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-2">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((it) => (
            <motion.div key={it.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.18 }}>
              <PartCard item={it} cfg={cfg} />
            </motion.div>
          ))}
        </AnimatePresence>
        {items.length === 0 && <p className="m-0 py-6 text-center text-[13px] text-muted">{t("lib.empty", { q: search })}</p>}
      </div>
    </div>
  );
}

function specText(v: SpecValue, yes: string, no: string): string {
  return typeof v === "boolean" ? (v ? yes : no) : String(v);
}

function PartCard({ item, cfg }: { item: CatalogItem; cfg: KeyboardConfiguration }) {
  const store = useBuilderStore();
  const { t, tx, money } = useBT();
  const [why, setWhy] = useState(false);
  const current = cfg.parts[item.slot];
  const mine = current?.id === item.id;
  const installed = mine && current?.installed;
  const previewing = mine && !current?.installed;
  /** The slot already holds another installed part: this one can only be swapped in. */
  const swap = !!current?.installed && !mine;
  const without = { ...cfg, parts: { ...cfg.parts, [item.slot]: undefined } };
  const compat = checkItem(without, item);
  const selected = useBuilder((s) => s.selection?.slot === item.slot && mine);
  const perSwitch = item.slot === "switch";
  const n = keyCount(cfg.layout);
  const specs = Object.entries(item.specs).slice(0, 3);

  return (
    <div
      className={cx(
        "rounded-[12px] border bg-raise/60 p-2.5 transition-colors",
        selected ? "border-lime" : installed ? "border-lime/40" : "border-edge",
        !compat.ok && "opacity-80",
      )}
    >
      <button
        type="button"
        onClick={() => (mine ? store.select({ slot: item.slot }) : !compat.ok ? setWhy((w) => !w) : swap ? undefined : store.preview(item.id))}
        className="flex w-full items-start gap-3 border-0 bg-transparent p-0 text-left"
      >
        <Thumb item={item} slot={item.slot} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] leading-tight font-semibold">{item.name}</span>
            <span className="shrink-0 font-mono text-[12px] text-lime">{money(item.price)}</span>
          </div>
          <p className="m-0 mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted">{tx(`part.${item.id}`)}</p>
          {perSwitch && <p className="m-0 mt-0.5 text-[11px] text-faint">{t("lib.perSwitch")} · {t("lib.forBoard", { price: money(item.price * n), n })}</p>}
        </div>
      </button>
      <div className="mt-2 flex flex-wrap gap-1">
        {specs.map(([k, v]) => (
          <span key={k} className="rounded-md bg-ink/60 px-1.5 py-0.5 text-[10.5px] text-muted">
            <span className="text-faint">{tx(`spec.${k}`)}:</span> {specText(v, t("common.yes"), t("common.no"))}
          </span>
        ))}
        {item.slot !== "case" && item.layouts.length < 5 && (
          <span className="rounded-md bg-ink/60 px-1.5 py-0.5 text-[10.5px] text-faint">{t("lib.fits", { list: item.layouts.map((l) => getLayout(l).name).join(", ") })}</span>
        )}
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        {installed ? (
          <span className="flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-lime/15 text-[12px] font-medium text-lime">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
            {t("lib.installed")}
          </span>
        ) : compat.ok ? (
          <>
            {!previewing && !swap && (
              <button type="button" onClick={() => store.preview(item.id)} className="min-h-8 flex-1 rounded-lg border border-edge bg-transparent text-[12px]">{t("lib.preview")}</button>
            )}
            <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={() => store.install(item.id)} className="min-h-8 flex-1 rounded-lg border-0 bg-lime text-[12px] font-semibold text-[#14200a]">
              {t("lib.install")}
            </motion.button>
          </>
        ) : (
          <button type="button" onClick={() => setWhy((w) => !w)} aria-expanded={why} className="flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 text-[12px] text-red-300">
            {t("lib.incompatible")} · {t("lib.why")}
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {why && !compat.ok && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="m-0 mt-2 list-none overflow-hidden p-0">
            {compat.issues.map((i, n) => (
              <li key={n} className="flex gap-1.5 text-[11.5px] leading-snug text-red-300">
                <span aria-hidden="true">•</span>{tx(i.key, i.vars)}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      {previewing && <p className="m-0 mt-1.5 text-center text-[11px] text-lime">{t("lib.previewing")}</p>}
    </div>
  );
}
