// Compatibility rules. Every check returns readable reasons; nothing incompatible is ever installed silently.
import { catalogItem } from "./catalog";
import { getLayout } from "./layout";
import type {
  CaseItem, CatalogItem, CompatIssue, ComponentCompatibility, KeyboardConfiguration, PcbItem, PlateItem,
  Slot, SwitchItem,
} from "./types";

function installed(cfg: KeyboardConfiguration, slot: Slot): boolean {
  return !!cfg.parts[slot]?.installed;
}

/** What must already be installed before a slot can be filled. */
const NEEDS: Partial<Record<Slot, Slot[]>> = {
  pcb: ["case"],
  caseFoam: ["case"],
  pcbFoam: ["case"],
  cable: ["case"],
  ixpe: ["pcb"],
  plateFoam: ["pcb"],
  stab: ["pcb"],
  plate: ["pcb"],
  switch: ["pcb"],
  keycaps: ["switch"],
  artisan: ["keycaps"],
  knob: ["case"],
};

export function checkItem(cfg: KeyboardConfiguration, item: CatalogItem): ComponentCompatibility {
  const issues: CompatIssue[] = [];
  const layout = getLayout(cfg.layout);

  for (const need of NEEDS[item.slot] ?? []) {
    if (!installed(cfg, need)) issues.push({ key: `compat.need.${need}` });
  }

  if (item.slot !== "case" && cfg.parts.case && !item.layouts.includes(cfg.layout)) {
    issues.push({ key: item.slot === "keycaps" ? "compat.kit" : "compat.layout", vars: { layout: layout.name } });
  }

  const pcb = catalogItem<PcbItem>(cfg.parts.pcb?.id, "pcb");
  const plate = catalogItem<PlateItem>(cfg.parts.plate?.id, "plate");
  const sw = catalogItem<SwitchItem>(cfg.parts.switch?.id, "switch");
  const kase = catalogItem<CaseItem>(cfg.parts.case?.id, "case");

  switch (item.slot) {
    case "plate":
      if (pcb && pcb.family !== item.family) issues.push({ key: "compat.family", vars: { part: pcb.name } });
      if (sw && sw.family !== item.family) issues.push({ key: "compat.family", vars: { part: sw.name } });
      break;
    case "switch":
      if (pcb && pcb.family !== item.family) issues.push({ key: "compat.family", vars: { part: pcb.name } });
      if (plate && plate.family !== item.family) issues.push({ key: "compat.family", vars: { part: plate.name } });
      break;
    case "stab":
      if (item.mount === "plate") {
        if (!installed(cfg, "plate")) issues.push({ key: "compat.stabNeedsPlate" });
        else if (plate && !plate.stabCutouts) issues.push({ key: "compat.plateNoStab", vars: { part: plate.name } });
      } else if (pcb && !pcb.stabMounts.includes(item.mount)) {
        issues.push({ key: "compat.stabMount", vars: { part: pcb.name } });
      }
      if (layout.stabilizers.length === 0) issues.push({ key: "compat.noStabs" });
      break;
    case "keycaps":
      if (sw && sw.family !== item.family) issues.push({ key: "compat.capStem", vars: { part: sw.name } });
      break;
    case "knob":
      if (kase && (!kase.knobCutout || !layout.knob)) issues.push({ key: "compat.knob", vars: { part: kase.name } });
      break;
  }
  return { ok: issues.length === 0, issues };
}

/** Accessories that can never fit this build are hidden from the library instead of listed as errors. */
export function isHiddenAccessory(cfg: KeyboardConfiguration, item: CatalogItem): boolean {
  if (item.slot !== "knob") return false;
  const kase = catalogItem<CaseItem>(cfg.parts.case?.id, "case");
  return !!kase && (!kase.knobCutout || !getLayout(cfg.layout).knob);
}

/** Installed parts that no longer fit, after the case or layout changed. */
export function brokenParts(cfg: KeyboardConfiguration): Slot[] {
  const out: Slot[] = [];
  for (const [slot, part] of Object.entries(cfg.parts) as [Slot, NonNullable<KeyboardConfiguration["parts"][Slot]>][]) {
    if (slot === "case" || !part) continue;
    const item = catalogItem<CatalogItem>(part.id, slot);
    if (!item) { out.push(slot); continue; }
    // Re-check against the build without this part, so a part is not blocked by itself.
    const without = { ...cfg, parts: { ...cfg.parts, [slot]: undefined } };
    const { issues } = checkItem(without, item);
    if (issues.some((i) => !i.key.startsWith("compat.need."))) out.push(slot);
  }
  return out;
}

/** Slots that rest on this one, directly or through another part: they come out with it. */
export function dependents(slot: Slot): Slot[] {
  const out = new Set<Slot>();
  const walk = (s: Slot) => {
    for (const [k, needs] of Object.entries(NEEDS) as [Slot, Slot[]][]) {
      if (needs.includes(s) && !out.has(k)) { out.add(k); walk(k); }
    }
  };
  walk(slot);
  return [...out];
}
