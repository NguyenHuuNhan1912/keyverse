import type { Route } from "./+types/settings";
import { useKv, useStore } from "~/keyverse/store";
import { ACCENT, type Quality } from "~/keyverse/config";
import { OutlineButton, PanelTitle, SectionTitle, Slider } from "~/components/ui";
import { SoundControls } from "~/components/SoundControls";
import { useT, type MessageKey } from "~/keyverse/i18n";
import { LayoutPicker } from "~/components/LayoutPicker";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Settings · Keyverse" }];
}

const TOGGLES: [keyof Quality, MessageKey][] = [["bloom", "settings.bloom"], ["shadows", "settings.shadows"], ["legend", "settings.legend"]];

export default function Settings() {
  const store = useStore();
  const t = useT();
  const quality = useKv((s) => s.quality);
  return (
    <div className="flex flex-col gap-3.5">
      <PanelTitle>{t("settings.title")}</PanelTitle>
      <div className="flex flex-col gap-2.5">
        <SectionTitle>{t("layout.title")}</SectionTitle>
        <LayoutPicker id="layout-settings" />
      </div>
      <div className="flex flex-col">
        {TOGGLES.map(([id, label]) => (
          <label key={id} className="flex min-h-12 items-center justify-between gap-3 border-b border-line">
            <span>{t(label)}</span>
            <input
              type="checkbox"
              checked={!!quality[id]}
              onChange={(e) => store.qual({ [id]: e.target.checked })}
              className="h-5 w-5"
              style={{ accentColor: ACCENT }}
            />
          </label>
        ))}
      </div>
      <Slider label={t("settings.travel")} value={quality.travel} min={0.4} max={1.3} text={(quality.travel * 4).toFixed(1) + " mm"} onChange={(v) => store.qual({ travel: v })} />
      <p className="m-0 text-[13px] text-muted">{t("settings.slowHint")}</p>
      <div className="flex flex-col gap-2.5 border-t border-line pt-3.5">
        <SectionTitle>{t("settings.sound")}</SectionTitle>
        <SoundControls />
      </div>
      <OutlineButton onClick={() => store.resetEverything()}>{t("settings.restore")}</OutlineButton>
    </div>
  );
}
