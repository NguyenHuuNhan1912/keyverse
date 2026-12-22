export type LightMode = "static" | "wave" | "breathing" | "reactive" | "ripple" | "gradient" | "aurora" | "off";
export type Direction = "left" | "right" | "up" | "down";
export type View = "studio" | "angle" | "top" | "front";
export type Tool = "type" | "select" | "paint" | "erase";

export interface LightCfg {
  mode: LightMode;
  color: string;
  color2: string;
  brightness: number;
  speed: number;
  intensity: number;
  direction: Direction;
}

export interface Quality {
  bloom: boolean;
  shadows: boolean;
  legend: boolean;
  travel: number;
}

export const LIGHT: LightCfg = {
  mode: "aurora", color: "#A3E635", color2: "#D9F99D", brightness: 0.8, speed: 1, intensity: 0.5, direction: "right",
};

export const QUALITY: Quality = { bloom: true, shadows: true, legend: true, travel: 1 };

export const MODES: [LightMode, string][] = [
  ["static", "Static"], ["wave", "Rainbow Wave"], ["breathing", "Breathing"], ["reactive", "Reactive"],
  ["ripple", "Ripple"], ["gradient", "Gradient"], ["aurora", "Aurora"], ["off", "Off"],
];

export const SWATCHES: [string, string][] = [
  ["#8B5CF6", "Violet"], ["#3B82F6", "Blue"], ["#06B6D4", "Cyan"], ["#22D3EE", "Ice"],
  ["#A3E635", "Lime"], ["#FBBF24", "Amber"], ["#F43F5E", "Rose"], ["#F5F7FA", "White"],
];

export const PALETTES: [string, string, string][] = [
  ["Keyverse", "#A3E635", "#D9F99D"], ["Lagoon", "#06B6D4", "#A3E635"], ["Dusk", "#4F46E5", "#F472B6"],
  ["Ember", "#F43F5E", "#FBBF24"], ["Matcha", "#4D7C0F", "#D9F99D"], ["Moon", "#64748B", "#F5F7FA"],
];

export const PROMPTS = [
  "Good switches make a quiet promise on every press.",
  "Lube the stems, tune the stabs, then listen to the room.",
  "Bàn phím này sáng lên theo từng nhịp gõ của bạn.",
  "Twelve grams of brass and a spring can feel like music.",
];

export const ACCENT = "#A3E635";
