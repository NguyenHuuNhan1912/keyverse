import { useCallback, useMemo } from "react";
import { useLang } from "~/keyverse/i18n";
import { en, type BuilderKey, type BuilderMessages } from "./en";
import { vi } from "./vi";
import { es } from "./es";
import { fr } from "./fr";
import { de } from "./de";
import { pt } from "./pt";
import { it } from "./it";
import { ru } from "./ru";
import { ja } from "./ja";
import { zh } from "./zh";

export type { BuilderKey };

const DICTS: Record<string, Partial<BuilderMessages>> = { en, vi, es, fr, de, pt, it, ru, ja, zh };

type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars): string {
  if (!vars) return s;
  let out = s;
  for (const k in vars) out = out.split(`{${k}}`).join(String(vars[k]));
  return out;
}

export function builderText(lang: string, key: string, vars?: Vars): string {
  const d = DICTS[lang] ?? en;
  const s = (d as Record<string, string | undefined>)[key] ?? (en as Record<string, string | undefined>)[key] ?? key;
  return fill(s, vars);
}

/**
 * Builder text in the language picked in the header.
 * `t` takes checked keys; `tx` takes keys built at runtime (part ids, compatibility reasons…).
 */
export function useBT() {
  const lang = useLang();
  const t = useCallback((key: BuilderKey, vars?: Vars) => builderText(lang, key, vars), [lang]);
  const tx = useCallback((key: string, vars?: Vars) => builderText(lang, key, vars), [lang]);
  const money = useMemo(() => {
    const f = new Intl.NumberFormat(lang === "zh" ? "zh-Hans" : lang, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
    return (n: number) => f.format(n);
  }, [lang]);
  return { t, tx, money, lang };
}
