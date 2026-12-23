// Procedural canvas textures: wood grain, surface noise, backdrops, PCB artwork and the legend atlas.
import * as THREE from "three";
import { SPACE_LEGEND } from "~/keyverse/engine";
import { MM } from "../layout";
import type { KeyboardLayout } from "../types";

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return [c, ctx];
}

/** Seeded random numbers, so textures look the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function woodTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(1024, 512);
  const r = rng(7);
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 260; i++) {
    const y = r() * c.height;
    const a = 0.04 + r() * 0.12;
    x.strokeStyle = `rgba(70,40,20,${a})`;
    x.lineWidth = 1 + r() * 3;
    x.beginPath();
    for (let px = 0; px <= c.width; px += 16) {
      const yy = y + Math.sin(px * 0.004 + i) * 6 + Math.sin(px * 0.019 + i * 3) * 1.5;
      if (px === 0) x.moveTo(px, yy);
      else x.lineTo(px, yy);
    }
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function noiseTexture(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 256);
  const img = x.createImageData(256, 256);
  const r = rng(3);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 90;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

/** A vertical gradient (optionally with a soft glow) used as the scene background. */
export function backdropTexture(stops: [number, string][], glow?: string): THREE.CanvasTexture {
  const [c, x] = canvas(512, 512);
  const g = x.createLinearGradient(0, 0, 0, c.height);
  for (const [o, col] of stops) g.addColorStop(o, col);
  x.fillStyle = g;
  x.fillRect(0, 0, c.width, c.height);
  if (glow) {
    const rg = x.createRadialGradient(256, 330, 10, 256, 330, 300);
    rg.addColorStop(0, glow);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = rg;
    x.fillRect(0, 0, c.width, c.height);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Desk mat / floor print: a soft rounded mat with a subtle logo strip. */
export function deskMatTexture(color: string, accent: string): THREE.CanvasTexture {
  const [c, x] = canvas(1024, 512);
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  const r = rng(11);
  for (let i = 0; i < 3500; i++) {
    x.fillStyle = `rgba(255,255,255,${r() * 0.035})`;
    x.fillRect(r() * c.width, r() * c.height, 2, 2);
  }
  x.fillStyle = accent;
  x.globalAlpha = 0.85;
  x.font = "600 22px 'Geist Mono', monospace";
  x.fillText("K E Y V E R S E", 40, c.height - 36);
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** PCB top: solder mask, switch pads, stabilizer holes, traces and silkscreen. */
export function pcbTexture(layout: KeyboardLayout, color: string, hotswap: boolean, margin: number): THREE.CanvasTexture {
  const S = 64; // px per key unit
  const W = layout.width + margin * 2, D = layout.height + margin * 2;
  const [c, x] = canvas(Math.ceil(W * S), Math.ceil(D * S));
  const px = (u: number) => (u + margin) * S;
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  // Traces.
  x.strokeStyle = "rgba(255,255,255,0.10)";
  x.lineWidth = 2;
  const r = rng(5);
  for (const k of layout.keys) {
    x.beginPath();
    x.moveTo(px(k.x) + 10, px(k.y) + 6);
    x.lineTo(px(k.x) + 10 + r() * 20, px(k.y) + 24);
    x.lineTo(px(k.x) + 34, px(k.y) + 24);
    x.stroke();
  }
  // Switch pads.
  for (const k of layout.switches) {
    const cx = px(k.x), cy = px(k.y);
    x.fillStyle = "rgba(0,0,0,0.55)";
    x.beginPath(); x.arc(cx, cy, 4 * MM * S / 2 * 1.0 + 2, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#e6c46a";
    for (const [dx, dy] of [[-3.81, -2.54], [2.54, -5.08]]) {
      x.beginPath(); x.arc(cx + dx * MM * S, cy + dy * MM * S, hotswap ? 4.5 : 3.2, 0, Math.PI * 2); x.fill();
    }
    x.strokeStyle = "rgba(255,255,255,0.35)";
    x.lineWidth = 1.2;
    x.strokeRect(cx - 7 * MM * S, cy - 7 * MM * S, 14 * MM * S, 14 * MM * S);
  }
  // Stabilizer holes.
  for (const s of layout.stabilizers) {
    for (const sgn of [-1, 1]) {
      const ox = s.axis === "x" ? sgn * s.span / 2 : 0, oy = s.axis === "y" ? sgn * s.span / 2 : 0;
      x.fillStyle = "rgba(0,0,0,0.6)";
      x.beginPath(); x.arc(px(s.x + ox), px(s.y + oy) - 5, 5, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(px(s.x + ox), px(s.y + oy) + 9, 3.5, 0, Math.PI * 2); x.fill();
    }
  }
  // Silkscreen.
  x.fillStyle = "rgba(255,255,255,0.75)";
  x.font = "600 18px 'Geist Mono', monospace";
  x.fillText(`KEYVERSE ${layout.name} ${hotswap ? "HOT-SWAP" : "SOLDER"} REV.2`, 14, c.height - 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface LegendAtlas {
  texture: THREE.CanvasTexture;
  /** Per key: [u0, vTop, u1, vBottom]. */
  cells: Map<string, [number, number, number, number]>;
}

/** All legends for a layout on one canvas, white on transparent: the shader uses only the alpha as a mask. */
export function legendAtlas(layout: KeyboardLayout): LegendAtlas {
  const S = 96;
  const AW = 2048;
  const pad = 4;
  // Shelf packing: rows of cells, each as wide as the key.
  let cx = 0, cy = 0, rowH = 0;
  const place: [string, number, number, number, number][] = [];
  for (const k of layout.keys) {
    const w = Math.ceil(k.width * S), h = Math.ceil(k.height * S);
    if (cx + w > AW) { cx = 0; cy += rowH + pad; rowH = 0; }
    place.push([k.id, cx, cy, w, h]);
    cx += w + pad;
    rowH = Math.max(rowH, h);
  }
  const AH = THREE.MathUtils.ceilPowerOfTwo(cy + rowH);
  const [c, x] = canvas(AW, AH);
  x.fillStyle = "#ffffff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  const cells = new Map<string, [number, number, number, number]>();
  const byId = new Map(layout.keys.map((k) => [k.id, k]));
  for (const [id, px, py, w, h] of place) {
    const k = byId.get(id);
    if (!k) continue;
    cells.set(id, [px / AW, 1 - py / AH, (px + w) / AW, 1 - (py + h) / AH]);
    const midX = px + w / 2, midY = py + h / 2;
    if (k.keyCode === "Space") {
      x.font = "600 30px 'Geist Mono', monospace";
      x.fillText(SPACE_LEGEND.split("").join(" "), midX, midY);
      continue;
    }
    const label = k.label;
    const alt = k.alt;
    const single = label.length === 1 || /^\d$/.test(label);
    if (single && alt) {
      x.font = "700 34px 'Geist', sans-serif";
      x.fillText(alt, midX, midY - 19);
      x.fillText(label.toUpperCase(), midX, midY + 18);
    } else if (single) {
      x.font = "700 48px 'Geist', sans-serif";
      x.fillText(label.toUpperCase(), midX, midY);
    } else {
      x.font = `600 ${label.length > 5 ? 24 : 28}px 'Geist', sans-serif`;
      x.fillText(label, midX, midY);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.generateMipmaps = true;
  return { texture: t, cells };
}
