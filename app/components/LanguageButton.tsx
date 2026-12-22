import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { useKv, useStore } from "~/keyverse/store";
import { DURATIONS, LANGUAGES, LANG_INDEX } from "~/keyverse/languages";
import { Segmented, cx } from "./ui";
import { useT, type MessageKey } from "~/keyverse/i18n";

function GlobeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z" />
    </svg>
  );
}

/** Header button: pick the typing-test language and start a test from anywhere. */
export function LanguageButton() {
  const store = useStore();
  const t = useT();
  const navigate = useNavigate();
  const lang = useKv((s) => s.run.lang);
  const duration = useKv((s) => s.run.duration);
  const phase = useKv((s) => s.run.phase);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const info = LANG_INDEX[lang];

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", esc); };
  }, [open]);

  const pick = (id: string) => {
    store.setRunOpts({ lang: id });
    // A test already on screen switches to the new language right away.
    if (phase === "ready" || phase === "running") store.startRun();
  };

  const start = () => {
    setOpen(false);
    navigate("/tester");
    store.setTestTab("typing");
    store.startRun();
  };

  return (
    <div ref={ref} className="relative">
      <motion.button
        type="button"
        aria-label={`${t("lang.button")}: ${info?.name ?? "English"}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        whileTap={{ scale: 0.94 }}
        className={cx("flex h-11 items-center gap-1.5 rounded-lg border-0 px-2.5", open ? "bg-chip text-fg" : "bg-transparent text-muted hover:text-fg")}
      >
        <GlobeIcon />
        <span className="font-mono text-xs font-semibold uppercase">{info?.code ?? "EN"}</span>
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label={t("lang.title")}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
            className="absolute top-[calc(100%+8px)] right-0 z-50 box-border flex w-[320px] origin-top-right flex-col gap-3 rounded-[14px] border border-edge bg-panel p-4 shadow-[0_18px_40px_rgba(0,0,0,.55)]"
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="m-0 text-sm font-semibold">{t("lang.title")}</h2>
              <p className="m-0 text-xs text-muted">{t("lang.subtitle")}</p>
            </div>
            <div role="group" aria-label={t("lang.title")} className="grid grid-cols-2 gap-1.5">
              {LANGUAGES.map((l) => {
                const on = l.id === lang;
                return (
                  <motion.button
                    key={l.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(l.id)}
                    whileTap={{ scale: 0.97 }}
                    className={cx(
                      "flex min-h-11 items-center justify-between gap-2 rounded-lg border px-2.5 text-left transition-colors duration-150",
                      on ? "border-lime bg-chip text-fg" : "border-edge bg-raise text-muted hover:text-fg",
                    )}
                  >
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="truncate text-[13px]">{l.name}</span>
                      <span className="truncate text-[10px] text-faint">{l.english}</span>
                    </span>
                    <span className={cx("shrink-0 rounded px-1 py-0.5 font-mono text-[10px] uppercase", on ? "bg-lime text-ink" : "bg-edge text-muted")}>{l.code}</span>
                  </motion.button>
                );
              })}
            </div>
            {info?.needs && <p className="m-0 text-xs text-[#D9F99D]">{t(`needs.${info.id}` as MessageKey)}</p>}
            <Segmented
              id="hdr-duration"
              label={t("lang.duration")}
              size="sm"
              value={String(duration)}
              options={DURATIONS.map(([s, t]) => [String(s), t])}
              onChange={(v) => store.setRunOpts({ duration: Number(v) })}
            />
            <motion.button
              type="button"
              onClick={start}
              whileTap={{ scale: 0.97 }}
              className="min-h-11 rounded-lg border-0 bg-lime font-semibold text-ink"
            >
              {t("lang.start", { name: info?.name ?? "English" })}
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
