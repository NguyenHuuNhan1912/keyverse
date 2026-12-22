import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useKv, useStore } from "~/keyverse/store";
import { LANG_INDEX } from "~/keyverse/languages";
import { useT } from "~/keyverse/i18n";

export function TypingDeck() {
  return (
    <footer className="flex shrink-0 flex-wrap gap-x-8 gap-y-4 border-t border-line bg-panel px-6 pt-3.5 pb-4">
      <LiveTyping />
      <KeyActivity />
    </footer>
  );
}

/** Re-renders a few times a second while `on`, for clocks. */
export function useNow(on: boolean, ms = 200) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(performance.now()), ms);
    return () => clearInterval(id);
  }, [on, ms]);
  return on ? performance.now() : now;
}

/** The text to copy right now: a typing test's text, the practice sentence, or nothing. */
function useTarget() {
  const practice = useKv((s) => s.practice);
  const prompt = useKv((s) => s.prompt);
  const phase = useKv((s) => s.run.phase);
  const runText = useKv((s) => s.run.text);
  const lang = useKv((s) => s.run.lang);
  const testing = phase === "ready" || phase === "running";
  if (testing) return { target: runText, key: "run" + runText.length + runText.slice(0, 12), testing };
  if (practice) {
    const list = (LANG_INDEX[lang] ?? LANG_INDEX.en).sentences;
    return { target: list[prompt % list.length].normalize("NFC"), key: "p" + lang + prompt, testing };
  }
  return null;
}

function PromptLine({ target, id }: { target: string; id: string }) {
  const t = useT();
  const text = useKv((s) => s.text);
  const box = useRef<HTMLParagraphElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const typed = text.normalize("NFC");
  const runs: { st: number; t: string }[] = [];
  for (let i = 0; i < target.length; i++) {
    const st = i >= typed.length ? (i === typed.length ? 1 : 0) : typed[i] === target[i] ? 2 : 3;
    const last = runs[runs.length - 1];
    if (last && last.st === st) last.t += target[i];
    else runs.push({ st, t: target[i] });
  }
  const fg = ["#A5ADBA", "#080A0F", "#A3E635", "#fda4af"];
  const bg = ["transparent", "#D9F99D", "transparent", "#4c1525"];

  // Long texts show three lines at a time and follow the caret.
  useLayoutEffect(() => {
    const b = box.current, c = cur.current;
    if (!b || !c) return;
    const top = Math.max(0, c.offsetTop - 24);
    if (Math.abs(b.scrollTop - top) > 2) b.scrollTo({ top, behavior: "smooth" });
  }, [typed.length]);

  return (
    <motion.p
      key={id}
      ref={box}
      aria-label={t("deck.textToType")}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="no-scrollbar relative m-0 max-h-[72px] overflow-hidden font-mono text-base leading-6 text-muted"
    >
      {runs.map((r, i) => (
        <span key={i} ref={r.st === 1 ? cur : undefined} style={{ color: fg[r.st], background: bg[r.st] }}>{r.t}</span>
      ))}
    </motion.p>
  );
}

function RunClock() {
  const t = useT();
  const run = useKv((s) => s.run);
  const now = useNow(run.phase === "running", 100);
  const left = run.phase === "running" ? Math.max(0, run.duration - (now - run.startAt) / 1000) : run.duration;
  return (
    <span className={left <= 5 && run.phase === "running" ? "text-rose-300" : "text-lime"}>
      <strong className="font-semibold">{Math.ceil(left)}s</strong> {run.phase === "ready" ? t("deck.startsOnKey") : t("deck.left")}
    </span>
  );
}

function LiveTyping() {
  const store = useStore();
  const t = useT();
  const focus = useKv((s) => s.focus);
  const mir = useKv((s) => s.mir);
  const text = useKv((s) => s.text);
  const wpm = useKv((s) => s.wpm);
  const held = useKv((s) => Object.keys(s.down).length);
  const composing = useKv((s) => s.composing);
  const copied = useKv((s) => s.copied);
  const goal = useTarget();

  // Keep the visible mirror scrolled with the textarea in the same frame, so new lines never flicker.
  useLayoutEffect(() => { store.syncScroll(); }, [mir, store]);

  const taRef = useCallback((el: HTMLTextAreaElement | null) => { store.ta = el; }, [store]);
  const mirrorRef = useCallback((el: HTMLDivElement | null) => { store.mirror = el; }, [store]);

  const typed = text.normalize("NFC");
  let accuracy = "-";
  if (goal && typed.length) {
    let ok = 0;
    for (let i = 0; i < Math.min(typed.length, goal.target.length); i++) if (typed[i] === goal.target[i]) ok++;
    accuracy = Math.round((ok / typed.length) * 100) + "%";
  }

  const field = "absolute inset-0 box-border px-3.5 py-2.5 font-mono text-xl leading-[30px] tracking-normal whitespace-pre-wrap [overflow-wrap:break-word]";

  return (
    <section aria-label="Live typing" className="flex min-w-0 flex-[999_1_520px] flex-col gap-2">
      <AnimatePresence initial={false}>
        {goal && (
          <motion.div key="prompt" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <PromptLine target={goal.target} id={goal.key} />
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div
        className="relative h-[112px] overflow-hidden [@media(min-height:800px)]:h-[142px] rounded-[10px] border bg-raise"
        animate={{ borderColor: focus ? "#84CC16" : "#283447", boxShadow: focus ? "0 0 0 3px rgba(163,230,53,.14)" : "0 0 0 0px rgba(163,230,53,0)" }}
        transition={{ duration: 0.2 }}
      >
        <div ref={mirrorRef} aria-hidden="true" className={field + " overflow-hidden text-fg"}>
          {mir.a}
          <span key={"i" + mir.n} className="kv-in">{mir.ins}</span>
          {mir.ghost && <span key={"g" + mir.g} className="kv-out absolute whitespace-pre">{mir.ghost}</span>}
          {mir.b}
        </div>
        <textarea
          ref={taRef}
          aria-label="Typing area"
          placeholder={goal?.testing ? t("deck.placeholderTest") : t("deck.placeholder")}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          onInput={() => store.syncText()}
          onScroll={store.syncScroll}
          onFocus={() => store.set({ focus: true })}
          onBlur={() => store.set({ focus: false })}
          onCompositionStart={() => store.set({ composing: true })}
          onCompositionEnd={() => { store.set({ composing: false }); store.syncText(); }}
          className={field + " no-scrollbar m-0 h-full w-full resize-none border-0 bg-transparent caret-lime outline-0 [-webkit-text-fill-color:transparent]"}
        />
      </motion.div>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[13px] text-muted">
          {goal?.testing && <RunClock />}
          <Stat value={[...typed].length} label={t("deck.characters")} />
          <Stat value={wpm} label={t("deck.wpm")} />
          {goal && <Stat value={accuracy} label={t("deck.accuracy")} />}
          <Stat value={held} label={t(held === 1 ? "deck.activeKey" : "deck.activeKeys")} />
          {composing && <span className="text-lime">{t("deck.composing")}</span>}
        </div>
        <div className="flex gap-1.5">
          <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => store.copy()} className={"min-h-9 rounded-lg border-0 bg-edge px-3.5 text-[13px] " + (copied === "fail" ? "text-rose-300" : copied === "ok" ? "text-lime" : "")}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={copied || "n"} className="inline-block" initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -6, opacity: 0 }} transition={{ duration: 0.15 }}>
                {copied === "ok" ? t("deck.copied") : copied === "fail" ? t("deck.copyFailed") : copied === "empty" ? t("deck.nothing") : t("deck.copy")}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => store.setText("")} className="min-h-9 rounded-lg border-0 bg-edge px-3.5 text-[13px]">
            {t("deck.clear")}
          </motion.button>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <span>
      <motion.strong key={String(value)} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="font-semibold text-fg">{value}</motion.strong> {label}
    </span>
  );
}

function KeyActivity() {
  const down = useKv((s) => s.down);
  const caps = useKv((s) => s.caps);
  const sticky = useKv((s) => s.sticky);
  const mods: [string, boolean][] = [
    ["Shift", !!(down.ShiftLeft || down.ShiftRight || sticky)],
    ["Ctrl", !!(down.ControlLeft || down.ControlRight)],
    ["Alt", !!(down.AltLeft || down.AltRight)],
    ["Meta", !!(down.MetaLeft || down.MetaRight)],
    ["Caps", caps],
  ];
  return (
    <section aria-label="Key activity" className="flex min-w-0 flex-[1_1_330px] flex-col gap-2.5">
      <div className="grid grid-cols-5 gap-1.5">
        {mods.map(([label, on]) => (
          <motion.div
            key={label}
            animate={{ backgroundColor: on ? "#28401a" : "#151B26", borderColor: on ? "#A3E635" : "#202A39", color: on ? "#e5fbc0" : "#A5ADBA", scale: on ? 1.04 : 1 }}
            transition={{ type: "spring", stiffness: 600, damping: 30 }}
            className="flex min-h-[46px] flex-col items-center justify-center rounded-lg border font-mono text-xs leading-[1.35]"
          >
            <span>{label}</span>
            <span className="font-bold">{on ? "ON" : "OFF"}</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
