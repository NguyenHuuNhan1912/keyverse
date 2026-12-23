// The ten assembly steps, from an empty desk to a finished board.
import type { Category, KeyboardConfiguration, Slot } from "./types";

export interface AssemblyStep {
  /** Translated as `step.<id>.title` and `step.<id>.desc`. */
  id: string;
  category: Category | null;
  /** Slots this step fills. */
  slots: Slot[];
  /** Done when every listed slot is installed; "select" steps only need a choice. */
  need: "install" | "select" | "any" | "none";
  optional?: boolean;
}

export const STEPS: AssemblyStep[] = [
  { id: "case", category: "cases", slots: ["case"], need: "install" },
  { id: "pcbSelect", category: "pcbs", slots: ["pcb"], need: "select" },
  { id: "pcbInstall", category: "pcbs", slots: ["pcb"], need: "install" },
  { id: "foam", category: "foams", slots: ["caseFoam", "pcbFoam", "ixpe", "plateFoam"], need: "any", optional: true },
  { id: "stabs", category: "stabs", slots: ["stab"], need: "install" },
  { id: "plate", category: "plates", slots: ["plate"], need: "install" },
  { id: "switches", category: "switches", slots: ["switch"], need: "install" },
  { id: "keycaps", category: "keycaps", slots: ["keycaps"], need: "install" },
  { id: "accessories", category: "knobs", slots: ["knob", "artisan", "cable"], need: "any", optional: true },
  { id: "complete", category: null, slots: [], need: "none" },
];

export function stepDone(cfg: KeyboardConfiguration, i: number): boolean {
  const s = STEPS[i];
  if (!s) return false;
  switch (s.need) {
    case "install": return s.slots.every((x) => cfg.parts[x]?.installed);
    case "select": return s.slots.every((x) => !!cfg.parts[x]);
    case "any": return s.slots.some((x) => cfg.parts[x]?.installed);
    case "none": return STEPS.every((st, j) => j === i || st.optional || stepDone(cfg, j));
  }
}

/** Required steps finished, as a fraction. */
export function progress(cfg: KeyboardConfiguration): number {
  const req = STEPS.filter((s) => !s.optional);
  return req.filter((s) => stepDone(cfg, STEPS.indexOf(s))).length / req.length;
}

export function isComplete(cfg: KeyboardConfiguration): boolean {
  return STEPS.every((s, i) => s.optional || s.need === "none" || stepDone(cfg, i));
}
