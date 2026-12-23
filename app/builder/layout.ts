// Layout engine: turns the shared Keyverse key layouts into the builder's keyboard model,
// adding the switch and stabilizer mounting positions every component is placed from.
import { LAYOUT_INDEX, type KeyDef } from "~/keyverse/keys";
import type { KeyboardKey, KeyboardLayout, LayoutId, StabilizerMount, SwitchMount } from "./types";

/** Millimetres per key unit. */
export const UNIT_MM = 19.05;
export const MM = 1 / UNIT_MM;

/** Standard stabilizer housing spacing (mm) for a key width in units. */
function stabSpanMm(units: number): number {
  if (units >= 7) return 114.3;
  if (units >= 6.25) return 100;
  if (units >= 6) return 95.25;
  if (units >= 3) return 38.1;
  return 23.8;
}

/** Sculpted-profile row. Rows in keys.ts: 0 = F-row, 1 = numbers, 2 = QWERTY, 3 = home, 4 = shift, 5 = bottom. */
function profileRow(k: KeyDef): number {
  return [1, 1, 2, 3, 4, 4][Math.min(Math.max(k.row, 0), 5)];
}

function toKey(k: KeyDef, column: number): KeyboardKey {
  return {
    id: k.code,
    keyCode: k.code,
    label: k.label,
    alt: k.alt,
    x: k.x,
    y: k.z,
    width: k.w,
    height: k.h,
    rotation: 0,
    row: k.row,
    column,
    profileRow: profileRow(k),
    kind: k.kind,
  };
}

const CACHE = new Map<LayoutId, KeyboardLayout>();

export function getLayout(id: LayoutId): KeyboardLayout {
  const hit = CACHE.get(id);
  if (hit) return hit;
  const src = LAYOUT_INDEX[id] ?? LAYOUT_INDEX["75"];
  const cols = new Map<number, number>();
  const keys = src.keys.map((k) => {
    const c = cols.get(k.row) ?? 0;
    cols.set(k.row, c + 1);
    return toKey(k, c);
  });
  const switches: SwitchMount[] = keys.map((k) => ({ keyId: k.id, x: k.x, y: k.y, rotation: k.rotation }));
  const stabilizers: StabilizerMount[] = [];
  for (const k of keys) {
    if (k.width >= 2) stabilizers.push({ keyId: k.id, x: k.x, y: k.y, span: stabSpanMm(k.width) * MM, axis: "x" });
    else if (k.height >= 2) stabilizers.push({ keyId: k.id, x: k.x, y: k.y, span: stabSpanMm(k.height) * MM, axis: "y" });
  }
  const layout: KeyboardLayout = {
    id: src.id as LayoutId,
    name: src.name,
    width: src.field.w,
    height: src.field.d,
    keys,
    switches,
    stabilizers,
    knob: src.knob ? { x: src.knob[0], y: src.knob[1] } : null,
  };
  CACHE.set(id, layout);
  return layout;
}

/** Number of keycaps a layout needs; keycap kits list the layouts they fully cover. */
export function keyCount(id: LayoutId): number {
  return getLayout(id).keys.length;
}
