import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Segmented, Slider, cx } from "~/components/ui";
import { useBT } from "../i18n";
import { BACKGROUNDS, LIGHTINGS, VIEWS } from "../presets";
import { useBuilder, useBuilderStore } from "../store";
import type { LightingId } from "../types";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 text-[11px] font-semibold tracking-wide text-faint uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Left sidebar in the render studio: camera, backdrop, lighting, shadows, turntable and PNG export. */
export function RenderPanel() {
  const store = useBuilderStore();
  const { t } = useBT();
  const render = useBuilder((s) => s.render);
  const view = useBuilder((s) => s.view);
  const name = useBuilder((s) => s.current.name);
  const [scale, setScale] = useState<"1" | "2" | "3">("2");

  const exportPng = () => {
    const url = store.screenshot(Number(scale));
    if (!url) { store.notify("error", "notice.exportFail"); return; }
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^\p{L}\p{N}\-_ ]/gu, "").trim().replace(/\s+/g, "-") || "keyboard"}-render.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    store.notify("ok", "notice.exported");
  };

  return (
    <div className="thin-scrollbar -mr-2 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-2">
      <div>
        <h2 className="m-0 text-sm font-semibold">{t("render.title")}</h2>
        <p className="m-0 mt-1 text-[12px] text-muted">{t("render.hint")}</p>
      </div>
      <Block title={t("render.camera")}>
        <div className="grid grid-cols-3 gap-1.5">
          {VIEWS.map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => store.setView(v)} className={cx("min-h-9 rounded-lg border text-[12px]", view === v ? "border-lime bg-chip" : "border-edge bg-raise text-muted")}>
              {t(`view.${v}` as const)}
            </button>
          ))}
        </div>
      </Block>
      <Block title={t("render.background")}>
        <div className="grid grid-cols-2 gap-1.5">
          {BACKGROUNDS.map((b) => (
            <motion.button
              key={b.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              aria-pressed={render.background === b.id}
              onClick={() => store.setRender({ background: b.id })}
              className={cx("flex flex-col gap-1.5 rounded-[10px] border p-1.5 text-left text-[12px]", render.background === b.id ? "border-lime bg-chip" : "border-edge bg-raise")}
            >
              <span className="h-10 rounded-md" style={{ background: b.swatch }} />
              <span className="px-0.5 font-medium">{t(`render.bg.${b.id}` as const)}</span>
            </motion.button>
          ))}
        </div>
      </Block>
      <Block title={t("render.lighting")}>
        <div className="grid grid-cols-2 gap-1.5">
          {LIGHTINGS.map((l: LightingId) => (
            <button key={l} type="button" aria-pressed={render.lighting === l} onClick={() => store.setRender({ lighting: l })} className={cx("min-h-9 rounded-lg border text-[12px]", render.lighting === l ? "border-lime bg-chip" : "border-edge bg-raise text-muted")}>
              {t(`render.light.${l}` as const)}
            </button>
          ))}
        </div>
      </Block>
      <Block title={t("render.shadows")}>
        <Segmented<"on" | "off"> id="render-shadows" label={t("render.shadows")} size="sm" value={render.shadows ? "on" : "off"} options={[["on", t("common.yes")], ["off", t("common.no")]]} onChange={(v) => store.setRender({ shadows: v === "on" })} />
        {render.shadows && <Slider label={t("render.shadowStrength")} value={render.shadowStrength} text={`${Math.round(render.shadowStrength * 100)}%`} min={0.1} max={1} step={0.01} onChange={(v) => store.setRender({ shadowStrength: v })} />}
      </Block>
      <Block title={t("render.rotation")}>
        <Slider label={t("render.rotation")} value={render.yaw} text={`${render.yaw}°`} min={-180} max={180} step={1} onChange={(v) => store.setRender({ yaw: v })} />
        <button type="button" aria-pressed={render.autoRotate} onClick={() => store.setRender({ autoRotate: !render.autoRotate })} className={cx("min-h-9 rounded-lg border text-[12px]", render.autoRotate ? "border-lime bg-chip" : "border-edge bg-raise text-muted")}>
          {t("render.autoRotate")}
        </button>
      </Block>
      <Block title={t("render.resolution")}>
        <Segmented<"1" | "2" | "3"> id="render-scale" label={t("render.resolution")} size="sm" value={scale} options={[["1", "1×"], ["2", "2×"], ["3", "3×"]]} onChange={setScale} />
        <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={exportPng} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border-0 bg-lime font-semibold text-[#14200a]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3" /></svg>
          {t("render.export")}
        </motion.button>
      </Block>
    </div>
  );
}
