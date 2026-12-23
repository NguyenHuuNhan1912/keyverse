// Saved builds: a versioned schema with migrations, so builds saved by older versions keep loading.
import { CATALOG_INDEX, SLOTS } from "./catalog";
import { MATERIALS } from "./presets";
import {
  CONFIG_SCHEMA, LAYOUT_IDS,
  type CatalogItem, type FinishId, type KeyboardConfiguration, type KeycapOverride, type MaterialId,
  type PartProps, type PartState, type Slot,
} from "./types";

export function uid(): string {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

/** Default component-specific properties for a catalog item. */
export function defaultProps(item: CatalogItem): PartProps {
  switch (item.slot) {
    case "case": return { layout: item.layout, shape: item.shape, height: item.height, angle: item.angle };
    case "pcb": return { hotswap: item.hotswap };
    case "plate": return { thickness: item.thickness };
    case "switch": return { switchType: item.type, stemColor: item.stem, housing: item.housing, switchHeight: item.family === "choc" ? 11 : 18.5, travel: item.travel };
    case "keycaps": return { profile: item.profile, modColor: item.mod, accentColor: item.accent, legendColor: item.legend, texture: item.texture };
    case "caseFoam": case "pcbFoam": case "ixpe": case "plateFoam": return { thickness: item.thickness };
    default: return {};
  }
}

export function partFromItem(item: CatalogItem, installed: boolean): PartState {
  return {
    id: item.id,
    installed,
    visible: true,
    name: item.name,
    color: item.color,
    material: item.material,
    finish: item.finish,
    opacity: 1,
    offset: [0, 0, 0],
    rotation: [0, 0, 0],
    props: defaultProps(item),
  };
}

export function emptyBuild(name: string): KeyboardConfiguration {
  const now = Date.now();
  return { schema: CONFIG_SCHEMA, id: uid(), name, createdAt: now, updatedAt: now, layout: "75", parts: {}, keycaps: {}, step: 0, preset: null };
}

/** A fully assembled board, shown the first time someone opens the builder. */
export function sampleBuild(name: string): KeyboardConfiguration {
  const b = emptyBuild(name);
  const ids = ["case-matcha75", "pcb-hs-universal", "foam-case", "foam-pcb", "foam-ixpe", "foam-plate", "stab-screw", "plate-alu", "sw-matcha", "caps-oem-matcha", "knob-alu", "cable-coil"];
  for (const id of ids) {
    const it = CATALOG_INDEX[id];
    if (it) b.parts[it.slot] = partFromItem(it, true);
  }
  b.step = 9;
  b.preset = "matcha";
  return b;
}

// ---------------------------------------------------------------------------------------------
// Loading untrusted data: every field is checked, anything unknown falls back to a default.

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Obj = { [k: string]: Json };

const isObj = (v: Json | undefined): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: Json | undefined, d: string) => (typeof v === "string" ? v : d);
const num = (v: Json | undefined, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const bool = (v: Json | undefined, d: boolean) => (typeof v === "boolean" ? v : d);
const hex = (v: Json | undefined, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const vec3 = (v: Json | undefined): [number, number, number] =>
  Array.isArray(v) && v.length === 3 ? [num(v[0], 0), num(v[1], 0), num(v[2], 0)] : [0, 0, 0];
const oneOf = <T extends string>(v: Json | undefined, list: readonly T[], d: T): T =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d;

const FINISH_IDS: readonly FinishId[] = ["matte", "glossy", "metallic", "transparent", "translucent"];
const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];

function readProps(raw: Json | undefined, d: PartProps): PartProps {
  if (!isObj(raw)) return d;
  const p: PartProps = { ...d };
  if (d.layout !== undefined) p.layout = oneOf(raw.layout, LAYOUT_IDS, d.layout);
  if (d.shape !== undefined) p.shape = oneOf(raw.shape, ["high", "low", "wedge"] as const, d.shape);
  if (d.height !== undefined) p.height = num(raw.height, d.height);
  if (d.angle !== undefined) p.angle = num(raw.angle, d.angle);
  if (d.hotswap !== undefined) p.hotswap = bool(raw.hotswap, d.hotswap);
  if (d.thickness !== undefined) p.thickness = num(raw.thickness, d.thickness);
  if (d.switchType !== undefined) p.switchType = oneOf(raw.switchType, ["linear", "tactile", "clicky"] as const, d.switchType);
  if (d.stemColor !== undefined) p.stemColor = hex(raw.stemColor, d.stemColor);
  if (d.housing !== undefined) p.housing = oneOf(raw.housing, MATERIAL_IDS, d.housing);
  if (d.switchHeight !== undefined) p.switchHeight = num(raw.switchHeight, d.switchHeight);
  if (d.travel !== undefined) p.travel = num(raw.travel, d.travel);
  if (d.profile !== undefined) p.profile = oneOf(raw.profile, ["oem", "cherry", "sa", "xda", "dsa", "choc"] as const, d.profile);
  if (d.modColor !== undefined) p.modColor = hex(raw.modColor, d.modColor);
  if (d.accentColor !== undefined) p.accentColor = hex(raw.accentColor, d.accentColor);
  if (d.legendColor !== undefined) p.legendColor = hex(raw.legendColor, d.legendColor);
  if (d.texture !== undefined) p.texture = oneOf(raw.texture, ["smooth", "textured"] as const, d.texture);
  return p;
}

function readPart(slot: Slot, raw: Json | undefined): PartState | undefined {
  if (!isObj(raw)) return undefined;
  const item = CATALOG_INDEX[str(raw.id, "")];
  if (!item || item.slot !== slot) return undefined;
  const d = partFromItem(item, false);
  return {
    id: item.id,
    installed: bool(raw.installed, false),
    visible: bool(raw.visible, true),
    name: str(raw.name, d.name).slice(0, 60),
    color: hex(raw.color, d.color),
    material: oneOf(raw.material, MATERIAL_IDS, d.material),
    finish: oneOf(raw.finish, FINISH_IDS, d.finish),
    opacity: Math.min(1, Math.max(0.1, num(raw.opacity, 1))),
    offset: vec3(raw.offset),
    rotation: vec3(raw.rotation),
    props: readProps(raw.props, d.props),
  };
}

/**
 * Each migration lifts a raw build from version N to N + 1.
 * v1 kept parts as an array of { slot, id, color } and had no per-key colours.
 */
const MIGRATIONS: Record<number, (raw: Obj) => Obj> = {
  1: (raw) => {
    const parts: Obj = {};
    if (Array.isArray(raw.parts)) {
      for (const p of raw.parts) {
        if (isObj(p) && typeof p.slot === "string") parts[p.slot] = { ...p, installed: true };
      }
    }
    return { ...raw, parts, keycaps: {}, schema: 2 };
  },
};

export function readBuild(input: Json | undefined): KeyboardConfiguration | null {
  if (!isObj(input)) return null;
  let raw: Obj = input;
  let v = num(raw.schema, 1);
  if (v > CONFIG_SCHEMA) return null; // Saved by a newer version: leave it alone.
  while (v < CONFIG_SCHEMA) {
    const step = MIGRATIONS[v];
    if (!step) return null;
    raw = step(raw);
    v++;
  }
  const b = emptyBuild(str(raw.name, "Build"));
  b.id = str(raw.id, b.id);
  b.name = str(raw.name, b.name).slice(0, 60);
  b.createdAt = num(raw.createdAt, b.createdAt);
  b.updatedAt = num(raw.updatedAt, b.updatedAt);
  b.layout = oneOf(raw.layout, LAYOUT_IDS, "75");
  b.step = Math.min(9, Math.max(0, Math.round(num(raw.step, 0))));
  b.preset = typeof raw.preset === "string" ? raw.preset : null;
  const parts = isObj(raw.parts) ? raw.parts : {};
  for (const slot of SLOTS) {
    const p = readPart(slot, parts[slot]);
    if (p) b.parts[slot] = p;
  }
  // The case decides the layout.
  const caseLayout = b.parts.case?.props.layout;
  if (caseLayout) b.layout = caseLayout;
  if (isObj(raw.keycaps)) {
    for (const [k, o] of Object.entries(raw.keycaps)) {
      if (!isObj(o)) continue;
      const ov: KeycapOverride = {};
      if (typeof o.color === "string") ov.color = hex(o.color, "#ffffff");
      if (typeof o.legend === "string") ov.legend = hex(o.legend, "#000000");
      b.keycaps[k] = ov;
    }
  }
  return b;
}

export type { Json };
