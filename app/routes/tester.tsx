import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect } from "react";
import type { Route } from "./+types/tester";
import { useKv, useStore } from "~/keyverse/store";
import { INDEX, KEYS } from "~/keyverse/keys";
import { DURATIONS, LANGUAGES, LANG_INDEX } from "~/keyverse/languages";
import { GhostButton, OutlineButton, PanelTitle, SectionTitle, Segmented, cx } from "~/components/ui";
import { useNow } from "~/components/TypingDeck";
import { useT, type MessageKey } from "~/keyverse/i18n";

export function meta({}: Route.MetaArgs) {
  return [{ title: "Keyboard Tester · Keyverse" }];
}

function Count({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.35, ease: "easeOut" });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span>{text}</motion.span>;
}

export default function Tester() {
  const store = useStore();
  const t = useT();
  const testTab = useKv((s) => s.testTab);
  return (
    <div className="flex flex-col gap-[18px]">
      <PanelTitle>{t("tester.title")}</PanelTitle>
      <Segmented
        id="test-tab"
        label={t("tester.title")}
        value={testTab}
        options={[["keys", t("tester.keyTab")], ["typing", t("tester.typingTab")]]}
        onChange={(v) => store.setTestTab(v)}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={testTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-[18px]"
        >
          {testTab === "keys" ? <KeyTest /> : <TypingTest />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function KeyTest() {
  const store = useStore();
  const t = useT();
  const tested = useKv((s) => s.tested);
  const test = useKv((s) => s.test);
  const held = useKv((s) => Object.keys(s.down).length);
  useKv((s) => s.layout); // the count follows the board size
  const done = Object.keys(tested).filter((c) => c in INDEX).length;
  const count = KEYS.length;
  const rows: [string, string | number][] = [
    [t("tester.code"), test.code || t("tester.pressAKey")],
    [t("tester.key"), test.key || "-"],
    [t("tester.location"), test.loc ? t(`loc.${test.loc.toLowerCase()}` as MessageKey) : "-"],
    [t("tester.lastHold"), test.hold || "-"],
    [t("tester.heldNow"), held],
    [t("tester.mostAtOnce"), test.max],
  ];
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-[44px] leading-none font-extrabold tracking-[-0.03em]"><Count value={done} /></span>
          <span className="text-muted">{t("tester.ofKeys", { n: count })}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-[3px] bg-edge">
          <motion.div className="h-1.5 bg-lime" initial={false} animate={{ width: `${(done / count) * 100}%` }} transition={{ type: "spring", stiffness: 160, damping: 24 }} />
        </div>
        {done === count && (
          <motion.p initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="m-0 font-mono text-[13px] text-lime">
            {t("tester.allWork")}
          </motion.p>
        )}
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 font-mono text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="m-0 overflow-hidden text-right text-ellipsis whitespace-nowrap">
              <motion.span key={String(v)} className="inline-block" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }}>{v}</motion.span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-1.5 text-[13px] text-muted">
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-cyan" />{t("tester.heldDown")}</span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-lime" />{t("tester.tested")}</span>
        </span>
        <span>{t("tester.systemKeys")}</span>
      </div>
      <OutlineButton onClick={() => store.resetTest()}>{t("tester.startOver")}</OutlineButton>
    </>
  );
}

function TypingTest() {
  const phase = useKv((s) => s.run.phase);
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={phase === "done" ? "done" : phase === "idle" ? "setup" : "live"}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.18 }}
        className="flex flex-col gap-[18px]"
      >
        {phase === "idle" ? <RunSetup /> : phase === "done" ? <RunResults /> : <RunLive />}
      </motion.div>
    </AnimatePresence>
  );
}

function RunSetup() {
  const store = useStore();
  const t = useT();
  const lang = useKv((s) => s.run.lang);
  const duration = useKv((s) => s.run.duration);
  const best = useKv((s) => s.run.best);
  const info = LANG_INDEX[lang];
  return (
    <>
      <div className="flex flex-col gap-2.5">
        <SectionTitle>{t("run.language")}</SectionTitle>
        <div role="group" aria-label={t("run.language")} className="grid grid-cols-2 gap-1.5">
          {LANGUAGES.map((l) => {
            const on = l.id === lang;
            return (
              <motion.button
                key={l.id}
                type="button"
                aria-pressed={on}
                onClick={() => store.setRunOpts({ lang: l.id })}
                whileTap={{ scale: 0.97 }}
                className={cx(
                  "relative flex min-h-12 items-center justify-between gap-2 rounded-lg border px-3 text-left transition-colors duration-150",
                  on ? "border-lime bg-chip text-fg" : "border-edge bg-raise text-muted",
                )}
              >
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-sm">{l.name}</span>
                  <span className="truncate text-[11px] text-faint">{l.english}</span>
                </span>
                <span className={cx("shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase", on ? "bg-lime text-ink" : "bg-edge text-muted")}>{l.code}</span>
              </motion.button>
            );
          })}
        </div>
        <AnimatePresence initial={false}>
          {info?.needs && (
            <motion.p key={info.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="m-0 overflow-hidden text-[13px] text-[#D9F99D]">
              {t(`needs.${info.id}` as MessageKey)}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <div className="flex flex-col gap-2.5">
        <SectionTitle>{t("run.duration")}</SectionTitle>
        <Segmented
          id="run-duration"
          label={t("run.duration")}
          value={String(duration)}
          options={DURATIONS.map(([s, t]) => [String(s), t])}
          onChange={(v) => store.setRunOpts({ duration: Number(v) })}
        />
      </div>
      <motion.button
        type="button"
        onClick={() => store.startRun()}
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.97 }}
        className="min-h-12 rounded-lg border-0 bg-lime text-base font-semibold text-ink shadow-[0_6px_24px_-8px_rgba(163,230,53,.6)]"
      >
        {t("run.start", { name: info?.name ?? "English" })}
      </motion.button>
      <p className="m-0 text-[13px] text-muted">
        {best[lang] ? <>{t("run.best", { name: info?.name ?? "" })} <span className="font-mono text-lime">{best[lang]} {info?.cjk ? "CPM" : "WPM"}</span></> : t("run.setupHint")}
      </p>
    </>
  );
}

function RunLive() {
  const store = useStore();
  const t = useT();
  const run = useKv((s) => s.run);
  const text = useKv((s) => s.text);
  const now = useNow(run.phase === "running", 100);
  const info = LANG_INDEX[run.lang];
  const elapsed = run.phase === "running" ? Math.min(run.duration, (now - run.startAt) / 1000) : 0;
  const left = run.duration - elapsed;
  const typed = text.normalize("NFC");
  let correct = 0;
  for (let i = 0; i < Math.min(typed.length, run.text.length); i++) if (typed[i] === run.text[i]) correct++;
  const minutes = Math.max(elapsed, 1) / 60;
  const speed = info?.cjk ? Math.round(correct / minutes) : Math.round(correct / 5 / minutes);
  const accuracy = typed.length ? Math.round((correct / typed.length) * 100) : 100;
  const progress = run.text.length ? Math.min(1, typed.length / run.text.length) : 0;
  return (
    <>
      <div className="flex items-center justify-between font-mono text-[13px] text-muted">
        <span>{info?.name} · {run.duration}s</span>
        <span className={run.phase === "running" ? "text-lime" : "text-[#D9F99D]"}>{run.phase === "running" ? t("run.running") : t("run.ready")}</span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className={cx("text-[64px] leading-none font-extrabold tracking-[-0.04em] tabular-nums", left <= 5 && run.phase === "running" ? "text-rose-300" : "text-fg")}>
            {Math.ceil(left)}
          </span>
          <span className="text-[13px] text-muted">{t("run.secondsLeft")}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-right font-mono text-[13px]">
          <span className="text-2xl font-bold text-fg tabular-nums">{run.phase === "running" ? speed : "-"}</span>
          <span className="text-2xl font-bold text-fg tabular-nums">{accuracy}%</span>
          <span className="text-muted">{info?.cjk ? "CPM" : "WPM"}</span>
          <span className="text-muted">{t("deck.accuracy")}</span>
        </div>
      </div>
      <div className="h-1.5 overflow-hidden rounded-[3px] bg-edge">
        <motion.div className="h-1.5 bg-lime" initial={false} animate={{ width: `${(elapsed / run.duration) * 100}%` }} transition={{ duration: 0.12, ease: "linear" }} />
      </div>
      <div className="flex items-center gap-2 text-[13px] text-muted">
        <span>{t("run.text")}</span>
        <div className="h-1 flex-1 overflow-hidden rounded-sm bg-edge">
          <motion.div className="h-1 bg-[#D9F99D]" initial={false} animate={{ width: `${progress * 100}%` }} />
        </div>
        <span className="font-mono">{Math.round(progress * 100)}%</span>
      </div>
      <p className="m-0 text-[13px] text-muted">
        {run.phase === "ready"
          ? t("run.readyHint")
          : t("run.goingHint")}
        {info?.needs && <span className="mt-1 block text-[#D9F99D]">{t(`needs.${info.id}` as MessageKey)}</span>}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <GhostButton onClick={() => store.startRun()}>{t("run.restart")}</GhostButton>
        <GhostButton onClick={() => store.stopRun()}>{t("run.stop")}</GhostButton>
      </div>
    </>
  );
}

function RunResults() {
  const store = useStore();
  const t = useT();
  const run = useKv((s) => s.run);
  const r = run.result;
  const info = LANG_INDEX[run.lang];
  if (!r) return null;
  const main = info?.cjk ? r.cpm : r.wpm;
  const unit = info?.cjk ? "CPM" : "WPM";
  const rows: [string, string | number][] = [
    [info?.cjk ? "WPM" : "CPM", info?.cjk ? r.wpm : r.cpm],
    [t("deck.accuracy"), r.accuracy + "%"],
    [t("run.correct"), r.correct],
    [t("run.errors"), r.errors],
    [t("run.time"), r.seconds + "s"],
    [t("run.bestRow"), (run.best[run.lang] || main) + " " + unit],
  ];
  return (
    <>
      <div className="flex items-center justify-between font-mono text-[13px] text-muted">
        <span>{info?.name} · {run.duration}s</span>
        {r.best && (
          <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 18 }} className="rounded bg-lime px-2 py-0.5 font-semibold text-ink">
            {t("run.newBest")}
          </motion.span>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[64px] leading-none font-extrabold tracking-[-0.04em] text-lime"><Count value={main} /></span>
        <span className="text-muted">{unit}</span>
      </div>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 font-mono text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="m-0 text-right">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-2 gap-2">
        <motion.button type="button" onClick={() => store.startRun()} whileTap={{ scale: 0.97 }} className="min-h-11 rounded-lg border-0 bg-lime font-semibold text-ink">
          {t("run.again")}
        </motion.button>
        <GhostButton onClick={() => { store.stopRun(); store.setText(""); }}>{t("run.languages")}</GhostButton>
      </div>
    </>
  );
}
