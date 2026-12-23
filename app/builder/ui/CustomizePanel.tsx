import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ColorField, Option, cx } from "~/components/ui";
import { useBT } from "../i18n";
import { COLOR_PRESETS, SLOT_MATERIALS } from "../presets";
import { useBuilder, useBuilderStore } from "../store";
import type { FinishId, Slot } from "../types";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 text-[11px] font-semibold tracking-wide text-faint uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Left sidebar in customize mode: colour presets, quick colours and materials, keycap painting. */
export function CustomizePanel() {
  const store = useBuilderStore();
  const { t, tx } = useBT();
  const cfg = useBuilder((s) => s.current);
  const paint = useBuilder((s) => s.paint);
  const kase = cfg.parts.case;
  const caps = cfg.parts.keycaps;

  const quick = (slot: Slot, label: string) => {
    const p = cfg.parts[slot];
    if (!p) return null;
    return (
      <ColorField key={slot} value={slot === "switch" ? p.props.stemColor ?? "#dc2626" : p.color} onChange={(c) => (slot === "switch" ? store.updateProps(slot, { stemColor: c }) : store.updatePart(slot, { color: c }))}>
        {label}
      </ColorField>
    );
  };

  return (
    <div className="thin-scrollbar -mr-2 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-2">
      <Block title={t("custom.presets")}>
        <div className="grid grid-cols-2 gap-1.5">
          {COLOR_PRESETS.map((p) => (
            <motion.button
              key={p.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              aria-pressed={cfg.preset === p.id}
              onClick={() => store.applyPreset(p.id)}
              className={cx("flex flex-col gap-1.5 rounded-[10px] border p-2 text-left text-[12px]", cfg.preset === p.id ? "border-lime bg-chip" : "border-edge bg-raise")}
            >
              <span className="flex h-7 overflow-hidden rounded-md">
                {[p.case, p.alpha, p.mod, p.accent, p.legend].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
              </span>
              <span className="truncate font-medium">{tx(`preset.${p.id}`)}</span>
            </motion.button>
          ))}
        </div>
      </Block>

      <Block title={t("custom.colors")}>
        <div className="grid grid-cols-2 gap-1.5">
          {quick("case", t("custom.case"))}
          {quick("plate", t("custom.plate"))}
          {caps && (
            <>
              <ColorField value={caps.color} onChange={(c) => store.updatePart("keycaps", { color: c })}>{t("insp.alpha")}</ColorField>
              <ColorField value={caps.props.modColor ?? caps.color} onChange={(c) => store.updateProps("keycaps", { modColor: c })}>{t("insp.mod")}</ColorField>
              <ColorField value={caps.props.accentColor ?? caps.color} onChange={(c) => store.updateProps("keycaps", { accentColor: c })}>{t("insp.accent")}</ColorField>
              <ColorField value={caps.props.legendColor ?? "#111111"} onChange={(c) => store.updateProps("keycaps", { legendColor: c })}>{t("insp.legend")}</ColorField>
            </>
          )}
          {quick("switch", t("custom.stem"))}
          {quick("cable", t("custom.cable"))}
          {quick("knob", t("custom.knob"))}
        </div>
        {!kase && <p className="m-0 text-[12px] text-muted">{t("custom.needs", { name: t("slot.case") })}</p>}
      </Block>

      {kase && (
        <Block title={t("custom.caseMaterial")}>
          <div className="grid grid-cols-3 gap-1.5">
            {SLOT_MATERIALS.case.map((m) => (
              <Option key={m} on={kase.material === m} onClick={() => store.updatePart("case", { material: m, finish: m === "clearAcrylic" ? "transparent" : m === "aluminum" || m === "brass" ? "metallic" : m === "acrylic" ? "glossy" : "matte" })} className="px-1 text-[12px]">
                {tx(`mat.${m}`)}
              </Option>
            ))}
          </div>
          <span className="text-[12px] text-muted">{t("custom.caseFinish")}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(["matte", "glossy", "metallic", "transparent", "translucent"] as FinishId[]).map((f) => (
              <Option key={f} on={kase.finish === f} onClick={() => store.updatePart("case", { finish: f })} className="px-1 text-[12px]">{t(`finish.${f}`)}</Option>
            ))}
          </div>
        </Block>
      )}

      {caps && (
        <Block title={t("custom.capMaterial")}>
          <div className="grid grid-cols-2 gap-1.5">
            {SLOT_MATERIALS.keycaps.map((m) => (
              <Option key={m} on={caps.material === m} onClick={() => store.updatePart("keycaps", { material: m, finish: m === "pbt" ? "matte" : "glossy" })} className="text-[12px]">{tx(`mat.${m}`)}</Option>
            ))}
          </div>
        </Block>
      )}

      <Block title={t("custom.paint")}>
        {caps ? (
          <>
            <p className="m-0 text-[12px] text-muted">{t("custom.paintHint")}</p>
            <div className="grid grid-cols-2 gap-1.5">
              <ColorField value={paint.color} onChange={(c) => store.setPaint({ color: c })}>{t("custom.keycapColor")}</ColorField>
              <ColorField value={paint.legend} onChange={(c) => store.setPaint({ legend: c })}>{t("custom.legendColor")}</ColorField>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              aria-pressed={paint.on}
              onClick={() => store.setPaint({ on: !paint.on })}
              className={cx("min-h-10 rounded-lg border-0 font-semibold", paint.on ? "bg-lime text-[#14200a]" : "bg-edge text-fg")}
            >
              {paint.on ? t("custom.paintOn") : t("custom.paintOff")}
            </motion.button>
            {Object.keys(cfg.keycaps).length > 0 && (
              <button type="button" onClick={() => store.clearKeycaps()} className="min-h-9 rounded-lg border border-edge bg-transparent text-[12px]">
                {t("insp.clearPaint")} ({Object.keys(cfg.keycaps).length})
              </button>
            )}
          </>
        ) : (
          <p className="m-0 text-[12px] text-muted">{t("custom.needs", { name: t("slot.keycaps") })}</p>
        )}
      </Block>
    </div>
  );
}
