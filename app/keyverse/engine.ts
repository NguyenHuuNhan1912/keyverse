import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

import { FIELD, INDEX, KEYS, LAYOUT, THEMES } from "./keys";
import { LIGHT, QUALITY, type LightCfg, type Quality, type Tool, type View } from "./config";

export interface EngineCallbacks {
  keyDown?(code: string): void;
  keyUp?(code: string): void;
  tap?(code: string): void;
  paint?(code: string): void;
  select?(code: string, add: boolean): void;
  knob?(brightness: number): void;
  camera?(): void;
  focus?(): void;
}

// KEYS, FIELD and LAYOUT follow the chosen layout; an Engine is rebuilt whenever it changes.
/** Outer size of the case. */
const CASE = () => ({ w: FIELD.w + 0.9, d: FIELD.d + 0.9 });
/** Key travel per unit of `quality.travel`, cap base height, and per-row sculpt. */
const TRAVEL = 0.2;
const CAP_Y = 0.66;
const ROW_TILT = [0.13, 0.1, 0.05, 0, -0.05, -0.07];
const ROW_LIFT = [0.08, 0.07, 0.03, 0, 0.01, 0.02];

// ---------------------------------------------------------------- lighting effects

const cA = new THREE.Color();
const cB = new THREE.Color();
const cOut = new THREE.Color();
/** Aurora flows through shades of the two lighting colours: deep, colour, highlight, colour, deep. */
const AURORA = [0, 1, 2, 3, 4].map(() => new THREE.Color());
const DIRS: Record<string, [number, number]> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };

function auroraAt(t: number, out: THREE.Color) {
  const e = (((t % 1) + 1) % 1) * (AURORA.length - 1);
  const i = Math.floor(e);
  return out.copy(AURORA[i]).lerp(AURORA[i + 1], e - i);
}

interface Ripple { x: number; z: number; age: number }

interface LedState {
  cfg: LightCfg;
  time: number;
  heat: Float32Array;
  ripples: Ripple[];
  pressed: Uint8Array;
  overrides: Record<string, string>;
  tester: Record<string, boolean> | null;
}

/** Fills `out` (rgb per key) with the colour each key's LED should show. */
function computeLeds(out: Float32Array, st: LedState) {
  const { cfg, time, heat, ripples, pressed, overrides } = st;
  cA.set(cfg.color);
  cB.set(cfg.color2);
  if (cfg.mode === "aurora") {
    AURORA[0].copy(cA).multiplyScalar(0.45);
    AURORA[1].copy(cA).lerp(cB, 0.25);
    AURORA[2].copy(cB);
    AURORA[3].copy(cA);
    AURORA[4].copy(AURORA[0]);
  }
  const [dx, dz] = DIRS[cfg.direction] || DIRS.right;
  const inten = cfg.intensity;
  for (let i = 0; i < KEYS.length; i++) {
    const k = KEYS[i];
    const fx = k.x / FIELD.w, fz = k.z / FIELD.d;
    const along = (fx - 0.5) * dx + (fz - 0.5) * dz + 0.5;
    let lvl = 1;
    switch (cfg.mode) {
      case "static":
        cOut.copy(cA);
        break;
      case "wave":
        cOut.setHSL((((along * (0.5 + inten) - time * 0.16) % 1) + 1) % 1, 0.92, 0.55);
        break;
      case "breathing":
        cOut.copy(cA);
        lvl = 1 - inten * 0.95 * (0.5 + 0.5 * Math.cos(time * 1.5));
        break;
      case "reactive":
        cOut.copy(cA);
        lvl = 0.05 + heat[i] * (0.6 + inten * 1.4);
        break;
      case "ripple": {
        cOut.copy(cA);
        lvl = 0.07;
        for (const r of ripples) {
          const d = Math.hypot(k.x - r.x, k.z - r.z);
          const ring = r.age * 9;
          const s = Math.exp(-((d - ring) ** 2) / 0.9) * Math.exp(-r.age * 1.5) * (0.6 + inten * 1.5);
          if (s > 0.01) {
            cOut.lerp(cB, Math.min(1, s * Math.min(1, d / 4)));
            lvl += s;
          }
        }
        break;
      }
      case "gradient":
        cOut.copy(cA).lerp(cB, Math.min(1, Math.max(0, (along - 0.5) * (0.6 + inten) + 0.5)));
        break;
      case "aurora": {
        const g = Math.sin(fx * 4.2 + time * 0.31) * 0.5 + Math.sin(fz * 3.1 - time * 0.23 + fx * 2) * 0.5;
        auroraAt(fx * 0.62 + g * 0.16 + time * 0.03 - 0.12, cOut);
        lvl = 1 - inten * 0.7 * (0.5 + 0.5 * Math.sin(fx * 7 - fz * 4 + time * 0.7));
        break;
      }
      default:
        lvl = 0;
    }
    if (overrides[k.code] && cfg.mode !== "off") {
      cOut.set(overrides[k.code]);
      lvl = 1;
    }
    if (st.tester) {
      const done = st.tester[k.code];
      cOut.set(pressed[i] ? "#22D3EE" : done ? "#A3E635" : "#283447");
      lvl = pressed[i] ? 1.6 : done ? 0.8 : 0.35;
    } else if (cfg.mode !== "off") {
      lvl += pressed[i] ? 1.1 : heat[i] * 0.5;
    }
    lvl *= st.tester ? 1 : cfg.brightness;
    out[i * 3] = cOut.r * lvl;
    out[i * 3 + 1] = cOut.g * lvl;
    out[i * 3 + 2] = cOut.b * lvl;
  }
}

// ---------------------------------------------------------------- geometry

const RING_STEPS = 6;

/** A rounded-rectangle ring of points at height y. */
function ring(hw: number, hd: number, r: number, y: number): number[][] {
  r = Math.min(r, hw, hd);
  const pts: number[][] = [];
  const corners: [number, number, number][] = [[hw - r, hd - r, 0], [-(hw - r), hd - r, 1], [-(hw - r), -(hd - r), 2], [hw - r, -(hd - r), 3]];
  for (const [cx, cz, q] of corners) {
    for (let c = 0; c <= RING_STEPS; c++) {
      const a = ((q + c / RING_STEPS) * Math.PI) / 2;
      pts.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

/**
 * A sculpted keycap of width w: a lofted skirt, a rounded rim and a dished top
 * (the space bar is convex). aH is the normalised height, aEdge marks the rim.
 */
function capGeometry(w: number, space: boolean, h = 1): THREE.BufferGeometry {
  const hw = w / 2 - 0.035, hd = h / 2 - 0.035, lean = -0.035;
  const rings: { p: number[][]; h: number; edge: number }[] = [];
  const add = (y: number, inset: number, r: number, h: number, edge: number) =>
    rings.push({ p: ring(hw - inset, hd - inset, r, y).map(([x, yy, z]) => [x, yy, z + lean * h]), h, edge });
  add(0, 0, 0.07, 0, 0);
  add(0.02, 0, 0.07, 0.04, 0);
  add(0.52 * 0.45, 0.05, 0.085, 0.45, 0);
  add(0.52 * 0.86, 0.095, 0.1, 0.86, 0);
  add(0.52 * 0.95, 0.108, 0.1, 0.95, 0.5);
  add(0.52 * 0.99, 0.13, 0.1, 1, 1);
  add(0.52, 0.155, 0.09, 1, 1);
  const dish = space ? 0.03 : -0.045;
  const top = (inset: number, r: number, edge: number) => {
    add(0.52, inset, r, 1, edge);
    for (const p of rings[rings.length - 1].p) {
      const ex = Math.max(0, Math.abs(p[0]) - (w - 1) / 2) / 0.31;
      const ez = Math.max(0, Math.abs(p[2] - lean) - (h - 1) / 2) / 0.31;
      p[1] = 0.52 + dish * Math.max(0, 1 - ex * ex - ez * ez);
    }
  };
  top(0.175, 0.085, 0.6);
  top(0.2, 0.08, 0);
  top(0.24, 0.075, 0);
  top(0.29, 0.07, 0);
  top(0.34, 0.06, 0);
  top(0.4, 0.04, 0);
  top(hd - 0.001, 0.001, 0);

  const n = rings[0].p.length;
  const pos: number[] = [], hs: number[] = [], edges: number[] = [], idx: number[] = [];
  for (const r of rings) for (const p of r.p) { pos.push(...p); hs.push(r.h); edges.push(r.edge); }
  for (let m = 0; m < rings.length - 1; m++) {
    for (let t = 0; t < n; t++) {
      const a = m * n + t, b = m * n + ((t + 1) % n);
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aH", new THREE.Float32BufferAttribute(hs, 1));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edges, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Smooth analytic normals across the dish.
  const nrm = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 8 * n; i < pos.length / 3; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2] - lean;
    const ax = Math.max(0, Math.abs(x) - (w - 1) / 2) * Math.sign(x);
    const az = Math.max(0, Math.abs(z) - (h - 1) / 2) * Math.sign(z);
    v.set((2 * dish * ax) / 0.0961, 1, (2 * dish * az) / 0.0961).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** One texture holding every legend, 10 cells across. */
function legendAtlas() {
  const C = 192;
  const canvas = document.createElement("canvas");
  const rows = Math.ceil(KEYS.length / 10);
  canvas.width = C * 10;
  canvas.height = C * rows;
  const ctx = canvas.getContext("2d")!;
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    KEYS.forEach((k, i) => {
      const cx = (i % 10) * C, cy = Math.floor(i / 10) * C;
      const font = (px: number, wt = 600) => { ctx.font = `${wt} ${px}px "Geist Mono", ui-monospace, Menlo, monospace`; };
      const left = cx + C * 0.27;
      ctx.textAlign = "left";
      if (k.alt) {
        font(44);
        ctx.fillText(k.alt, left, cy + C * 0.32);
        ctx.fillText(k.label, left, cy + C * 0.62);
      } else if (/^(Key|Numpad\d)/.test(k.code)) {
        font(66);
        ctx.fillText(k.label, left, cy + C * 0.4);
      } else if (/^Arrow/.test(k.code)) {
        font(62);
        ctx.textAlign = "center";
        ctx.fillText(k.label, cx + C / 2, cy + C * 0.46);
      } else if (k.label) {
        font(k.label.length > 5 ? 25 : k.label.length > 3 ? 31 : 36, 500);
        ctx.fillText(k.label, left, cy + C * 0.47);
      }
      // Homing bars on F and J.
      if (/^Key[FJ]$/.test(k.code)) ctx.fillRect(cx + C * 0.4, cy + C * 0.72, C * 0.2, 5);
    });
  };
  draw();
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.anisotropy = 8;
  document.fonts?.load('600 60px "Geist Mono"').then(() => { draw(); tex.needsUpdate = true; }).catch(() => {});
  return { tex, cell: (i: number) => [(i % 10) / 10, Math.floor(i / 10) / rows, 1 / 10, 1 / rows] };
}

/** The name printed across the space bar. */
export const SPACE_LEGEND = "Nguyen Huu Nhan";

/** A legend as wide as the space bar, with the name centred and letter-spaced. */
function spaceLegend(width: number) {
  const C = 192;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(C * width);
  canvas.height = C;
  const ctx = canvas.getContext("2d")!;
  const draw = () => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `600 46px "Geist Mono", ui-monospace, Menlo, monospace`;
    // Space the letters by hand: canvas letterSpacing is not in every browser.
    const gap = 16;
    const chars = [...SPACE_LEGEND];
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    let x = (canvas.width - total) / 2;
    chars.forEach((ch, i) => { ctx.fillText(ch, x, C * 0.5); x += widths[i] + gap; });
  };
  draw();
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.anisotropy = 8;
  document.fonts?.load('600 46px "Geist Mono"').then(() => { draw(); tex.needsUpdate = true; }).catch(() => {});
  return tex;
}

/**
 * Keycap material: legends from the atlas, LED bleed on the skirt, lit legends, selection rim.
 * `span` is how many key units wide the legend area is (1 for most caps, the full width for the space bar).
 */
function capMaterial(atlas: THREE.Texture, uniforms: { uLegend: { value: number } }, span = 1) {
  const m = new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.52, metalness: 0.02 });
  m.customProgramCacheKey = () => "keycap";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uAtlas: { value: atlas }, uSpan: { value: span } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aH; attribute float aEdge; attribute vec4 aCell; attribute vec2 aOff; attribute vec3 aLed; attribute vec3 aFlag; attribute vec3 aInk;
        varying float vH; varying float vEdge; varying vec4 vCell; varying vec2 vQ; varying vec3 vLed; varying vec3 vFlag; varying vec3 vInk;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vH=aH; vEdge=aEdge; vCell=aCell; vLed=aLed; vFlag=aFlag; vInk=aInk; vQ=vec2(position.x, position.z)-aOff+0.5;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D uAtlas; uniform float uLegend; uniform float uSpan;
        varying float vH; varying float vEdge; varying vec4 vCell; varying vec2 vQ; varying vec3 vLed; varying vec3 vFlag; varying vec3 vInk;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 q=clamp(vec2(vQ.x/uSpan, vQ.y),0.01,0.99);
        float ink=texture2D(uAtlas, vCell.xy+q*vCell.zw).r*smoothstep(0.96,0.985,vH);
        ink*=step(0.0,vQ.x)*step(vQ.x,uSpan)*step(0.0,vQ.y)*step(vQ.y,1.0);
        diffuseColor.rgb=mix(diffuseColor.rgb, vInk, ink);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float skirt=pow(clamp(1.0-vH,0.0,1.0),2.2);
        float shine=smoothstep(0.04,0.35,dot(vInk,vec3(0.3,0.6,0.1)));
        float pale=smoothstep(0.25,0.5,dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)));
        float sel=smoothstep(0.55,0.95,vEdge)*vFlag.z;
        diffuseColor.rgb=mix(diffuseColor.rgb, vec3(0.10,0.02,0.5), sel*pale);
        totalEmissiveRadiance+=vLed*(skirt*0.85+ink*uLegend*1.7*shine+vFlag.x*0.10*vH);
        totalEmissiveRadiance+=vec3(0.95,0.97,1.0)*(sel*1.6*(1.0-pale)+smoothstep(0.55,0.95,vEdge)*vFlag.y*0.4)+vec3(0.25,0.08,0.9)*sel*pale;
        totalEmissiveRadiance+=vec3(0.03,0.035,0.045)*vFlag.y;`);
  };
  return m;
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Extrudes a flat shape upward to height h, with a bevel of b. */
function slab(shape: THREE.Shape, h: number, b: number, mat: THREE.Material) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 14 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b, 0);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

interface Mats {
  body: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  plate: THREE.MeshStandardMaterial;
  knob: THREE.MeshStandardMaterial;
  mark: THREE.MeshBasicMaterial;
  cable: THREE.MeshStandardMaterial;
  sw: THREE.MeshStandardMaterial;
}

/** Case (frame, glowing trim, bottom, plate) plus the coiled cable and its connector. */
function buildCase(m: Mats) {
  const group = new THREE.Group();
  const b = 0.07;
  const frameShape = roundedRect(CASE().w - b * 2, CASE().d - b * 2, 0.42);
  frameShape.holes.push(roundedRect(FIELD.w + 0.16 + b * 2, FIELD.d + 0.16 + b * 2, 0.16));
  const frame = slab(frameShape, 0.56, b, m.body);
  frame.position.y = 0.36;
  const trim = slab(roundedRect(CASE().w - 0.1, CASE().d - 0.1, 0.42), 0.07, 0, m.trim);
  trim.position.y = 0.3;
  const bottom = slab(roundedRect(CASE().w - b * 2, CASE().d - b * 2, 0.42), 0.32, b, m.body);
  bottom.position.y = -0.01;
  const plate = slab(roundedRect(FIELD.w + 0.4, FIELD.d + 0.4, 0.2), 0.06, 0, m.plate);
  plate.position.y = 0.4;
  group.add(frame, trim, bottom, plate);

  const back = -CASE().d / 2;
  const pts = [new THREE.Vector3(-5.2, 0.24, back + 0.1), new THREE.Vector3(-5.2, 0.22, back - 0.8)];
  for (let i = 0; i <= 260; i++) {
    const t = i / 260, a = t * Math.PI * 2 * 18;
    pts.push(new THREE.Vector3(-4.9 + t * 4.6, 0.26 + Math.cos(a) * 0.23, back - 1.35 - Math.sin(t * Math.PI) * 0.25 + Math.sin(a) * 0.23));
  }
  pts.push(new THREE.Vector3(1.2, 0.1, back - 1.6), new THREE.Vector3(4.2, 0.07, back - 2.6), new THREE.Vector3(5.2, 0.07, back - 9));
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 1500, 0.062, 7), m.cable);
  cable.castShadow = cable.receiveShadow = true;
  const plug = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.4, 6, 14), m.knob);
  plug.rotation.x = Math.PI / 2;
  plug.position.set(-5.2, 0.24, back - 0.3);
  plug.castShadow = true;
  const extras = new THREE.Group();
  extras.add(cable, plug);
  return { group, extras };
}

/** Knurled volume knob with an indicator mark. */
function buildKnob(m: Mats) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = 0.4 + (Math.cos(a * 36) > 0 ? 0.012 : -0.012);
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const body = slab(s, 0.5, 0.03, m.knob);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.18), m.mark);
  mark.position.set(0, 0.505, -0.24);
  g.add(body, mark);
  g.userData.hit = body;
  return g;
}

/** Soft rounded-square falloff for the under-glow. */
function glowTexture() {
  const n = 128;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const ax = Math.max(0, Math.abs(x / n - 0.5) - 0.2) / 0.3;
      const ay = Math.max(0, Math.abs(y / n - 0.5) - 0.2) / 0.3;
      const v = Math.max(0, 1 - Math.hypot(ax, ay)) ** 1.6 * 255;
      const o = (y * n + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

/** A small studio of light panels, baked into an environment map for reflections. */
function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0b0e15");
  const panel = (w: number, h: number, x: number, y: number, z: number, color: string, k: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(9, 2.2, 0, 7, -5, "#e8eefc", 7);
  panel(2, 6, -9, 4, 1, "#c9d4ff", 3);
  panel(2, 6, 9, 4, 1, "#d6f6ff", 2.2);
  panel(12, 1, 0, 5, 9, "#ffffff", 1.4);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
  });
  return tex;
}

// ---------------------------------------------------------------- engine

interface CapGroup {
  mesh: THREE.InstancedMesh;
  list: number[];
  led: THREE.InstancedBufferAttribute;
  flag: THREE.InstancedBufferAttribute;
  ink: THREE.InstancedBufferAttribute;
}

type Hit = number | "knob" | null;

export class Engine {
  tool: Tool = "type";
  w = 0;
  h = 0;

  // State read by computeLeds.
  cfg: LightCfg = { ...LIGHT };
  quality: Quality = { ...QUALITY };
  overrides: Record<string, string> = {};
  tester: Record<string, boolean> | null = null;
  pressed = new Uint8Array(KEYS.length);
  heat = new Float32Array(KEYS.length);
  ripples: Ripple[] = [];
  time = 3;

  private el: HTMLElement;
  private cb: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private keyLight!: THREE.DirectionalLight;
  private spillData!: Float32Array;
  private spillTex!: THREE.DataTexture;
  private spillMat!: THREE.ShaderMaterial;
  private mats!: Mats;
  private board!: THREE.Group;
  private field!: THREE.Group;
  private uniforms = { uLegend: { value: 1 } };
  private groups: CapGroup[] = [];
  private slot: { g: number; j: number }[] = [];
  private glow!: THREE.InstancedMesh;
  private knob!: THREE.Group;
  private dummy = new THREE.Object3D();
  private ray = new THREE.Raycaster();
  private tmpColor = new THREE.Color();

  private pos = new Float32Array(KEYS.length);
  private vel = new Float32Array(KEYS.length);
  private led = new Float32Array(KEYS.length * 3);
  private target = new Float32Array(KEYS.length * 3);
  private selected = new Set<string>();
  private hover = -1;
  private energy = 0;
  private caps = false;
  private dirty = 3;
  private drew = false;
  private slow = 0;
  private motion: MediaQueryList;
  private inset = 0;
  private insetY = 0;
  private view: View = "studio";
  private userMoved = false;
  private tween: { from: THREE.Spherical; to: THREE.Spherical; target: THREE.Vector3; t: number } | null = null;
  private visible = true;
  private raf = 0;
  private last = 0;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private pendingHover: PointerEvent | null = null;
  private onDown!: (e: PointerEvent) => void;
  private onMove!: (e: PointerEvent) => void;
  private onUp!: (e: PointerEvent) => void;
  private onLeave!: () => void;
  private onMouseDown = (e: MouseEvent) => e.preventDefault();
  private flushHover!: () => void;

  constructor(el: HTMLElement, cb: EngineCallbacks = {}) {
    this.el = el;
    this.cb = cb;
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    const canvas = r.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Interactive 3D mechanical keyboard");
    el.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#080A0F");
    this.scene.fog = new THREE.Fog("#080A0F", 26, 60);
    this.scene.environment = studioEnvironment(r);
    this.scene.environmentIntensity = 0.6;
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 120);

    this.buildLights();
    this.buildBoard();
    this.setTheme("matcha");

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.09, enablePan: false, maxPolarAngle: 1.42, minDistance: 9, maxDistance: 52, rotateSpeed: 0.7, zoomSpeed: 0.7 });
    this.controls.target.set(0, 0.3, 0);
    this.controls.addEventListener("start", () => { this.tween = null; this.userMoved = true; });
    this.controls.addEventListener("change", () => { this.dirty = 2; this.cb.camera?.(); });

    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.32, 0.5, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.bindPointer(canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.io = new IntersectionObserver((entries) => { this.visible = entries[entries.length - 1].isIntersecting; });
    this.io.observe(el);
    this.resize();
    this.setView("studio", true);

    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      if (this.visible && !document.hidden) {
        this.step(Math.min(0.05, Math.max(0, (now - this.last) / 1000)));
        this.adapt(now - this.last);
      }
      this.last = now;
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Drops the pixel ratio a little when frames keep running long. */
  private adapt(ms: number) {
    if (!this.drew || ms > 400) return;
    this.slow = ms > 30 ? this.slow + 1 : Math.max(0, this.slow - 2);
    const pr = this.renderer.getPixelRatio();
    if (this.slow > 45 && pr > 0.8) {
      this.slow = 0;
      this.renderer.setPixelRatio(Math.max(0.8, pr * 0.8));
      this.resize();
    }
  }

  private buildLights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight("#aebbe0", "#0a0c12", 0.35));
    const key = (this.keyLight = new THREE.DirectionalLight("#f2f5ff", 1.5));
    key.position.set(-7, 13, -6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 5;
    key.shadow.bias = -4e-4;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -14, right: 14, top: 9, bottom: -9, near: 2, far: 34 });
    const fill = new THREE.DirectionalLight("#8fa6ff", 0.45);
    fill.position.set(8, 7, 9);
    s.add(key, fill);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ color: "#10141d", envMapIntensity: 0 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);

    // LED light spilling onto the desk: a 16x6 grid of key colours, blurred in the shader.
    this.spillData = new Float32Array(16 * 6 * 4);
    this.spillTex = new THREE.DataTexture(this.spillData, 16, 6, THREE.RGBAFormat, THREE.FloatType);
    this.spillTex.minFilter = this.spillTex.magFilter = THREE.LinearFilter;
    this.spillMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: this.spillTex }, half_: { value: new THREE.Vector2(CASE().w / 2, CASE().d / 2) }, gain: { value: 1 } },
      vertexShader: "varying vec2 p; void main(){ p=vec2(position.x,-position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: `uniform sampler2D t; uniform vec2 half_; uniform float gain; varying vec2 p;
        void main(){ vec2 q=abs(p)-half_+0.4; float d=length(max(q,0.0)); vec3 c=vec3(0.0);
          vec2 uv=clamp(p/(half_*2.0)+0.5,0.03,0.97); float s=0.05+d*0.03;
          for(int i=-2;i<=2;i++) for(int j=-1;j<=1;j++) c+=texture2D(t,clamp(uv+vec2(float(i),float(j)*2.0)*s,0.03,0.97)).rgb;
          float a=exp(-d*0.95)*0.30+exp(-d*0.3)*0.045;
          gl_FragColor=vec4(c/15.0*a*gain,1.0); }`,
    });
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(44, 30), this.spillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.y = 0.004;
    s.add(spill);
  }

  private buildBoard() {
    const m = (this.mats = {
      body: new THREE.MeshStandardMaterial(),
      trim: new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.6 }),
      plate: new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.5 }),
      knob: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.9, envMapIntensity: 0.55 }),
      mark: new THREE.MeshBasicMaterial({ color: "#22D3EE" }),
      cable: new THREE.MeshStandardMaterial({ roughness: 0.6 }),
      sw: new THREE.MeshStandardMaterial({ color: "#1a1f2b", roughness: 0.5 }),
    });
    const board = (this.board = new THREE.Group());
    board.rotation.x = 0.075;
    board.position.y = 0.3;
    const { group, extras } = buildCase(m);
    board.add(group);
    this.scene.add(board, extras);

    const field = (this.field = new THREE.Group());
    field.position.set(-FIELD.w / 2, 0, -FIELD.d / 2);
    board.add(field);

    const atlas = legendAtlas();
    const mat = capMaterial(atlas.tex, this.uniforms);

    // One instanced mesh per cap width.
    const byWidth = new Map<string | number, number[]>();
    KEYS.forEach((k, i) => {
      const key = k.code === "Space" ? "space" : `${k.w}x${k.h}`;
      if (!byWidth.has(key)) byWidth.set(key, []);
      byWidth.get(key)!.push(i);
    });
    for (const [key, list] of byWidth) {
      const { w, h } = KEYS[list[0]];
      const geo = capGeometry(w, key === "space", h);
      const n = list.length;
      const cells = new Float32Array(n * 4), offs = new Float32Array(n * 2);
      const space = key === "space";
      list.forEach((ki, j) => {
        cells.set(space ? [0, 0, 1, 1] : atlas.cell(ki), j * 4);
        // Legends sit in the top-left 1u of wide and tall caps.
        offs.set([-(w - 1) / 2, -(h - 1) / 2], j * 2);
        this.slot[ki] = { g: this.groups.length, j };
      });
      const attr = (name: string, arr: Float32Array, size: number, dynamic = false) => {
        const a = new THREE.InstancedBufferAttribute(arr, size);
        if (dynamic) a.setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute(name, a);
        return a;
      };
      attr("aCell", cells, 4);
      attr("aOff", offs, 2);
      const led = attr("aLed", new Float32Array(n * 3), 3, true);
      const flag = attr("aFlag", new Float32Array(n * 3), 3, true);
      const ink = attr("aInk", new Float32Array(n * 3), 3);
      const mesh = new THREE.InstancedMesh(geo, space ? capMaterial(spaceLegend(w), this.uniforms, w) : mat, n);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.userData.list = list;
      field.add(mesh);
      this.groups.push({ mesh, list, led, flag, ink });
    }

    const switches = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.24, 0.62), m.sw, KEYS.length);
    this.glow = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }),
      KEYS.length,
    );
    this.glow.frustumCulled = false;
    const o = this.dummy, black = new THREE.Color(0);
    KEYS.forEach((k, i) => {
      o.scale.set(1, 1, 1);
      o.position.set(k.x, 0.56, k.z);
      o.updateMatrix();
      switches.setMatrixAt(i, o.matrix);
      o.scale.set(k.w + 0.55, 1, k.h + 0.55);
      o.position.y = 0.475;
      o.updateMatrix();
      this.glow.setMatrixAt(i, o.matrix);
      this.glow.setColorAt(i, black);
    });
    field.add(switches, this.glow);

    this.knob = buildKnob(m);
    if (LAYOUT.knob) {
      this.knob.position.set(LAYOUT.knob[0], 0.72, LAYOUT.knob[1]);
      field.add(this.knob);
    }
    for (let i = 0; i < KEYS.length; i++) this.place(i);
  }

  /** Moves cap i to its current travel. */
  private place(i: number) {
    const k = KEYS[i], o = this.dummy, s = this.pos[i];
    const squash = 1 - 0.018 * Math.max(0, s);
    o.position.set(k.x, CAP_Y + ROW_LIFT[k.row] - s * TRAVEL * this.quality.travel, k.z);
    o.rotation.set(ROW_TILT[k.row], 0, 0);
    o.scale.set(squash, 1, squash);
    o.updateMatrix();
    const { g, j } = this.slot[i];
    const mesh = this.groups[g].mesh;
    mesh.setMatrixAt(j, o.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- public API

  setTheme(id: string) {
    const t = THEMES[id] || THEMES.matcha, m = this.mats, c = new THREE.Color();
    m.body.color.set(t.body);
    m.body.metalness = t.metal;
    m.body.roughness = t.rough;
    m.trim.color.set(t.trim);
    m.trim.emissive.set(t.trim);
    m.trim.emissiveIntensity = 0.55;
    m.plate.color.set(t.plate);
    m.knob.color.set(t.body).lerp(c.set("#c8d0e0"), 0.55);
    m.mark.color.set("#0b0e15");
    m.cable.color.set(t.trim).multiplyScalar(0.75);
    KEYS.forEach((k, i) => {
      const { g, j } = this.slot[i];
      const grp = this.groups[g];
      grp.mesh.setColorAt(j, c.set(k.kind === "accent" ? t.accent : k.kind === "mod" ? t.mod : t.alpha));
      c.set(k.kind === "accent" ? t.inkAccent : k.kind === "mod" && t.modInk ? t.modInk : t.ink).toArray(grp.ink.array, j * 3);
    });
    for (const grp of this.groups) {
      if (grp.mesh.instanceColor) grp.mesh.instanceColor.needsUpdate = true;
      grp.ink.needsUpdate = true;
    }
    this.dirty = 3;
  }

  press(code: string) {
    const i = INDEX[code];
    if (i === undefined || this.pressed[i]) return;
    this.pressed[i] = 1;
    this.heat[i] = 1;
    this.energy = Math.min(1, this.energy + 0.16);
    this.ripples.push({ x: KEYS[i].x, z: KEYS[i].z, age: 0 });
    if (this.ripples.length > 14) this.ripples.shift();
    this.dirty = 2;
  }

  release(code: string) {
    const i = INDEX[code];
    if (i !== undefined) { this.pressed[i] = 0; this.dirty = 2; }
  }

  releaseAll() {
    this.pressed.fill(0);
    this.dirty = 2;
  }

  setLight(cfg: Partial<LightCfg>) { Object.assign(this.cfg, cfg); this.dirty = 2; }
  setOverrides(over: Record<string, string>) { this.overrides = over; this.dirty = 2; }
  setTester(tested: Record<string, boolean> | null) { this.tester = tested; this.dirty = 2; }
  setSelection(codes: string[]) { this.selected = new Set(codes); this.dirty = 2; }
  setCaps(on: boolean) { this.caps = on; this.dirty = 2; }

  setQuality(q: Partial<Quality>) {
    Object.assign(this.quality, q);
    this.bloom.enabled = this.quality.bloom;
    this.keyLight.castShadow = this.quality.shadows;
    this.uniforms.uLegend.value = this.quality.legend ? 1 : 0;
    this.renderer.shadowMap.needsUpdate = true;
    for (let i = 0; i < KEYS.length; i++) this.place(i);
    this.dirty = 3;
  }

  // ---------------------------------------------------------------- input

  private hit(e: PointerEvent): Hit {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const hits = this.ray.intersectObjects([...this.groups.map((g) => g.mesh), ...(LAYOUT.knob ? [this.knob.userData.hit] : [])], false);
    if (!hits.length) return null;
    const h = hits[0];
    if (h.object === this.knob.userData.hit) return "knob";
    return (h.object.userData.list as number[])[h.instanceId ?? 0];
  }

  private bindPointer(canvas: HTMLCanvasElement) {
    const setHover = (h: Hit) => {
      const idx = typeof h === "number" ? h : -1;
      canvas.style.cursor = h === null ? "grab" : h === "knob" ? "ns-resize" : this.tool === "type" ? "pointer" : "crosshair";
      if (idx !== this.hover) { this.hover = idx; this.dirty = 2; }
    };
    let drag: { x: number; y: number; h: Hit; moved: boolean; b: number; lastKey: number } | null = null;
    const paintOver = (h: Hit) => {
      if (typeof h === "number" && drag && h !== drag.lastKey) {
        drag.lastKey = h;
        this.cb.paint?.(KEYS[h].code);
      }
    };

    this.onDown = (e) => {
      const h = this.hit(e);
      drag = { x: e.clientX, y: e.clientY, h, moved: false, b: this.cfg.brightness, lastKey: -1 };
      const painting = this.tool === "paint" || this.tool === "erase";
      this.controls.enabled = !(h === "knob" || (painting && h !== null));
      if (typeof h === "number") {
        if (painting) paintOver(h);
        else if (this.tool === "type") this.cb.keyDown?.(KEYS[h].code);
      }
      if (!this.controls.enabled) canvas.setPointerCapture(e.pointerId);
    };

    this.onMove = (e) => {
      if (!drag) { this.pendingHover = e; return; }
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6 && !drag.moved) {
        drag.moved = true;
        if (typeof drag.h === "number" && this.tool === "type") this.cb.keyUp?.(KEYS[drag.h].code);
      }
      if (drag.h === "knob") this.cb.knob?.(Math.min(1, Math.max(0, drag.b + (drag.y - e.clientY) / 160)));
      else if (!this.controls.enabled) paintOver(this.hit(e));
    };

    this.onUp = (e) => {
      if (!drag) return;
      const d = drag;
      drag = null;
      this.controls.enabled = true;
      if (typeof d.h === "number" && !d.moved && e.type === "pointerup") {
        if (this.tool === "type") {
          this.cb.keyUp?.(KEYS[d.h].code);
          this.cb.tap?.(KEYS[d.h].code);
        } else if (this.tool === "select") {
          this.cb.select?.(KEYS[d.h].code, e.shiftKey || e.ctrlKey || e.metaKey);
        }
      } else if (typeof d.h === "number" && this.tool === "type") {
        this.cb.keyUp?.(KEYS[d.h].code);
      }
      if (e.type === "pointerup") this.cb.focus?.();
    };

    this.onLeave = () => { this.pendingHover = null; setHover(null); };
    this.flushHover = () => {
      const e = this.pendingHover;
      if (e) { this.pendingHover = null; if (e.target === canvas) setHover(this.hit(e)); }
    };

    canvas.addEventListener("pointerdown", this.onDown, true);
    // Keep focus in the typing area when the board is clicked.
    canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onUp);
    canvas.addEventListener("pointerleave", this.onLeave);
  }

  // ---------------------------------------------------------------- camera

  private resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.applyInset();
    if (!this.userMoved) this.setView(this.view, true);
    this.dirty = 3;
  }

  /** Keeps the board centred in the part of the stage the side panel leaves free. */
  setInset(inset: number, insetY = 0) {
    this.inset = inset;
    this.insetY = insetY;
    this.applyInset();
    if (!this.userMoved) this.setView(this.view, true);
  }

  private applyInset() {
    if (this.w) this.camera.setViewOffset(this.w, this.h, this.inset / 2, -this.insetY, this.w, this.h);
    this.camera.updateProjectionMatrix();
    this.dirty = 3;
  }

  setView(view: View, instant = false) {
    this.view = view;
    if (!instant) this.userMoved = false;
    const dirs: Record<View, [number, number, number]> = { studio: [0, 0.86, 0.72], angle: [-0.55, 0.62, 0.85], top: [0, 1, 0.001], front: [0, 0.4, 1] };
    const dir = new THREE.Vector3(...(dirs[view] || dirs.studio)).normalize();
    const probe = this.camera.clone();
    probe.clearViewOffset();
    const target = new THREE.Vector3(0, 0.3, 0);
    const maxX = Math.max(0.3, (this.w - this.inset) / this.w) * 0.945;
    const maxY = 0.8 - Math.min(0.2, (2 * this.insetY) / this.h);
    const p = new THREE.Vector3();
    // Walk back until every corner of the case fits the free area.
    let dist = 12;
    for (; dist < 60; dist += 0.25) {
      probe.position.copy(target).addScaledVector(dir, dist);
      probe.lookAt(target);
      probe.updateMatrixWorld();
      let fits = true;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, 1.3]) {
        p.set((sx * CASE().w) / 2, y, (sz * CASE().d) / 2).project(probe);
        if (Math.abs(p.x) > maxX || Math.abs(p.y) > maxY) fits = false;
      }
      if (fits) break;
    }
    const to = target.clone().addScaledVector(dir, dist);
    if (instant || this.motion.matches) {
      this.camera.position.copy(to);
      this.camera.lookAt(target);
      this.tween = null;
      this.controls?.update();
    } else {
      this.tween = {
        from: new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(target)),
        to: new THREE.Spherical().setFromVector3(to.clone().sub(target)),
        target,
        t: 0,
      };
    }
    this.dirty = 3;
  }

  /** Screen position (CSS px, relative to the stage) just above a key. */
  project(code: string): { x: number; y: number } | null {
    const k = KEYS[INDEX[code]];
    if (!k) return null;
    const v = this.field.localToWorld(new THREE.Vector3(k.x, 1.2, k.z - 0.5)).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h };
  }

  // ---------------------------------------------------------------- frame

  private step(dt: number, force = false) {
    this.flushHover();
    this.drew = false;
    const reduced = this.motion.matches;

    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / 0.8);
      const e = 1 - (1 - tw.t) ** 4;
      let dTheta = tw.to.theta - tw.from.theta;
      dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
      const s = new THREE.Spherical(
        tw.from.radius + (tw.to.radius - tw.from.radius) * e,
        tw.from.phi + (tw.to.phi - tw.from.phi) * e,
        tw.from.theta + dTheta * e,
      );
      this.camera.position.setFromSpherical(s).add(tw.target);
      this.dirty = 2;
      if (tw.t >= 1) this.tween = null;
    }
    this.controls.update();

    // Springy key travel.
    let moving = false;
    const sub = 4, h = dt / sub;
    for (let i = 0; i < KEYS.length; i++) {
      const goal = this.pressed[i];
      let p = this.pos[i], v = this.vel[i];
      if (Math.abs(goal - p) > 5e-4 || Math.abs(v) > 0.005) {
        const k = goal ? 2600 : 1100, damp = goal ? 82 : 40;
        for (let s = 0; s < sub; s++) { v += ((goal - p) * k - v * damp) * h; p += v * h; }
        this.pos[i] = p;
        this.vel[i] = v;
        this.place(i);
        moving = true;
      }
      if (this.pressed[i]) this.heat[i] = 1;
      else if (this.heat[i] > 0) { this.heat[i] = Math.max(0, this.heat[i] * Math.exp(-dt * 2.6) - dt * 0.02); moving = true; }
    }
    if (this.ripples.length) {
      for (const r of this.ripples) r.age += dt * (0.5 + this.cfg.speed * 0.6);
      this.ripples = this.ripples.filter((r) => r.age < 3);
      moving = true;
    }
    if (this.energy > 0.002) { this.energy *= Math.exp(-dt * 0.9); moving = true; }

    const animated = !reduced && !this.tester && ["wave", "breathing", "aurora"].includes(this.cfg.mode);
    if (animated) this.time += dt * this.cfg.speed;
    if (!(moving || animated || this.dirty > 0 || force)) return;
    if (moving) this.renderer.shadowMap.needsUpdate = true;
    this.dirty = moving ? 12 : this.dirty - 1;

    computeLeds(this.target, this);
    const follow = 1 - Math.exp(-dt * 16);
    const led = this.led, c = this.tmpColor;
    let change = 0;
    this.spillData.fill(0);
    for (let i = 0; i < KEYS.length; i++) {
      const o = i * 3;
      const rate = this.pressed[i] || force ? 1 : follow;
      for (let ch = 0; ch < 3; ch++) {
        const d = this.target[o + ch] - led[o + ch];
        led[o + ch] += d * rate;
        change = Math.max(change, Math.abs(d));
      }
      const { g, j } = this.slot[i];
      const grp = this.groups[g], k = KEYS[i];
      (grp.led.array as Float32Array).set([led[o], led[o + 1], led[o + 2]], j * 3);
      if (k.code === "CapsLock" && this.caps && !this.tester) (grp.led.array as Float32Array).set([0.75, 1.5, 0.12], j * 3);
      (grp.flag.array as Float32Array).set([Math.max(this.pressed[i], this.heat[i] * 0.6), i === this.hover ? 1 : 0, this.selected.has(k.code) ? 1 : 0], j * 3);
      this.glow.setColorAt(i, c.setRGB(led[o] * 0.95, led[o + 1] * 0.95, led[o + 2] * 0.95));
      // Write this key's colour into every spill cell it covers.
      const sx = 16 / FIELD.w;
      const x0 = Math.max(0, Math.floor((k.x - k.w / 2) * sx)), x1 = Math.min(15, Math.ceil((k.x + k.w / 2) * sx) - 1);
      const zr = Math.min(5, Math.floor((k.z / FIELD.d) * 6));
      for (let x = x0; x <= x1; x++) {
        const s = (zr * 16 + x) * 4;
        for (let ch = 0; ch < 3; ch++) this.spillData[s + ch] = Math.max(this.spillData[s + ch], led[o + ch]);
        this.spillData[s + 3] = 1;
      }
    }
    if (change > 0.004) this.dirty = Math.max(this.dirty, 2);
    for (const grp of this.groups) { grp.led.needsUpdate = true; grp.flag.needsUpdate = true; }
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
    this.spillTex.needsUpdate = true;
    this.spillMat.uniforms.gain.value = 1 + this.energy * 1.1;
    this.knob.rotation.y = 2.3 - this.cfg.brightness * 4.6;
    this.composer.render(dt);
    this.drew = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    this.controls.dispose();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.onDown, true);
    canvas.removeEventListener("mousedown", this.onMouseDown);
    canvas.removeEventListener("pointerleave", this.onLeave);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("pointercancel", this.onUp);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
    });
    this.scene.environment?.dispose();
    this.spillTex.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
