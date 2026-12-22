import { createContext, useContext, useSyncExternalStore } from "react";
import { Engine, webglAvailable } from "./engine";
import { KEYS, INDEX, LAYOUT, LAYOUT_INDEX, THEMES, charFor, codeForChar, resolve, setLayout as applyLayoutKeys } from "./keys";
import { LIGHT, QUALITY, type LightCfg, type Quality, type View } from "./config";
import { KeySound, SOUND, type SoundCfg } from "./sound";
import { LANG_INDEX, buildText } from "./languages";

export interface RunResult { wpm: number; cpm: number; accuracy: number; correct: number; errors: number; seconds: number; best: boolean }

/** A timed typing test: idle → ready (text shown) → running (first key typed) → done. */
export interface TypingRun {
  lang: string;
  duration: number;
  phase: "idle" | "ready" | "running" | "done";
  text: string;
  startAt: number;
  result: RunResult | null;
  /** Best WPM per language (CPM for Chinese and Japanese). */
  best: Record<string, number>;
}

export type TabId = "studio" | "tester" | "rgb" | "themes" | "settings";
export type EditTool = "select" | "paint" | "erase";

export interface Mirror { a: string; ins: string; ghost: string; b: string; n: number; g: number }

export interface KvState {
  tab: TabId;
  rgbTab: "fx" | "keys";
  tool: EditTool;
  view: View;
  narrow: boolean;
  noGL: boolean;
  ready: boolean;
  cfg: LightCfg;
  over: Record<string, string>;
  theme: string;
  /** Board size: "60", "65", "75", "tkl" or "full". */
  layout: string;
  /** Picking a theme also sets the lighting colours that suit it. */
  matchLight: boolean;
  quality: Quality;
  sound: SoundCfg;
  testTab: "keys" | "typing";
  run: TypingRun;
  paint: string;
  sel: string[];
  pop: { x: number; y: number } | null;
  text: string;
  mir: Mirror;
  wpm: number;
  composing: boolean;
  focus: boolean;
  /** Result of the last Copy text press, shown on the button for a moment. */
  copied: "" | "ok" | "fail" | "empty";
  practice: boolean;
  prompt: number;
  down: Record<string, true>;
  last: string;
  lastId: number;
  caps: boolean;
  sticky: boolean;
  tested: Record<string, boolean>;
  test: { code: string; key: string; loc: string; hold: string; max: number };
}

const STORE_KEY = "keyverse-v2";
/** Older saves: only sound, quality and typing scores carry over, so the matcha look becomes the default. */
const OLD_KEY = "keyverse-v1";
const NAMES: Record<string, string> = { ControlLeft: "ctrl", ControlRight: "ctrl", Space: "space", Escape: "esc" };
const PANEL_W = 336;

let uid = 0;

export class KeyverseStore {
  state: KvState = {
    tab: "studio", rgbTab: "fx", tool: "select", view: "studio", narrow: false, noGL: false, ready: false,
    cfg: { ...LIGHT }, over: {}, theme: "matcha", layout: "75", matchLight: true, quality: { ...QUALITY }, sound: { ...SOUND },
    testTab: "keys", run: { lang: "en", duration: 30, phase: "idle", text: "", startAt: 0, result: null, best: {} },
    paint: "#A3E635", sel: [], pop: null,
    text: "", mir: { a: "", ins: "", ghost: "", b: "", n: 0, g: 0 }, wpm: 0, composing: false, focus: false, copied: "",
    practice: false, prompt: 0,
    down: {}, last: "", lastId: 0, caps: false, sticky: false, tested: {},
    test: { code: "", key: "", loc: "", hold: "", max: 0 },
  };

  eng: Engine | null = null;
  private stage: HTMLElement | null = null;
  ta: HTMLTextAreaElement | null = null;
  mirror: HTMLDivElement | null = null;
  audio = new KeySound();

  private listeners = new Set<() => void>();
  private downAt: Record<string, number> = {};
  private activeMs = 0;
  private lastInput = 0;
  private sawKey = -1e4;
  private timers: Record<string, ReturnType<typeof setTimeout>> = {};

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  set(patch: Partial<KvState> | ((s: KvState) => Partial<KvState>)) {
    const p = typeof patch === "function" ? patch(this.state) : patch;
    this.state = { ...this.state, ...p };
    this.listeners.forEach((l) => l());
  }

  private later(name: string, ms: number, fn: () => void) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(fn, ms);
  }

  // ---------- lifecycle ----------

  load() {
    try {
      let saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!saved) {
        const old = JSON.parse(localStorage.getItem(OLD_KEY) || "{}") || {};
        saved = { quality: old.quality, sound: old.sound, typing: old.typing };
      }
      if (saved.layout && LAYOUT_INDEX[saved.layout] && saved.layout !== LAYOUT.id) this.setLayout(saved.layout);
      this.set({
        cfg: { ...LIGHT, ...(saved.cfg || {}) },
        over: saved.over || {},
        theme: saved.theme && THEMES[saved.theme] ? saved.theme : "matcha",
        matchLight: saved.matchLight ?? true,
        quality: { ...QUALITY, ...(saved.quality || {}) },
        sound: { ...SOUND, ...(saved.sound || {}) },
        run: { ...this.state.run, ...(saved.typing || {}) },
      });
      const s = this.state;
      this.audio.set(s.sound);
      this.eng?.setLight(s.cfg);
      this.eng?.setOverrides(s.over);
      this.eng?.setTheme(s.theme);
      this.eng?.setQuality(s.quality);
    } catch {
      /* storage unavailable: keep defaults */
    }
  }

  private save() {
    this.later("save", 300, () => {
      const { cfg, over, theme, layout, matchLight, quality, sound, run } = this.state;
      const typing = { lang: run.lang, duration: run.duration, best: run.best };
      try { localStorage.setItem(STORE_KEY, JSON.stringify({ cfg, over, theme, layout, matchLight, quality, sound, typing })); } catch { /* ignore */ }
    });
  }

  attach(stage: HTMLElement) {
    this.stage = stage;
    if (this.eng) return;
    if (!webglAvailable()) { this.set({ noGL: true }); return; }
    try {
      this.eng = new Engine(stage, {
        keyDown: (c) => this.press(c, null),
        keyUp: (c) => this.unpress(c),
        tap: (c) => this.tap(c),
        paint: (c) => this.paintKey(c),
        select: (c, add) => (c ? this.selectKey(c, add) : this.select([])),
        knob: (b) => this.light({ brightness: Math.round(b * 100) / 100 }),
        camera: () => this.placePop(),
        focus: () => this.ta?.focus({ preventScroll: true }),
      });
    } catch (err) {
      console.error(err);
      this.set({ noGL: true });
      return;
    }
    const s = this.state;
    this.eng.setLight(s.cfg);
    this.eng.setOverrides(s.over);
    this.eng.setTheme(s.theme);
    this.eng.setQuality(s.quality);
    this.eng.setView(s.view);
    this.eng.setInset(s.narrow ? 0 : PANEL_W, s.narrow ? 10 : 22);
    this.syncTool();
    this.set({ ready: true });
  }

  detach() {
    Object.values(this.timers).forEach(clearTimeout);
    this.eng?.dispose();
    this.eng = null;
  }

  setNarrow(narrow: boolean) {
    if (narrow !== this.state.narrow) this.set({ narrow });
    this.eng?.setInset(narrow ? 0 : PANEL_W, narrow ? 10 : 22);
  }

  // ---------- keys ----------

  keyEvent(e: KeyboardEvent, isDown: boolean) {
    const caps = e.getModifierState ? e.getModifierState("CapsLock") : this.state.caps;
    if (caps !== this.state.caps) { this.set({ caps }); this.eng?.setCaps(caps); }
    const code = resolve(e.code || "");
    if (!code) return;
    this.sawKey = performance.now();
    if (code === "CapsLock") {
      if (isDown && !e.repeat) { this.press(code, e); this.later("caps", 140, () => this.unpress(code)); }
      return;
    }
    if (isDown) {
      if (!e.repeat) this.press(code, e);
    } else {
      this.unpress(code);
      // macOS drops keyup for keys held together with Command.
      if (/^Meta/.test(code)) Object.keys(this.downAt).forEach((c) => { if (!/^(Shift|Control|Alt|Meta)/.test(c)) this.unpress(c); });
    }
  }

  label(code: string) {
    return NAMES[code] || KEYS[INDEX[code]]?.label || code;
  }

  press(code: string, src: KeyboardEvent | null) {
    if (this.downAt[code]) return;
    this.downAt[code] = performance.now();
    this.eng?.press(code);
    this.audio.down(code);
    this.set((s) => {
      const down = { ...s.down, [code]: true as const };
      const n = Object.keys(down).length;
      const shift = down.ShiftLeft || down.ShiftRight || s.sticky;
      const typed = charFor(code, !!shift, s.caps);
      const shown = typed.trim() ? typed : this.label(code);
      const tested = s.tested[code] ? s.tested : { ...s.tested, [code]: true };
      if (s.tab === "tester" && s.testTab === "keys") this.eng?.setTester(tested);
      const id = ++uid;
      return {
        down, last: shown, lastId: id, tested,
        test: {
          ...s.test,
          code: src ? src.code : code,
          key: src ? (src.key === " " ? "Space" : src.key) : shown,
          loc: src ? ["Standard", "Left", "Right", "Numpad"][src.location] || "Standard" : "Clicked",
          max: Math.max(s.test.max, n),
        },
      };
    });
  }

  unpress(code: string) {
    const t = this.downAt[code];
    if (!t) return;
    delete this.downAt[code];
    this.eng?.release(code);
    this.audio.up(code);
    this.set((s) => {
      const down = { ...s.down };
      delete down[code];
      return { down, test: { ...s.test, hold: Math.round(performance.now() - t) + " ms" } };
    });
  }

  releaseAll = () => {
    this.downAt = {};
    this.eng?.releaseAll();
    if (Object.keys(this.state.down).length) this.set({ down: {} });
  };

  /** A click on a cap types into the same text area. */
  tap(code: string) {
    const s = this.state, ta = this.ta;
    if (!ta) return;
    if (code === "CapsLock") { this.set({ caps: !s.caps }); this.eng?.setCaps(!s.caps); return; }
    if (/^Shift/.test(code)) { this.set({ sticky: !s.sticky }); return; }
    const a = ta.selectionStart, b = ta.selectionEnd;
    if (code === "Backspace") { if (a !== b) ta.setRangeText("", a, b, "end"); else if (a > 0) ta.setRangeText("", a - 1, a, "end"); }
    else if (code === "Delete") ta.setRangeText("", a, a !== b ? b : a + 1, "end");
    else if (code === "ArrowLeft") ta.setSelectionRange(Math.max(0, a - 1), Math.max(0, a - 1));
    else if (code === "ArrowRight") ta.setSelectionRange(b + 1, b + 1);
    else {
      const ch = charFor(code, s.sticky, s.caps);
      if (!ch) return;
      ta.setRangeText(ch, a, b, "end");
    }
    if (s.sticky) this.set({ sticky: false });
    this.syncText(true);
  }

  // ---------- typing ----------

  /** The browser owns the text (so IMEs compose correctly); we only diff what it reports. */
  syncText(fromTap = false) {
    if (!this.ta) return;
    const now = performance.now(), next = this.ta.value, prev = this.state.text;
    if (next === prev) return;
    let p = 0;
    const max = Math.min(prev.length, next.length);
    while (p < max && prev[p] === next[p]) p++;
    let q = 0;
    while (q < max - p && prev[prev.length - 1 - q] === next[next.length - 1 - q]) q++;
    const ins = next.slice(p, next.length - q), gone = prev.slice(p, prev.length - q);
    if (ins.length === 1 && !fromTap && now - this.sawKey > 400) {
      const c = codeForChar(ins);
      if (c) { this.press(c, null); setTimeout(() => this.unpress(c), 110); }
    }
    if (!next) { this.activeMs = 0; this.lastInput = 0; }
    else { if (this.lastInput) this.activeMs += Math.min(2000, now - this.lastInput); this.lastInput = now; }
    const wpm = next.length > 1 && this.activeMs > 400 ? Math.round(next.length / 5 / (this.activeMs / 60000)) : 0;
    this.set((s) => ({
      text: next, wpm,
      mir: {
        a: next.slice(0, p), ins, ghost: ins ? "" : gone.slice(0, 24),
        b: next.slice(next.length - q) + (next.endsWith("\n") ? "\u200b" : ""),
        n: s.mir.n + (ins ? 1 : 0), g: s.mir.g + 1,
      },
    }));
    requestAnimationFrame(this.syncScroll);
    this.runTick(next);
  }

  syncScroll = () => {
    if (this.mirror && this.ta) this.mirror.scrollTop = this.ta.scrollTop;
  };

  setText(v: string) {
    if (!this.ta) return;
    this.ta.value = v;
    this.syncText(true);
    this.ta.focus({ preventScroll: true });
  }

  async copy() {
    const text = this.state.text;
    let ok = false;
    if (text) {
      try {
        if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; }
      } catch { /* fall back below */ }
      if (!ok) {
        // Older browsers and plain-http pages: copy from a hidden field so the typing area keeps its caret.
        const tmp = document.createElement("textarea");
        tmp.value = text;
        tmp.setAttribute("readonly", "");
        tmp.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none";
        document.body.appendChild(tmp);
        tmp.select();
        try { ok = document.execCommand("copy"); } catch { ok = false; }
        tmp.remove();
      }
    }
    this.set({ copied: !text ? "empty" : ok ? "ok" : "fail" });
    this.later("copy", 1400, () => this.set({ copied: "" }));
  }


  setPractice(on: boolean) {
    if (on) this.stopRun();
    this.set({ practice: on });
    if (on) this.setText("");
  }

  // ---------- typing test ----------

  setTestTab(testTab: "keys" | "typing") {
    this.set({ testTab });
    this.syncTool();
  }

  setRunOpts(patch: { lang?: string; duration?: number }) {
    // Practice sentences follow the language too: start the new one from the top.
    if (patch.lang && patch.lang !== this.state.run.lang && this.state.practice) { this.set({ prompt: 0 }); this.setText(""); }
    this.set((s) => ({ run: { ...s.run, ...patch, phase: s.run.phase === "done" ? "idle" : s.run.phase } }));
    this.save();
  }

  /** Shows a fresh text in the chosen language; the clock starts with the first key. */
  startRun() {
    clearTimeout(this.timers.run);
    const { lang, duration } = this.state.run;
    this.set((s) => ({ practice: false, run: { ...s.run, phase: "ready", text: buildText(lang, duration), startAt: 0, result: null } }));
    this.setText("");
  }

  stopRun() {
    clearTimeout(this.timers.run);
    if (this.state.run.phase !== "idle") this.set((s) => ({ run: { ...s.run, phase: "idle", text: "", result: null } }));
  }

  private runTick(typed: string) {
    const r = this.state.run;
    if (r.phase === "ready" && typed.length) {
      this.set((s) => ({ run: { ...s.run, phase: "running", startAt: performance.now() } }));
      this.later("run", r.duration * 1000, () => this.finishRun());
    } else if (r.phase === "running" && !this.state.composing && typed.normalize("NFC").length >= r.text.length) {
      this.finishRun();
    }
  }

  finishRun() {
    const r = this.state.run;
    if (r.phase !== "running") return;
    clearTimeout(this.timers.run);
    const typed = this.state.text.normalize("NFC");
    const seconds = Math.max(0.5, Math.min(r.duration, (performance.now() - r.startAt) / 1000));
    let correct = 0;
    for (let i = 0; i < Math.min(typed.length, r.text.length); i++) if (typed[i] === r.text[i]) correct++;
    const minutes = seconds / 60;
    const wpm = Math.round(correct / 5 / minutes);
    const cpm = Math.round(correct / minutes);
    const score = /^(ja|zh)$/.test(r.lang) ? cpm : wpm;
    const best = score > (r.best[r.lang] || 0);
    this.set((s) => ({
      run: {
        ...s.run,
        phase: "done",
        best: best ? { ...s.run.best, [r.lang]: score } : s.run.best,
        result: { wpm, cpm, accuracy: typed.length ? Math.round((correct / typed.length) * 100) : 0, correct, errors: typed.length - correct, seconds: Math.round(seconds), best },
      },
    }));
    this.ta?.blur();
    this.save();
  }

  nextPrompt() {
    this.set((s) => ({ prompt: (s.prompt + 1) % (LANG_INDEX[s.run.lang] ?? LANG_INDEX.en).sentences.length }));
    this.setText("");
  }

  // ---------- lighting ----------

  light(patch: Partial<LightCfg>) {
    this.set((s) => {
      const cfg = { ...s.cfg, ...patch };
      this.eng?.setLight(cfg);
      return { cfg };
    });
    this.save();
  }

  overrides(fn: (o: Record<string, string>) => Record<string, string>) {
    this.set((s) => {
      const over = fn({ ...s.over });
      this.eng?.setOverrides(over);
      return { over };
    });
    this.save();
  }

  private wake() {
    if (this.state.cfg.mode === "off") this.light({ mode: "static" });
  }

  paintKey(code: string) {
    const erase = this.state.tool === "erase", c = this.state.paint;
    if (!erase) this.wake();
    this.overrides((o) => { if (erase) delete o[code]; else o[code] = c; return o; });
  }

  colorKeys(codes: string[], hex: string | null) {
    if (hex) this.wake();
    this.overrides((o) => { codes.forEach((c) => { if (hex) o[c] = hex; else delete o[c]; }); return o; });
  }

  applyPaint(hex: string) {
    this.set({ paint: hex });
    this.colorKeys(this.state.sel, hex);
  }

  select(sel: string[]) {
    this.eng?.setSelection(sel);
    this.set({ sel });
    this.placePop();
  }

  selectKey(code: string, add: boolean) {
    const { sel } = this.state;
    this.select(add ? (sel.includes(code) ? sel.filter((c) => c !== code) : [...sel, code]) : sel.length === 1 && sel[0] === code ? [] : [code]);
  }

  selectAll() {
    this.setTool("select");
    this.select(KEYS.map((k) => k.code));
  }

  placePop() {
    const { sel, pop, narrow } = this.state;
    const eng = this.eng;
    if (!sel.length || !eng) { if (pop) this.set({ pop: null }); return; }
    const p = eng.project(sel[sel.length - 1]);
    if (!p) return;
    const right = eng.w - (narrow ? 0 : PANEL_W) - 262;
    const above = p.y - 158;
    const x = Math.round(Math.max(10, Math.min(right, p.x - 126)));
    const y = Math.round(above > 8 ? above : Math.min(eng.h - 160, p.y + 60));
    if (!pop || pop.x !== x || pop.y !== y) this.set({ pop: { x, y } });
  }

  preset(name: string) {
    const o: Record<string, string> = {};
    const all = (h: string) => KEYS.forEach((k) => { o[k.code] = h; });
    const put = (h: string, l: string[]) => l.forEach((c) => { o[c] = h; });
    if (name === "wasd") { all("#17133a"); put("#22D3EE", ["KeyW", "KeyA", "KeyS", "KeyD"]); put("#8B5CF6", ["Space", "ShiftLeft", "ControlLeft", "Escape"]); }
    if (name === "fps") {
      all("#0b1d26");
      put("#A3E635", ["KeyW", "KeyA", "KeyS", "KeyD"]);
      put("#F43F5E", ["KeyR", "KeyQ", "KeyE", "KeyF", "KeyG"]);
      put("#FBBF24", ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"]);
      put("#22D3EE", ["ShiftLeft", "ControlLeft", "Space", "KeyC", "Tab"]);
    }
    if (name === "white") all("#dfe6f2");
    if (name === "matcha") KEYS.forEach((k) => { o[k.code] = k.kind === "accent" ? "#ecfccb" : k.kind === "mod" ? "#3f6212" : "#84cc16"; });
    this.wake();
    this.overrides(() => o);
    this.select([]);
  }

  resetKeys() {
    this.overrides(() => ({}));
    this.select([]);
  }

  // ---------- navigation / modes ----------

  private syncTool() {
    const { tab, rgbTab, tool, tested, testTab } = this.state;
    const eng = this.eng;
    if (!eng) return;
    const edit = tab === "rgb" && rgbTab === "keys";
    eng.tool = edit ? tool : "type";
    eng.setTester(tab === "tester" && testTab === "keys" ? tested : null);
    if (!edit || tool !== "select") this.select([]);
  }

  setTab(tab: TabId) {
    if (tab === this.state.tab && this.eng) return;
    this.set({ tab });
    this.syncTool();
  }

  setRgbTab(rgbTab: "fx" | "keys") {
    this.set({ rgbTab });
    this.syncTool();
  }

  setTool(tool: EditTool) {
    this.set({ tool });
    this.syncTool();
  }

  setView(view: View) {
    this.set({ view });
    this.eng?.setView(view);
  }

  /** Swaps the board for another size; the 3D scene is rebuilt around the new keys. */
  setLayout(id: string) {
    if (!LAYOUT_INDEX[id]) return;
    if (id === LAYOUT.id && id === this.state.layout) return;
    applyLayoutKeys(id);
    this.downAt = {};
    this.set({ layout: id, down: {}, sel: [], pop: null });
    if (this.eng && this.stage) {
      this.eng.dispose();
      this.eng = null;
      this.attach(this.stage);
    }
    this.save();
  }

  setTheme(theme: string) {
    this.set({ theme });
    this.eng?.setTheme(theme);
    const t = THEMES[theme];
    if (t && this.state.matchLight) this.light({ color: t.glow[0], color2: t.glow[1] });
    this.save();
  }

  setMatchLight(on: boolean) {
    this.set({ matchLight: on });
    const t = THEMES[this.state.theme];
    if (on && t) this.light({ color: t.glow[0], color2: t.glow[1] });
    this.save();
  }

  setSound(patch: Partial<SoundCfg>, preview = false) {
    this.set((s) => ({ sound: { ...s.sound, ...patch } }));
    this.audio.set(this.state.sound);
    if (preview) this.audio.preview();
    this.save();
  }

  qual(patch: Partial<Quality>) {
    this.set((s) => {
      const quality = { ...s.quality, ...patch };
      this.eng?.setQuality(quality);
      return { quality };
    });
    this.save();
  }

  resetTest() {
    this.set({ tested: {}, test: { code: "", key: "", loc: "", hold: "", max: 0 } });
    this.eng?.setTester({});
  }

  resetEverything() {
    this.light(LIGHT);
    this.overrides(() => ({}));
    this.set({ matchLight: true });
    this.setLayout("75");
    this.setTheme("matcha");
    this.qual(QUALITY);
    this.setSound(SOUND);
  }
}

export const KvContext = createContext<KeyverseStore | null>(null);

export function useStore(): KeyverseStore {
  const s = useContext(KvContext);
  if (!s) throw new Error("useStore must be used inside <KvContext.Provider>");
  return s;
}

/** Subscribe to one slice of the store. The selector must return a stable value (a primitive or a stored object). */
export function useKv<T>(sel: (s: KvState) => T): T {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, () => sel(store.state), () => sel(store.state));
}
