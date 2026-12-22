import { useEffect, useRef, useState } from "react";
import { useLocation, useOutlet } from "react-router";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import type { Route } from "./+types/keyverse";
import { KeyverseStore, KvContext, useKv, useStore, type TabId } from "~/keyverse/store";
import { Header, TABS } from "~/components/Header";
import { Stage } from "~/components/Stage";
import { TypingDeck } from "~/components/TypingDeck";
import { useLang, useT } from "~/keyverse/i18n";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Keyverse: a 3D keyboard that types back" },
    { name: "description", content: "Type on your keyboard and watch its 3D twin respond. Test every key, paint per-key RGB, switch themes." },
  ];
}

export default function KeyverseLayout() {
  const [store] = useState(() => new KeyverseStore());
  return (
    <KvContext.Provider value={store}>
      <MotionConfig reducedMotion="user">
        <Shell />
      </MotionConfig>
    </KvContext.Provider>
  );
}

function tabFor(pathname: string): TabId {
  const hit = TABS.find((t) => t.to !== "/" && pathname.startsWith(t.to));
  return (hit?.id ?? "studio") as TabId;
}

function Shell() {
  const store = useStore();
  const rootRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const narrow = useKv((s) => s.narrow);

  // Saved lighting, theme and quality.
  useEffect(() => store.load(), [store]);

  // The route decides which panel is open, and with it what a click on the board does.
  useEffect(() => store.setTab(tabFor(pathname)), [store, pathname]);

  // The page title and <html lang> follow the chosen language.
  const lang = useLang();
  const t = useT();
  useEffect(() => {
    const tab = TABS.find((x) => x.id === tabFor(pathname)) ?? TABS[0];
    document.title = tab.id === "studio" ? "Keyverse" : `${t(tab.label)} · Keyverse`;
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
  }, [pathname, lang, t]);

  // Every physical key moves its twin, wherever focus is on the page.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Space outside a text field would scroll the page; it should only press the key.
      const t = e.target as HTMLElement | null;
      if (e.code === "Space" && (!t || t === document.body || t.tagName === "CANVAS")) e.preventDefault();
      store.keyEvent(e, true);
    };
    const up = (e: KeyboardEvent) => store.keyEvent(e, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", store.releaseAll);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", store.releaseAll);
    };
  }, [store]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const fit = () => store.setNarrow(el.clientWidth < 1000);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, [store]);

  return (
    // On desktop the app fills exactly one screen, so nothing can scroll the page while you type.
    <div ref={rootRef} className="flex min-h-dvh flex-col bg-ink text-fg [@media(min-width:1000px)_and_(min-height:600px)]:h-dvh [@media(min-width:1000px)_and_(min-height:600px)]:overflow-hidden">
      <Header />
      <main className="relative flex min-h-0 flex-auto flex-col" style={{ minHeight: narrow ? 380 : 320 }}>
        <Stage />
        <motion.aside
          aria-label="Controls"
          initial={{ opacity: 0, x: narrow ? 0 : 24, y: narrow ? 16 : 0 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ delay: 0.35, type: "spring", stiffness: 200, damping: 26 }}
          className={
            narrow
              ? "thin-scrollbar static m-4 box-border flex flex-col rounded-[14px] border border-edge bg-panel p-5"
              : "thin-scrollbar absolute top-4 right-4 box-border flex max-h-[calc(100%-32px)] w-80 flex-col overflow-y-auto rounded-[14px] border border-edge bg-panel p-5"
          }
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <FrozenOutlet />
            </motion.div>
          </AnimatePresence>
        </motion.aside>
      </main>
      <TypingDeck />
    </div>
  );
}

/** Keeps the old panel on screen while it animates out. */
function FrozenOutlet() {
  const outlet = useOutlet();
  const [frozen] = useState(outlet);
  return frozen;
}
