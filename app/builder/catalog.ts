// The component catalog. Plain data, kept apart from the 3D code: every model is generated from these fields.
import type {
  ArtisanItem, CableItem, CaseItem, CatalogItem, Category, FoamItem, KeycapItem, KnobItem, LayoutId,
  PcbItem, PlateItem, Slot, StabItem, SwitchItem,
} from "./types";
import { LAYOUT_IDS } from "./types";

const ALL = LAYOUT_IDS;
const NO_PAD: readonly LayoutId[] = ["60", "65", "75", "tkl"];
const COMPACT: readonly LayoutId[] = ["60", "65", "75"];

const CASE_COLORS = ["#2b2f36", "#e9e6df", "#33402c", "#1e3a8a", "#d8cfbc", "#efd3dc", "#7f1d1d", "#8b8f96"];
const PCB_COLORS = ["#14532d", "#111827", "#1e3a8a", "#f1f5f9", "#7f1d1d"];
const STEM_COLORS = ["#dc2626", "#facc15", "#111827", "#a16207", "#2563eb", "#f5f5f5", "#a3e635", "#c084fc"];
const CAP_COLORS = ["#c3c6a6", "#f5f5f0", "#1f2329", "#e8dcc4", "#bfdbfe", "#fbcfe8", "#a3e635", "#fde047"];
const CORD_COLORS = ["#A3E635", "#111827", "#f5f5f5", "#2563eb", "#f472b6", "#f97316"];

export const CASES: CaseItem[] = [
  { id: "case-orbit60", slot: "case", name: "Orbit 60", price: 129, layout: "60", layouts: ["60"], material: "aluminum", finish: "metallic", color: "#2b2f36", colors: CASE_COLORS, shape: "high", height: 24, angle: 6, knobCutout: false, specs: { layout: "60%", mount: "Tray", weight: "1.1 kg" } },
  { id: "case-ripple65", slot: "case", name: "Ripple 65", price: 159, layout: "65", layouts: ["65"], material: "aluminum", finish: "matte", color: "#e9e6df", colors: CASE_COLORS, shape: "high", height: 26, angle: 7, knobCutout: false, specs: { layout: "65%", mount: "Gasket", weight: "1.6 kg" } },
  { id: "case-matcha75", slot: "case", name: "Matcha 75", price: 189, layout: "75", layouts: ["75"], material: "aluminum", finish: "metallic", color: "#33402c", colors: CASE_COLORS, shape: "high", height: 28, angle: 7, knobCutout: true, specs: { layout: "75%", mount: "Gasket", weight: "1.9 kg", knob: true } },
  { id: "case-glass75", slot: "case", name: "Prism 75 Clear", price: 99, layout: "75", layouts: ["75"], material: "clearAcrylic", finish: "transparent", color: "#dbeafe", colors: ["#dbeafe", "#fbcfe8", "#d9f99d", "#e5e7eb"], shape: "high", height: 28, angle: 6, knobCutout: true, specs: { layout: "75%", mount: "Sandwich", weight: "1.2 kg", knob: true } },
  { id: "case-timber-tkl", slot: "case", name: "Timber TKL", price: 219, layout: "tkl", layouts: ["tkl"], material: "wood", finish: "matte", color: "#9a6b43", colors: ["#9a6b43", "#5b3a29", "#c8a27a", "#3b2a20"], shape: "wedge", height: 30, angle: 8, knobCutout: false, specs: { layout: "TKL", mount: "Top mount", weight: "1.4 kg" } },
  { id: "case-slate-tkl", slot: "case", name: "Slate TKL Low", price: 89, layout: "tkl", layouts: ["tkl"], material: "plastic", finish: "matte", color: "#1f2329", colors: CASE_COLORS, shape: "low", height: 16, angle: 4, knobCutout: false, specs: { layout: "TKL", mount: "Tray", weight: "0.8 kg" } },
  { id: "case-atlas100", slot: "case", name: "Atlas 100", price: 239, layout: "full", layouts: ["full"], material: "aluminum", finish: "metallic", color: "#8b8f96", colors: CASE_COLORS, shape: "high", height: 28, angle: 6, knobCutout: true, specs: { layout: "100%", mount: "Gasket", weight: "2.4 kg", knob: true } },
];

export const PCBS: PcbItem[] = [
  { id: "pcb-hs-universal", slot: "pcb", name: "KV Hot-swap PCB", price: 59, layouts: ALL, material: "fr4", finish: "glossy", color: "#14532d", colors: PCB_COLORS, hotswap: true, family: "mx", stabMounts: ["screw", "clip"], specs: { sockets: "MX hot-swap", pins: "3 / 5 pin", stabs: "Screw-in, clip-in", connector: "USB-C" } },
  { id: "pcb-solder-pro", slot: "pcb", name: "KV Solder Pro", price: 45, layouts: ALL, material: "fr4", finish: "glossy", color: "#111827", colors: PCB_COLORS, hotswap: false, family: "mx", stabMounts: ["screw"], specs: { sockets: "Solder", pins: "5 pin", stabs: "Screw-in", connector: "USB-C" } },
  { id: "pcb-flex65", slot: "pcb", name: "Flex-cut 65", price: 52, layouts: ["65"], material: "fr4", finish: "glossy", color: "#1e3a8a", colors: PCB_COLORS, hotswap: true, family: "mx", stabMounts: ["screw"], specs: { sockets: "MX hot-swap", flex: "Relief cuts", stabs: "Screw-in", connector: "USB-C" } },
  { id: "pcb-choc", slot: "pcb", name: "LowRider Choc PCB", price: 49, layouts: COMPACT, material: "fr4", finish: "glossy", color: "#f1f5f9", colors: PCB_COLORS, hotswap: true, family: "choc", stabMounts: ["clip"], specs: { sockets: "Choc hot-swap", pins: "Choc", stabs: "Clip-in", connector: "USB-C" } },
];

export const PLATES: PlateItem[] = [
  { id: "plate-alu", slot: "plate", name: "Aluminium plate", price: 32, layouts: ALL, material: "aluminum", finish: "metallic", color: "#c7ccd4", colors: ["#c7ccd4", "#1f2329", "#A3E635", "#d8cfbc"], family: "mx", thickness: 1.5, stabCutouts: true, specs: { feel: "Firm", sound: "Bright", thickness: "1.5 mm" } },
  { id: "plate-brass", slot: "plate", name: "Brass plate", price: 58, layouts: ALL, material: "brass", finish: "metallic", color: "#c9a24b", colors: ["#c9a24b", "#b08d57"], family: "mx", thickness: 1.5, stabCutouts: true, specs: { feel: "Stiff", sound: "Deep, pingy", thickness: "1.5 mm" } },
  { id: "plate-fr4", slot: "plate", name: "FR4 plate", price: 24, layouts: ALL, material: "fr4", finish: "matte", color: "#1f2937", colors: ["#1f2937", "#14532d", "#e5e7eb"], family: "mx", thickness: 1.6, stabCutouts: true, specs: { feel: "Balanced", sound: "Muted clack", thickness: "1.6 mm" } },
  { id: "plate-pc", slot: "plate", name: "Polycarbonate plate", price: 28, layouts: ALL, material: "polycarbonate", finish: "translucent", color: "#e0f2fe", colors: ["#e0f2fe", "#fbcfe8", "#d9f99d"], family: "mx", thickness: 1.5, stabCutouts: true, specs: { feel: "Soft, flexy", sound: "Deep thock", thickness: "1.5 mm" } },
  { id: "plate-pom", slot: "plate", name: "POM plate", price: 30, layouts: NO_PAD, material: "pom", finish: "matte", color: "#f5f5f0", colors: ["#f5f5f0", "#111827"], family: "mx", thickness: 1.5, stabCutouts: false, specs: { feel: "Soft", sound: "Creamy", thickness: "1.5 mm" } },
  { id: "plate-choc", slot: "plate", name: "Choc aluminium plate", price: 26, layouts: COMPACT, material: "aluminum", finish: "metallic", color: "#9ca3af", colors: ["#9ca3af", "#1f2329"], family: "choc", thickness: 1.2, stabCutouts: true, specs: { feel: "Firm", sound: "Crisp", thickness: "1.2 mm" } },
];

export const SWITCHES: SwitchItem[] = [
  { id: "sw-ember", slot: "switch", name: "Ember Linear", price: 0.45, layouts: ALL, material: "nylon", finish: "matte", color: "#2a2a2e", colors: ["#2a2a2e", "#f5f5f5", "#e0f2fe"], type: "linear", family: "mx", stem: "#dc2626", housing: "nylon", travel: 4, force: 45, pins: 5, specs: { type: "Linear", force: "45 g", travel: "4.0 mm", pins: "5 pin" } },
  { id: "sw-matcha", slot: "switch", name: "Matcha Silk", price: 0.62, layouts: ALL, material: "polycarbonate", finish: "translucent", color: "#ecfccb", colors: ["#ecfccb", "#f5f5f5", "#2a2a2e"], type: "linear", family: "mx", stem: "#a3e635", housing: "polycarbonate", travel: 3.8, force: 62, pins: 5, specs: { type: "Linear", force: "62 g", travel: "3.8 mm", pins: "5 pin", lube: "Factory lubed" } },
  { id: "sw-obsidian", slot: "switch", name: "Obsidian Heavy", price: 0.55, layouts: ALL, material: "nylon", finish: "matte", color: "#111827", colors: ["#111827", "#2a2a2e"], type: "linear", family: "mx", stem: "#111827", housing: "nylon", travel: 4, force: 67, pins: 3, specs: { type: "Linear", force: "67 g", travel: "4.0 mm", pins: "3 pin" } },
  { id: "sw-lavender", slot: "switch", name: "Lavender Bump", price: 0.7, layouts: ALL, material: "polycarbonate", finish: "translucent", color: "#ede9fe", colors: ["#ede9fe", "#f5f5f5"], type: "tactile", family: "mx", stem: "#c084fc", housing: "polycarbonate", travel: 4, force: 67, pins: 5, specs: { type: "Tactile", force: "67 g", bump: "Sharp, early", travel: "4.0 mm" } },
  { id: "sw-cocoa", slot: "switch", name: "Cocoa Tactile", price: 0.38, layouts: ALL, material: "nylon", finish: "matte", color: "#2a2a2e", colors: ["#2a2a2e", "#f5f5f5"], type: "tactile", family: "mx", stem: "#a16207", housing: "nylon", travel: 4, force: 55, pins: 3, specs: { type: "Tactile", force: "55 g", bump: "Light", travel: "4.0 mm" } },
  { id: "sw-azure", slot: "switch", name: "Azure Click", price: 0.4, layouts: ALL, material: "nylon", finish: "matte", color: "#f5f5f5", colors: ["#f5f5f5", "#2a2a2e"], type: "clicky", family: "mx", stem: "#2563eb", housing: "nylon", travel: 4, force: 60, pins: 3, specs: { type: "Clicky", force: "60 g", click: "Click jacket", travel: "4.0 mm" } },
  { id: "sw-jade", slot: "switch", name: "Jade Bar Click", price: 0.5, layouts: ALL, material: "polycarbonate", finish: "translucent", color: "#d1fae5", colors: ["#d1fae5", "#f5f5f5"], type: "clicky", family: "mx", stem: "#059669", housing: "polycarbonate", travel: 3.6, force: 70, pins: 5, specs: { type: "Clicky", force: "70 g", click: "Click bar", travel: "3.6 mm" } },
  { id: "sw-choc-red", slot: "switch", name: "Pebble Low Linear", price: 0.6, layouts: COMPACT, material: "nylon", finish: "matte", color: "#2a2a2e", colors: ["#2a2a2e", "#f5f5f5"], type: "linear", family: "choc", stem: "#dc2626", housing: "nylon", travel: 3, force: 50, pins: 3, specs: { type: "Linear", family: "Low profile", force: "50 g", travel: "3.0 mm" } },
];

export const STABS: StabItem[] = [
  { id: "stab-clip", slot: "stab", name: "Clip-in stabilizers", price: 14, layouts: ALL, material: "nylon", finish: "matte", color: "#f5f5f5", colors: ["#f5f5f5", "#111827", "#a3e635"], mount: "clip", wire: "#c0c4ca", specs: { mount: "PCB clip-in", wire: "Steel", style: "Cherry style" } },
  { id: "stab-screw", slot: "stab", name: "Screw-in stabilizers", price: 22, layouts: ALL, material: "polycarbonate", finish: "translucent", color: "#e5e7eb", colors: ["#e5e7eb", "#111827", "#fbcfe8"], mount: "screw", wire: "#d4d8de", specs: { mount: "PCB screw-in", wire: "Gold plated", rattle: "Very low" } },
  { id: "stab-plate", slot: "stab", name: "Plate-mount stabilizers", price: 12, layouts: ALL, material: "nylon", finish: "matte", color: "#111827", colors: ["#111827", "#f5f5f5"], mount: "plate", wire: "#c0c4ca", specs: { mount: "Plate", wire: "Steel", style: "Cherry style" } },
];

export const FOAMS: FoamItem[] = [
  { id: "foam-case", slot: "caseFoam", name: "Poron case foam", price: 12, layouts: ALL, material: "poron", finish: "matte", color: "#3f3f46", colors: ["#3f3f46", "#e5e7eb", "#fbcfe8"], thickness: 3.5, specs: { layer: "Case bottom", thickness: "3.5 mm", effect: "Less hollow" } },
  { id: "foam-pcb", slot: "pcbFoam", name: "PCB foam", price: 8, layouts: ALL, material: "poron", finish: "matte", color: "#e7e5e4", colors: ["#e7e5e4", "#3f3f46"], thickness: 2, specs: { layer: "Under PCB", thickness: "2 mm", effect: "Damps ping" } },
  { id: "foam-ixpe", slot: "ixpe", name: "IXPE switch pad", price: 9, layouts: ALL, material: "ixpe", finish: "matte", color: "#fafafa", colors: ["#fafafa", "#fde68a"], thickness: 0.5, specs: { layer: "PCB top", thickness: "0.5 mm", effect: "Poppy, marbly" } },
  { id: "foam-plate", slot: "plateFoam", name: "Plate foam", price: 10, layouts: ALL, material: "poron", finish: "matte", color: "#52525b", colors: ["#52525b", "#e5e7eb"], thickness: 3, specs: { layer: "PCB to plate", thickness: "3 mm", effect: "Deeper tone" } },
];

export const KEYCAPS: KeycapItem[] = [
  { id: "caps-oem-matcha", slot: "keycaps", name: "Matcha Latte OEM", price: 79, layouts: ALL, material: "pbt", finish: "matte", color: "#c3c6a6", colors: CAP_COLORS, profile: "oem", family: "mx", mod: "#4d6438", accent: "#A3E635", legend: "#26331d", texture: "textured", specs: { profile: "OEM", material: "PBT dye-sub", keys: "140" } },
  { id: "caps-cherry-mono", slot: "keycaps", name: "Mono Cherry", price: 95, layouts: ALL, material: "abs", finish: "glossy", color: "#1f2329", colors: CAP_COLORS, profile: "cherry", family: "mx", mod: "#2b313a", accent: "#e5e7eb", legend: "#f5f5f5", texture: "smooth", specs: { profile: "Cherry", material: "ABS double-shot", keys: "172" } },
  { id: "caps-sa-retro", slot: "keycaps", name: "Retro Terminal SA", price: 119, layouts: ALL, material: "abs", finish: "glossy", color: "#e8dcc4", colors: CAP_COLORS, profile: "sa", family: "mx", mod: "#9c9484", accent: "#b91c1c", legend: "#2b2722", texture: "smooth", specs: { profile: "SA", material: "ABS double-shot", keys: "160" } },
  { id: "caps-xda-pastel", slot: "keycaps", name: "Cloud XDA", price: 59, layouts: NO_PAD, material: "pbt", finish: "matte", color: "#bfdbfe", colors: CAP_COLORS, profile: "xda", family: "mx", mod: "#fbcfe8", accent: "#f472b6", legend: "#33415c", texture: "textured", specs: { profile: "XDA", material: "PBT dye-sub", keys: "96" } },
  { id: "caps-dsa-arctic", slot: "keycaps", name: "Arctic DSA", price: 69, layouts: ALL, material: "pbt", finish: "matte", color: "#f5f5f0", colors: CAP_COLORS, profile: "dsa", family: "mx", mod: "#d4d4d8", accent: "#22d3ee", legend: "#27272a", texture: "textured", specs: { profile: "DSA", material: "PBT dye-sub", keys: "150" } },
  { id: "caps-choc-ink", slot: "keycaps", name: "Ink Low Profile", price: 49, layouts: COMPACT, material: "pbt", finish: "matte", color: "#1f2329", colors: CAP_COLORS, profile: "choc", family: "choc", mod: "#33383f", accent: "#A3E635", legend: "#e5e7eb", texture: "textured", specs: { profile: "Choc", material: "PBT", keys: "84" } },
];

export const KNOBS: (KnobItem | ArtisanItem)[] = [
  { id: "knob-alu", slot: "knob", name: "Knurled alu knob", price: 18, layouts: ["75", "full"], material: "aluminum", finish: "metallic", color: "#c7ccd4", colors: ["#c7ccd4", "#A3E635", "#1f2329", "#c9a24b"], radius: 9, knurled: true, specs: { diameter: "18 mm", grip: "Knurled" } },
  { id: "knob-brass", slot: "knob", name: "Brass dial", price: 26, layouts: ["75", "full"], material: "brass", finish: "metallic", color: "#c9a24b", colors: ["#c9a24b", "#b08d57"], radius: 10, knurled: false, specs: { diameter: "20 mm", grip: "Smooth" } },
  { id: "art-matcha", slot: "artisan", name: "Matcha cup artisan", price: 35, layouts: ALL, material: "resin", finish: "glossy", color: "#A3E635", colors: ["#A3E635", "#f472b6", "#22d3ee", "#f97316"], keyCode: "Escape", specs: { key: "Esc", material: "Resin", handmade: true } },
];

export const CABLES: CableItem[] = [
  { id: "cable-coil", slot: "cable", name: "Coiled aviator cable", price: 38, layouts: ALL, material: "paracord", finish: "matte", color: "#A3E635", colors: CORD_COLORS, coiled: true, connector: "usb-c", specs: { length: "1.8 m", coil: "12 cm", connector: "USB-C" } },
  { id: "cable-straight", slot: "cable", name: "Braided USB-C cable", price: 16, layouts: ALL, material: "paracord", finish: "matte", color: "#111827", colors: CORD_COLORS, coiled: false, connector: "usb-c", specs: { length: "1.5 m", coil: "None", connector: "USB-C" } },
];

export const CATALOG: CatalogItem[] = [...CASES, ...PCBS, ...PLATES, ...SWITCHES, ...STABS, ...FOAMS, ...KEYCAPS, ...KNOBS, ...CABLES];
export const CATALOG_INDEX: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

export const CATEGORIES: { id: Category; slots: Slot[] }[] = [
  { id: "cases", slots: ["case"] },
  { id: "pcbs", slots: ["pcb"] },
  { id: "plates", slots: ["plate"] },
  { id: "switches", slots: ["switch"] },
  { id: "stabs", slots: ["stab"] },
  { id: "foams", slots: ["caseFoam", "pcbFoam", "ixpe", "plateFoam"] },
  { id: "keycaps", slots: ["keycaps"] },
  { id: "knobs", slots: ["knob", "artisan"] },
  { id: "cables", slots: ["cable"] },
];

export function categoryOf(slot: Slot): Category {
  return CATEGORIES.find((c) => c.slots.includes(slot))?.id ?? "cases";
}

export function itemsIn(cat: Category): CatalogItem[] {
  const slots = CATEGORIES.find((c) => c.id === cat)?.slots ?? [];
  return CATALOG.filter((i) => slots.includes(i.slot));
}

/** All slots, bottom of the board to the top: the order parts are listed in and stack in exploded view. */
export const SLOTS: Slot[] = ["case", "cable", "caseFoam", "pcbFoam", "pcb", "ixpe", "plateFoam", "stab", "plate", "switch", "keycaps", "artisan", "knob"];

/** Usable item lookups with their precise types. */
export function catalogItem<T extends CatalogItem>(id: string | undefined, slot: T["slot"]): T | undefined {
  const it = id ? CATALOG_INDEX[id] : undefined;
  return it && it.slot === slot ? (it as T) : undefined;
}
