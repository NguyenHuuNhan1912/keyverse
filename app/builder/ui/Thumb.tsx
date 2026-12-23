import type { CatalogItem, Slot } from "../types";

/** Small vector thumbnail for a catalog part, drawn in the part's colours. */
export function Thumb({ item, slot, color, size = 56 }: { item?: CatalogItem; slot: Slot; color?: string; size?: number }) {
  const c = color ?? item?.color ?? "#8b94a5";
  const s = slot;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0 rounded-[10px] bg-raise">
      <defs>
        <linearGradient id={`th-${s}-${c.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      {s === "case" && (
        <g>
          <path d="M8 38 L56 38 L52 50 L12 50 Z" fill={c} />
          <rect x="8" y="22" width="48" height="18" rx="4" fill={c} />
          <rect x="11" y="24.5" width="42" height="12" rx="2" fill="#0b0d12" opacity="0.55" />
          <rect x="8" y="22" width="48" height="28" rx="4" fill={`url(#th-${s}-${c.slice(1)})`} />
        </g>
      )}
      {s === "pcb" && (
        <g>
          <rect x="8" y="18" width="48" height="28" rx="2" fill={c} />
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} cx={14 + (i % 6) * 7.2} cy={i < 6 ? 27 : 37} r="2.2" fill="#e6c46a" />
          ))}
          <rect x="44" y="20" width="8" height="4" rx="1" fill="#c8ccd2" />
          <path d="M12 42h20M30 42v-3" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
        </g>
      )}
      {(s === "plate" || s === "ixpe" || s === "plateFoam") && (
        <g>
          <rect x="8" y="18" width="48" height="28" rx="2" fill={c} />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={11 + (i % 6) * 7.2} y={i < 6 ? 22 : 33} width="5" height="5" rx="0.6" fill="#0b0d12" opacity="0.85" />
          ))}
          <rect x="8" y="18" width="48" height="28" rx="2" fill={`url(#th-${s}-${c.slice(1)})`} />
        </g>
      )}
      {(s === "caseFoam" || s === "pcbFoam") && (
        <g>
          <rect x="8" y="24" width="48" height="16" rx="3" fill={c} />
          {Array.from({ length: 30 }, (_, i) => (
            <circle key={i} cx={11 + ((i * 37) % 44)} cy={27 + ((i * 13) % 10)} r="0.9" fill="#000" opacity="0.25" />
          ))}
        </g>
      )}
      {s === "switch" && (
        <g>
          <rect x="20" y="38" width="24" height="12" rx="1.5" fill={c} opacity="0.9" />
          <path d="M18 38 L46 38 L42 24 L22 24 Z" fill={c} />
          <rect x="29" y="12" width="6" height="14" rx="1" fill={item && item.slot === "switch" ? item.stem : "#dc2626"} />
          <rect x="25" y="17" width="14" height="4" rx="1" fill={item && item.slot === "switch" ? item.stem : "#dc2626"} />
          <rect x="24" y="50" width="2" height="6" fill="#d9b25a" />
          <rect x="38" y="50" width="2" height="6" fill="#d9b25a" />
          <path d="M18 38 L46 38 L42 24 L22 24 Z" fill={`url(#th-${s}-${c.slice(1)})`} />
        </g>
      )}
      {s === "stab" && (
        <g>
          <rect x="10" y="22" width="10" height="20" rx="2" fill={c} />
          <rect x="44" y="22" width="10" height="20" rx="2" fill={c} />
          <path d="M15 44 V48 H49 V44" stroke="#c0c4ca" strokeWidth="2" fill="none" />
          <rect x="12" y="16" width="6" height="7" rx="1" fill="#8b94a5" />
          <rect x="46" y="16" width="6" height="7" rx="1" fill="#8b94a5" />
        </g>
      )}
      {s === "keycaps" && (
        <g>
          {[0, 1, 2, 3].map((i) => {
            const k = item && item.slot === "keycaps" ? item : null;
            const fill = i === 3 ? (k?.accent ?? c) : i === 0 ? (k?.mod ?? c) : c;
            return (
              <g key={i} transform={`translate(${6 + (i % 2) * 27} ${8 + Math.floor(i / 2) * 26})`}>
                <path d="M2 22 L4 2 H22 L24 22 Z" fill={fill} />
                <rect x="6" y="4" width="14" height="12" rx="2" fill="#fff" opacity="0.14" />
                <text x="13" y="14" textAnchor="middle" fontSize="8" fontWeight="700" fill={k?.legend ?? "#111"}>{["⇧", "K", "V", "⏎"][i]}</text>
              </g>
            );
          })}
        </g>
      )}
      {s === "knob" && (
        <g>
          <ellipse cx="32" cy="44" rx="16" ry="5" fill="#000" opacity="0.25" />
          <rect x="16" y="20" width="32" height="24" rx="3" fill={c} />
          <ellipse cx="32" cy="20" rx="16" ry="5" fill={c} />
          <ellipse cx="32" cy="20" rx="16" ry="5" fill="#fff" opacity="0.25" />
          {Array.from({ length: 9 }, (_, i) => <rect key={i} x={18 + i * 3.4} y="22" width="1" height="20" fill="#000" opacity="0.18" />)}
          <rect x="31" y="16" width="2" height="5" rx="1" fill="#111" />
        </g>
      )}
      {s === "artisan" && (
        <g>
          <path d="M12 50 L14 36 H50 L52 50 Z" fill="#f3efe6" />
          <path d="M20 36 L22 18 H42 L44 36 Z" fill="#f3efe6" />
          <ellipse cx="32" cy="18" rx="10" ry="3" fill={c} />
          <path d="M44 22 q8 2 0 10" stroke="#f3efe6" strokeWidth="3" fill="none" />
        </g>
      )}
      {s === "cable" && (
        <g>
          <path d="M6 44 C 16 44, 18 30, 26 30" stroke={c} strokeWidth="3.5" fill="none" />
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse key={i} cx={28 + i * 4} cy="30" rx="2.5" ry="6" stroke={c} strokeWidth="3" fill="none" />
          ))}
          <path d="M50 30 C 54 30, 56 24, 58 20" stroke={c} strokeWidth="3.5" fill="none" />
          <rect x="54" y="12" width="6" height="9" rx="1.5" fill="#c8ccd2" />
        </g>
      )}
    </svg>
  );
}
