// Domain model for the Keyboard Builder Studio. Pure data: nothing in here knows about three.js.

export type LayoutId = "60" | "65" | "75" | "tkl" | "full";
export const LAYOUT_IDS: readonly LayoutId[] = ["60", "65", "75", "tkl", "full"];

/** One key, in key units (1u = 19.05 mm). x / y is the cap centre measured from the top-left of the key field. */
export interface KeyboardKey {
  id: string;
  keyCode: string;
  label: string;
  /** Shifted legend printed above the main one, if any. */
  alt: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees around the vertical axis (all stock layouts are 0, the model supports rotated keys). */
  rotation: number;
  row: number;
  column: number;
  /** Sculpted row used by OEM / Cherry profiles: 1 is the function row, 4 the bottom row. */
  profileRow: number;
  kind: "alpha" | "mod" | "accent" | "fn";
}

export interface StabilizerMount {
  keyId: string;
  x: number;
  y: number;
  /** Distance between the two stabilizer housings, in key units. */
  span: number;
  /** "x": wire runs left to right (long keys); "y": front to back (tall number-pad keys). */
  axis: "x" | "y";
}

export interface SwitchMount {
  keyId: string;
  x: number;
  y: number;
  rotation: number;
}

export interface KeyboardLayout {
  id: LayoutId;
  name: string;
  /** Key field size in key units. */
  width: number;
  height: number;
  keys: KeyboardKey[];
  switches: SwitchMount[];
  stabilizers: StabilizerMount[];
  /** Rotary knob centre, if the layout leaves room for one. */
  knob: { x: number; y: number } | null;
}

/** A component slot on the board. Every slot holds at most one part. */
export type Slot =
  | "case" | "pcb" | "plate" | "switch" | "stab"
  | "caseFoam" | "pcbFoam" | "ixpe" | "plateFoam"
  | "keycaps" | "knob" | "artisan" | "cable";

export type Category = "cases" | "pcbs" | "plates" | "switches" | "stabs" | "foams" | "keycaps" | "knobs" | "cables";

export type MaterialId =
  | "aluminum" | "brass" | "steel" | "plastic" | "acrylic" | "clearAcrylic" | "wood"
  | "fr4" | "polycarbonate" | "pom" | "pbt" | "abs" | "nylon" | "poron" | "ixpe" | "silicone" | "paracord" | "resin";

export type FinishId = "matte" | "glossy" | "metallic" | "transparent" | "translucent";

export type SwitchType = "linear" | "tactile" | "clicky";
export type SwitchFamily = "mx" | "choc";
export type StabMount = "clip" | "screw" | "plate";
export type KeycapProfile = "oem" | "cherry" | "sa" | "xda" | "dsa" | "choc";
export type CaseShape = "high" | "low" | "wedge";

/** A free-form value shown in the specification table. */
export type SpecValue = string | number | boolean;

interface CatalogBase<S extends Slot> {
  id: string;
  slot: S;
  name: string;
  /** Price in US dollars. */
  price: number;
  /** Translation key for the one-line description is `part.<id>`. */
  layouts: readonly LayoutId[];
  material: MaterialId;
  finish: FinishId;
  color: string;
  colors: readonly string[];
  specs: Record<string, SpecValue>;
}

export interface CaseItem extends CatalogBase<"case"> {
  layout: LayoutId;
  shape: CaseShape;
  /** Case height at the front edge, mm. */
  height: number;
  /** Typing angle, degrees. */
  angle: number;
  knobCutout: boolean;
}

export interface PcbItem extends CatalogBase<"pcb"> {
  hotswap: boolean;
  family: SwitchFamily;
  stabMounts: readonly StabMount[];
}

export interface PlateItem extends CatalogBase<"plate"> {
  family: SwitchFamily;
  /** Thickness, mm. */
  thickness: number;
  /** Whether the plate has the wide cut-outs plate-mounted stabilizers clip into. */
  stabCutouts: boolean;
}

export interface SwitchItem extends CatalogBase<"switch"> {
  type: SwitchType;
  family: SwitchFamily;
  stem: string;
  housing: MaterialId;
  /** Total travel and actuation force. */
  travel: number;
  force: number;
  pins: 3 | 5;
}

export interface StabItem extends CatalogBase<"stab"> {
  mount: StabMount;
  wire: string;
}

export interface FoamItem extends CatalogBase<"caseFoam" | "pcbFoam" | "ixpe" | "plateFoam"> {
  thickness: number;
}

export interface KeycapItem extends CatalogBase<"keycaps"> {
  profile: KeycapProfile;
  family: SwitchFamily;
  mod: string;
  accent: string;
  legend: string;
  texture: "smooth" | "textured";
}

export interface KnobItem extends CatalogBase<"knob"> {
  radius: number;
  knurled: boolean;
}

export interface ArtisanItem extends CatalogBase<"artisan"> {
  /** Key the artisan replaces. */
  keyCode: string;
}

export interface CableItem extends CatalogBase<"cable"> {
  coiled: boolean;
  connector: "usb-c";
}

export type CatalogItem =
  | CaseItem | PcbItem | PlateItem | SwitchItem | StabItem | FoamItem | KeycapItem | KnobItem | ArtisanItem | CableItem;

/** Everything the user can change about an installed (or previewed) part. */
export interface PartState {
  /** Catalog id. */
  id: string;
  /** False while the part is only being previewed above the board. */
  installed: boolean;
  visible: boolean;
  name: string;
  color: string;
  material: MaterialId;
  finish: FinishId;
  opacity: number;
  /** Fine-tuning offset in mm, and rotation in degrees, applied on top of the snapped mounting position. */
  offset: [number, number, number];
  rotation: [number, number, number];
  props: PartProps;
}

/** Component-specific properties. Every field is optional; which ones apply depends on the slot. */
export interface PartProps {
  layout?: LayoutId;
  shape?: CaseShape;
  height?: number;
  angle?: number;
  hotswap?: boolean;
  thickness?: number;
  switchType?: SwitchType;
  stemColor?: string;
  housing?: MaterialId;
  switchHeight?: number;
  travel?: number;
  profile?: KeycapProfile;
  modColor?: string;
  accentColor?: string;
  legendColor?: string;
  texture?: "smooth" | "textured";
}

export interface KeycapOverride {
  color?: string;
  legend?: string;
}

export const CONFIG_SCHEMA = 2;

export interface KeyboardConfiguration {
  schema: typeof CONFIG_SCHEMA;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  layout: LayoutId;
  parts: Partial<Record<Slot, PartState>>;
  /** Per-key colours, painted one key at a time. */
  keycaps: Record<string, KeycapOverride>;
  /** Assembly step the build was left on (0-based). */
  step: number;
  /** Colour preset last applied, for the preset picker. */
  preset: string | null;
}

export interface CompatIssue {
  /** Translation key; `vars` fill its placeholders. */
  key: string;
  vars?: Record<string, string | number>;
}

export interface ComponentCompatibility {
  ok: boolean;
  issues: CompatIssue[];
}

export interface MaterialPreset {
  id: MaterialId;
  metalness: number;
  roughness: number;
  clearcoat: number;
  opacity: number;
  transmission: number;
}

export interface ColorPreset {
  id: string;
  name: string;
  case: string;
  caseMaterial: MaterialId;
  plate: string;
  alpha: string;
  mod: string;
  accent: string;
  legend: string;
  stem: string;
  cable: string;
  knob: string;
}

export type ViewId = "front" | "top" | "side" | "threeQuarter" | "free";
export type BackgroundId = "dark" | "white" | "gradient" | "desk" | "future";
export type LightingId = "softbox" | "dramatic" | "neon" | "daylight";
export type Mode = "assemble" | "customize" | "render";

export interface RenderSettings {
  background: BackgroundId;
  lighting: LightingId;
  shadows: boolean;
  shadowStrength: number;
  /** Turntable angle of the keyboard, degrees. */
  yaw: number;
  autoRotate: boolean;
}

export interface Selection {
  slot: Slot;
  /** Set when one keycap is selected. */
  keyId?: string;
}
