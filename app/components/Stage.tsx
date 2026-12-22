import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useKv, useStore } from "~/keyverse/store";
import { KEYS } from "~/keyverse/keys";
import { SWATCHES, type View } from "~/keyverse/config";
import { Swatches, cx } from "./ui";

const VIEWS: [View, string][] = [["studio", "Studio view"], ["angle", "Angle"], ["top", "Top"], ["front", "Front"]];

export function Stage() {
  const store = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const noGL = useKv((s) => s.noGL);
  const ready = useKv((s) => s.ready);
  const narrow = useKv((s) => s.narrow);

  useEffect(() => {
    if (ref.current) store.attach(ref.current);
    return () => store.detach();
  }, [store]);

  return (
    <section aria-label="3D keyboard" className="relative min-h-0 flex-auto overflow-hidden" style={{ minHeight: narrow ? 380 : 0 }}>
      <div ref={ref} className="absolute inset-0" />

      <AnimatePresence>
        {!ready && !noGL && (
          <motion.div className="pointer-events-none absolute inset-0 grid place-items-center" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
            <motion.span className="font-mono text-[13px] text-muted" animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.4 }}>
              Warming up the switches…
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>

      {noGL && (
        <p className="absolute top-[45%] left-6 m-0 max-w-[420px] text-base text-muted">
          This browser has 3D graphics turned off, so the keyboard cannot be drawn. Turn on hardware acceleration and reload. Typing below still works.
        </p>
      )}

      <LastKey />
      <CameraBar />
      <KeyPopover />
    </section>
  );
}

function LastKey() {
  const last = useKv((s) => s.last);
  const lastId = useKv((s) => s.lastId);
  const held = useKv((s) => Object.keys(s.down).length);
  const focus = useKv((s) => s.focus);
  const noGL = useKv((s) => s.noGL);
  const status = noGL ? "3D unavailable" : held ? `${held} ${held === 1 ? "key down" : "keys down"}` : focus ? "Listening to your keyboard" : "Click the board to connect your keys";
  const color = held ? "#A3E635" : focus ? "#D9F99D" : "#F5F7FA";
  return (
    <div className="pointer-events-none absolute top-[18px] left-6 flex items-center gap-4">
      <div className="relative h-[44px] min-w-[44px] sm:h-[60px] sm:min-w-[60px]" aria-live="off">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={lastId}
            initial={{ y: 18, opacity: 0, scale: 0.8 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -18, opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 520, damping: 30 }}
            className="text-[44px] leading-none font-extrabold sm:text-[60px] tracking-[-0.03em] whitespace-nowrap"
          >
            {last || "Ready"}
          </motion.div>
        </AnimatePresence>
      </div>
      <motion.div layout="position" transition={{ type: "spring", stiffness: 500, damping: 40 }} className="flex flex-col gap-0.5 font-mono text-[13px]">
        <motion.span key={status} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} style={{ color }}>
          {status}
        </motion.span>
        <span className="text-muted">US QWERTY, 75%, {KEYS.length} keys</span>
      </motion.div>
    </div>
  );
}

function CameraBar() {
  const store = useStore();
  const view = useKv((s) => s.view);
  return (
    <div role="group" aria-label="Camera" className="absolute bottom-4 left-6 flex flex-wrap gap-1 rounded-[10px] border border-edge bg-panel p-1">
      {VIEWS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => store.setView(id)}
          className={cx("relative min-h-9 rounded-[7px] border-0 bg-transparent px-3 text-[13px]", view === id ? "text-fg" : "text-muted")}
        >
          {view === id && <motion.span layoutId="cam-pill" className="absolute inset-0 rounded-[7px] bg-chip" transition={{ type: "spring", stiffness: 480, damping: 36 }} />}
          <span className="relative">{label}</span>
        </button>
      ))}
      <button type="button" onClick={() => store.setView("studio")} className="min-h-9 rounded-[7px] border-0 bg-transparent px-3 text-[13px] text-muted">
        Reset
      </button>
    </div>
  );
}

function KeyPopover() {
  const store = useStore();
  const pop = useKv((s) => s.pop);
  const sel = useKv((s) => s.sel);
  const paint = useKv((s) => s.paint);
  const show = !!(pop && sel.length);
  const title = sel.length === 1 ? store.label(sel[0]) : `${sel.length} keys`;
  return (
    <AnimatePresence>
      {show && pop && (
        <motion.div
          role="dialog"
          aria-label="Key color"
          initial={{ opacity: 0, scale: 0.92, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0, left: pop.x, top: pop.y }}
          exit={{ opacity: 0, scale: 0.94, y: 6 }}
          transition={{ type: "spring", stiffness: 520, damping: 36, left: { duration: 0 }, top: { duration: 0 } }}
          style={{ left: pop.x, top: pop.y }}
          className="absolute box-border flex w-[252px] flex-col gap-2.5 rounded-xl border border-chip bg-raise p-3 shadow-[0_18px_40px_rgba(0,0,0,.55)]"
        >
          <div className="flex items-center justify-between gap-2">
            <strong className="font-mono text-sm font-semibold">{title}</strong>
            <button type="button" aria-label="Close and deselect" onClick={() => store.select([])} className="grid h-8 w-8 place-items-center rounded-lg border-0 bg-edge">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
            </button>
          </div>
          <Swatches list={SWATCHES} onPick={(hex) => store.applyPaint(hex)} size={26} />
          <div className="flex gap-2">
            <label className="flex min-h-9 flex-1 items-center gap-2 rounded-lg bg-edge px-2 text-[13px]">
              <input type="color" value={paint} onChange={(e) => store.applyPaint(e.target.value)} className="h-6 w-[26px]" />
              Custom
            </label>
            <button type="button" onClick={() => store.colorKeys(store.state.sel, null)} className="flex-1 rounded-lg border-0 bg-edge text-[13px]">
              Clear color
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
