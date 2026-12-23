// Geometry factories shared by every component: rounded slabs with cut-outs, sculpted keycaps, square frustums.
import * as THREE from "three";
import { MM, UNIT_MM } from "../layout";
import type { KeyboardKey, KeycapProfile } from "../types";

export interface Rect { x: number; z: number; w: number; d: number }

/** Traces a rounded rectangle centred on (cx, cz) into a shape or hole path (shape space is x, -z). */
export function roundedRect(p: THREE.Path, cx: number, cz: number, w: number, d: number, r: number) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = -(cz + d / 2), y1 = -(cz - d / 2);
  const rr = Math.max(0, Math.min(r, w / 2, d / 2));
  p.moveTo(x0 + rr, y0);
  p.lineTo(x1 - rr, y0);
  p.quadraticCurveTo(x1, y0, x1, y0 + rr);
  p.lineTo(x1, y1 - rr);
  p.quadraticCurveTo(x1, y1, x1 - rr, y1);
  p.lineTo(x0 + rr, y1);
  p.quadraticCurveTo(x0, y1, x0, y1 - rr);
  p.lineTo(x0, y0 + rr);
  p.quadraticCurveTo(x0, y0, x0 + rr, y0);
}

export interface SlabOptions {
  w: number;
  d: number;
  r: number;
  /** Bottom and thickness, in scene units. */
  y: number;
  thickness: number;
  holes?: Rect[];
  circles?: { x: number; z: number; r: number }[];
  /** An inner opening that turns the slab into a ring (case walls). */
  inner?: { w: number; d: number; r: number; z?: number };
  /** Centre of the outline along z. */
  cz?: number;
  bevel?: number;
}

/** A flat plate in the x/z plane, extruded upwards, with optional square and round cut-outs. */
export function slab(o: SlabOptions): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  roundedRect(shape, 0, o.cz ?? 0, o.w, o.d, o.r);
  for (const h of o.holes ?? []) {
    const p = new THREE.Path();
    roundedRect(p, h.x, h.z, h.w, h.d, Math.min(h.w, h.d) * 0.08);
    shape.holes.push(p);
  }
  for (const c of o.circles ?? []) {
    const p = new THREE.Path();
    p.absarc(c.x, -c.z, c.r, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  if (o.inner) {
    const p = new THREE.Path();
    roundedRect(p, 0, o.inner.z ?? 0, o.inner.w, o.inner.d, o.inner.r);
    shape.holes.push(p);
  }
  const bevel = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.0005, o.thickness - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, o.y + bevel, 0);
  return g;
}

/** A square frustum standing on y = 0 (switch top housings). Sides are given as full widths. */
export function squareFrustum(bottom: number, top: number, height: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(top / Math.SQRT2, bottom / Math.SQRT2, height, 4, 1).toNonIndexed();
  g.rotateY(Math.PI / 4);
  g.translate(0, height / 2, 0);
  g.computeVertexNormals();
  return g;
}

/** Merges boxes given as [w, h, d, x, y, z] (all in scene units) into one geometry. */
export function boxes(list: [number, number, number, number, number, number][]): THREE.BufferGeometry {
  const parts = list.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const merged = mergeAll(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/** Minimal geometry merge for non-indexed or indexed geometries with position / normal / uv. */
export function mergeAll(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const names = ["position", "normal", "uv"] as const;
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const arrays = flat.map((g) => g.getAttribute(name));
    if (arrays.some((a) => !a)) continue;
    const size = arrays[0].itemSize;
    const total = arrays.reduce((n, a) => n + a.count * size, 0);
    const data = new Float32Array(total);
    let off = 0;
    for (const a of arrays) {
      data.set(a.array as Float32Array, off);
      off += a.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  flat.forEach((g, i) => { if (g !== list[i]) g.dispose(); });
  return out;
}

// ------------------------------------------------------------------------------------- keycaps

interface ProfileSpec {
  /** Cap height per sculpted row (1-4), mm. */
  rows: [number, number, number, number];
  /** Top-surface tilt per row, degrees; positive leans the top towards the typist. */
  tilt: [number, number, number, number];
  /** Inset of the top surface from the bottom edge, mm (sides, front/back). */
  inset: [number, number];
  dish: "cyl" | "sph";
  depth: number;
  radius: number;
}

export const PROFILES: Record<KeycapProfile, ProfileSpec> = {
  oem: { rows: [11.4, 9.9, 9.2, 9.6], tilt: [8, 3.5, -1, -7], inset: [2.6, 3.2], dish: "cyl", depth: 0.9, radius: 1.4 },
  cherry: { rows: [9.4, 7.9, 7.4, 7.9], tilt: [7, 2.5, -1.5, -6], inset: [2.5, 3], dish: "cyl", depth: 0.65, radius: 1.3 },
  sa: { rows: [14.9, 12.9, 12.9, 13.9], tilt: [9, 4, 0, -8], inset: [3.4, 3.6], dish: "sph", depth: 1.3, radius: 2.4 },
  xda: { rows: [9.1, 9.1, 9.1, 9.1], tilt: [0, 0, 0, 0], inset: [1.3, 1.3], dish: "sph", depth: 0.7, radius: 1.8 },
  dsa: { rows: [7.6, 7.6, 7.6, 7.6], tilt: [0, 0, 0, 0], inset: [2.5, 2.5], dish: "sph", depth: 0.8, radius: 1.6 },
  choc: { rows: [3.6, 3.6, 3.6, 3.6], tilt: [0, 0, 0, 0], inset: [0.7, 0.7], dish: "cyl", depth: 0.25, radius: 0.9 },
};

const CORNER_STEPS = 4;

/** Points around a rounded rectangle, counter-clockwise from the back-right, as [x, z] pairs. */
function contour(hw: number, hd: number, r: number): [number, number][] {
  const rr = Math.min(r, hw * 0.95, hd * 0.95);
  const cs: [number, number, number][] = [
    [hw - rr, -hd + rr, -Math.PI / 2],
    [hw - rr, hd - rr, 0],
    [-hw + rr, hd - rr, Math.PI / 2],
    [-hw + rr, -hd + rr, Math.PI],
  ];
  const pts: [number, number][] = [];
  for (const [cx, cz, a0] of cs) {
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const a = a0 + (i / CORNER_STEPS) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
    }
  }
  return pts;
}

/** Height of a cap's top cap at its top surface, mm. */
export function capHeight(profile: KeycapProfile, row: number): number {
  const p = PROFILES[profile];
  return p.rows[Math.min(3, Math.max(0, row - 1))];
}

/**
 * A sculpted keycap shell, base at y = 0, built from stacked rounded-rectangle rings and a dished top.
 * `uv` is the legend cell in the atlas: [u0, vTop, u1, vBottom].
 */
export function keycapGeometry(k: KeyboardKey, profile: KeycapProfile, uv: [number, number, number, number]): THREE.BufferGeometry {
  const spec = PROFILES[profile];
  const row = Math.min(3, Math.max(0, k.profileRow - 1));
  const h = spec.rows[row] * MM;
  const tilt = Math.tan((spec.tilt[row] * Math.PI) / 180);
  const gap = 0.9;
  const bw = (k.width * UNIT_MM - gap) * MM, bd = (k.height * UNIT_MM - gap) * MM;
  const tw = bw - spec.inset[0] * 2 * MM, td = bd - spec.inset[1] * 2 * MM;
  const r = spec.radius * MM;
  const depth = spec.depth * MM;

  const topY = (z: number) => h - tilt * z;
  const dish = (x: number, z: number) => {
    const u = x / (tw / 2), v = z / (td / 2);
    const f = spec.dish === "cyl" ? 1 - u * u : 1 - (u * u + v * v) / 1.15;
    return depth * Math.max(0, Math.min(1, f));
  };

  const base = contour(bw / 2, bd / 2, r);
  const top = contour(tw / 2, td / 2, r * 1.2);
  const P = base.length;
  const rings: [number, number, number][][] = [];

  // Sides: the skirt tapers from the base to the top outline.
  for (const t of [0, 0.35, 0.75, 0.94]) {
    const e = t * t * (3 - 2 * t) * 0.15 + t * 0.85;
    rings.push(base.map(([bx, bz], i) => {
      const [tx, tz] = top[i];
      const x = bx + (tx - bx) * e, z = bz + (tz - bz) * e;
      return [x, topY(z) * t, z];
    }));
  }
  // Top edge and the dished surface, shrinking to the centre.
  for (const s of [1, 0.92, 0.75, 0.55, 0.35, 0.15]) {
    rings.push(top.map(([tx, tz]) => {
      const x = tx * s, z = tz * s;
      const lip = s === 1 ? 0.25 * MM : 0;
      return [x, topY(z) - dish(x, z) - lip, z];
    }));
  }

  const pos: number[] = [];
  const uvs: number[] = [];
  const pushV = (x: number, y: number, z: number) => {
    pos.push(x, y, z);
    const ux = Math.min(1, Math.max(0, x / tw + 0.5));
    const vz = Math.min(1, Math.max(0, z / td + 0.5));
    uvs.push(uv[0] + ux * (uv[2] - uv[0]), uv[1] - vz * (uv[1] - uv[3]));
  };
  for (const ring of rings) for (const [x, y, z] of ring) pushV(x, y, z);
  const centre = rings.length * P;
  pushV(0, topY(0) - dish(0, 0), 0);

  const idx: number[] = [];
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < P; i++) {
      const a = j * P + i, b = j * P + ((i + 1) % P);
      const c = (j + 1) * P + i, d = (j + 1) * P + ((i + 1) % P);
      idx.push(a, c, b, b, c, d);
    }
  }
  const last = (rings.length - 1) * P;
  for (let i = 0; i < P; i++) idx.push(last + i, centre, last + ((i + 1) % P));

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A cylinder whose side is knurled with vertical ridges (rotary knobs). */
export function knurledCylinder(r: number, h: number, ridges: number, depth: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, ridges * 4, 1, false);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const rad = Math.hypot(x, z);
    if (rad < r * 0.9) continue;
    const a = Math.atan2(z, x);
    const k = 1 - depth * (0.5 + 0.5 * Math.cos(a * ridges));
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  g.computeVertexNormals();
  g.translate(0, h / 2, 0);
  return g;
}
