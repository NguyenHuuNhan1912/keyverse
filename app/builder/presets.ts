// Material, colour, lighting and backdrop presets for the builder.
import type { BackgroundId, ColorPreset, FinishId, LightingId, MaterialId, MaterialPreset, Slot, ViewId } from "./types";

export const MATERIALS: Record<MaterialId, MaterialPreset> = {
  aluminum: { id: "aluminum", metalness: 0.95, roughness: 0.32, clearcoat: 0.1, opacity: 1, transmission: 0 },
  brass: { id: "brass", metalness: 1, roughness: 0.26, clearcoat: 0.2, opacity: 1, transmission: 0 },
  steel: { id: "steel", metalness: 1, roughness: 0.22, clearcoat: 0, opacity: 1, transmission: 0 },
  plastic: { id: "plastic", metalness: 0, roughness: 0.55, clearcoat: 0, opacity: 1, transmission: 0 },
  acrylic: { id: "acrylic", metalness: 0, roughness: 0.12, clearcoat: 0.8, opacity: 0.88, transmission: 0 },
  clearAcrylic: { id: "clearAcrylic", metalness: 0, roughness: 0.05, clearcoat: 1, opacity: 0.32, transmission: 0 },
  wood: { id: "wood", metalness: 0, roughness: 0.62, clearcoat: 0.25, opacity: 1, transmission: 0 },
  fr4: { id: "fr4", metalness: 0.05, roughness: 0.42, clearcoat: 0.5, opacity: 1, transmission: 0 },
  polycarbonate: { id: "polycarbonate", metalness: 0, roughness: 0.18, clearcoat: 0.6, opacity: 0.62, transmission: 0 },
  pom: { id: "pom", metalness: 0, roughness: 0.38, clearcoat: 0.1, opacity: 1, transmission: 0 },
  pbt: { id: "pbt", metalness: 0, roughness: 0.78, clearcoat: 0, opacity: 1, transmission: 0 },
  abs: { id: "abs", metalness: 0, roughness: 0.3, clearcoat: 0.45, opacity: 1, transmission: 0 },
  nylon: { id: "nylon", metalness: 0, roughness: 0.6, clearcoat: 0, opacity: 1, transmission: 0 },
  poron: { id: "poron", metalness: 0, roughness: 0.95, clearcoat: 0, opacity: 1, transmission: 0 },
  ixpe: { id: "ixpe", metalness: 0, roughness: 0.85, clearcoat: 0, opacity: 0.96, transmission: 0 },
  silicone: { id: "silicone", metalness: 0, roughness: 0.7, clearcoat: 0, opacity: 0.9, transmission: 0 },
  paracord: { id: "paracord", metalness: 0, roughness: 0.9, clearcoat: 0, opacity: 1, transmission: 0 },
  resin: { id: "resin", metalness: 0, roughness: 0.1, clearcoat: 1, opacity: 0.92, transmission: 0 },
};

/** Which materials the inspector offers for each slot. */
export const SLOT_MATERIALS: Record<Slot, MaterialId[]> = {
  case: ["aluminum", "brass", "plastic", "acrylic", "clearAcrylic", "wood"],
  pcb: ["fr4"],
  plate: ["aluminum", "brass", "fr4", "polycarbonate", "pom"],
  switch: ["nylon", "polycarbonate", "pom"],
  stab: ["nylon", "polycarbonate"],
  caseFoam: ["poron", "silicone"],
  pcbFoam: ["poron", "silicone"],
  ixpe: ["ixpe"],
  plateFoam: ["poron", "silicone"],
  keycaps: ["pbt", "abs"],
  knob: ["aluminum", "brass", "steel", "plastic"],
  artisan: ["resin", "plastic"],
  cable: ["paracord", "plastic"],
};

export const FINISHES: FinishId[] = ["matte", "glossy", "metallic", "transparent", "translucent"];

/** How a finish bends the base material. */
export function applyFinish(m: MaterialPreset, f: FinishId): MaterialPreset {
  switch (f) {
    case "matte": return { ...m, roughness: Math.max(m.roughness, 0.62), clearcoat: 0 };
    case "glossy": return { ...m, roughness: Math.min(m.roughness, 0.18), clearcoat: Math.max(m.clearcoat, 0.8) };
    case "metallic": return { ...m, metalness: Math.max(m.metalness, 0.85), roughness: Math.min(m.roughness, 0.32) };
    case "transparent": return { ...m, opacity: Math.min(m.opacity, 0.3), roughness: 0.05, clearcoat: 1, metalness: 0 };
    case "translucent": return { ...m, opacity: Math.min(m.opacity, 0.65), roughness: Math.min(m.roughness, 0.3), metalness: 0 };
  }
}

export const COLOR_PRESETS: ColorPreset[] = [
  { id: "midnight", name: "Midnight Black", case: "#15171c", caseMaterial: "aluminum", plate: "#1f2329", alpha: "#23272e", mod: "#16191e", accent: "#3b82f6", legend: "#e5e7eb", stem: "#111827", cable: "#111827", knob: "#1f2329" },
  { id: "arctic", name: "Arctic White", case: "#eceef1", caseMaterial: "aluminum", plate: "#c7ccd4", alpha: "#fafafa", mod: "#e4e7eb", accent: "#9ca3af", legend: "#374151", stem: "#f5f5f5", cable: "#f5f5f5", knob: "#e5e7eb" },
  { id: "retro", name: "Retro Beige", case: "#d8cfbc", caseMaterial: "plastic", plate: "#3a362e", alpha: "#ece4d2", mod: "#9c9484", accent: "#b91c1c", legend: "#2b2722", stem: "#a16207", cable: "#9c9484", knob: "#d8cfbc" },
  { id: "cyberpunk", name: "Cyberpunk", case: "#0d0d12", caseMaterial: "aluminum", plate: "#ff2a6d", alpha: "#fde047", mod: "#111827", accent: "#ff2a6d", legend: "#111111", stem: "#05d9e8", cable: "#ff2a6d", knob: "#05d9e8" },
  { id: "ocean", name: "Ocean Blue", case: "#0c2d48", caseMaterial: "aluminum", plate: "#145374", alpha: "#e0f2fe", mod: "#145374", accent: "#0ea5e9", legend: "#0c2d48", stem: "#2563eb", cable: "#0ea5e9", knob: "#e0f2fe" },
  { id: "matcha", name: "Matcha Green", case: "#33402c", caseMaterial: "aluminum", plate: "#A3E635", alpha: "#c3c6a6", mod: "#4d6438", accent: "#A3E635", legend: "#26331d", stem: "#a3e635", cable: "#A3E635", knob: "#c7ccd4" },
  { id: "sakura", name: "Sakura Pink", case: "#efd3dc", caseMaterial: "acrylic", plate: "#f9a8d4", alpha: "#fdf2f8", mod: "#f9a8d4", accent: "#ec4899", legend: "#831843", stem: "#f472b6", cable: "#f472b6", knob: "#fdf2f8" },
];

export const BACKGROUNDS: { id: BackgroundId; swatch: string }[] = [
  { id: "dark", swatch: "linear-gradient(160deg,#1a2030,#06080c)" },
  { id: "white", swatch: "linear-gradient(160deg,#ffffff,#d9dde3)" },
  { id: "gradient", swatch: "linear-gradient(135deg,#6d28d9,#0ea5e9 60%,#a3e635)" },
  { id: "desk", swatch: "linear-gradient(160deg,#8a6446,#4a3426)" },
  { id: "future", swatch: "linear-gradient(160deg,#07131f,#0b0420 60%,#ff2a6d)" },
];

export const LIGHTINGS: LightingId[] = ["softbox", "dramatic", "neon", "daylight"];

export const VIEWS: ViewId[] = ["threeQuarter", "front", "top", "side", "free"];

/** Default colours used when a slot is first filled, for the swatch row of the inspector. */
export const STEM_SWATCHES = ["#dc2626", "#facc15", "#111827", "#a16207", "#2563eb", "#f5f5f5", "#a3e635", "#c084fc", "#059669", "#f97316"];
export const LEGEND_SWATCHES = ["#111111", "#26331d", "#f5f5f5", "#A3E635", "#22d3ee", "#f472b6", "#fbbf24", "#b91c1c"];
