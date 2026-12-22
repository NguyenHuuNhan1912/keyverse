import { motion } from "motion/react";
import type { Route } from "./+types/themes";
import { useKv, useStore } from "~/keyverse/store";
import { ACCENT } from "~/keyverse/config";
import { THEMES, THEME_GROUPS } from "~/keyverse/keys";
import { PanelTitle, cx } from "~/components/ui";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Themes · Keyverse" }];
}

export default function Themes() {
  const store = useStore();
  const theme = useKv((s) => s.theme);
  const matchLight = useKv((s) => s.matchLight);
  let n = 0;
  return (
    <div className="flex flex-col gap-4">
      <PanelTitle>Themes</PanelTitle>
      <p className="m-0 text-muted">Case, caps, cable and trim. {Object.keys(THEMES).length} looks to choose from.</p>
      <label className="flex min-h-11 items-center justify-between gap-3 rounded-[10px] bg-raise px-3.5 py-2 text-[13px]">
        <span className="flex flex-col leading-tight">
          <span className="text-sm text-fg">Match lighting</span>
          <span className="text-muted">The LEDs take the theme's colours</span>
        </span>
        <input
          type="checkbox"
          checked={matchLight}
          onChange={(e) => store.setMatchLight(e.target.checked)}
          className="h-5 w-5 shrink-0"
          style={{ accentColor: ACCENT }}
        />
      </label>
      {THEME_GROUPS.map(([group, ids]) => (
        <section key={group} className="flex flex-col gap-2">
          <h2 className="m-0 font-mono text-[11px] font-semibold tracking-[0.12em] text-faint uppercase">{group}</h2>
          {ids.map((id) => {
            const t = THEMES[id];
            const on = theme === id;
            const i = n++;
            return (
              <motion.button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => store.setTheme(id)}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(i, 10) * 0.035, type: "spring", stiffness: 300, damping: 26 }}
                whileTap={{ scale: 0.98 }}
                className={cx(
                  "flex min-h-[58px] items-center justify-between gap-3 rounded-[10px] border px-3 text-left transition-colors duration-150",
                  on ? "border-lime bg-chip" : "border-edge bg-raise hover:border-chip",
                )}
              >
                <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.glow[0], boxShadow: `0 0 8px ${t.glow[0]}` }} />
                    {t.name}
                  </span>
                  <span className="text-[12px] text-muted">{t.hint}</span>
                </span>
                <span aria-hidden="true" className="flex shrink-0 gap-[3px] rounded-[7px] p-[4px]" style={{ background: t.body, boxShadow: `inset 0 -2px 0 ${t.trim}` }}>
                  {[t.accent, t.alpha, t.alpha, t.mod].map((c, j) => (
                    <motion.span
                      key={j}
                      className="grid h-[20px] w-[20px] place-items-center rounded-[5px] font-mono text-[9px] font-bold"
                      style={{ background: c, color: j === 0 ? t.inkAccent : j === 3 ? (t.modInk ?? t.ink) : t.ink }}
                      animate={on ? { y: [0, -3, 0] } : { y: 0 }}
                      transition={{ delay: j * 0.06, duration: 0.35 }}
                    >
                      {["K", "e", "y", "s"][j]}
                    </motion.span>
                  ))}
                </span>
              </motion.button>
            );
          })}
        </section>
      ))}
    </div>
  );
}
