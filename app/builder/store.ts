// State for the Keyboard Builder Studio: the saved builds, the build being edited, and the workspace UI.
import { createContext, useContext, useSyncExternalStore } from "react";
import { CATALOG_INDEX, categoryOf } from "./catalog";
import { keyCount } from "./layout";
import { brokenParts, checkItem, dependents } from "./compat";
import { COLOR_PRESETS } from "./presets";
import { emptyBuild, partFromItem, readBuild, sampleBuild, uid, type Json } from "./schema";
import { STEPS, stepDone } from "./steps";
import {
  CONFIG_SCHEMA,
  type CaseItem, type Category, type CompatIssue, type KeyboardConfiguration, type Mode, type PartProps, type PartState,
  type RenderSettings, type Selection, type Slot, type ViewId,
} from "./types";

const STORE_KEY = "keyverse-builder-v1";

export interface Notice {
  id: number;
  kind: "ok" | "error" | "info";
  /** Translation key and placeholder values. */
  key: string;
  vars?: Record<string, string | number>;
  /** Extra lines, already translated keys with their values. */
  issues?: CompatIssue[];
}

export interface SceneHandle {
  screenshot(scale: number): string | null;
}

export interface BuilderState {
  builds: KeyboardConfiguration[];
  current: KeyboardConfiguration;
  dirty: boolean;
  mode: Mode;
  category: Category;
  search: string;
  selection: Selection | null;
  exploded: boolean;
  explodeAmount: number;
  view: ViewId;
  /** Bumped to move the camera again when the same view is picked twice. */
  viewNonce: number;
  render: RenderSettings;
  notice: Notice | null;
  paint: { on: boolean; color: string; legend: string };
  /** Last install / removal, so the scene can animate it. */
  fx: { slot: Slot; kind: "install" | "remove"; n: number } | null;
  ready: boolean;
  noGL: boolean;
}

const DEFAULT_RENDER: RenderSettings = { background: "dark", lighting: "softbox", shadows: true, shadowStrength: 0.55, yaw: 0, autoRotate: false };

export class BuilderStore {
  state: BuilderState;
  private listeners = new Set<() => void>();
  private scene: SceneHandle | null = null;
  private noticeTimer = 0;
  private saveTimer = 0;
  private noticeId = 0;
  private fxN = 0;

  constructor() {
    const first = sampleBuild("Matcha 75");
    this.state = {
      builds: [],
      current: first,
      dirty: false,
      mode: "assemble",
      category: "cases",
      search: "",
      selection: null,
      exploded: false,
      explodeAmount: 0.6,
      view: "threeQuarter",
      viewNonce: 0,
      render: DEFAULT_RENDER,
      notice: null,
      paint: { on: false, color: "#A3E635", legend: "#1c2a08" },
      fx: null,
      ready: false,
      noGL: false,
    };
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getState = () => this.state;

  private set(patch: Partial<BuilderState> | ((s: BuilderState) => Partial<BuilderState>)) {
    const p = typeof patch === "function" ? patch(this.state) : patch;
    this.state = { ...this.state, ...p };
    for (const fn of this.listeners) fn();
  }

  attachScene(scene: SceneHandle | null) {
    this.scene = scene;
  }

  setReady(ready: boolean, noGL = false) {
    this.set({ ready, noGL });
  }

  // ---------------------------------------------------------------------------- persistence

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null") as Json;
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        const builds = Array.isArray(raw.builds) ? raw.builds.map((b) => readBuild(b)).filter((b): b is KeyboardConfiguration => !!b) : [];
        const draft = readBuild(raw.draft);
        const r = raw.render;
        const render: RenderSettings = { ...DEFAULT_RENDER };
        if (r && typeof r === "object" && !Array.isArray(r)) {
          if (typeof r.background === "string" && ["dark", "white", "gradient", "desk", "future"].includes(r.background)) render.background = r.background as RenderSettings["background"];
          if (typeof r.lighting === "string" && ["softbox", "dramatic", "neon", "daylight"].includes(r.lighting)) render.lighting = r.lighting as RenderSettings["lighting"];
          if (typeof r.shadows === "boolean") render.shadows = r.shadows;
          if (typeof r.shadowStrength === "number") render.shadowStrength = Math.min(1, Math.max(0, r.shadowStrength));
        }
        const current = draft ?? builds.find((b) => b.id === raw.currentId) ?? builds[0];
        if (current) {
          const saved = builds.find((b) => b.id === current.id);
          this.set({ builds, current, dirty: !!saved && JSON.stringify(saved) !== JSON.stringify(current), render, category: this.categoryForStep(current.step) });
          return;
        }
        this.set({ render });
      }
    } catch { /* corrupt storage: start fresh */ }
    // First visit: keep the sample build as the first saved build.
    const first = this.state.current;
    this.set({ builds: [first], dirty: false, category: "cases" });
    this.persist();
  }

  private persist() {
    const { builds, current, render } = this.state;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ schema: CONFIG_SCHEMA, builds, currentId: current.id, draft: current, render: { ...render, autoRotate: false, yaw: 0 } }));
    } catch { /* storage full or blocked */ }
  }

  /** The draft is written shortly after every edit, so a reload never loses work. */
  private schedulePersist() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.persist(), 250);
  }

  private edit(fn: (b: KeyboardConfiguration) => KeyboardConfiguration) {
    this.set((s) => ({ current: { ...fn(s.current), updatedAt: Date.now() }, dirty: true }));
    this.schedulePersist();
  }

  // ---------------------------------------------------------------------------- notices

  notify(kind: Notice["kind"], key: string, vars?: Notice["vars"], issues?: CompatIssue[]) {
    window.clearTimeout(this.noticeTimer);
    this.set({ notice: { id: ++this.noticeId, kind, key, vars, issues } });
    this.noticeTimer = window.setTimeout(() => this.set({ notice: null }), issues?.length ? 6000 : 2800);
  }

  dismissNotice = () => {
    window.clearTimeout(this.noticeTimer);
    this.set({ notice: null });
  };

  // ---------------------------------------------------------------------------- builds

  newBuild(name: string) {
    const b = emptyBuild(name);
    this.set((s) => ({ builds: [...s.builds, b], current: b, dirty: false, selection: null, category: "cases", mode: "assemble" }));
    this.persist();
    this.notify("ok", "notice.created", { name });
  }

  saveBuild() {
    this.set((s) => {
      const exists = s.builds.some((b) => b.id === s.current.id);
      const builds = exists ? s.builds.map((b) => (b.id === s.current.id ? s.current : b)) : [...s.builds, s.current];
      return { builds, dirty: false };
    });
    this.persist();
    this.notify("ok", "notice.saved", { name: this.state.current.name });
  }

  renameBuild(name: string) {
    const clean = name.trim().slice(0, 60);
    if (!clean) return;
    this.edit((b) => ({ ...b, name: clean }));
    // Renaming is saved straight away, so the list matches.
    this.set((s) => ({ builds: s.builds.map((b) => (b.id === s.current.id ? { ...b, name: clean } : b)) }));
    this.persist();
  }

  duplicateBuild(suffix: string) {
    const src = this.state.current;
    const copy: KeyboardConfiguration = { ...structuredClone(src), id: uid(), name: `${src.name} ${suffix}`.slice(0, 60), createdAt: Date.now(), updatedAt: Date.now() };
    this.set((s) => ({ builds: [...s.builds, copy], current: copy, dirty: false, selection: null }));
    this.persist();
    this.notify("ok", "notice.duplicated", { name: copy.name });
  }

  deleteBuild(id: string, fallbackName: string) {
    const builds = this.state.builds.filter((b) => b.id !== id);
    if (this.state.current.id === id) {
      const next = builds[0] ?? emptyBuild(fallbackName);
      this.set({ builds: builds.length ? builds : [next], current: next, dirty: false, selection: null });
    } else {
      this.set({ builds });
    }
    this.persist();
    this.notify("info", "notice.deleted");
  }

  loadBuild(id: string) {
    const b = this.state.builds.find((x) => x.id === id);
    if (!b) return;
    this.set({ current: structuredClone(b), dirty: false, selection: null, category: this.categoryForStep(b.step) });
    this.persist();
  }

  /** Empties the board but keeps the build's name and id. */
  resetBuild() {
    this.edit((b) => ({ ...b, parts: {}, keycaps: {}, step: 0, preset: null, layout: "75" }));
    this.set({ selection: null, category: "cases", mode: "assemble" });
    this.notify("info", "notice.reset");
  }

  // ---------------------------------------------------------------------------- workspace UI

  setMode(mode: BuilderState["mode"]) {
    this.set((s) => ({ mode, paint: { ...s.paint, on: mode === "customize" ? s.paint.on : false } }));
  }
  setCategory(category: Category) { this.set({ category }); }
  setSearch(search: string) { this.set({ search }); }
  select(selection: Selection | null) { this.set({ selection }); }
  setExploded(exploded: boolean) { this.set({ exploded }); }
  setExplodeAmount(explodeAmount: number) { this.set({ explodeAmount, exploded: explodeAmount > 0.01 }); }
  setView(view: ViewId) { this.set((s) => ({ view, viewNonce: s.viewNonce + 1 })); }
  setRender(patch: Partial<RenderSettings>) {
    this.set((s) => ({ render: { ...s.render, ...patch } }));
    this.schedulePersist();
  }
  setPaint(patch: Partial<BuilderState["paint"]>) { this.set((s) => ({ paint: { ...s.paint, ...patch } })); }

  private categoryForStep(step: number): Category {
    return STEPS[step]?.category ?? this.state.category;
  }

  goStep(i: number) {
    const step = Math.min(STEPS.length - 1, Math.max(0, i));
    this.edit((b) => ({ ...b, step }));
    const cat = STEPS[step].category;
    if (cat) this.set({ category: cat, search: "" });
    // The step's part is the natural thing to inspect.
    const slot = STEPS[step].slots.find((x) => this.state.current.parts[x]);
    this.set({ selection: slot ? { slot } : this.state.selection });
  }

  // ---------------------------------------------------------------------------- parts

  /** Puts a part above the board to look at, without installing it. */
  preview(itemId: string): boolean {
    return this.place(itemId, false);
  }

  /** Installs a catalog part, or the part already previewed in that slot. */
  install(itemId: string): boolean {
    return this.place(itemId, true);
  }

  private place(itemId: string, install: boolean): boolean {
    const item = CATALOG_INDEX[itemId];
    if (!item) return false;
    const cfg = this.state.current;
    const existing = cfg.parts[item.slot];
    // A slot that already holds an installed part can't also float a preview: picking another part swaps it in.
    if (!install && existing?.installed && existing.id !== item.id) install = true;
    // Check against the build without whatever sits in this slot now.
    const without = { ...cfg, parts: { ...cfg.parts, [item.slot]: undefined } };
    const compat = checkItem(without, item);
    if (!compat.ok) {
      this.notify("error", "notice.incompatible", { name: item.name }, compat.issues);
      return false;
    }
    const same = existing?.id === item.id;
    const part: PartState = same && existing ? { ...existing, installed: install || existing.installed } : partFromItem(item, install);
    let layout = cfg.layout;
    if (item.slot === "case") layout = (item as CaseItem).layout;
    const next: KeyboardConfiguration = { ...cfg, layout, parts: { ...cfg.parts, [item.slot]: part } };
    // A new case can change the layout: anything that no longer fits comes out, and says so.
    const broken = item.slot === "case" ? brokenParts(next) : [];
    for (const slot of broken) delete next.parts[slot];
    if (item.slot === "case" && layout !== cfg.layout) next.keycaps = {};
    this.edit(() => next);
    this.set({ selection: { slot: item.slot }, category: categoryOf(item.slot), fx: install && !(same && existing?.installed) ? { slot: item.slot, kind: "install", n: ++this.fxN } : this.state.fx });
    if (broken.length) this.notify("info", "notice.removedBroken", { n: broken.length, list: broken.map((s) => cfg.parts[s]?.name ?? s).join(", ") });
    else if (install && !(same && existing?.installed)) this.notify("ok", "notice.installed", { name: item.name });
    this.advanceIfDone(item.slot);
    return true;
  }

  /** Lifts a part back off the board (it stays previewed above it). Parts resting on it come out first. */
  uninstall(slot: Slot) {
    const cfg = this.state.current;
    if (!cfg.parts[slot]?.installed) return;
    const deps = dependents(slot).filter((s) => cfg.parts[s]?.installed);
    const parts = { ...cfg.parts };
    for (const d of deps) { const p = parts[d]; if (p) parts[d] = { ...p, installed: false }; }
    const p = parts[slot];
    if (p) parts[slot] = { ...p, installed: false };
    this.edit((b) => ({ ...b, parts }));
    this.set({ fx: { slot, kind: "remove", n: ++this.fxN } });
    if (deps.length) this.notify("info", "notice.liftedWith", { name: p?.name ?? slot, n: deps.length });
  }

  /** Takes a part out of the build entirely, with everything that depends on it. */
  remove(slot: Slot) {
    const cfg = this.state.current;
    if (!cfg.parts[slot]) return;
    const deps = dependents(slot).filter((s) => cfg.parts[s]);
    const parts = { ...cfg.parts };
    delete parts[slot];
    for (const d of deps) delete parts[d];
    this.edit((b) => ({ ...b, parts, keycaps: slot === "keycaps" || deps.includes("keycaps") ? {} : b.keycaps }));
    this.set((s) => ({ selection: s.selection && (s.selection.slot === slot || deps.includes(s.selection.slot)) ? null : s.selection }));
    this.notify("info", deps.length ? "notice.removedWith" : "notice.removed", { name: cfg.parts[slot]?.name ?? slot, n: deps.length });
  }

  toggleVisible(slot: Slot) {
    this.edit((b) => {
      const p = b.parts[slot];
      return p ? { ...b, parts: { ...b.parts, [slot]: { ...p, visible: !p.visible } } } : b;
    });
  }

  updatePart(slot: Slot, patch: Partial<Omit<PartState, "id" | "props">>) {
    this.edit((b) => {
      const p = b.parts[slot];
      return p ? { ...b, parts: { ...b.parts, [slot]: { ...p, ...patch } }, preset: null } : b;
    });
  }

  updateProps(slot: Slot, patch: PartProps) {
    const cfg = this.state.current;
    const p = cfg.parts[slot];
    if (!p) return;
    const parts = { ...cfg.parts, [slot]: { ...p, props: { ...p.props, ...patch } } };
    let next: KeyboardConfiguration = { ...cfg, parts, preset: null };
    // Changing the case style changes the layout everything else is built on.
    if (slot === "case" && patch.layout && patch.layout !== cfg.layout) {
      next = { ...next, layout: patch.layout, keycaps: {} };
      const broken = brokenParts(next);
      for (const s of broken) delete next.parts[s];
      if (broken.length) this.notify("info", "notice.removedBroken", { n: broken.length, list: broken.map((s) => cfg.parts[s]?.name ?? s).join(", ") });
    }
    this.edit(() => next);
  }

  resetPart(slot: Slot) {
    const p = this.state.current.parts[slot];
    const item = p && CATALOG_INDEX[p.id];
    if (!p || !item) return;
    const fresh = partFromItem(item, p.installed);
    if (slot === "case") {
      this.updateProps("case", fresh.props);
    }
    this.edit((b) => ({ ...b, parts: { ...b.parts, [slot]: { ...fresh, visible: p.visible } }, keycaps: slot === "keycaps" ? {} : b.keycaps }));
    this.notify("info", "notice.partReset", { name: item.name });
  }

  applyPreset(id: string) {
    const pr = COLOR_PRESETS.find((p) => p.id === id);
    if (!pr) return;
    this.edit((b) => {
      const parts = { ...b.parts };
      const tint = (slot: Slot, f: (p: PartState) => PartState) => { const p = parts[slot]; if (p) parts[slot] = f(p); };
      tint("case", (p) => ({ ...p, color: pr.case, material: pr.caseMaterial, finish: pr.caseMaterial === "aluminum" ? "metallic" : pr.caseMaterial === "acrylic" ? "glossy" : "matte" }));
      tint("plate", (p) => ({ ...p, color: pr.plate }));
      tint("keycaps", (p) => ({ ...p, color: pr.alpha, props: { ...p.props, modColor: pr.mod, accentColor: pr.accent, legendColor: pr.legend } }));
      tint("switch", (p) => ({ ...p, props: { ...p.props, stemColor: pr.stem } }));
      tint("cable", (p) => ({ ...p, color: pr.cable }));
      tint("knob", (p) => ({ ...p, color: pr.knob }));
      tint("artisan", (p) => ({ ...p, color: pr.accent }));
      return { ...b, parts, keycaps: {}, preset: id };
    });
    this.notify("ok", "notice.preset", { name: pr.name });
  }

  /** Colours one keycap (paint mode, or the keycap inspector). */
  setKeycap(keyId: string, patch: { color?: string; legend?: string } | null) {
    this.edit((b) => {
      const keycaps = { ...b.keycaps };
      if (patch === null) delete keycaps[keyId];
      else keycaps[keyId] = { ...keycaps[keyId], ...patch };
      return { ...b, keycaps };
    });
  }

  paintKey(keyId: string) {
    const { color, legend } = this.state.paint;
    this.setKeycap(keyId, { color, legend });
  }

  clearKeycaps() {
    this.edit((b) => ({ ...b, keycaps: {} }));
  }

  /**
   * Moves the step tracker to the first required step that is not finished yet.
   * While adding parts that belong to the current optional step (foam, accessories) it stays put.
   */
  private advanceIfDone(slot: Slot) {
    const cfg = this.state.current;
    const i = cfg.step;
    const cur = STEPS[i];
    if (!cur) return;
    let next = i;
    if (cur.optional) {
      // Adding to this optional step: stay. Installing a later part means it was skipped: go to the first unfinished required step.
      if (cur.slots.includes(slot)) return;
      next = i + 1;
      while (next < STEPS.length - 1 && (STEPS[next].optional || stepDone(cfg, next))) next++;
    } else {
      if (!stepDone(cfg, i)) return;
      // Step finished: move on, past required steps that are already done, stopping at optional ones so they are seen.
      next = i + 1;
      while (next < STEPS.length - 1 && !STEPS[next].optional && stepDone(cfg, next)) next++;
    }
    if (next > i) this.goStep(next);
  }

  screenshot(scale: number): string | null {
    return this.scene?.screenshot(scale) ?? null;
  }

  /** Total of everything installed; switches are priced per switch. */
  price(): number {
    return totalPrice(this.state.current);
  }
}

export function partPrice(cfg: KeyboardConfiguration, slot: Slot): number {
  const p = cfg.parts[slot];
  const item = p && CATALOG_INDEX[p.id];
  if (!item || !p.installed) return 0;
  if (slot === "switch") return item.price * keyCount(cfg.layout);
  return item.price;
}

export function totalPrice(cfg: KeyboardConfiguration): number {
  let sum = 0;
  for (const slot of Object.keys(cfg.parts) as Slot[]) sum += partPrice(cfg, slot);
  return Math.round(sum * 100) / 100;
}

export const BuilderContext = createContext<BuilderStore | null>(null);

export function useBuilderStore(): BuilderStore {
  const s = useContext(BuilderContext);
  if (!s) throw new Error("useBuilderStore needs a BuilderContext provider");
  return s;
}

export function useBuilder<T>(sel: (s: BuilderState) => T): T {
  const store = useBuilderStore();
  return useSyncExternalStore(store.subscribe, () => sel(store.getState()), () => sel(store.getState()));
}
