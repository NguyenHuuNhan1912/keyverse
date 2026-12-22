import { AnimatePresence, motion } from "motion/react";
import { useKv, useStore } from "~/keyverse/store";
import { LAYOUTS, LAYOUT_INDEX, THEMES } from "~/keyverse/keys";
import { useT, type MessageKey } from "~/keyverse/i18n";
import { Segmented } from "./ui";

/** Board size picker: 60% to full size, with a small top-down preview in the current theme. */
export function LayoutPicker({ id }: { id: string }) {
  const store = useStore();
  const t = useT();
  const layout = useKv((s) => s.layout);
  const theme = useKv((s) => THEMES[s.theme] ?? THEMES.matcha);
  const l = LAYOUT_INDEX[layout] ?? LAYOUT_INDEX["75"];
  const pad = 0.45;
  const vw = l.field.w + pad * 2, vh = l.field.d + pad * 2;
  return (
    <div className="flex flex-col gap-2">
      <Segmented
        id={id}
        label={t("layout.title")}
        size="sm"
        value={layout}
        options={LAYOUTS.map((x) => [x.id, x.name])}
        onChange={(v) => store.setLayout(v)}
      />
      <div className="relative grid min-h-[86px] place-items-center overflow-hidden rounded-[10px] bg-raise px-3 py-2.5">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.svg
            key={l.id}
            viewBox={`0 0 ${vw} ${vh}`}
            className="block h-auto max-h-[72px] w-full"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            aria-hidden="true"
          >
            <rect x={0.05} y={0.05} width={vw - 0.1} height={vh - 0.1} rx={0.5} fill={theme.body} stroke={theme.trim} strokeWidth={0.08} />
            {l.keys.map((k) => (
              <rect
                key={k.code}
                x={pad + k.x - k.w / 2 + 0.07}
                y={pad + k.z - k.h / 2 + 0.07}
                width={k.w - 0.14}
                height={k.h - 0.14}
                rx={0.14}
                fill={k.kind === "accent" ? theme.accent : k.kind === "mod" ? theme.mod : theme.alpha}
              />
            ))}
            {l.knob && <circle cx={pad + l.knob[0]} cy={pad + l.knob[1]} r={0.4} fill="#c8d0e0" stroke={theme.body} strokeWidth={0.06} />}
          </motion.svg>
        </AnimatePresence>
      </div>
      <p className="m-0 flex justify-between gap-3 text-[12px] text-muted">
        <span>{t(`layout.${l.id}` as MessageKey)}</span>
        <span className="shrink-0 font-mono">{t("layout.keys", { n: l.keys.length })}</span>
      </p>
    </div>
  );
}
