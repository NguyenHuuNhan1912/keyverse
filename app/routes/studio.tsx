import { motion } from "motion/react";
import type { Route } from "./+types/studio";
import { useKv, useStore } from "~/keyverse/store";
import { MODES } from "~/keyverse/config";
import { GhostButton, Option, PanelTitle, SectionTitle } from "~/components/ui";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Studio · Keyverse" }];
}

export default function Studio() {
  const store = useStore();
  const practice = useKv((s) => s.practice);
  const mode = useKv((s) => s.cfg.mode);
  return (
    <div className="flex flex-col gap-[18px]">
      <PanelTitle>Type. It types back.</PanelTitle>
      <p className="m-0 text-muted">
        Every key you press moves its twin on the board. Click a cap to press it, drag the desk to orbit, scroll to zoom, and drag the knob for brightness.
      </p>
      <div className="flex flex-col gap-2">
        <SectionTitle>Typing</SectionTitle>
        <div role="group" aria-label="Typing mode" className="grid grid-cols-2 gap-1.5">
          <Option on={!practice} onClick={() => store.setPractice(false)}>Free typing</Option>
          <Option on={practice} onClick={() => store.setPractice(true)}>Practice</Option>
        </div>
        {practice && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>
            <GhostButton onClick={() => store.nextPrompt()} className="w-full">Next sentence</GhostButton>
          </motion.div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <SectionTitle>Lighting</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {MODES.map(([id, label], i) => (
            <motion.div key={id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i }}>
              <Option left on={mode === id} onClick={() => store.light({ mode: id })} className="w-full">{label}</Option>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
