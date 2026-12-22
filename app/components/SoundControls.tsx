import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useKv, useStore } from "~/keyverse/store";
import { SOUND_PROFILES } from "~/keyverse/sound";
import { Slider, cx } from "./ui";
import { useT, type MessageKey } from "~/keyverse/i18n";

/** Profile picker and volume: each pick plays a short sample. */
export function SoundControls() {
  const store = useStore();
  const t = useT();
  const sound = useKv((s) => s.sound);
  const off = sound.profile === "off";
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={t("sound.title")} className="grid grid-cols-2 gap-1.5">
        {SOUND_PROFILES.map(([id]) => {
          const on = sound.profile === id;
          return (
            <motion.button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => store.setSound({ profile: id }, id !== "off")}
              whileTap={{ scale: 0.97 }}
              className={cx(
                "flex min-h-[52px] flex-col items-start justify-center gap-0.5 rounded-lg border px-3 text-left transition-colors",
                on ? "border-lime bg-chip text-fg" : "border-edge bg-raise text-muted",
              )}
            >
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {on && !off && <Bars />}
                {t(`sound.${id}` as MessageKey)}
              </span>
              <span className="text-[11px] leading-tight text-faint">{t(`sound.${id}.hint` as MessageKey)}</span>
            </motion.button>
          );
        })}
      </div>
      <div className={cx("transition-opacity", off && "pointer-events-none opacity-40")}>
        <Slider
          label={t("sound.volume")}
          value={sound.volume}
          min={0}
          max={1}
          text={Math.round(sound.volume * 100) + "%"}
          onChange={(v) => store.setSound({ volume: v })}
        />
      </div>
      <button
        type="button"
        disabled={off}
        onClick={() => store.audio.preview()}
        className="min-h-10 rounded-lg border-0 bg-edge text-[13px] disabled:opacity-40"
      >
        {t("sound.sample")}
      </button>
    </div>
  );
}

/** Small animated equaliser shown on the active profile. */
function Bars() {
  return (
    <span aria-hidden="true" className="flex h-3 items-end gap-[2px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-sm bg-lime"
          animate={{ height: ["30%", "100%", "45%", "80%", "30%"] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {muted ? (
        <path d="m22 9-6 6M16 9l6 6" />
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

/** Header button that opens the sound settings in a popover. */
export function SoundButton() {
  const t = useT();
  const off = useKv((s) => s.sound.profile === "off");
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

  return (
    <div ref={ref} className="relative">
      <motion.button
        type="button"
        aria-label={t("sound.button")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        whileTap={{ scale: 0.92 }}
        className={cx("grid h-11 w-11 place-items-center rounded-lg border-0", open ? "bg-chip text-fg" : "bg-transparent text-muted hover:text-fg")}
      >
        <SpeakerIcon muted={off} />
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label={t("sound.title")}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
            className="absolute top-[calc(100%+8px)] right-0 z-50 box-border w-[300px] origin-top-right rounded-[14px] border border-edge bg-panel p-4 shadow-[0_18px_40px_rgba(0,0,0,.55)]"
          >
            <h2 className="m-0 mb-3 text-sm font-semibold">{t("sound.title")}</h2>
            <SoundControls />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
