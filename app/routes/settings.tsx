import type { Route } from "./+types/settings";
import { useKv, useStore } from "~/keyverse/store";
import { ACCENT, type Quality } from "~/keyverse/config";
import { OutlineButton, PanelTitle, SectionTitle, Slider } from "~/components/ui";
import { SoundControls } from "~/components/SoundControls";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Settings · Keyverse" }];
}

const TOGGLES: [keyof Quality, string][] = [["bloom", "Light glow"], ["shadows", "Soft shadows"], ["legend", "Lit legends"]];

export default function Settings() {
  const store = useStore();
  const quality = useKv((s) => s.quality);
  return (
    <div className="flex flex-col gap-3.5">
      <PanelTitle>Settings</PanelTitle>
      <div className="flex flex-col">
        {TOGGLES.map(([id, label]) => (
          <label key={id} className="flex min-h-12 items-center justify-between gap-3 border-b border-line">
            <span>{label}</span>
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
      <Slider label="Key travel" value={quality.travel} min={0.4} max={1.3} text={(quality.travel * 4).toFixed(1) + " mm"} onChange={(v) => store.qual({ travel: v })} />
      <p className="m-0 text-[13px] text-muted">If the board feels slow, turn off glow first, then shadows.</p>
      <div className="flex flex-col gap-2.5 border-t border-line pt-3.5">
        <SectionTitle>Typing sound</SectionTitle>
        <SoundControls />
      </div>
      <OutlineButton onClick={() => store.resetEverything()}>Restore defaults</OutlineButton>
    </div>
  );
}
