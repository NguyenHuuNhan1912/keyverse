import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import type { Route } from "./+types/builder";
import { KeyverseStore, KvContext } from "~/keyverse/store";
import { useLang } from "~/keyverse/i18n";
import { Header } from "~/components/Header";
import { BuilderContext, BuilderStore, useBuilder, useBuilderStore } from "~/builder/store";
import { builderText, useBT } from "~/builder/i18n";
import { TopBar } from "~/builder/ui/TopBar";
import { Library } from "~/builder/ui/Library";
import { CustomizePanel } from "~/builder/ui/CustomizePanel";
import { RenderPanel } from "~/builder/ui/RenderPanel";
import { Viewport } from "~/builder/ui/Viewport";
import { Layers } from "~/builder/ui/Layers";
import { Inspector } from "~/builder/ui/Inspector";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Keyboard Builder · Keyverse" },
    { name: "description", content: builderText("en", "builder.meta") },
  ];
}

export default function BuilderRoute() {
  // The header (language, sound) runs on the shared Keyverse store; the builder has its own.
  const [kv] = useState(() => new KeyverseStore());
  const [store] = useState(() => new BuilderStore());
  useEffect(() => kv.load(), [kv]);
  useEffect(() => store.load(), [store]);
  return (
    <KvContext.Provider value={kv}>
      <BuilderContext.Provider value={store}>
        <MotionConfig reducedMotion="user">
          <Workspace />
        </MotionConfig>
      </BuilderContext.Provider>
    </KvContext.Provider>
  );
}

function Workspace() {
  const { t } = useBT();
  const lang = useLang();
  const mode = useBuilder((s) => s.mode);
  const store = useBuilderStore();

  useEffect(() => {
    document.title = `${t("builder.title")} · Keyverse`;
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
  }, [t, lang]);

  // Leaving with unsaved edits: the draft is kept, but say so before closing the tab.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (store.state.dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [store]);

  return (
    <div className="flex min-h-dvh flex-col bg-ink text-fg min-[1100px]:h-dvh min-[1100px]:overflow-hidden">
      <Header />
      <TopBar />
      <div className="flex min-h-0 flex-1 flex-col min-[1100px]:grid min-[1100px]:grid-cols-[300px_minmax(0,1fr)_320px]">
        <aside aria-label={t("lib.title")} className="order-2 flex min-h-0 flex-col border-line bg-panel p-4 max-[1099px]:max-h-[70vh] min-[1100px]:order-none min-[1100px]:border-r">
          {mode === "assemble" ? <Library /> : mode === "customize" ? <CustomizePanel /> : <RenderPanel />}
        </aside>
        <div className="order-1 flex min-h-[62vh] min-[1100px]:order-none min-[1100px]:min-h-0">
          <Viewport />
        </div>
        <aside aria-label={t("insp.title")} className="thin-scrollbar order-3 flex min-h-0 flex-col gap-5 overflow-y-auto border-line bg-panel p-4 min-[1100px]:order-none min-[1100px]:border-l">
          <Layers />
          <Inspector />
        </aside>
      </div>
    </div>
  );
}
