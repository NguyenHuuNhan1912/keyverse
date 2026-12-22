import { useCallback } from "react";
import { useKv } from "../store";
import { en, type MessageKey, type Messages } from "./en";
import { vi } from "./vi";
import { es } from "./es";
import { fr } from "./fr";
import { de } from "./de";
import { pt } from "./pt";
import { it } from "./it";
import { ru } from "./ru";
import { ja } from "./ja";
import { zh } from "./zh";

export type { MessageKey };

const MESSAGES: Record<string, Messages> = { en, vi, es, fr, de, pt, it, ru, ja, zh };

export type Vars = Record<string, string | number>;

export function translate(lang: string, key: MessageKey, vars?: Vars): string {
  let s = (MESSAGES[lang] ?? en)[key] ?? en[key];
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** The interface follows the language picked in the header (the same one the typing test uses). */
export function useLang() {
  return useKv((s) => s.run.lang);
}

export function useT() {
  const lang = useLang();
  return useCallback((key: MessageKey, vars?: Vars) => translate(lang, key, vars), [lang]);
}
