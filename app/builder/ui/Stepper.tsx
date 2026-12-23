import { AnimatePresence, motion } from "motion/react";
import { cx } from "~/components/ui";
import { CATALOG_INDEX } from "../catalog";
import { useBT } from "../i18n";
import { STEPS, isComplete, progress, stepDone } from "../steps";
import { totalPrice, useBuilder, useBuilderStore } from "../store";

/** Bottom panel of the viewport in assemble mode: the ten assembly steps. */
export function Stepper() {
  const store = useBuilderStore();
  const { t, tx, money } = useBT();
  const cfg = useBuilder((s) => s.current);
  const i = cfg.step;
  const step = STEPS[i];
  const done = stepDone(cfg, i);
  const pct = progress(cfg);
  const slot = step.slots[0];
  const part = slot ? cfg.parts[slot] : undefined;
  const chosen = step.slots.map((s) => cfg.parts[s]).filter((p) => !!p);
  const needsInstall = step.id === "pcbInstall" && part && !part.installed;
  const complete = isComplete(cfg);
  const missing = STEPS.filter((s, j) => !s.optional && s.need !== "none" && !stepDone(cfg, j)).map((s) => tx(`step.${s.id}.title`));

  return (
    <div className="absolute right-3 bottom-3 left-3 flex justify-center">
      <div className="w-full max-w-[760px] rounded-[14px] border border-edge bg-panel/90 p-3 shadow-2xl shadow-black/40 backdrop-blur">
        <div className="flex items-center gap-1" role="list" aria-label={t("step.progress")}>
          {STEPS.map((s, j) => {
            const d = stepDone(cfg, j);
            return (
              <button
                key={s.id}
                type="button"
                role="listitem"
                title={`${j + 1}. ${tx(`step.${s.id}.title`)}`}
                aria-label={`${j + 1}. ${tx(`step.${s.id}.title`)}`}
                aria-current={j === i ? "step" : undefined}
                onClick={() => store.goStep(j)}
                className="group flex h-6 flex-1 items-center border-0 bg-transparent p-0"
              >
                <span className={cx("h-1.5 w-full rounded-full transition-colors", j === i ? "bg-lime" : d ? "bg-lime/45" : "bg-edge group-hover:bg-chip")} />
              </button>
            );
          })}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] text-faint">
              <span className="tracking-wide uppercase">{t("step.label", { n: i + 1, total: STEPS.length })}</span>
              {step.optional && <span className="rounded bg-chip px-1.5 text-[10px] text-muted">{t("step.optional")}</span>}
              {done && step.need !== "none" && <span className="rounded bg-lime/15 px-1.5 text-[10px] text-lime">{t("step.done")}</span>}
              <span className="ml-auto font-mono">{Math.round(pct * 100)}%</span>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step.id} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.18 }}>
                <h3 className="m-0 mt-0.5 text-[15px] font-semibold">
                  {step.id === "complete" && complete ? t("complete.title") : tx(`step.${step.id}.title`)}
                </h3>
                <p className="m-0 text-[12.5px] leading-snug text-muted">
                  {step.id === "complete"
                    ? complete
                      ? t("complete.body", { n: Object.values(cfg.parts).filter((p) => p?.installed).length, price: money(totalPrice(cfg)) })
                      : t("complete.missing", { list: missing.join(", ") })
                    : tx(`step.${step.id}.desc`)}
                </p>
                {step.slots.length > 0 && (
                  <p className="m-0 mt-1 text-[12px] text-faint">
                    {chosen.length ? t("step.chosen", { name: chosen.map((p) => p.name).join(", ") }) : t("step.none")}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" disabled={i === 0} onClick={() => store.goStep(i - 1)} className="min-h-9 rounded-lg border border-edge bg-transparent px-3 text-[13px] disabled:opacity-40">
              {t("step.prev")}
            </button>
            {needsInstall && part ? (
              <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={() => store.install(part.id)} className="min-h-9 rounded-lg border-0 bg-lime px-3.5 text-[13px] font-semibold text-[#14200a]">
                {t("step.install", { name: CATALOG_INDEX[part.id]?.name ?? part.name })}
              </motion.button>
            ) : step.id === "complete" ? (
              <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={() => store.setMode("render")} className="min-h-9 rounded-lg border-0 bg-lime px-3.5 text-[13px] font-semibold text-[#14200a]">
                {t("complete.render")}
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => store.goStep(i + 1)}
                className={cx("min-h-9 rounded-lg border-0 px-3.5 text-[13px] font-semibold", done || step.optional ? "bg-lime text-[#14200a]" : "bg-edge text-fg")}
              >
                {t("step.next")}
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
