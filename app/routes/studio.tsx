import { motion } from "motion/react";
import type { Route } from "./+types/studio";
import { useKv, useStore } from "~/keyverse/store";
import { MODES } from "~/keyverse/config";
import { GhostButton, Option, PanelTitle, SectionTitle } from "~/components/ui";
import { useT, type MessageKey } from "~/keyverse/i18n";
import { LayoutPicker } from "~/components/LayoutPicker";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Studio · Keyverse" }];
}

export default function Studio() {
  const store = useStore();
  const t = useT();
  const practice = useKv((s) => s.practice);
  const mode = useKv((s) => s.cfg.mode);
  return (
    <div className="flex flex-col gap-[18px]">
      <PanelTitle>{t("studio.title")}</PanelTitle>
      <p className="m-0 text-muted">
        {t("studio.intro")}
      </p>
      <div className="flex flex-col gap-2">
        <SectionTitle>{t("studio.typing")}</SectionTitle>
        <div role="group" aria-label={t("studio.typing")} className="grid grid-cols-2 gap-1.5">
          <Option on={!practice} onClick={() => store.setPractice(false)}>{t("studio.free")}</Option>
          <Option on={practice} onClick={() => store.setPractice(true)}>{t("studio.practice")}</Option>
        </div>
        {practice && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
            <GhostButton onClick={() => store.nextPrompt()} className="w-full">{t("studio.next")}</GhostButton>
          </motion.div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <SectionTitle>{t("layout.title")}</SectionTitle>
        <LayoutPicker id="layout-studio" />
      </div>
      <div className="flex flex-col gap-2">
        <SectionTitle>{t("studio.lighting")}</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {MODES.map(([id], i) => (
            <motion.div key={id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i }}>
              <Option left on={mode === id} onClick={() => store.light({ mode: id })} className="w-full">{t(`mode.${id}` as MessageKey)}</Option>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
