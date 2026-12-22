// US QWERTY layouts, from a compact 60% to a full-size board with a number pad.
// x / z are the cap centre in key units (1u = one standard cap), w / h are the cap width and depth.

export type KeyKind = "alpha" | "mod" | "accent" | "fn";

export interface KeyDef {
  code: string;
  label: string;
  /** Shifted legend (top line), if any. */
  alt: string;
  w: number;
  /** Depth in rows: 2 for the tall number-pad + and Enter. */
  h: number;
  kind: KeyKind;
  row: number;
  x: number;
  z: number;
}

type Item = number | [code: string, label: string, w?: number, alt?: string, kind?: KeyKind, h?: number];

/** Lays out one row; a bare number is a gap. */
function row(z: number, r: number, x0: number, items: Item[]): KeyDef[] {
  let x = x0;
  const out: KeyDef[] = [];
  for (const it of items) {
    if (typeof it === "number") { x += it; continue; }
    const [code, label, w = 1, alt = "", kind = "alpha", h = 1] = it;
    out.push({ code, label, alt, w, h, kind, row: r, x: x + w / 2, z: z + h / 2 });
    x += w;
  }
  return out;
}

const mod = (code: string, label: string, w = 1): Item => [code, label, w, "", "mod"];
const letter = (c: string): Item => ["Key" + c, c];
const digit = (d: number, alt: string): Item => ["Digit" + d, String(d), 1, alt];
const fkey = (n: number): Item => ["F" + n, "F" + n, 1, "", n > 4 && n < 9 ? "mod" : "fn"];

const esc: Item = ["Escape", "esc", 1, "", "accent"];
const numRow = (first: Item): Item[] => [first, digit(1, "!"), digit(2, "@"), digit(3, "#"), digit(4, "$"), digit(5, "%"), digit(6, "^"), digit(7, "&"), digit(8, "*"), digit(9, "("), digit(0, ")"), ["Minus", "-", 1, "_"], ["Equal", "=", 1, "+"], mod("Backspace", "backspace", 2)];
const tabRow: Item[] = [mod("Tab", "tab", 1.5), ..."QWERTYUIOP".split("").map(letter), ["BracketLeft", "[", 1, "{"], ["BracketRight", "]", 1, "}"], ["Backslash", "\\", 1.5, "|", "mod"]];
const capsRow: Item[] = [mod("CapsLock", "caps", 1.75), ..."ASDFGHJKL".split("").map(letter), ["Semicolon", ";", 1, ":"], ["Quote", "'", 1, '"'], ["Enter", "enter", 2.25, "", "accent"]];
const shiftRow = (right: number): Item[] => [mod("ShiftLeft", "shift", 2.25), ..."ZXCVBNM".split("").map(letter), ["Comma", ",", 1, "<"], ["Period", ".", 1, ">"], ["Slash", "/", 1, "?"], mod("ShiftRight", "shift", right)];
const space: Item = ["Space", "", 6.25];
const mods3: Item[] = [mod("ControlLeft", "ctrl", 1.25), mod("MetaLeft", "meta", 1.25), mod("AltLeft", "alt", 1.25)];
const bottomFull: Item[] = [...mods3, space, mod("AltRight", "alt", 1.25), mod("MetaRight", "meta", 1.25), mod("ContextMenu", "menu", 1.25), mod("ControlRight", "ctrl", 1.25)];
const bottomShort: Item[] = [...mods3, space, mod("AltRight", "alt"), mod("MetaRight", "meta"), mod("ControlRight", "ctrl")];
const arrows: Item[] = [mod("ArrowLeft", "\u2190"), mod("ArrowDown", "\u2193"), mod("ArrowRight", "\u2192")];
const up = mod("ArrowUp", "\u2191");
const fGroups = (gap: number): Item[] => [fkey(1), fkey(2), fkey(3), fkey(4), gap, fkey(5), fkey(6), fkey(7), fkey(8), gap, fkey(9), fkey(10), fkey(11), fkey(12)];
const nav = (codes: [string, string][]): Item[] => codes.map(([c, l]) => mod(c, l));
const pad = (n: number): Item => ["Numpad" + n, String(n)];

export interface Layout {
  id: string;
  /** Size name as printed on the board, e.g. "75%". */
  name: string;
  keys: KeyDef[];
  /** Key field size in key units. */
  field: { w: number; d: number };
  /** Where the volume knob sits (cap-centre units), if the board has one. */
  knob: [number, number] | null;
}

/** Tenkeyless: the full main block, function row and navigation cluster, no number pad. */
function tkl(): KeyDef[] {
  return [
    ...row(0, 0, 0, [esc, 1, ...fGroups(0.5), 0.25, ...nav([["PrintScreen", "prtsc"], ["ScrollLock", "scrlk"], ["Pause", "pause"]])]),
    ...row(1.5, 1, 0, [...numRow(["Backquote", "`", 1, "~"]), 0.25, ...nav([["Insert", "ins"], ["Home", "home"], ["PageUp", "pgup"]])]),
    ...row(2.5, 2, 0, [...tabRow, 0.25, ...nav([["Delete", "del"], ["End", "end"], ["PageDown", "pgdn"]])]),
    ...row(3.5, 3, 0, capsRow),
    ...row(4.5, 4, 0, [...shiftRow(2.75), 1.25, up]),
    ...row(5.5, 5, 0, [...bottomFull, 0.25, ...arrows]),
  ];
}

export const LAYOUTS: Layout[] = [
  {
    id: "60", name: "60%", knob: null, field: { w: 15, d: 5 },
    keys: [
      ...row(0, 1, 0, numRow(esc)),
      ...row(1, 2, 0, tabRow),
      ...row(2, 3, 0, capsRow),
      ...row(3, 4, 0, shiftRow(2.75)),
      ...row(4, 5, 0, bottomFull),
    ],
  },
  {
    id: "65", name: "65%", knob: null, field: { w: 16, d: 5 },
    keys: [
      ...row(0, 1, 0, [...numRow(esc), ["Backquote", "`", 1, "~", "mod"]]),
      ...row(1, 2, 0, [...tabRow, mod("Delete", "del")]),
      ...row(2, 3, 0, [...capsRow, mod("PageUp", "pgup")]),
      ...row(3, 4, 0, [...shiftRow(1.75), up, mod("PageDown", "pgdn")]),
      ...row(4, 5, 0, [...bottomShort, ...arrows]),
    ],
  },
  {
    id: "75", name: "75%", knob: [15.75, 0.5], field: { w: 16.25, d: 6.25 },
    keys: [
      ...row(0, 0, 0, [esc, 0.25, ...fGroups(0.25), 0.25, mod("Delete", "del")]),
      ...row(1.25, 1, 0, [...numRow(["Backquote", "`", 1, "~"]), 0.25, mod("Home", "home")]),
      ...row(2.25, 2, 0, [...tabRow, 0.25, mod("PageUp", "pgup")]),
      ...row(3.25, 3, 0, [...capsRow, 0.25, mod("PageDown", "pgdn")]),
      ...row(4.25, 4, 0, [...shiftRow(1.75), 0.25, up, mod("End", "end")]),
      ...row(5.25, 5, 0, [...bottomShort, 0.25, ...arrows]),
    ],
  },
  { id: "tkl", name: "TKL", knob: null, field: { w: 18.25, d: 6.5 }, keys: tkl() },
  {
    id: "full", name: "100%", knob: [20.5, 0.5], field: { w: 22.5, d: 6.5 },
    keys: [
      ...tkl(),
      ...row(1.5, 1, 18.5, [mod("NumLock", "num"), ["NumpadDivide", "/", 1, "", "mod"], ["NumpadMultiply", "*", 1, "", "mod"], ["NumpadSubtract", "-", 1, "", "mod"]]),
      ...row(2.5, 2, 18.5, [pad(7), pad(8), pad(9), ["NumpadAdd", "+", 1, "", "mod", 2]]),
      ...row(3.5, 3, 18.5, [pad(4), pad(5), pad(6)]),
      ...row(4.5, 4, 18.5, [pad(1), pad(2), pad(3), ["NumpadEnter", "enter", 1, "", "accent", 2]]),
      ...row(5.5, 5, 18.5, [["Numpad0", "0", 2], ["NumpadDecimal", "."]]),
    ],
  },
];

export const LAYOUT_INDEX: Record<string, Layout> = Object.fromEntries(LAYOUTS.map((l) => [l.id, l]));

function indexOf(keys: readonly KeyDef[]): Record<string, number> {
  return Object.fromEntries(keys.map((k, i) => [k.code, i]));
}

// The active layout. These are live bindings: every importer sees the new board after setLayout().
export let LAYOUT: Layout = LAYOUT_INDEX["75"];
export let KEYS: readonly KeyDef[] = LAYOUT.keys;
export let FIELD = LAYOUT.field;
export let INDEX: Record<string, number> = indexOf(KEYS);

export function setLayout(id: string) {
  LAYOUT = LAYOUT_INDEX[id] ?? LAYOUT_INDEX["75"];
  KEYS = LAYOUT.keys;
  FIELD = LAYOUT.field;
  INDEX = indexOf(KEYS);
}

const ALIASES: Record<string, string> = {
  IntlBackslash: "Backslash", IntlRo: "Slash", IntlYen: "Backslash", NumpadEnter: "Enter",
  NumpadAdd: "Equal", NumpadSubtract: "Minus", NumpadDecimal: "Period", NumpadDivide: "Slash", NumpadMultiply: "Digit8",
};

/** Maps a KeyboardEvent.code onto a key on this board, or "" if it has none. */
export function resolve(code: string): string {
  if (code in INDEX) return code;
  // Compact boards put Escape where the backquote key usually is.
  if (code === "Backquote" && "Escape" in INDEX) return "Escape";
  if (/^Numpad\d$/.test(code)) return "Digit" + code.slice(6);
  return ALIASES[code] || "";
}

/** Best guess at which key produced a character (touch keyboards send no codes). */
export function codeForChar(ch: string): string {
  if (ch === " ") return "Space";
  if (ch === "\n") return "Enter";
  const t = ch.normalize("NFD")[0].replace(/[\u0111\u0110]/, "d").toUpperCase();
  const k = KEYS.find((k) => k.label === t || k.alt === t);
  return k ? k.code : "";
}

const NUMPAD_CHARS: Record<string, string> = { NumLock: "", NumpadDivide: "/", NumpadMultiply: "*", NumpadSubtract: "-", NumpadAdd: "+", NumpadDecimal: "." };

/** The character a key types on a US layout, or "" for keys that type nothing. */
export function charFor(code: string, shift: boolean, caps: boolean): string {
  const k = KEYS[INDEX[code]];
  if (!k) return "";
  if (code === "Space") return " ";
  if (code === "Enter" || code === "NumpadEnter") return "\n";
  if (/^Numpad/.test(code)) return NUMPAD_CHARS[code] ?? k.label;
  if (/^Key/.test(code)) return shift !== caps ? k.label : k.label.toLowerCase();
  return k.alt ? (shift ? k.alt : k.label) : "";
}

export interface Theme {
  name: string;
  /** One line under the name on the Themes page. */
  hint: string;
  body: string;
  trim: string;
  plate: string;
  alpha: string;
  mod: string;
  accent: string;
  ink: string;
  inkAccent: string;
  /** Legend colour on modifier caps, when it differs from `ink`. */
  modInk?: string;
  metal: number;
  rough: number;
  /** The two lighting colours that suit this theme. */
  glow: [string, string];
}

export const THEMES: Record<string, Theme> = {
  // Signature
  matcha: { name: "Matcha", hint: "Whisked green tea and oat milk", body: "#33402c", trim: "#A3E635", plate: "#0c100a", alpha: "#c3c6a6", mod: "#4d6438", accent: "#A3E635", ink: "#26331d", inkAccent: "#1c2a08", modInk: "#f3f6e6", metal: 0.45, rough: 0.45, glow: ["#A3E635", "#D9F99D"] },
  obsidian: { name: "Obsidian", hint: "Dark glass with a violet edge", body: "#161b26", trim: "#8B5CF6", plate: "#090b11", alpha: "#262d3b", mod: "#171c27", accent: "#8B5CF6", ink: "#dfe5f2", inkAccent: "#ffffff", metal: 0.85, rough: 0.34, glow: ["#8B5CF6", "#22D3EE"] },
  glacier: { name: "Glacier", hint: "Brushed steel and meltwater", body: "#7f8ca1", trim: "#22D3EE", plate: "#12161f", alpha: "#b9c3d2", mod: "#62728c", accent: "#06B6D4", ink: "#1b2433", inkAccent: "#04222a", metal: 0.35, rough: 0.48, glow: ["#22D3EE", "#E0F2FE"] },
  ultraviolet: { name: "Ultraviolet", hint: "Deep purple under black light", body: "#2a1c4d", trim: "#22D3EE", plate: "#0b0814", alpha: "#4a3486", mod: "#2b1f50", accent: "#22D3EE", ink: "#f0eaff", inkAccent: "#062a31", metal: 0.8, rough: 0.32, glow: ["#7C3AED", "#22D3EE"] },
  volt: { name: "Volt", hint: "Gunmetal with a live wire", body: "#0f1217", trim: "#A3E635", plate: "#07090c", alpha: "#1b2028", mod: "#11151b", accent: "#A3E635", ink: "#e8f5cf", inkAccent: "#1c2a08", metal: 0.9, rough: 0.3, glow: ["#A3E635", "#22D3EE"] },

  // Martial arts & anime
  shinobi: { name: "Shinobi", hint: "Ninja orange, black and a blue headband", body: "#17181d", trim: "#F97316", plate: "#09090b", alpha: "#F97316", mod: "#1f2430", accent: "#2563EB", ink: "#2a1405", inkAccent: "#ffffff", modInk: "#fdba74", metal: 0.6, rough: 0.4, glow: ["#F97316", "#FACC15"] },
  vovinam: { name: "Vovinam", hint: "Blue võ phục, yellow and red belts", body: "#1e3a8a", trim: "#FACC15", plate: "#0b1430", alpha: "#2563EB", mod: "#1e3a8a", accent: "#DC2626", ink: "#ffffff", inkAccent: "#FEF08A", modInk: "#FDE047", metal: 0.5, rough: 0.42, glow: ["#2563EB", "#FACC15"] },
  kickboxing: { name: "Kickboxing", hint: "Red gloves, black ring, gold belt", body: "#111111", trim: "#EF4444", plate: "#080808", alpha: "#1c1c1c", mod: "#B91C1C", accent: "#EAB308", ink: "#f5f5f5", inkAccent: "#1c1404", modInk: "#ffffff", metal: 0.7, rough: 0.36, glow: ["#EF4444", "#F59E0B"] },
  samurai: { name: "Samurai", hint: "Red lacquer, ink black, rice paper", body: "#2a0d0d", trim: "#DC2626", plate: "#0e0505", alpha: "#f1ebdf", mod: "#1a1a1a", accent: "#B91C1C", ink: "#1a1a1a", inkAccent: "#ffffff", modInk: "#f1ebdf", metal: 0.55, rough: 0.4, glow: ["#DC2626", "#FDE68A"] },

  // Vietnam & food
  tet: { name: "Tết", hint: "Lucky red envelopes and gold", body: "#7f1d1d", trim: "#FBBF24", plate: "#2a0707", alpha: "#991b1b", mod: "#450a0a", accent: "#FBBF24", ink: "#fde68a", inkAccent: "#450a0a", modInk: "#fbbf24", metal: 0.65, rough: 0.35, glow: ["#DC2626", "#FBBF24"] },
  caphe: { name: "Cà phê sữa", hint: "Dark roast, condensed milk, ice", body: "#3b2a20", trim: "#D4A373", plate: "#140d09", alpha: "#e9dcc9", mod: "#6f4e37", accent: "#a0522d", ink: "#3b2a20", inkAccent: "#fff7ed", modInk: "#f3e9dc", metal: 0.3, rough: 0.55, glow: ["#D97706", "#FDE68A"] },
  mintchoco: { name: "Mint Choco", hint: "Mint ice cream with chocolate chips", body: "#3b2a22", trim: "#6EE7B7", plate: "#130d0a", alpha: "#a7f3d0", mod: "#4a3428", accent: "#5b3a29", ink: "#3b2a22", inkAccent: "#a7f3d0", modInk: "#a7f3d0", metal: 0.35, rough: 0.5, glow: ["#34D399", "#A7F3D0"] },

  // Nature
  sakura: { name: "Sakura", hint: "Cherry blossom pink on white", body: "#efd3dc", trim: "#F472B6", plate: "#2a1520", alpha: "#fdf2f8", mod: "#f9a8d4", accent: "#EC4899", ink: "#831843", inkAccent: "#ffffff", modInk: "#500724", metal: 0.25, rough: 0.5, glow: ["#F472B6", "#FBCFE8"] },
  ocean: { name: "Ocean", hint: "Deep blue water and white foam", body: "#0c2d48", trim: "#38BDF8", plate: "#06141f", alpha: "#e0f2fe", mod: "#145374", accent: "#0EA5E9", ink: "#0c2d48", inkAccent: "#03141f", modInk: "#e0f2fe", metal: 0.6, rough: 0.38, glow: ["#0EA5E9", "#5EEAD4"] },
  forest: { name: "Forest", hint: "Moss, walnut and amber", body: "#2d2418", trim: "#65A30D", plate: "#100c07", alpha: "#1f3d2b", mod: "#3e2f1c", accent: "#D97706", ink: "#d9f99d", inkAccent: "#1c1004", modInk: "#f5e6c8", metal: 0.25, rough: 0.6, glow: ["#16A34A", "#FCD34D"] },
  sunset: { name: "Sunset", hint: "Peach sky fading into plum", body: "#2b1838", trim: "#FB7185", plate: "#120a18", alpha: "#fed7aa", mod: "#7c2d4f", accent: "#FB923C", ink: "#3b1a2b", inkAccent: "#2a0f00", modInk: "#fde2e4", metal: 0.55, rough: 0.4, glow: ["#FB7185", "#FDBA74"] },

  // Retro & neon
  retro: { name: "Retro 84", hint: "Beige office computer, red escape", body: "#d8cfbc", trim: "#EA580C", plate: "#3a362e", alpha: "#ece4d2", mod: "#9c9484", accent: "#B91C1C", ink: "#2b2722", inkAccent: "#ffffff", modInk: "#f5efe1", metal: 0.1, rough: 0.7, glow: ["#FDBA74", "#FEF3C7"] },
  midnight: { name: "Midnight", hint: "Navy night with gold lettering", body: "#0f172a", trim: "#EAB308", plate: "#070b16", alpha: "#1e293b", mod: "#172036", accent: "#EAB308", ink: "#fde68a", inkAccent: "#1c1404", modInk: "#cbd5e1", metal: 0.8, rough: 0.3, glow: ["#3B82F6", "#FACC15"] },
  cyberpunk: { name: "Cyberpunk", hint: "Hazard yellow, hot pink, neon cyan", body: "#0d0d12", trim: "#FF2A6D", plate: "#060609", alpha: "#FDE047", mod: "#111827", accent: "#FF2A6D", ink: "#111111", inkAccent: "#ffffff", modInk: "#05D9E8", metal: 0.85, rough: 0.28, glow: ["#FF2A6D", "#05D9E8"] },
  bubblegum: { name: "Bubblegum", hint: "Pastel blue and candy pink", body: "#a5d8ff", trim: "#FF8FAB", plate: "#1d2a3a", alpha: "#fff0f6", mod: "#bde0fe", accent: "#FF8FAB", ink: "#5c3b6f", inkAccent: "#3d0a1c", modInk: "#33415c", metal: 0.2, rough: 0.5, glow: ["#FF8FAB", "#8ECAE6"] },
};

/** Group ids are translated as `group.<id>`; theme hints as `theme.<id>`. */
export const THEME_GROUPS: [string, string[]][] = [
  ["signature", ["matcha", "obsidian", "glacier", "ultraviolet", "volt"]],
  ["martial", ["shinobi", "vovinam", "kickboxing", "samurai"]],
  ["vietnam", ["tet", "caphe", "mintchoco"]],
  ["nature", ["sakura", "ocean", "forest", "sunset"]],
  ["retro", ["retro", "midnight", "cyberpunk", "bubblegum"]],
];

export const THEME_LIST: [string, string][] = THEME_GROUPS.flatMap(([, ids]) => ids.map((id): [string, string] => [id, THEMES[id].name]));
