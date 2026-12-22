import { AnimatePresence, motion } from "motion/react";
import type { Route } from "./+types/rgb";
import { useKv, useStore, type EditTool } from "~/keyverse/store";
import { MODES, PALETTES, SWATCHES, type Direction } from "~/keyverse/config";
import { ColorField, GhostButton, Option, OutlineButton, PanelTitle, SectionTitle, Segmented, Slider, Swatches } from "~/components/ui";

export function meta({}: Route.MetaArgs) {
  return [{ title: "RGB Studio · Keyverse" }];
}

export default function Rgb() {
  const store = useStore();
  const rgbTab = useKv((s) => s.rgbTab);
  return (
    <div className="flex flex-col gap-4">
      <PanelTitle>RGB Studio</PanelTitle>
      <Segmented id="rgb" label="Editor" value={rgbTab} options={[["fx", "Effects"], ["keys", "Per-key"]]} onChange={(v) => store.setRgbTab(v)} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={rgbTab} initial={{ opacity: 0, x: rgbTab === "fx" ? -14 : 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: rgbTab === "fx" ? 14 : -14 }} transition={{ duration: 0.18 }}>
          {rgbTab === "fx" ? <Effects /> : <PerKey />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const pct = (v: number) => Math.round(v * 100) + "%";

function Effects() {
  const store = useStore();
  const cfg = useKv((s) => s.cfg);
  const m = cfg.mode;
  const showColors = !["wave", "aurora", "off"].includes(m);
  const two = m === "gradient" || m === "ripple";
  const showSpeed = ["wave", "breathing", "ripple", "aurora"].includes(m);
  const showDir = m === "wave" || m === "gradient";
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-1.5">
        {MODES.map(([id, label]) => (
          <Option key={id} left on={m === id} onClick={() => store.light({ mode: id })} className="min-h-[38px]">{label}</Option>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {showColors && (
          <motion.div key="colors" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex flex-col gap-2 overflow-hidden">
            <div className="flex gap-2">
              <ColorField value={cfg.color} onChange={(v) => store.light({ color: v })}>{m === "gradient" ? "Start" : m === "ripple" ? "Base" : "Color"}</ColorField>
              {two && <ColorField value={cfg.color2} onChange={(v) => store.light({ color2: v })}>{m === "gradient" ? "End" : "Ripple"}</ColorField>}
            </div>
            <div role="group" aria-label="Palettes" className="grid grid-cols-6 gap-1.5">
              {PALETTES.map(([name, a, b]) => (
                <motion.button
                  key={name}
                  type="button"
                  aria-label={name}
                  title={name}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => store.light({ color: a, color2: b })}
                  className="flex h-8 overflow-hidden rounded-[7px] border border-white/20 p-0"
                  style={{ background: a }}
                >
                  <span className="ml-auto h-full w-1/2" style={{ background: b }} />
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {m !== "off" && (
        <div className="flex flex-col gap-3">
          <Slider label="Brightness" value={cfg.brightness} min={0} max={1} text={pct(cfg.brightness)} onChange={(v) => store.light({ brightness: v })} />
          {showSpeed && <Slider label="Speed" value={cfg.speed} min={0.1} max={3} text={cfg.speed.toFixed(2) + "x"} onChange={(v) => store.light({ speed: v })} />}
          {m !== "static" && <Slider label="Effect intensity" value={cfg.intensity} min={0} max={1} text={pct(cfg.intensity)} onChange={(v) => store.light({ intensity: v })} />}
        </div>
      )}
      {showDir && (
        <div role="group" aria-label="Direction" className="grid grid-cols-4 gap-1.5">
          {(["left", "right", "up", "down"] as Direction[]).map((d) => (
            <Option key={d} on={cfg.direction === d} onClick={() => store.light({ direction: d })} className="min-h-[38px] px-1 text-[13px] capitalize">{d}</Option>
          ))}
        </div>
      )}
    </div>
  );
}

const HINTS: Record<EditTool, string> = {
  select: "Click a key to select it. Hold Shift to add more.",
  paint: "Click or drag across keys to color them.",
  erase: "Click or drag to hand keys back to the effect.",
};

const PRESETS: [string, string][] = [["wasd", "WASD Gaming"], ["fps", "FPS Gaming"], ["white", "Minimal White"], ["matcha", "Matcha"]];

function PerKey() {
  const store = useStore();
  const tool = useKv((s) => s.tool);
  const paint = useKv((s) => s.paint);
  const n = useKv((s) => s.sel.length);
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Tool" className="grid grid-cols-3 gap-1.5">
        {(["select", "paint", "erase"] as EditTool[]).map((t) => (
          <Option key={t} on={tool === t} onClick={() => store.setTool(t)} className="capitalize">{t}</Option>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={tool} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="m-0 text-[13px] text-muted">
          {HINTS[tool]}
        </motion.p>
      </AnimatePresence>
      <div className="flex flex-col gap-2">
        <ColorField value={paint} onChange={(v) => store.set({ paint: v })}>Brush color</ColorField>
        <Swatches list={SWATCHES} current={paint} onPick={(hex) => store.set({ paint: hex })} />
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <GhostButton onClick={() => store.selectAll()}>Select all</GhostButton>
        <GhostButton onClick={() => store.colorKeys(store.state.sel, store.state.paint)} disabled={!n}>
          {n ? `Color ${n} ${n === 1 ? "key" : "keys"}` : "Color selected"}
        </GhostButton>
      </div>
      <div className="flex flex-col gap-2">
        <SectionTitle>Presets</SectionTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {PRESETS.map(([id, label]) => (
            <motion.button key={id} type="button" whileTap={{ scale: 0.97 }} onClick={() => store.preset(id)} className="min-h-10 rounded-lg border border-edge bg-raise px-3 text-left text-[13px]">
              {label}
            </motion.button>
          ))}
        </div>
      </div>
      <OutlineButton onClick={() => store.resetKeys()}>Reset all keys</OutlineButton>
    </div>
  );
}
