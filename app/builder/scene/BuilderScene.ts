// The builder's 3D workspace: one renderer, orbit camera, studio lighting and one group per component slot.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { SLOTS } from "../catalog";
import { getLayout } from "../layout";
import type { BuilderState, BuilderStore, SceneHandle } from "../store";
import type { BackgroundId, KeyboardConfiguration, LightingId, Slot, ViewId } from "../types";
import { FOOT, applyOpacity, buildLayer, frontEdge, geometrySig, type BuiltLayer, type SharedTextures } from "./parts";
import { backdropTexture, deskMatTexture, noiseTexture, woodTexture } from "./textures";

/** Stacking order in exploded view, bottom to top. */
const ORDER: Record<Slot, number> = {
  case: 0, cable: 0, caseFoam: 1, pcbFoam: 2, pcb: 3, ixpe: 4, plateFoam: 5, stab: 6, plate: 7, switch: 8, keycaps: 9.3, artisan: 9.3, knob: 9.3,
};
const GAP = 0.9;
/** How high a previewed (not yet installed) part floats above its mounting position. */
const HOVER = 3.2;
const GHOST = 0.38;
const LIME = new THREE.Color("#A3E635");

interface Layer {
  slot: Slot;
  built: BuiltLayer;
  sig: string;
  lookSig: string;
  y: number;
  v: number;
  fade: number;
  appliedFade: number;
  box: THREE.Box3Helper;
  selected: boolean;
}

interface Tween {
  fromPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPos: THREE.Vector3;
  toTarget: THREE.Vector3;
  t: number;
}

export class BuilderScene implements SceneHandle {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmrem: THREE.PMREMGenerator;
  private envMap: THREE.Texture;
  private tex: SharedTextures;
  /** Turntable (yaw) → tilt pivot at the front edge → the board itself. */
  private root = new THREE.Group();
  private pivot = new THREE.Group();
  private inner = new THREE.Group();
  private layers = new Map<Slot, Layer>();
  private keyBox: THREE.Box3Helper;

  private hemi = new THREE.HemisphereLight(0xffffff, 0x1a1d24, 0.5);
  private key = new THREE.DirectionalLight(0xffffff, 2.2);
  private fill = new THREE.DirectionalLight(0xbfd4ff, 0.8);
  private rimA = new THREE.DirectionalLight(0xffffff, 0.4);
  private rimB = new THREE.DirectionalLight(0xffffff, 0);

  private shadowFloor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private grid: THREE.GridHelper;
  private studio = new THREE.Group();
  private backgrounds = new Map<string, THREE.Texture>();

  private raf = 0;
  private last = performance.now();
  private time = 0;
  private explode = 0;
  private explodeLift = 0;
  private yaw = 0;
  private spin = 0;
  private tween: Tween | null = null;
  private ro: ResizeObserver;
  private unsub: () => void;
  private lastCfg: KeyboardConfiguration | null = null;
  private lastFx = 0;
  private lastViewNonce = -1;
  private lastEnv = "";
  private lastSel = "";
  private down: { x: number; y: number } | null = null;
  private hoverQueued = false;
  private hoverEvent: PointerEvent | null = null;
  private raycaster = new THREE.Raycaster();
  private disposed = false;

  constructor(private host: HTMLElement, private store: BuilderStore) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = this.renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    canvas.setAttribute("aria-label", "3D keyboard workspace");
    host.appendChild(canvas);

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
    this.camera.position.set(9, 10, 13);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envMap = this.pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    this.scene.environment = this.envMap;

    this.tex = { wood: woodTexture(), noise: noiseTexture() };

    // Lights.
    this.key.position.set(6, 13, 8);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera;
    sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 60;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 4;
    this.fill.position.set(-9, 6, -3);
    this.rimA.position.set(-6, 5, -10);
    this.rimB.position.set(7, 4, -9);
    this.scene.add(this.hemi, this.key, this.fill, this.rimA, this.rimB);

    // Floor: catches shadows on any backdrop.
    this.shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.5 }));
    this.shadowFloor.rotation.x = -Math.PI / 2;
    this.shadowFloor.receiveShadow = true;
    this.scene.add(this.shadowFloor);
    this.grid = new THREE.GridHelper(80, 80, 0x2f3a28, 0x1a2130);
    this.grid.position.y = 0.002;
    this.scene.add(this.grid, this.studio);

    this.root.add(this.pivot);
    this.pivot.add(this.inner);
    this.scene.add(this.root);

    this.keyBox = new THREE.Box3Helper(new THREE.Box3(), LIME);
    this.keyBox.visible = false;
    this.keyBox.raycast = () => {};

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 70;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.screenSpacePanning = true;
    this.controls.target.set(0, 0.6, 0);
    this.controls.addEventListener("start", this.onControlStart);
    this.controls.addEventListener("end", this.onControlEnd);

    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointermove", this.onPointerMove);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();

    this.unsub = store.subscribe(() => this.sync());
    this.sync();
    this.jumpTo(store.state.view === "free" ? "threeQuarter" : store.state.view);
    this.loop();
    // Legends and PCB silkscreen are drawn with the web font: redraw them once it has loaded.
    document.fonts?.ready.then(() => {
      if (this.disposed) return;
      for (const slot of ["keycaps", "pcb"] as const) { const l = this.layers.get(slot); if (l) l.sig = ""; }
      this.lastCfg = null;
      this.sync();
    });
  }

  // ------------------------------------------------------------------------------------ sync

  private sync() {
    const s = this.store.state;
    if (s.current !== this.lastCfg) {
      this.syncLayers(s.current, this.lastCfg);
      this.lastCfg = s.current;
    }
    if (s.fx && s.fx.n !== this.lastFx) {
      this.lastFx = s.fx.n;
      const l = this.layers.get(s.fx.slot);
      if (l && s.fx.kind === "install" && l.y < 0.5) {
        // Installed straight from the library: drop it in from above.
        l.y = HOVER + 1.6;
        l.v = 0;
        l.fade = 0.2;
      }
    }
    const envKey = `${s.mode}|${s.render.background}|${s.render.lighting}|${s.render.shadows}|${s.render.shadowStrength}`;
    if (envKey !== this.lastEnv) {
      this.lastEnv = envKey;
      this.applyEnvironment(s);
    }
    if (s.viewNonce !== this.lastViewNonce) {
      const first = this.lastViewNonce === -1;
      this.lastViewNonce = s.viewNonce;
      if (!first && s.view !== "free") this.startTween(s.view);
    }
    const selKey = `${s.selection?.slot ?? ""}|${s.selection?.keyId ?? ""}|${s.mode}`;
    if (selKey !== this.lastSel) {
      this.lastSel = selKey;
      this.applySelection(s);
    }
  }

  private syncLayers(cfg: KeyboardConfiguration, prev: KeyboardConfiguration | null) {
    // Board tilt follows the case's typing angle; it pivots on the front edge.
    const angle = THREE.MathUtils.degToRad(cfg.parts.case?.props.angle ?? 0);
    const fe = frontEdge(cfg);
    this.pivot.position.set(0, FOOT, fe);
    this.pivot.rotation.x = angle;
    this.inner.position.set(0, 0, -fe);

    for (const slot of SLOTS) {
      const part = cfg.parts[slot];
      const old = this.layers.get(slot);
      if (!part) {
        if (old) this.removeLayer(old);
        continue;
      }
      const sig = geometrySig(slot, cfg);
      let layer = old;
      if (!old || old.sig !== sig) {
        const built = buildLayer(slot, cfg, this.tex);
        if (!built) continue;
        const box = boxFor(built.group);
        built.group.add(box);
        const startY = old ? old.y : part.installed ? 0 : HOVER;
        layer = {
          slot, built, sig, lookSig: lookSig(slot, cfg), y: startY, v: old?.v ?? 0,
          fade: old ? old.fade : part.installed ? 1 : GHOST, appliedFade: -1, box, selected: false,
        };
        if (old) this.removeLayer(old);
        this.layers.set(slot, layer);
        this.inner.add(built.group);
        this.lastSel = ""; // re-apply highlight to the new materials
      } else {
        const ls = lookSig(slot, cfg);
        if (ls !== old.lookSig) {
          old.built.applyLook(part, cfg);
          old.lookSig = ls;
          old.appliedFade = -1;
          this.lastSel = "";
        }
      }
      if (!layer) continue;
      const g = layer.built.group;
      g.visible = part.visible;
      g.rotation.set(
        THREE.MathUtils.degToRad(part.rotation[0]),
        THREE.MathUtils.degToRad(part.rotation[1]),
        THREE.MathUtils.degToRad(part.rotation[2]),
      );
    }
    if (prev && prev.id !== cfg.id) {
      // A different build was loaded: no animation from the old one.
      for (const l of this.layers.values()) {
        const p = cfg.parts[l.slot];
        l.y = p?.installed ? 0 : HOVER;
        l.v = 0;
        l.fade = p?.installed ? 1 : GHOST;
      }
    }
    if (this.lastSel === "") this.applySelection(this.store.state);
  }

  private removeLayer(l: Layer) {
    if (this.keyBox.parent === l.built.group) l.built.group.remove(this.keyBox);
    this.inner.remove(l.built.group);
    disposeLayer(l.built);
    this.layers.delete(l.slot);
  }

  private applySelection(s: BuilderState) {
    const showHelpers = s.mode !== "render";
    for (const l of this.layers.values()) {
      l.selected = !!s.selection && s.selection.slot === l.slot && !s.selection.keyId;
      l.box.visible = showHelpers && l.selected;
      if (!l.selected) for (const m of l.built.materials) m.emissiveIntensity = 0;
    }
    const keyId = s.selection?.keyId;
    const caps = this.layers.get("keycaps");
    const mesh = keyId ? caps?.built.keys?.get(keyId) : undefined;
    if (mesh && caps && showHelpers) {
      mesh.geometry.computeBoundingBox();
      const b = (mesh.geometry.boundingBox ?? new THREE.Box3()).clone().applyMatrix4(mesh.matrix);
      b.expandByScalar(0.03);
      this.keyBox.box.copy(b);
      if (this.keyBox.parent !== caps.built.group) caps.built.group.add(this.keyBox);
      this.keyBox.visible = true;
    } else {
      this.keyBox.visible = false;
    }
  }

  // ------------------------------------------------------------------------------------ environment

  private backdrop(id: string, make: () => THREE.Texture): THREE.Texture {
    let t = this.backgrounds.get(id);
    if (!t) { t = make(); this.backgrounds.set(id, t); }
    return t;
  }

  private applyEnvironment(s: BuilderState) {
    const render = s.mode === "render";
    const bg: BackgroundId | "workspace" = render ? s.render.background : "workspace";
    // Clear the previous studio set.
    for (const c of [...this.studio.children]) {
      this.studio.remove(c);
      c.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial && m.map && m.map !== this.tex.wood) m.map.dispose();
            m.dispose();
          }
        } else if (o instanceof THREE.LineSegments) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
    this.grid.visible = bg === "workspace";
    this.scene.fog = null;
    switch (bg) {
      case "workspace":
        this.scene.background = this.backdrop("workspace", () => backdropTexture([[0, "#141a26"], [1, "#07090d"]], "rgba(163,230,53,0.05)"));
        this.scene.fog = new THREE.Fog(0x090c12, 28, 75);
        break;
      case "dark":
        this.scene.background = this.backdrop("dark", () => backdropTexture([[0, "#1b2232"], [0.6, "#0b0e15"], [1, "#05070a"]], "rgba(120,140,180,0.18)"));
        break;
      case "white":
        this.scene.background = this.backdrop("white", () => backdropTexture([[0, "#ffffff"], [1, "#d7dbe1"]]));
        break;
      case "gradient":
        this.scene.background = this.backdrop("gradient", () => backdropTexture([[0, "#4c1d95"], [0.55, "#0e7490"], [1, "#3f6212"]], "rgba(255,255,255,0.12)"));
        break;
      case "desk": {
        this.scene.background = this.backdrop("desk", () => backdropTexture([[0, "#3a2c22"], [1, "#140e0a"]], "rgba(255,200,140,0.12)"));
        this.scene.fog = new THREE.Fog(0x1c1510, 30, 70);
        const wood = this.tex.wood.clone();
        wood.repeat.set(3, 3);
        wood.needsUpdate = true;
        const desk = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: "#8a6446", map: wood, roughness: 0.55 }));
        desk.rotation.x = -Math.PI / 2;
        desk.receiveShadow = true;
        const mat = new THREE.Mesh(new THREE.BoxGeometry(34, 0.06, 15), new THREE.MeshStandardMaterial({ map: deskMatTexture("#1d2026", "#A3E635"), roughness: 0.95 }));
        mat.position.set(0, 0.03, 2);
        mat.receiveShadow = true;
        this.studio.add(desk, mat);
        break;
      }
      case "future": {
        this.scene.background = this.backdrop("future", () => backdropTexture([[0, "#07131f"], [0.6, "#0b0420"], [1, "#1a0630"]], "rgba(255,42,109,0.22)"));
        this.scene.fog = new THREE.Fog(0x070a14, 24, 60);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: "#05070d", metalness: 0.85, roughness: 0.28 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        const grid = new THREE.GridHelper(120, 60, 0xff2a6d, 0x05d9e8);
        grid.position.y = 0.004;
        const gm = grid.material as THREE.Material;
        gm.transparent = true;
        gm.opacity = 0.35;
        this.studio.add(floor, grid);
        break;
      }
    }
    this.shadowFloor.visible = bg !== "desk" && bg !== "future";
    this.key.castShadow = !render || s.render.shadows;
    this.shadowFloor.material.opacity = render ? (s.render.shadows ? s.render.shadowStrength * 0.8 : 0) : 0.45;
    this.setLighting(render ? s.render.lighting : "softbox", bg === "white");
  }

  private setLighting(id: LightingId, bright: boolean) {
    const L = {
      softbox: { key: [2.3, "#ffffff", 6, 13, 8], fill: [0.8, "#cfe0ff"], a: [0.45, "#ffffff"], b: [0.25, "#ffffff"], hemi: 0.5, env: 1 },
      dramatic: { key: [3.4, "#fff0d8", 9, 9, 2], fill: [0.12, "#9ec5ff"], a: [1.8, "#9ec5ff"], b: [0.6, "#ffd29e"], hemi: 0.12, env: 0.45 },
      neon: { key: [0.9, "#ffffff", 4, 14, 6], fill: [0.1, "#ffffff"], a: [3.2, "#ff2a6d"], b: [3.2, "#05d9e8"], hemi: 0.18, env: 0.35 },
      daylight: { key: [2.8, "#fff8ec", 4, 16, 6], fill: [1.1, "#d6e6ff"], a: [0.25, "#ffffff"], b: [0.2, "#ffffff"], hemi: 0.85, env: 1.2 },
    }[id];
    const [ki, kc, kx, ky, kz] = L.key as [number, string, number, number, number];
    this.key.intensity = ki;
    this.key.color.set(kc);
    this.key.position.set(kx, ky, kz);
    this.fill.intensity = (L.fill[0] as number) * (bright ? 1.3 : 1);
    this.fill.color.set(L.fill[1] as string);
    this.rimA.intensity = L.a[0] as number;
    this.rimA.color.set(L.a[1] as string);
    this.rimB.intensity = L.b[0] as number;
    this.rimB.color.set(L.b[1] as string);
    this.hemi.intensity = L.hemi * (bright ? 1.6 : 1);
    this.scene.environmentIntensity = L.env * (bright ? 1.2 : 1);
  }

  // ------------------------------------------------------------------------------------ camera

  private span(): number {
    const cfg = this.store.state.current;
    const l = getLayout(cfg.layout);
    return Math.max(l.width + 1.4, 11);
  }

  private viewPose(view: ViewId): [THREE.Vector3, THREE.Vector3] {
    const s = this.span();
    const lift = this.explodeLift;
    const target = new THREE.Vector3(0, 0.6 + lift, 0);
    const pos = {
      threeQuarter: new THREE.Vector3(s * 0.62, s * 0.78 + lift, s * 1.12),
      front: new THREE.Vector3(0, s * 0.42 + lift, s * 1.55),
      top: new THREE.Vector3(0, s * 1.75 + lift, 0.01),
      side: new THREE.Vector3(s * 1.5, s * 0.32 + lift, 0.4),
      free: this.camera.position.clone(),
    }[view];
    return [pos, view === "free" ? this.controls.target.clone() : target];
  }

  private jumpTo(view: ViewId) {
    const [p, t] = this.viewPose(view);
    this.camera.position.copy(p);
    this.controls.target.copy(t);
    this.controls.update();
  }

  private startTween(view: ViewId) {
    const [toPos, toTarget] = this.viewPose(view);
    this.tween = { fromPos: this.camera.position.clone(), fromTarget: this.controls.target.clone(), toPos, toTarget, t: 0 };
  }

  private dragFrom = new THREE.Vector3();

  private onControlStart = () => {
    this.tween = null;
    this.dragFrom.copy(this.camera.position);
  };

  /** A real orbit / pan / zoom (not just a click) leaves the preset view. */
  private onControlEnd = () => {
    if (this.camera.position.distanceTo(this.dragFrom) > 0.02 && this.store.state.view !== "free") this.store.setView("free");
  };

  // ------------------------------------------------------------------------------------ picking

  private pick(e: PointerEvent): { slot: Slot; keyId?: string } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [];
    for (const l of this.layers.values()) if (l.built.group.visible) targets.push(l.built.group);
    const hits = this.raycaster.intersectObjects(targets, true);
    for (const h of hits) {
      if (!h.object.visible || h.object instanceof THREE.LineSegments) continue;
      let o: THREE.Object3D | null = h.object;
      let keyId: string | undefined;
      while (o && !o.userData.slot) o = o.parent;
      if (!o) continue;
      if (typeof h.object.userData.keyId === "string") keyId = h.object.userData.keyId;
      return { slot: o.userData.slot as Slot, keyId };
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
    const hit = this.pick(e);
    const s = this.store.state;
    if (!hit) { this.store.select(null); return; }
    if (s.mode === "customize" && hit.keyId) {
      if (s.paint.on) this.store.paintKey(hit.keyId);
      this.store.select({ slot: "keycaps", keyId: hit.keyId });
    } else {
      this.store.select({ slot: hit.slot });
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    this.hoverEvent = e;
    if (this.hoverQueued || this.down) return;
    this.hoverQueued = true;
    requestAnimationFrame(() => {
      this.hoverQueued = false;
      const ev = this.hoverEvent;
      if (!ev) return;
      const hit = this.pick(ev);
      const paint = this.store.state.mode === "customize" && this.store.state.paint.on;
      this.renderer.domElement.style.cursor = hit ? (paint && hit.keyId ? "crosshair" : "pointer") : "grab";
    });
  };

  // ------------------------------------------------------------------------------------ frame loop

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.frame(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private frame(dt: number) {
    const s = this.store.state;
    const cfg = s.current;

    // Exploded view eases in and out; the camera follows the stack upwards.
    const target = s.exploded ? s.explodeAmount : 0;
    this.explode += (target - this.explode) * (1 - Math.exp(-dt * 5));
    const lift = this.explode * GAP * 4.2;
    const dl = lift - this.explodeLift;
    if (Math.abs(dl) > 1e-5) {
      this.explodeLift = lift;
      this.controls.target.y += dl;
      this.camera.position.y += dl;
    }

    for (const l of this.layers.values()) {
      const part = cfg.parts[l.slot];
      if (!part) continue;
      const order = ORDER[l.slot];
      const goal = order * GAP * this.explode + (part.installed ? 0 : HOVER + order * 0.12 + Math.sin(this.time * 1.6 + order) * 0.06);
      // A slightly underdamped spring: parts overshoot a hair and settle, like snapping into place.
      l.v += ((goal - l.y) * 140 - l.v * 17) * dt;
      l.y += l.v * dt;
      const fadeGoal = part.installed ? 1 : GHOST;
      l.fade += (fadeGoal - l.fade) * (1 - Math.exp(-dt * 7));
      if (Math.abs(l.fade - l.appliedFade) > 0.003) {
        l.appliedFade = l.fade;
        for (const m of l.built.materials) applyOpacity(m, (typeof m.userData.baseOpacity === "number" ? m.userData.baseOpacity : 1) * l.fade);
      }
      const g = l.built.group;
      g.position.set(part.offset[0] / 19.05, l.y + part.offset[1] / 19.05, part.offset[2] / 19.05);
      if (l.selected && s.mode !== "render") {
        const pulse = 0.08 + 0.06 * Math.sin(this.time * 4);
        for (const m of l.built.materials) { m.emissive.copy(LIME); m.emissiveIntensity = pulse; }
      }
    }

    // Turntable in the render studio.
    if (s.mode === "render") {
      if (s.render.autoRotate) this.spin += dt * 0.45;
      const goal = THREE.MathUtils.degToRad(s.render.yaw) + this.spin;
      this.yaw += (goal - this.yaw) * (1 - Math.exp(-dt * 6));
    } else {
      this.spin = 0;
      this.yaw += (0 - this.yaw) * (1 - Math.exp(-dt * 6));
    }
    this.root.rotation.y = this.yaw;

    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / 0.9);
      const e = tw.t < 0.5 ? 4 * tw.t ** 3 : 1 - (-2 * tw.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
      this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
      if (tw.t >= 1) this.tween = null;
    }
    this.controls.update();
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------------------------ public

  /** Renders one frame at `scale` × the screen resolution and returns it as a PNG data URL. */
  screenshot(scale: number): string | null {
    const size = this.renderer.getSize(new THREE.Vector2());
    const pr = this.renderer.getPixelRatio();
    const helpers = [this.keyBox, ...[...this.layers.values()].map((l) => l.box)];
    const was = helpers.map((h) => h.visible);
    const gridWas = this.grid.visible;
    helpers.forEach((h) => (h.visible = false));
    this.grid.visible = false;
    let url: string | null = null;
    try {
      this.renderer.setPixelRatio(scale);
      this.renderer.setSize(size.x, size.y, false);
      this.renderer.render(this.scene, this.camera);
      url = this.renderer.domElement.toDataURL("image/png");
    } catch {
      url = null;
    } finally {
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(size.x, size.y, false);
      helpers.forEach((h, i) => (h.visible = was[i]));
      this.grid.visible = gridWas;
    }
    return url;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.unsub();
    this.ro.disconnect();
    this.controls.removeEventListener("start", this.onControlStart);
    this.controls.removeEventListener("end", this.onControlEnd);
    this.controls.dispose();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointermove", this.onPointerMove);
    for (const l of [...this.layers.values()]) this.removeLayer(l);
    this.lastEnv = "";
    for (const c of [...this.studio.children]) this.studio.remove(c);
    for (const t of this.backgrounds.values()) t.dispose();
    this.tex.wood.dispose();
    this.tex.noise.dispose();
    this.shadowFloor.geometry.dispose();
    this.shadowFloor.material.dispose();
    this.grid.geometry.dispose();
    (this.grid.material as THREE.Material).dispose();
    this.keyBox.geometry.dispose();
    (this.keyBox.material as THREE.Material).dispose();
    this.envMap.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    canvas.remove();
  }
}

function lookSig(slot: Slot, cfg: KeyboardConfiguration): string {
  const p = cfg.parts[slot];
  if (!p) return "";
  return JSON.stringify([p.color, p.material, p.finish, p.opacity, p.props, slot === "keycaps" ? cfg.keycaps : 0]);
}

function boxFor(group: THREE.Group): THREE.Box3Helper {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  box.expandByScalar(0.05);
  const helper = new THREE.Box3Helper(box, LIME);
  helper.visible = false;
  helper.raycast = () => {};
  return helper;
}

function disposeLayer(b: BuiltLayer) {
  b.group.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose();
    if (o instanceof THREE.LineSegments) (o.material as THREE.Material).dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
  for (const m of b.materials) m.dispose();
  // Materials made inline (port, etc.) that are not in the list.
  b.group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
  for (const t of b.textures) t.dispose();
}
