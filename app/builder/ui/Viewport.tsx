import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cx } from "~/components/ui";
import { useBT } from "../i18n";
import { VIEWS } from "../presets";
import { useBuilderScene } from "../scene/useBuilderScene";
import { useBuilder, useBuilderStore } from "../store";
import { Stepper } from "./Stepper";

/** The 3D workspace with its camera toolbar, exploded-view control, notices and the assembly stepper. */
export function Viewport() {
  const store = useBuilderStore();
  const host = useRef<HTMLDivElement>(null);
  useBuilderScene(host, store);
  const { t } = useBT();
  const ready = useBuilder((s) => s.ready);
  const noGL = useBuilder((s) => s.noGL);
  const mode = useBuilder((s) => s.mode);
  const paint = useBuilder((s) => s.paint.on && s.mode === "customize");

  return (
    <section aria-label={t("builder.title")} className="relative min-h-[420px] flex-1 overflow-hidden bg-ink">
      <div ref={host} className="absolute inset-0" />
      <AnimatePresence>
        {!ready && (
          <motion.div initial={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center p-8 text-center text-muted">
            {noGL ? <p className="m-0 max-w-md">{t("stage.noGL")}</p> : <p className="m-0 animate-pulse">{t("stage.loading")}</p>}
          </motion.div>
        )}
      </AnimatePresence>
      <ViewToolbar />
      <Notice />
      {paint && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 rounded-full bg-lime px-3 py-1 text-xs font-semibold text-[#14200a] shadow-lg">{t("stage.paintHint")}</div>
      )}
      {mode === "assemble" && <Stepper />}
      {mode !== "assemble" && (
        <p className="pointer-events-none absolute bottom-3 left-1/2 m-0 hidden -translate-x-1/2 text-center text-[11px] text-faint md:block">{t("stage.hint")}</p>
      )}
    </section>
  );
}

function ViewToolbar() {
  const store = useBuilderStore();
  const { t } = useBT();
  const view = useBuilder((s) => s.view);
  const exploded = useBuilder((s) => s.exploded);
  const amount = useBuilder((s) => s.explodeAmount);
  return (
    <div className="absolute top-3 right-3 left-3 flex flex-wrap items-start justify-between gap-2">
      <div role="group" aria-label={t("view.label")} className="flex gap-1 rounded-[10px] border border-edge bg-panel/85 p-1 backdrop-blur">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => store.setView(v)}
            className={cx("relative min-h-8 rounded-[7px] border-0 bg-transparent px-2.5 text-[12px]", view === v ? "text-fg" : "text-muted")}
          >
            {view === v && <motion.span layoutId="builder-view" className="absolute inset-0 rounded-[7px] bg-chip" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">{t(`view.${v}` as const)}</span>
          </button>
        ))}
        <span className="mx-0.5 w-px self-stretch bg-edge" aria-hidden="true" />
        <button type="button" onClick={() => store.setView("threeQuarter")} title={t("view.reset")} aria-label={t("view.reset")} className="grid min-h-8 w-8 place-items-center rounded-[7px] border-0 bg-transparent text-muted">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /></svg>
        </button>
      </div>
      <div className="flex items-center gap-2 rounded-[10px] border border-edge bg-panel/85 p-1 pr-3 backdrop-blur">
        <button
          type="button"
          aria-pressed={exploded}
          onClick={() => store.setExploded(!exploded)}
          className={cx("flex min-h-8 items-center gap-1.5 rounded-[7px] border-0 px-2.5 text-[12px] font-medium", exploded ? "bg-lime text-[#14200a]" : "bg-transparent text-muted")}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 17h16M4 12h16M4 7h16" /><path d="M12 2v3M12 19v3" /></svg>
          {t("explode.toggle")}
        </button>
        <label className="flex items-center gap-2 text-[11px] text-muted">
          <span className="sr-only sm:not-sr-only">{t("explode.amount")}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={exploded ? amount : 0}
            onChange={(e) => store.setExplodeAmount(Number(e.target.value))}
            className="h-5 w-24"
            style={{ accentColor: "#A3E635" }}
          />
        </label>
      </div>
    </div>
  );
}

function Notice() {
  const store = useBuilderStore();
  const { t, tx } = useBT();
  const notice = useBuilder((s) => s.notice);
  return (
    <div className="pointer-events-none absolute top-16 left-1/2 z-20 w-[min(440px,calc(100%-24px))] -translate-x-1/2" aria-live="polite">
      <AnimatePresence>
        {notice && (
          <motion.div
            key={notice.id}
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={cx(
              "pointer-events-auto flex items-start gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-[13px] shadow-xl shadow-black/40 backdrop-blur",
              notice.kind === "error" ? "border-red-400/40 bg-[#2a1215]/95" : notice.kind === "ok" ? "border-lime/40 bg-[#162010]/95" : "border-edge bg-panel/95",
            )}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            <span className={cx("mt-1 h-2 w-2 shrink-0 rounded-full", notice.kind === "error" ? "bg-red-400" : notice.kind === "ok" ? "bg-lime" : "bg-cyan")} />
            <div className="min-w-0 flex-1">
              <p className="m-0 font-medium">{tx(notice.key, notice.vars)}</p>
              {notice.issues && (
                <ul className="m-0 mt-1 list-none p-0 text-[12px] text-red-200">
                  {notice.issues.map((i, n) => <li key={n}>• {tx(i.key, i.vars)}</li>)}
                </ul>
              )}
            </div>
            <button type="button" onClick={store.dismissNotice} aria-label={t("notice.close")} className="-mr-1 grid h-6 w-6 place-items-center rounded-md border-0 bg-transparent text-faint">×</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
