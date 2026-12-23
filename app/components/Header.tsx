import { NavLink } from "react-router";
import { motion } from "motion/react";
import { cx } from "./ui";
import { SoundButton } from "./SoundControls";
import { LanguageButton } from "./LanguageButton";
import { useT, type MessageKey } from "~/keyverse/i18n";

export const TABS = [
  { to: "/", id: "studio", label: "nav.studio" },
  { to: "/tester", id: "tester", label: "nav.tester" },
  { to: "/rgb", id: "rgb", label: "nav.rgb" },
  { to: "/themes", id: "themes", label: "nav.themes" },
  { to: "/builder", id: "builder", label: "nav.builder" },
  { to: "/settings", id: "settings", label: "nav.settings" },
] as const satisfies readonly { to: string; id: string; label: MessageKey }[];

/** Matcha green for the brand mark. */
export const BRAND = "#A3E635";

export function Header() {
  const t = useT();
  return (
    <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-line bg-panel py-1 pr-5 pl-6">
      <NavLink to="/" className="flex items-center gap-2.5 text-fg no-underline" aria-label={t("nav.home")}>
        <motion.svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" initial={{ rotate: -12, scale: 0.6, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}>
          <path d="M3 21 6.5 5.5A3 3 0 0 1 9.4 3h7.2a3 3 0 0 1 2.9 2.5L23 21a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" fill="#283447" />
          <path d="M8 5.5A1.5 1.5 0 0 1 9.5 4h7A1.5 1.5 0 0 1 18 5.5l1.4 9A1.5 1.5 0 0 1 18 16H8a1.5 1.5 0 0 1-1.4-1.5Z" fill={BRAND} />
        </motion.svg>
        <span className="font-mono text-[17px] font-bold tracking-[0.14em]">KEYVERSE</span>
      </NavLink>
      <div className="flex max-w-full min-w-0 items-center gap-1">
        <nav aria-label="Main" className="no-scrollbar box-border flex min-w-0 gap-1 overflow-x-auto p-1">
          {TABS.map((tab) => (
            <NavLink key={tab.id} to={tab.to} end={tab.to === "/"} className="relative no-underline">
              {({ isActive }) => (
                <span className={cx("relative flex min-h-11 items-center rounded-lg px-4 font-medium whitespace-nowrap transition-colors", isActive ? "text-fg" : "text-muted hover:text-fg")}>
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-lg bg-chip" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  <span className="relative">{t(tab.label)}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-edge" />
        <div className="flex shrink-0 items-center gap-1">
          <LanguageButton />
          <SoundButton />
        </div>
      </div>
    </header>
  );
}
