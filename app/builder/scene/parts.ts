// Component factories: each turns one slot of the configuration into a three.js group.
// All parts share one coordinate system: x / z centred on the key field, y up from the case floor, in key units.
import * as THREE from "three";
import { CATALOG_INDEX, catalogItem } from "../catalog";
import { MM, getLayout } from "../layout";
import { MATERIALS, applyFinish } from "../presets";
import type {
  CaseItem, FinishId, KeyboardConfiguration, KeyboardLayout, KeycapItem, KeycapProfile, KnobItem, MaterialId, PartState,
  PcbItem, PlateItem, Slot, StabItem, SwitchItem, CableItem,
} from "../types";
import { boxes, capHeight, keycapGeometry, knurledCylinder, mergeAll, slab, squareFrustum, type Rect } from "./geometry";
import { legendAtlas, pcbTexture, type LegendAtlas } from "./textures";

export interface SharedTextures {
  wood: THREE.Texture;
  noise: THREE.Texture;
}

/** Vertical positions of every layer, mm, measured from the bottom of the case. */
export interface Stack {
  floor: number;
  caseFoamTop: number;
  pcbBottom: number;
  pcbTop: number;
  ixpeTop: number;
  plateBottom: number;
  plateTop: number;
  housingTop: number;
  stemTop: number;
  capBase: number;
  caseTop: number;
  family: "mx" | "choc";
}

export function stackFor(cfg: KeyboardConfiguration): Stack {
  const sw = catalogItem<SwitchItem>(cfg.parts.switch?.id, "switch");
  const pcb = catalogItem<PcbItem>(cfg.parts.pcb?.id, "pcb");
  const family = sw?.family ?? pcb?.family ?? "mx";
  const floor = 3.5;
  const caseFoamTop = floor + (cfg.parts.caseFoam?.props.thickness ?? 3.5);
  const pcbBottom = Math.max(9.5, caseFoamTop + 2.2);
  const pcbTop = pcbBottom + 1.6;
  const ixpeTop = pcbTop + 0.5;
  const plateTop = pcbTop + (family === "choc" ? 2.2 : 5);
  const plateBottom = plateTop - (cfg.parts.plate?.props.thickness ?? 1.5);
  const total = cfg.parts.switch?.props.switchHeight ?? (family === "choc" ? 11 : 18.5);
  const pins = family === "choc" ? 3 : 3.3;
  const above = Math.max(3, total - pins - (plateTop - pcbTop));
  const housingTop = plateTop + above * 0.6;
  const stemTop = plateTop + above;
  const capBase = housingTop - (family === "choc" ? 0.6 : 2.6);
  const caseTop = cfg.parts.case?.props.height ?? 26;
  return { floor, caseFoamTop, pcbBottom, pcbTop, ixpeTop, plateBottom, plateTop, housingTop, stemTop, capBase, caseTop, family };
}

/** Extra space around the key field, key units: [sides, back, front]. */
export function bezel(cfg: KeyboardConfiguration): [number, number, number] {
  const shape = cfg.parts.case?.props.shape ?? "high";
  if (shape === "wedge") return [0.55, 0.55, 1.05];
  if (shape === "low") return [0.35, 0.35, 0.35];
  return [0.5, 0.5, 0.5];
}

/** Front edge of the case, key units from the centre of the key field. The board tilts around it. */
export function frontEdge(cfg: KeyboardConfiguration): number {
  return getLayout(cfg.layout).height / 2 + bezel(cfg)[2];
}

// ------------------------------------------------------------------------------------------ materials

export interface Look {
  color: string;
  material: MaterialId;
  finish: FinishId;
  opacity: number;
  textured?: boolean;
  /** Colour map (keycap legend atlas); wood brings its own grain. */
  map?: THREE.Texture | null;
}

export function lookOf(p: PartState): Look {
  return { color: p.color, material: p.material, finish: p.finish, opacity: p.opacity };
}

/** Applies a look to a physical material in place. */
export function setLook(m: THREE.MeshPhysicalMaterial, look: Look, tex: SharedTextures) {
  const preset = applyFinish(MATERIALS[look.material], look.finish);
  m.color.set(look.color);
  m.metalness = preset.metalness;
  m.roughness = look.textured ? Math.min(1, preset.roughness + 0.12) : preset.roughness;
  m.clearcoat = preset.clearcoat;
  m.clearcoatRoughness = 0.18;
  const opacity = preset.opacity * look.opacity;
  m.userData.baseOpacity = opacity;
  const wantsMap = look.map ?? (look.material === "wood" ? tex.wood : null);
  const wantsBump = look.textured || look.material === "poron" || look.material === "ixpe" || look.material === "paracord" ? tex.noise : null;
  if (m.map !== wantsMap || m.bumpMap !== wantsBump) {
    m.map = wantsMap;
    m.bumpMap = wantsBump;
    m.bumpScale = 0.6;
    m.needsUpdate = true;
  }
  applyOpacity(m, opacity);
}

export function applyOpacity(m: THREE.MeshPhysicalMaterial, opacity: number) {
  const transparent = opacity < 0.999;
  if (m.transparent !== transparent) {
    m.transparent = transparent;
    m.needsUpdate = true;
  }
  m.opacity = opacity;
  m.depthWrite = opacity > 0.5;
}

export function makeMaterial(look: Look, tex: SharedTextures): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ envMapIntensity: 1 });
  setLook(m, look, tex);
  return m;
}

// ------------------------------------------------------------------------------------------ layers

export interface BuiltLayer {
  group: THREE.Group;
  materials: THREE.MeshPhysicalMaterial[];
  /** Textures owned by this layer (shared textures are not listed). */
  textures: THREE.Texture[];
  /** Re-colours the layer without rebuilding geometry. */
  applyLook(part: PartState, cfg: KeyboardConfiguration): void;
  /** Keycap meshes by key id, for single-key selection. */
  keys?: Map<string, THREE.Mesh>;
}

interface Ctx {
  cfg: KeyboardConfiguration;
  layout: KeyboardLayout;
  stack: Stack;
  tex: SharedTextures;
}

const u = (mm: number) => mm * MM;

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], slot: Slot, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.userData.slot = slot;
  return m;
}

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, slot: Slot, matrices: THREE.Matrix4[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, matrices.length));
  matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
  m.count = matrices.length;
  m.instanceMatrix.needsUpdate = true;
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.slot = slot;
  m.computeBoundingBox();
  m.computeBoundingSphere();
  return m;
}

const at = (x: number, y: number, z: number, rotY = 0, sx = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(sx, 1, 1));

/** Key position in scene space. */
function kx(ctx: Ctx, x: number) { return x - ctx.layout.width / 2; }
function kz(ctx: Ctx, y: number) { return y - ctx.layout.height / 2; }

/** Square switch cut-outs (and optionally stabilizer slots / knob hole) for plates and foams. */
function cutouts(ctx: Ctx, holeMm: number, stabs: boolean): { holes: Rect[]; circles: { x: number; z: number; r: number }[] } {
  const holes: Rect[] = ctx.layout.switches.map((s) => ({ x: kx(ctx, s.x), z: kz(ctx, s.y), w: u(holeMm), d: u(holeMm) }));
  if (stabs) {
    for (const s of ctx.layout.stabilizers) {
      for (const sg of [-1, 1]) {
        const ox = s.axis === "x" ? (sg * s.span) / 2 : 0, oz = s.axis === "y" ? (sg * s.span) / 2 : 0;
        holes.push({ x: kx(ctx, s.x + ox), z: kz(ctx, s.y + oz) + u(0.8), w: u(s.axis === "x" ? 6.8 : 12.4), d: u(s.axis === "x" ? 12.4 : 6.8) });
      }
    }
  }
  const circles = ctx.layout.knob && ctx.cfg.parts.knob ? [{ x: kx(ctx, ctx.layout.knob.x), z: kz(ctx, ctx.layout.knob.y), r: u(7.5) }] : [];
  return { holes, circles };
}

function simpleLayer(group: THREE.Group, mats: THREE.MeshPhysicalMaterial[], tex: SharedTextures, textures: THREE.Texture[] = []): BuiltLayer {
  return {
    group,
    materials: mats,
    textures,
    applyLook(part) {
      if (mats[0]) setLook(mats[0], lookOf(part), tex);
    },
  };
}

// ----------------------------------------------------------------------------------------- case

function buildCase(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex, cfg } = ctx;
  const item = catalogItem<CaseItem>(part.id, "case");
  const [side, back, front] = bezel(cfg);
  const shape = part.props.shape ?? item?.shape ?? "high";
  const W = layout.width + side * 2, D = layout.height + back + front;
  const cz = (front - back) / 2;
  const r = shape === "wedge" ? 0.12 : shape === "low" ? 0.3 : 0.42;
  const H = u(part.props.height ?? item?.height ?? 26);
  const mat = makeMaterial(lookOf(part), tex);
  const g = new THREE.Group();
  const inner = { w: layout.width + 0.24, d: layout.height + 0.24, r: 0.18 };
  g.add(mesh(slab({ w: W, d: D, r, y: 0, thickness: u(stack.floor), cz }), mat, "case"));
  g.add(mesh(slab({ w: W, d: D, r, y: u(stack.floor) - 0.001, thickness: H - u(stack.floor), cz, inner, bevel: 0.035 }), mat, "case"));
  // USB-C port in the back wall.
  const portMat = new THREE.MeshPhysicalMaterial({ color: "#0b0d10", roughness: 0.5 });
  const port = mesh(new THREE.BoxGeometry(u(10), u(4), u(3)), portMat, "case", false);
  port.position.set(portX(ctx), u(stack.pcbTop + 1.6), -layout.height / 2 - back + u(1.2));
  g.add(port);
  // Base under the tilted tub, so the case sits flat on the desk.
  const angle = THREE.MathUtils.degToRad(part.props.angle ?? item?.angle ?? 6);
  const L = D;
  const foot = FOOT;
  const sh = new THREE.Shape();
  sh.moveTo(0, -foot);
  sh.lineTo(-L * Math.cos(angle), -foot);
  sh.lineTo(-L * Math.cos(angle), L * Math.sin(angle));
  sh.lineTo(0, 0.0);
  sh.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(sh, { depth: W - 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  // Shape lies in (z, y) after rotation: extrude along x.
  wedgeGeo.rotateY(-Math.PI / 2);
  wedgeGeo.translate((W - 0.3) / 2, 0, 0);
  const wedge = mesh(wedgeGeo, mat, "case");
  const flat = flatGroup(cfg);
  flat.add(wedge);
  g.add(flat);
  return {
    group: g,
    materials: [mat],
    textures: [],
    applyLook(p) { setLook(mat, lookOf(p), tex); },
  };
}

/** Height of the rubber feet under the case, key units. */
export const FOOT = 0.11;

/**
 * A group whose children are placed in desk space (y up, origin at the front-bottom edge of the case),
 * even though it lives inside the tilted board.
 */
export function flatGroup(cfg: KeyboardConfiguration): THREE.Group {
  const angle = THREE.MathUtils.degToRad(cfg.parts.case?.props.angle ?? 0);
  const g = new THREE.Group();
  g.position.set(0, 0, frontEdge(cfg));
  g.rotation.x = -angle;
  return g;
}

function portX(ctx: Ctx): number {
  return -ctx.layout.width / 2 + Math.min(3.2, ctx.layout.width * 0.2);
}

// ----------------------------------------------------------------------------------------- pcb

function buildPcb(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex } = ctx;
  const margin = 0.08;
  const W = layout.width + margin * 2, D = layout.height + margin * 2;
  const hotswap = part.props.hotswap ?? true;
  const t = pcbTexture(layout, part.color, hotswap, margin);
  const edge = makeMaterial(lookOf(part), tex);
  const top = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, clearcoat: 0.5, metalness: 0.05 });
  top.userData.baseOpacity = 1;
  const geo = new THREE.BoxGeometry(W, u(1.6), D);
  geo.translate(0, u(stack.pcbBottom + 0.8), 0);
  const g = new THREE.Group();
  g.add(mesh(geo, [edge, edge, top, edge, edge, edge], "pcb"));
  const dark = new THREE.MeshPhysicalMaterial({ color: "#16181c", roughness: 0.55 });
  dark.userData.baseOpacity = 1;
  if (hotswap) {
    const sock = new THREE.BoxGeometry(u(10.5), u(1.8), u(5.2));
    g.add(instanced(sock, dark, "pcb", layout.switches.map((s) => at(kx(ctx, s.x) + u(-0.6), u(stack.pcbBottom - 0.9), kz(ctx, s.y) + u(-3.8)))));
  }
  // Controller chip and USB-C receptacle.
  const chip = mesh(new THREE.BoxGeometry(u(7), u(1), u(7)), dark, "pcb");
  chip.position.set(portX(ctx) + 1.2, u(stack.pcbBottom - 0.5), -layout.height / 2 + 1.1);
  g.add(chip);
  const metal = new THREE.MeshPhysicalMaterial({ color: "#c8ccd2", metalness: 1, roughness: 0.25 });
  metal.userData.baseOpacity = 1;
  const usb = mesh(new THREE.BoxGeometry(u(9), u(3.2), u(7.5)), metal, "pcb");
  usb.position.set(portX(ctx), u(stack.pcbTop + 1.6), -layout.height / 2 - margin + u(3.6));
  g.add(usb);
  return {
    group: g,
    materials: [edge, top, dark, metal],
    textures: [t],
    applyLook(p) { setLook(edge, lookOf(p), tex); },
  };
}

// ----------------------------------------------------------------------------------------- plate & foams

function buildPlate(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex } = ctx;
  const item = catalogItem<PlateItem>(part.id, "plate");
  const { holes, circles } = cutouts(ctx, 14, !!item?.stabCutouts && ctx.layout.stabilizers.length > 0);
  const mat = makeMaterial(lookOf(part), tex);
  mat.side = THREE.DoubleSide;
  const th = u(part.props.thickness ?? item?.thickness ?? 1.5);
  const geo = slab({ w: layout.width + 0.16, d: layout.height + 0.16, r: 0.12, y: u(stack.plateTop) - th, thickness: th, holes, circles });
  const g = new THREE.Group();
  g.add(mesh(geo, mat, "plate"));
  return simpleLayer(g, [mat], tex);
}

function buildFoam(ctx: Ctx, part: PartState, slot: "caseFoam" | "pcbFoam" | "ixpe" | "plateFoam"): BuiltLayer {
  const { layout, stack, tex, cfg } = ctx;
  const mat = makeMaterial(lookOf(part), tex);
  let geo: THREE.BufferGeometry;
  if (slot === "caseFoam") {
    geo = slab({ w: layout.width + 0.14, d: layout.height + 0.14, r: 0.14, y: u(stack.floor), thickness: u(stack.caseFoamTop - stack.floor) });
  } else if (slot === "pcbFoam") {
    const t = cfg.parts.pcbFoam?.props.thickness ?? 2;
    geo = slab({ w: layout.width + 0.06, d: layout.height + 0.06, r: 0.1, y: u(stack.pcbBottom - t), thickness: u(t) });
  } else if (slot === "ixpe") {
    const { holes, circles } = cutouts(ctx, 14.6, false);
    geo = slab({ w: layout.width + 0.1, d: layout.height + 0.1, r: 0.1, y: u(stack.pcbTop), thickness: u(0.5), holes, circles });
  } else {
    const { holes, circles } = cutouts(ctx, 15, ctx.layout.stabilizers.length > 0);
    const bottom = cfg.parts.ixpe ? stack.ixpeTop : stack.pcbTop;
    geo = slab({ w: layout.width + 0.1, d: layout.height + 0.1, r: 0.1, y: u(bottom), thickness: u(Math.max(0.6, stack.plateBottom - bottom - 0.1)), holes, circles });
  }
  const g = new THREE.Group();
  g.add(mesh(geo, mat, slot));
  return simpleLayer(g, [mat], tex);
}

// ----------------------------------------------------------------------------------------- switches

function buildSwitches(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex } = ctx;
  const item = catalogItem<SwitchItem>(part.id, "switch");
  const choc = (item?.family ?? "mx") === "choc";
  const type = part.props.switchType ?? item?.type ?? "linear";
  const housingLook: Look = { color: part.color, material: part.props.housing ?? part.material, finish: part.finish, opacity: part.opacity };
  const housing = makeMaterial(housingLook, tex);
  const bottomMat = makeMaterial({ ...housingLook, color: shade(part.color, -0.25), material: "nylon", finish: "matte" }, tex);
  const stemMat = makeMaterial({ color: part.props.stemColor ?? item?.stem ?? "#dc2626", material: "pom", finish: "glossy", opacity: 1 }, tex);
  const pinMat = makeMaterial({ color: "#d9b25a", material: "brass", finish: "metallic", opacity: 1 }, tex);
  const jacketMat = makeMaterial({ color: "#f5f5f5", material: "pom", finish: "matte", opacity: 1 }, tex);

  const bottomH = stack.plateTop - stack.pcbTop;
  const topH = stack.housingTop - stack.plateTop;
  const stemH = stack.stemTop - stack.housingTop;
  const base = (x: number, z: number) => at(x, 0, z);
  const mats = layout.switches.map((s) => base(kx(ctx, s.x), kz(ctx, s.y)));

  const g = new THREE.Group();
  const bottomGeo = choc
    ? boxes([[u(15), u(bottomH), u(15), 0, u(stack.pcbTop + bottomH / 2), 0]])
    : boxes([[u(14), u(bottomH), u(14), 0, u(stack.pcbTop + bottomH / 2), 0], [u(15.6), u(0.8), u(15.6), 0, u(stack.plateTop - 0.4), 0]]);
  g.add(instanced(bottomGeo, bottomMat, "switch", mats));

  const topGeo = squareFrustum(u(choc ? 15 : 15.4), u(choc ? 12 : 10.6), u(topH)).translate(0, u(stack.plateTop), 0);
  g.add(instanced(topGeo, housing, "switch", mats));

  const sy = u(stack.housingTop + stemH / 2);
  const stemGeo = choc
    ? boxes([[u(1.2), u(stemH), u(3), u(-2.85), sy, 0], [u(1.2), u(stemH), u(3), u(2.85), sy, 0], [u(7), u(0.8), u(4), 0, u(stack.housingTop + 0.2), 0]])
    : boxes([[u(4.1), u(stemH), u(1.3), 0, sy, 0], [u(1.3), u(stemH), u(4.1), 0, sy, 0], [u(5.6), u(1), u(5.6), 0, u(stack.housingTop + 0.3), 0]]);
  g.add(instanced(stemGeo, stemMat, "switch", mats));

  if (type === "clicky") {
    const jacket = boxes([[u(6.6), u(1.4), u(6.6), 0, u(stack.housingTop - 0.4), 0]]);
    g.add(instanced(jacket, jacketMat, "switch", mats));
  }
  if (type === "tactile") {
    // A small bump leaf visible through the housing side.
    const leaf = boxes([[u(1), u(3), u(5), u(5.2), u(stack.plateTop + 1.8), 0]]);
    g.add(instanced(leaf, pinMat, "switch", mats));
  }

  const pinLen = choc ? 3 : 3.3;
  const pinParts: THREE.BufferGeometry[] = [];
  const pin = (x: number, z: number, r: number) => new THREE.CylinderGeometry(u(r), u(r), u(pinLen), 8).translate(u(x), u(stack.pcbTop - pinLen / 2), u(z));
  pinParts.push(pin(-3.81, -2.54, 0.75), pin(2.54, -5.08, 0.75));
  const pinGeo = mergeAll(pinParts);
  pinParts.forEach((p) => p.dispose());
  g.add(instanced(pinGeo, pinMat, "switch", mats));
  const posts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(u(2), u(2), u(pinLen * 0.8), 12).translate(0, u(stack.pcbTop - pinLen * 0.4), 0)];
  if ((item?.pins ?? 3) === 5 && !choc) {
    for (const sx of [-5.08, 5.08]) posts.push(new THREE.CylinderGeometry(u(0.85), u(0.85), u(pinLen * 0.8), 8).translate(u(sx), u(stack.pcbTop - pinLen * 0.4), 0));
  }
  const postGeo = mergeAll(posts);
  posts.forEach((p) => p.dispose());
  g.add(instanced(postGeo, bottomMat, "switch", mats));

  return {
    group: g,
    materials: [housing, bottomMat, stemMat, pinMat, jacketMat],
    textures: [],
    applyLook(p) {
      const hl: Look = { color: p.color, material: p.props.housing ?? p.material, finish: p.finish, opacity: p.opacity };
      setLook(housing, hl, tex);
      setLook(bottomMat, { ...hl, color: shade(p.color, -0.25), material: "nylon", finish: "matte" }, tex);
      setLook(stemMat, { color: p.props.stemColor ?? "#dc2626", material: "pom", finish: "glossy", opacity: 1 }, tex);
    },
  };
}

// ----------------------------------------------------------------------------------------- stabilizers

function buildStabs(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex } = ctx;
  const item = catalogItem<StabItem>(part.id, "stab");
  const mount = item?.mount ?? "clip";
  const mat = makeMaterial(lookOf(part), tex);
  const wireMat = makeMaterial({ color: item?.wire ?? "#c0c4ca", material: "steel", finish: "metallic", opacity: 1 }, tex);
  const insertMat = makeMaterial({ color: shade(part.color, -0.15), material: "pom", finish: "glossy", opacity: 1 }, tex);
  const g = new THREE.Group();
  const onPlate = mount === "plate";
  const y0 = onPlate ? stack.plateBottom - 3 : stack.pcbTop;
  const y1 = stack.plateTop + 1.4;
  const hh = y1 - y0;
  const housings: THREE.Matrix4[] = [];
  const wires: THREE.Matrix4[] = [];
  const screws: THREE.Matrix4[] = [];
  for (const s of layout.stabilizers) {
    const rot = s.axis === "y" ? Math.PI / 2 : 0;
    for (const sg of [-1, 1]) {
      const ox = s.axis === "x" ? (sg * s.span) / 2 : 0, oz = s.axis === "y" ? (sg * s.span) / 2 : 0;
      const x = kx(ctx, s.x + ox), z = kz(ctx, s.y + oz) + (s.axis === "x" ? u(0.8) : 0);
      housings.push(at(x, 0, z, rot));
      if (mount === "screw") screws.push(at(x, 0, z, rot));
    }
    const wz = kz(ctx, s.y) + (s.axis === "x" ? u(6.5) : 0);
    const wx = kx(ctx, s.x) + (s.axis === "y" ? u(6.5) : 0);
    wires.push(at(wx, 0, wz, rot, s.span));
  }
  const housingGeo = boxes([[u(6.6), u(hh), u(12), 0, u(y0 + hh / 2), 0]]);
  g.add(instanced(housingGeo, mat, "stab", housings));
  const insertGeo = boxes([[u(4), u(4.5), u(4), 0, u(y1 + 2), u(-1)]]);
  g.add(instanced(insertGeo, insertMat, "stab", housings));
  const wireGeo = new THREE.CylinderGeometry(u(0.8), u(0.8), 1, 8).rotateZ(Math.PI / 2).translate(0, u(y0 + 2.2), 0);
  g.add(instanced(wireGeo, wireMat, "stab", wires));
  if (screws.length) {
    const screwGeo = new THREE.CylinderGeometry(u(2.2), u(2.2), u(1.4), 14).translate(0, u(stack.pcbBottom - 0.7), u(4));
    g.add(instanced(screwGeo, wireMat, "stab", screws));
  }
  return {
    group: g,
    materials: [mat, wireMat, insertMat],
    textures: [],
    applyLook(p) {
      setLook(mat, lookOf(p), tex);
      setLook(insertMat, { color: shade(p.color, -0.15), material: "pom", finish: "glossy", opacity: 1 }, tex);
    },
  };
}

// ----------------------------------------------------------------------------------------- keycaps

const CAP_SHADER_KEY = "kv-builder-keycap";

/** A keycap material: the legend atlas is used as a mask and tinted with its own legend colour. */
function capMaterial(look: Look, legend: string, atlas: THREE.Texture, tex: SharedTextures): THREE.MeshPhysicalMaterial {
  const m = makeMaterial({ ...look, map: atlas }, tex);
  const uLegend = { value: new THREE.Color(legend) };
  m.userData.uLegend = uLegend;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLegend = uLegend;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLegend;")
      .replace("#include <map_fragment>", "#ifdef USE_MAP\n  float kvLegend = texture2D( map, vMapUv ).a;\n  diffuseColor.rgb = mix( diffuseColor.rgb, uLegend, kvLegend );\n#endif");
  };
  m.customProgramCacheKey = () => CAP_SHADER_KEY;
  m.side = THREE.DoubleSide;
  return m;
}

function capColors(cfg: KeyboardConfiguration, part: PartState, keyId: string, kind: string): [string, string] {
  const o = cfg.keycaps[keyId];
  const base = kind === "mod" ? part.props.modColor ?? part.color : kind === "accent" ? part.props.accentColor ?? part.color : part.color;
  const legend = part.props.legendColor ?? "#111111";
  return [o?.color ?? base, o?.legend ?? legend];
}

function buildKeycaps(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex, cfg } = ctx;
  const item = catalogItem<KeycapItem>(part.id, "keycaps");
  const profile: KeycapProfile = part.props.profile ?? item?.profile ?? "oem";
  const atlas: LegendAtlas = legendAtlas(layout);
  const g = new THREE.Group();
  const keys = new Map<string, THREE.Mesh>();
  const cache = new Map<string, THREE.MeshPhysicalMaterial>();
  const all: THREE.MeshPhysicalMaterial[] = [];
  const textured = (part.props.texture ?? item?.texture) === "textured";
  const matFor = (p: PartState, color: string, legend: string) => {
    const key = `${color}|${legend}`;
    let m = cache.get(key);
    if (!m) {
      m = capMaterial({ ...lookOf(p), color, textured }, legend, atlas.texture, tex);
      cache.set(key, m);
      all.push(m);
    }
    return m;
  };
  const artisan = cfg.parts.artisan ? CATALOG_INDEX[cfg.parts.artisan.id] : undefined;
  const replaced = artisan && artisan.slot === "artisan" ? artisan.keyCode : "";
  for (const k of layout.keys) {
    const cell = atlas.cells.get(k.id) ?? [0, 0, 0, 0];
    const geo = keycapGeometry(k, profile, cell);
    const [c, l] = capColors(cfg, part, k.id, k.kind);
    const m = mesh(geo, matFor(part, c, l), "keycaps");
    m.position.set(kx(ctx, k.x), u(stack.capBase), kz(ctx, k.y));
    m.rotation.y = THREE.MathUtils.degToRad(-k.rotation);
    m.userData.keyId = k.id;
    m.visible = k.keyCode !== replaced || !cfg.parts.artisan?.installed;
    keys.set(k.id, m);
    g.add(m);
  }
  return {
    group: g,
    materials: all,
    textures: [atlas.texture],
    keys,
    applyLook(p, c) {
      const tx = (p.props.texture ?? item?.texture) === "textured";
      for (const k of layout.keys) {
        const mesh = keys.get(k.id);
        if (!mesh) continue;
        const [col, leg] = capColors(c, p, k.id, k.kind);
        const key = `${col}|${leg}`;
        let m = cache.get(key);
        if (!m) {
          m = capMaterial({ ...lookOf(p), color: col, textured: tx }, leg, atlas.texture, tex);
          cache.set(key, m);
          all.push(m);
        }
        mesh.material = m;
      }
      for (const [key, m] of cache) {
        const [col, leg] = key.split("|");
        setLook(m, { ...lookOf(p), color: col, textured: tx, map: atlas.texture }, tex);
        (m.userData.uLegend as { value: THREE.Color }).value.set(leg);
      }
    },
  };
}

// ----------------------------------------------------------------------------------------- accessories

function buildKnob(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex } = ctx;
  const item = catalogItem<KnobItem>(part.id, "knob");
  const pos = layout.knob ?? { x: layout.width - 0.5, y: 0.5 };
  const mat = makeMaterial(lookOf(part), tex);
  const dark = makeMaterial({ color: "#16181c", material: "plastic", finish: "matte", opacity: 1 }, tex);
  const r = u(item?.radius ?? 9);
  const h = u(15);
  const g = new THREE.Group();
  const body = mesh(item?.knurled ? knurledCylinder(r, h, 36, 0.05) : new THREE.CylinderGeometry(r, r * 1.02, h, 48).translate(0, h / 2, 0), mat, "knob");
  body.position.set(kx(ctx, pos.x), u(stack.plateTop + 4), kz(ctx, pos.y));
  const notch = mesh(new THREE.BoxGeometry(u(1.2), u(0.6), r * 0.8), dark, "knob", false);
  notch.position.set(0, h + u(0.1), -r * 0.45);
  body.add(notch);
  const shaft = mesh(new THREE.CylinderGeometry(u(3), u(3), u(stack.plateTop + 4 - stack.pcbTop), 16), dark, "knob");
  shaft.position.set(kx(ctx, pos.x), u((stack.plateTop + 4 + stack.pcbTop) / 2), kz(ctx, pos.y));
  g.add(body, shaft);
  return simpleLayer(g, [mat, dark], tex);
}

function buildArtisan(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex } = ctx;
  const item = CATALOG_INDEX[part.id];
  const code = item && item.slot === "artisan" ? item.keyCode : "Escape";
  const key = layout.keys.find((k) => k.keyCode === code) ?? layout.keys[0];
  const baseMat = makeMaterial({ color: "#f3efe6", material: "resin", finish: "glossy", opacity: 1 }, tex);
  const tea = makeMaterial(lookOf(part), tex);
  const g = new THREE.Group();
  const capH = u(capHeight("dsa", 3));
  const base = mesh(new THREE.CylinderGeometry(u(8.2), u(8.8), capH, 32).translate(0, capH / 2, 0), baseMat, "artisan");
  const cup = mesh(new THREE.CylinderGeometry(u(6.2), u(4.8), u(6.5), 32).translate(0, capH + u(3.25), 0), baseMat, "artisan");
  const liquid = mesh(new THREE.CylinderGeometry(u(5.6), u(5.6), u(0.6), 32).translate(0, capH + u(6.1), 0), tea, "artisan");
  const handle = mesh(new THREE.TorusGeometry(u(2.2), u(0.7), 10, 24).translate(u(6.4), capH + u(3.4), 0), baseMat, "artisan");
  g.add(base, cup, liquid, handle);
  g.position.set(kx(ctx, key.x), u(stack.capBase), kz(ctx, key.y));
  const outer = new THREE.Group();
  outer.add(g);
  return simpleLayer(outer, [tea, baseMat], tex);
}

function buildCable(ctx: Ctx, part: PartState): BuiltLayer {
  const { layout, stack, tex, cfg } = ctx;
  const item = catalogItem<CableItem>(part.id, "cable");
  const mat = makeMaterial(lookOf(part), tex);
  const metal = makeMaterial({ color: "#c8ccd2", material: "steel", finish: "metallic", opacity: 1 }, tex);
  const g = new THREE.Group();
  const [, back] = bezel(cfg);
  const angle = THREE.MathUtils.degToRad(cfg.parts.case?.props.angle ?? 0);
  // Port position in desk space (see flatGroup).
  const portInner = new THREE.Vector3(portX(ctx), u(stack.pcbTop + 1.6), -layout.height / 2 - back);
  const p = portInner.clone().add(new THREE.Vector3(0, 0, -frontEdge(cfg))).applyAxisAngle(new THREE.Vector3(1, 0, 0), angle);
  const floorY = -FOOT + 0.1;
  const pts: THREE.Vector3[] = [p.clone(), p.clone().add(new THREE.Vector3(0, 0, -0.6)), new THREE.Vector3(p.x, floorY + 0.2, p.z - 1.6), new THREE.Vector3(p.x, floorY, p.z - 2.4)];
  const coiled = item?.coiled ?? false;
  let z = p.z - 2.4;
  if (coiled) {
    const turns = 14, len = 3.2, rad = 0.26;
    for (let i = 1; i <= turns * 12; i++) {
      const t = i / (turns * 12);
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(p.x + Math.sin(a) * rad, floorY + rad + Math.cos(a) * rad, z - t * len));
    }
    z -= len;
  }
  pts.push(new THREE.Vector3(p.x + 0.1, floorY, z - 1.2), new THREE.Vector3(p.x + 1.2, floorY, z - 4), new THREE.Vector3(p.x + 3.5, floorY, z - 7));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const tube = mesh(new THREE.TubeGeometry(curve, coiled ? 1400 : 160, u(2.1), 8, false), mat, "cable");
  const plug = mesh(new THREE.BoxGeometry(u(12), u(6), u(18)).translate(0, 0, u(-9)), mat, "cable");
  plug.position.copy(p).add(new THREE.Vector3(0, 0, -u(1)));
  const tip = mesh(new THREE.BoxGeometry(u(8.4), u(2.6), u(6)).translate(0, 0, u(2)), metal, "cable");
  tip.position.copy(plug.position);
  const flat = flatGroup(cfg);
  flat.add(tube, plug, tip);
  if (coiled) {
    const av = mesh(new THREE.CylinderGeometry(u(7), u(7), u(26), 24).rotateX(Math.PI / 2), metal, "cable");
    av.position.set(p.x + 0.1, floorY + u(4), z - 0.6);
    flat.add(av);
  }
  g.add(flat);
  return simpleLayer(g, [mat, metal], tex);
}

// ----------------------------------------------------------------------------------------- dispatch

export function buildLayer(slot: Slot, cfg: KeyboardConfiguration, tex: SharedTextures): BuiltLayer | null {
  const part = cfg.parts[slot];
  if (!part) return null;
  const ctx: Ctx = { cfg, layout: getLayout(cfg.layout), stack: stackFor(cfg), tex };
  switch (slot) {
    case "case": return buildCase(ctx, part);
    case "pcb": return buildPcb(ctx, part);
    case "plate": return buildPlate(ctx, part);
    case "caseFoam": case "pcbFoam": case "ixpe": case "plateFoam": return buildFoam(ctx, part, slot);
    case "switch": return buildSwitches(ctx, part);
    case "stab": return buildStabs(ctx, part);
    case "keycaps": return buildKeycaps(ctx, part);
    case "knob": return buildKnob(ctx, part);
    case "artisan": return buildArtisan(ctx, part);
    case "cable": return buildCable(ctx, part);
  }
}

/** What the geometry of a slot depends on: when this changes the layer is rebuilt, otherwise only re-coloured. */
export function geometrySig(slot: Slot, cfg: KeyboardConfiguration): string {
  const p = cfg.parts[slot];
  if (!p) return "";
  const s = stackFor(cfg);
  const shared = `${cfg.layout}|${p.id}|${JSON.stringify(p.props)}|${cfg.parts.case?.props.angle ?? 0}|${cfg.parts.case?.props.shape ?? ""}`;
  const stack = `${s.pcbTop}|${s.plateTop}|${s.plateBottom}|${s.housingTop}|${s.stemTop}|${s.capBase}`;
  switch (slot) {
    case "case": return shared;
    case "pcb": return `${shared}|${p.color}|${s.pcbBottom}`;
    case "plate": return `${shared}|${stack}|${!!cfg.parts.knob}`;
    case "plateFoam": return `${shared}|${stack}|${!!cfg.parts.ixpe}|${!!cfg.parts.knob}`;
    case "ixpe": return `${shared}|${stack}|${!!cfg.parts.knob}`;
    case "caseFoam": case "pcbFoam": return `${shared}|${s.pcbBottom}`;
    case "keycaps": return `${shared}|${stack}|${cfg.parts.artisan?.id ?? ""}|${cfg.parts.artisan?.installed ?? false}`;
    case "cable": return `${shared}|${s.pcbTop}|${cfg.parts.case?.props.height ?? 0}`;
    default: return `${shared}|${stack}`;
  }
}

/** Lightens (amount > 0) or darkens a hex colour. */
export function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)));
  return `#${c.getHexString()}`;
}
