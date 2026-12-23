import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Segmented, cx } from "~/components/ui";
import { useBT } from "../i18n";
import { totalPrice, useBuilder, useBuilderStore } from "../store";
import type { Mode } from "../types";

/** Build name and project menu, workspace mode, running total and save state. */
export function TopBar() {
  const store = useBuilderStore();
  const { t, money } = useBT();
  const current = useBuilder((s) => s.current);
  const dirty = useBuilder((s) => s.dirty);
  const mode = useBuilder((s) => s.mode);
  const [editing, setEditing] = useState(false);
  const total = totalPrice(current);

  return (
    <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-panel/80 px-4 py-2 backdrop-blur">
      <div className="flex min-w-0 items-center gap-2">
        <BuildMenu />
        {editing ? (
          <input
            autoFocus
            aria-label={t("top.nameLabel")}
            defaultValue={current.name}
            maxLength={60}
            onBlur={(e) => { store.renameBuild(e.currentTarget.value); setEditing(false); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setEditing(false);
              e.stopPropagation();
            }}
            className="h-9 w-56 rounded-lg border border-lime bg-raise px-2.5 font-semibold outline-none"
          />
        ) : (
          <button type="button" onClick={() => setEditing(true)} title={t("top.rename")} className="flex h-9 max-w-[260px] items-center gap-2 truncate rounded-lg border-0 bg-transparent px-2 text-[15px] font-semibold">
            <span className="truncate">{current.name}</span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-faint" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          </button>
        )}
        <span className={cx("flex items-center gap-1.5 text-xs", dirty ? "text-amber-300" : "text-faint")} aria-live="polite">
          <span className={cx("h-1.5 w-1.5 rounded-full", dirty ? "bg-amber-300" : "bg-lime")} />
          {dirty ? t("top.unsaved") : t("top.saved")}
        </span>
      </div>

      <div className="order-3 w-full min-w-[300px] sm:order-none sm:mx-auto sm:w-auto">
        <Segmented<Mode>
          id="builder-mode"
          label={t("mode.label")}
          size="sm"
          value={mode}
          onChange={(m) => store.setMode(m)}
          options={[["assemble", t("mode.assemble")], ["customize", t("mode.customize")], ["render", t("mode.render")]]}
        />
      </div>

      <div className="ml-auto flex items-center gap-3">
        <div className="text-right leading-tight">
          <div className="text-[11px] tracking-wide text-faint uppercase">{t("top.total")}</div>
          <motion.div key={total} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-mono text-[15px] font-semibold">{money(total)}</motion.div>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => store.saveBuild()}
          disabled={!dirty}
          className="min-h-9 rounded-lg border-0 bg-lime px-4 font-semibold text-[#14200a] disabled:bg-edge disabled:text-muted"
        >
          {t("top.save")}
        </motion.button>
      </div>
    </div>
  );
}

function BuildMenu() {
  const store = useBuilderStore();
  const { t, money } = useBT();
  const builds = useBuilder((s) => s.builds);
  const current = useBuilder((s) => s.current);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", esc); };
  }, [open]);

  const act = (fn: () => void) => () => { fn(); setOpen(false); };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2 rounded-lg border border-edge bg-raise px-3 text-[13px] font-medium"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></svg>
        {t("top.builds")}
        <span className="rounded-md bg-chip px-1.5 font-mono text-[11px]">{builds.length}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={t("top.menu")}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute top-11 left-0 z-50 w-[320px] rounded-[14px] border border-edge bg-panel p-2 shadow-2xl shadow-black/50"
          >
            <div className="thin-scrollbar max-h-[260px] overflow-y-auto">
              {builds.map((b) => {
                const on = b.id === current.id;
                return (
                  <div key={b.id} className={cx("group flex items-center gap-2 rounded-lg px-2 py-1.5", on ? "bg-chip" : "hover:bg-raise")}>
                    <button type="button" role="menuitem" onClick={act(() => store.loadBuild(b.id))} className="flex min-w-0 flex-1 flex-col items-start border-0 bg-transparent p-0 text-left">
                      <span className="w-full truncate text-[13px] font-medium">{b.name}</span>
                      <span className="text-[11px] text-faint">
                        {t("top.parts", { n: Object.values(b.parts).filter((p) => p?.installed).length })} · {money(totalPrice(b))}{on ? ` · ${t("top.current")}` : ""}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`${t("top.delete")}: ${b.name}`}
                      onClick={act(() => { if (window.confirm(t("top.confirmDelete", { name: b.name }))) store.deleteBuild(b.id, t("top.newName", { n: 1 })); })}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md border-0 bg-transparent text-faint opacity-60 group-hover:opacity-100 hover:text-red-400"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14" /></svg>
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="my-2 h-px bg-line" />
            <div className="grid grid-cols-2 gap-1.5">
              <MenuButton onClick={act(() => store.newBuild(t("top.newName", { n: builds.length + 1 })))}>{t("top.new")}</MenuButton>
              <MenuButton onClick={act(() => store.duplicateBuild(t("top.copy")))}>{t("top.duplicate")}</MenuButton>
              <MenuButton onClick={act(() => store.saveBuild())}>{t("top.save")}</MenuButton>
              <MenuButton onClick={act(() => { if (window.confirm(t("top.confirmReset", { name: current.name }))) store.resetBuild(); })}>{t("top.reset")}</MenuButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="min-h-9 rounded-lg border border-edge bg-raise px-2 text-[13px]">
      {children}
    </button>
  );
}
