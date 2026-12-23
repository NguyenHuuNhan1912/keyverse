import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ColorField, Option, Segmented, Slider, Swatches, cx } from "~/components/ui";
import { CATALOG_INDEX } from "../catalog";
import { useBT } from "../i18n";
import { UNIT_MM, getLayout } from "../layout";
import { FINISHES, LEGEND_SWATCHES, SLOT_MATERIALS, STEM_SWATCHES } from "../presets";
import { bezel, stackFor } from "../scene/parts";
import { partPrice, useBuilder, useBuilderStore } from "../store";
import {
  LAYOUT_IDS,
  type CaseShape, type KeyboardConfiguration, type KeycapProfile, type LayoutId, type PartState, type Slot, type SpecValue, type SwitchType,
} from "../types";
import { Thumb } from "./Thumb";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line pt-3">
      <h3 className="m-0 text-[11px] font-semibold tracking-wide text-faint uppercase">{title}</h3>
      {children}
    </section>
  );
}

const mm = (n: number) => `${Math.round(n * 10) / 10} mm`;

function dimensions(slot: Slot, cfg: KeyboardConfiguration, p: PartState): string {
  const l = getLayout(cfg.layout);
  const s = stackFor(cfg);
  const field = (pad: number) => `${mm((l.width + pad) * UNIT_MM)} × ${mm((l.height + pad) * UNIT_MM)}`;
  switch (slot) {
    case "case": {
      const [side, back, front] = bezel(cfg);
      return `${mm((l.width + side * 2) * UNIT_MM)} × ${mm((l.height + back + front) * UNIT_MM)} × ${mm(p.props.height ?? 26)}`;
    }
    case "pcb": return `${field(0.16)} × 1.6 mm`;
    case "plate": return `${field(0.16)} × ${mm(p.props.thickness ?? 1.5)}`;
    case "switch": return `${s.family === "choc" ? "15 × 15" : "14 × 14"} × ${mm(p.props.switchHeight ?? 18.5)}`;
    case "caseFoam": return `${field(0.14)} × ${mm(s.caseFoamTop - s.floor)}`;
    case "pcbFoam": return `${field(0.06)} × ${mm(p.props.thickness ?? 2)}`;
    case "ixpe": return `${field(0.1)} × 0.5 mm`;
    case "plateFoam": return `${field(0.1)} × ${mm(s.plateBottom - (cfg.parts.ixpe ? s.ixpeTop : s.pcbTop))}`;
    case "keycaps": return `${l.keys.length} × ${p.props.profile?.toUpperCase() ?? ""}`;
    case "stab": return `${l.stabilizers.length} × 2`;
    default: return "—";
  }
}

/** Right sidebar: properties of the selected part (or of one keycap). */
export function Inspector() {
  const { t } = useBT();
  const sel = useBuilder((s) => s.selection);
  const cfg = useBuilder((s) => s.current);
  const part = sel ? cfg.parts[sel.slot] : undefined;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="m-0 text-sm font-semibold">{t("insp.title")}</h2>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={sel ? `${sel.slot}:${sel.keyId ?? ""}` : "none"}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.16 }}
          className="flex flex-col gap-3"
        >
          {!sel || !part ? (
            <p className="m-0 rounded-lg bg-raise px-3 py-3 text-[12.5px] text-muted">{t("insp.empty")}</p>
          ) : sel.keyId && sel.slot === "keycaps" ? (
            <KeyInspector keyId={sel.keyId} part={part} cfg={cfg} />
          ) : (
            <PartInspector slot={sel.slot} part={part} cfg={cfg} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function PartInspector({ slot, part, cfg }: { slot: Slot; part: PartState; cfg: KeyboardConfiguration }) {
  const store = useBuilderStore();
  const { t, tx, money } = useBT();
  const item = CATALOG_INDEX[part.id];
  const mats = SLOT_MATERIALS[slot];
  const layout = getLayout(cfg.layout);
  const up = (patch: Partial<Omit<PartState, "id" | "props">>) => store.updatePart(slot, patch);
  const props = (patch: PartState["props"]) => store.updateProps(slot, patch);
  const swatches = (item?.colors ?? []).map((c): [string, string] => [c, c]);
  const painted = Object.keys(cfg.keycaps).length;

  return (
    <>
      <div className="flex items-start gap-3">
        <Thumb item={item} slot={slot} color={part.color} size={58} />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] tracking-wide text-faint uppercase">{tx(`slot.${slot}`)}</div>
          <label className="sr-only" htmlFor="insp-name">{t("insp.name")}</label>
          <input
            id="insp-name"
            value={part.name}
            maxLength={60}
            onChange={(e) => up({ name: e.target.value })}
            onKeyDown={(e) => e.stopPropagation()}
            className="mt-0.5 h-8 w-full rounded-md border border-transparent bg-transparent px-1 -ml-1 text-[15px] font-semibold outline-none hover:border-edge focus:border-lime"
          />
          <div className="mt-1 flex items-center gap-2 text-[11.5px]">
            <span className={cx("rounded px-1.5 py-0.5", part.installed ? "bg-lime/15 text-lime" : "bg-cyan/15 text-cyan")}>{part.installed ? t("insp.installed") : t("insp.preview")}</span>
            <span className="font-mono text-muted">{money(part.installed ? partPrice(cfg, slot) : item?.price ?? 0)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {part.installed ? (
          <button type="button" onClick={() => store.uninstall(slot)} className="min-h-9 rounded-lg border border-edge bg-raise text-[12px]">{t("insp.uninstall")}</button>
        ) : (
          <button type="button" onClick={() => store.install(part.id)} className="min-h-9 rounded-lg border-0 bg-lime text-[12px] font-semibold text-[#14200a]">{t("insp.install")}</button>
        )}
        <button type="button" onClick={() => store.resetPart(slot)} className="min-h-9 rounded-lg border border-edge bg-raise text-[12px]">{t("insp.reset")}</button>
        <button type="button" onClick={() => store.remove(slot)} className="min-h-9 rounded-lg border border-red-400/30 bg-red-500/10 text-[12px] text-red-300">{t("insp.remove")}</button>
      </div>

      {/* Component-specific properties */}
      {slot === "case" && (
        <Section title={t("insp.style")}>
          <Segmented<LayoutId> id="insp-layout" label={t("insp.style")} size="sm" value={cfg.layout} options={LAYOUT_IDS.map((l) => [l, getLayout(l).name])} onChange={(l) => props({ layout: l })} />
          <div className="grid grid-cols-3 gap-1.5">
            {(["high", "low", "wedge"] as CaseShape[]).map((sh) => (
              <Option key={sh} on={part.props.shape === sh} onClick={() => props({ shape: sh, height: sh === "low" ? 17 : Math.max(part.props.height ?? 26, 24) })} className="text-[12px]">{t(`shape.${sh}`)}</Option>
            ))}
          </div>
          <Slider label={t("insp.height")} value={part.props.height ?? 26} text={mm(part.props.height ?? 26)} min={14} max={36} step={0.5} onChange={(v) => props({ height: v })} />
          <Slider label={t("insp.angle")} value={part.props.angle ?? 6} text={`${part.props.angle ?? 6}°`} min={0} max={12} step={0.5} onChange={(v) => props({ angle: v })} />
        </Section>
      )}
      {slot === "pcb" && (
        <Section title={t("insp.mounting")}>
          <Segmented<"hs" | "solder"> id="insp-hs" label={t("insp.hotswap")} size="sm" value={part.props.hotswap ? "hs" : "solder"} options={[["hs", t("insp.hotswap")], ["solder", t("insp.soldered")]]} onChange={(v) => props({ hotswap: v === "hs" })} />
          <p className="m-0 text-[12px] text-muted">{t("insp.mountCount", { n: layout.switches.length, s: layout.stabilizers.length })}</p>
        </Section>
      )}
      {slot === "plate" && (
        <Section title={t("insp.thickness")}>
          <Slider label={t("insp.thickness")} value={part.props.thickness ?? 1.5} text={mm(part.props.thickness ?? 1.5)} min={1} max={2.5} step={0.1} onChange={(v) => props({ thickness: v })} />
          <p className="m-0 text-[12px] text-muted">{t("insp.mountCount", { n: layout.switches.length, s: layout.stabilizers.length })}</p>
        </Section>
      )}
      {slot === "switch" && (
        <Section title={t("insp.switchType")}>
          <Segmented<SwitchType> id="insp-swtype" label={t("insp.switchType")} size="sm" value={part.props.switchType ?? "linear"} options={[["linear", t("type.linear")], ["tactile", t("type.tactile")], ["clicky", t("type.clicky")]]} onChange={(v) => props({ switchType: v })} />
          <span className="text-[12px] text-muted">{t("insp.stem")}</span>
          <Swatches list={STEM_SWATCHES.map((c): [string, string] => [c, c])} current={part.props.stemColor} onPick={(c) => props({ stemColor: c })} size={24} />
          <span className="text-[12px] text-muted">{t("insp.housing")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {mats.map((m) => <Option key={m} on={(part.props.housing ?? part.material) === m} onClick={() => props({ housing: m })} className="text-[12px]">{tx(`mat.${m}`)}</Option>)}
          </div>
          <Slider label={t("insp.switchHeight")} value={part.props.switchHeight ?? 18.5} text={mm(part.props.switchHeight ?? 18.5)} min={stackFor(cfg).family === "choc" ? 9 : 15} max={stackFor(cfg).family === "choc" ? 13 : 22} step={0.1} onChange={(v) => props({ switchHeight: v })} />
          <Slider label={t("insp.travel")} value={part.props.travel ?? 4} text={mm(part.props.travel ?? 4)} min={2.5} max={4.5} step={0.1} onChange={(v) => props({ travel: v })} />
        </Section>
      )}
      {slot === "keycaps" && (
        <Section title={t("insp.profile")}>
          {part.props.profile !== "choc" && (
            <Segmented<KeycapProfile> id="insp-profile" label={t("insp.profile")} size="sm" value={part.props.profile ?? "oem"} options={(["oem", "cherry", "sa", "xda", "dsa"] as KeycapProfile[]).map((p) => [p, t(`profile.${p}`)])} onChange={(v) => props({ profile: v })} />
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <ColorField value={part.color} onChange={(c) => up({ color: c })}>{t("insp.alpha")}</ColorField>
            <ColorField value={part.props.modColor ?? part.color} onChange={(c) => props({ modColor: c })}>{t("insp.mod")}</ColorField>
            <ColorField value={part.props.accentColor ?? part.color} onChange={(c) => props({ accentColor: c })}>{t("insp.accent")}</ColorField>
            <ColorField value={part.props.legendColor ?? "#111111"} onChange={(c) => props({ legendColor: c })}>{t("insp.legend")}</ColorField>
          </div>
          <Swatches list={LEGEND_SWATCHES.map((c): [string, string] => [c, c])} current={part.props.legendColor} onPick={(c) => props({ legendColor: c })} size={22} />
          <Segmented<"smooth" | "textured"> id="insp-texture" label={t("insp.texture")} size="sm" value={part.props.texture ?? "smooth"} options={[["smooth", t("insp.smooth")], ["textured", t("insp.textured")]]} onChange={(v) => props({ texture: v })} />
          {painted > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-raise px-3 py-2 text-[12px]">
              <span className="text-muted">{t("insp.painted", { n: painted })}</span>
              <button type="button" onClick={() => store.clearKeycaps()} className="rounded-md border-0 bg-edge px-2 py-1 text-[12px]">{t("insp.clearPaint")}</button>
            </div>
          )}
        </Section>
      )}

      {/* Appearance */}
      <Section title={t("insp.color")}>
        {slot !== "keycaps" && (
          <div className="flex flex-col gap-2">
            {swatches.length > 1 && <Swatches list={swatches} current={part.color} onPick={(c) => up({ color: c })} size={24} />}
            <ColorField value={part.color} onChange={(c) => up({ color: c })}>{t("insp.color")}</ColorField>
          </div>
        )}
        {mats.length > 1 && slot !== "switch" && (
          <>
            <span className="text-[12px] text-muted">{t("insp.material")}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {mats.map((m) => (
                <Option key={m} on={part.material === m} onClick={() => up({ material: m, finish: m === "clearAcrylic" ? "transparent" : part.finish === "transparent" ? "glossy" : part.finish })} className="px-1 text-[12px]">{tx(`mat.${m}`)}</Option>
              ))}
            </div>
          </>
        )}
        <span className="text-[12px] text-muted">{t("insp.finish")}</span>
        <div className="grid grid-cols-3 gap-1.5">
          {FINISHES.map((f) => <Option key={f} on={part.finish === f} onClick={() => up({ finish: f })} className="px-1 text-[12px]">{t(`finish.${f}`)}</Option>)}
        </div>
        <Slider label={t("insp.opacity")} value={part.opacity} text={`${Math.round(part.opacity * 100)}%`} min={0.1} max={1} step={0.01} onChange={(v) => up({ opacity: v })} />
      </Section>

      <Section title={t("insp.position")}>
        {(["x", "y", "z"] as const).map((axis, i) => (
          <Slider key={axis} label={axis.toUpperCase()} value={part.offset[i]} text={mm(part.offset[i])} min={-20} max={20} step={0.5}
            onChange={(v) => { const o: [number, number, number] = [...part.offset]; o[i] = v; up({ offset: o }); }} />
        ))}
      </Section>
      <Section title={t("insp.rotation")}>
        {(["x", "y", "z"] as const).map((axis, i) => (
          <Slider key={axis} label={axis.toUpperCase()} value={part.rotation[i]} text={`${part.rotation[i]}°`} min={-15} max={15} step={0.5}
            onChange={(v) => { const r: [number, number, number] = [...part.rotation]; r[i] = v; up({ rotation: r }); }} />
        ))}
      </Section>

      <Section title={t("insp.dimensions")}>
        <p className="m-0 font-mono text-[12px] text-muted">{dimensions(slot, cfg, part)}</p>
      </Section>

      {item && (
        <Section title={t("insp.specs")}>
          <p className="m-0 text-[12.5px] leading-snug text-muted">{tx(`part.${item.id}`)}</p>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
            {Object.entries(item.specs).map(([k, v]: [string, SpecValue]) => (
              <div key={k} className="contents">
                <dt className="text-faint">{tx(`spec.${k}`)}</dt>
                <dd className="m-0 text-right">{typeof v === "boolean" ? (v ? t("common.yes") : t("common.no")) : v}</dd>
              </div>
            ))}
            <dt className="text-faint">{t("spec.price")}</dt>
            <dd className="m-0 text-right font-mono">{money(item.price)}</dd>
          </dl>
        </Section>
      )}
    </>
  );
}

function KeyInspector({ keyId, part, cfg }: { keyId: string; part: PartState; cfg: KeyboardConfiguration }) {
  const store = useBuilderStore();
  const { t } = useBT();
  const k = getLayout(cfg.layout).keys.find((x) => x.id === keyId);
  if (!k) return null;
  const o = cfg.keycaps[keyId];
  const base = k.kind === "mod" ? part.props.modColor ?? part.color : k.kind === "accent" ? part.props.accentColor ?? part.color : part.color;
  const color = o?.color ?? base;
  const legend = o?.legend ?? part.props.legendColor ?? "#111111";
  const label = k.keyCode === "Space" ? "space" : k.label;
  return (
    <>
      <div className="flex items-center gap-3">
        <div className="grid h-14 min-w-14 place-items-center rounded-[10px] px-3 font-semibold shadow-inner" style={{ background: color, color: legend, boxShadow: "inset 0 -5px 0 rgba(0,0,0,.25)" }}>{label}</div>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold">{t("insp.key", { label })}</div>
          <div className="text-[12px] text-faint">{`${k.width}u${k.height > 1 ? ` × ${k.height}u` : ""} · ${t(`profile.${part.props.profile ?? "oem"}`)} R${k.profileRow}`}</div>
        </div>
      </div>
      <Section title={t("insp.keyColor")}>
        <Swatches list={(CATALOG_INDEX[part.id]?.colors ?? []).map((c): [string, string] => [c, c])} current={color} onPick={(c) => store.setKeycap(keyId, { color: c })} size={24} />
        <ColorField value={color} onChange={(c) => store.setKeycap(keyId, { color: c })}>{t("insp.keyColor")}</ColorField>
        <ColorField value={legend} onChange={(c) => store.setKeycap(keyId, { legend: c })}>{t("insp.keyLegend")}</ColorField>
      </Section>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => store.setKeycap(keyId, null)} disabled={!o} className="min-h-9 rounded-lg border border-edge bg-raise text-[12px] disabled:opacity-40">{t("insp.keyReset")}</button>
        <button type="button" onClick={() => store.select({ slot: "keycaps" })} className="min-h-9 rounded-lg border border-edge bg-raise text-[12px]">{t("insp.wholeSet")}</button>
      </div>
    </>
  );
}
