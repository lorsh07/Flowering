import type { Flower } from "../../shared/catalog";

/** 꽃 모양을 단순화한 SVG 아이콘 */
export function FlowerIcon({ flower, size = 56 }: { flower: Flower; size?: number }) {
  const c = flower.hex;
  const stroke = "rgba(0,0,0,0.08)";
  const center = flower.centerHex ?? "rgba(0,0,0,0.12)";
  let body;
  switch (flower.shape) {
    case "daisy":
    case "sunflower": {
      const n = flower.shape === "sunflower" ? 16 : 12;
      body = (
        <>
          {Array.from({ length: n }, (_, i) => (
            <ellipse key={i} cx="32" cy="16" rx="4.5" ry="13" fill={c} stroke={stroke} transform={`rotate(${(360 / n) * i} 32 32)`} />
          ))}
          <circle cx="32" cy="32" r={flower.shape === "sunflower" ? 10 : 7} fill={center} />
        </>
      );
      break;
    }
    case "tulip":
      body = (
        <>
          <path d="M32 54 L32 40" stroke="#6E9A54" strokeWidth="3" />
          <path d="M18 18 Q20 44 32 44 Q44 44 46 18 Q39 26 32 14 Q25 26 18 18Z" fill={c} stroke={stroke} />
        </>
      );
      break;
    case "lily":
      body = (
        <>
          {Array.from({ length: 6 }, (_, i) => (
            <path key={i} d="M32 32 Q27 18 32 5 Q37 18 32 32Z" fill={c} stroke="rgba(0,0,0,0.12)" transform={`rotate(${60 * i} 32 32)`} />
          ))}
          <circle cx="32" cy="32" r="4" fill={center} />
        </>
      );
      break;
    case "ball":
      body = Array.from({ length: 19 }, (_, i) => {
        const a = i * 2.4, r = Math.sqrt(i / 19) * 20;
        return <circle key={i} cx={32 + Math.cos(a) * r} cy={32 + Math.sin(a) * r} r="6" fill={c} stroke={stroke} />;
      });
      break;
    case "spray":
      body = (
        <>
          <path d="M32 58 L32 34 M32 40 L20 24 M32 40 L44 24 M32 34 L28 14 M32 34 L38 12" stroke="#7E9D63" strokeWidth="1.6" fill="none" />
          {[[20, 24], [44, 24], [28, 14], [38, 12], [32, 30], [14, 30], [50, 30], [24, 8], [44, 16]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={flower.id === "spray-rose" ? 5.5 : 3.6} fill={c} stroke="rgba(0,0,0,0.12)" />
          ))}
        </>
      );
      break;
    case "spike":
      body = (
        <>
          <path d="M32 60 L32 6" stroke="#6F8F55" strokeWidth="2" />
          {Array.from({ length: 9 }, (_, i) => (
            <circle key={i} cx={32 + (i % 2 ? 4 : -4) * (1 - i / 10)} cy={52 - i * 5.2} r={6 - i * 0.45} fill={c} stroke={stroke} />
          ))}
        </>
      );
      break;
    case "leaf":
      body = (
        <>
          <path d="M32 60 L32 8" stroke={c} strokeWidth="2.2" />
          {[0, 1, 2, 3, 4].map((i) => (
            <ellipse key={i} cx={32 + (i % 2 ? 9 : -9)} cy={48 - i * 9} rx="9" ry="4.5" fill={c} transform={`rotate(${i % 2 ? -35 : 35} ${32 + (i % 2 ? 9 : -9)} ${48 - i * 9})`} />
          ))}
        </>
      );
      break;
    case "eucalyptus":
      body = (
        <>
          <path d="M32 60 L32 6" stroke="#7C8C7A" strokeWidth="1.8" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx={32 + (i % 2 ? 9 : -9)} cy={52 - i * 8.5} r={7 - i * 0.6} fill={c} stroke={stroke} />
          ))}
        </>
      );
      break;
    default: {
      // rose · peony
      const layers = flower.shape === "peony" ? [26, 20, 14, 8] : [24, 17, 10];
      body = (
        <>
          {layers.map((r, li) =>
            Array.from({ length: 5 + li }, (_, i) => (
              <circle
                key={`${li}-${i}`}
                cx={32 + Math.cos((i / (5 + li)) * Math.PI * 2 + li) * (r - 8) * 0.55}
                cy={32 + Math.sin((i / (5 + li)) * Math.PI * 2 + li) * (r - 8) * 0.55}
                r={r / 2.2}
                fill={li % 2 ? c : shadeHex(c, -18)}
                stroke={stroke}
              />
            )),
          )}
          <circle cx="32" cy="32" r="4" fill={shadeHex(c, -35)} />
        </>
      );
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {body}
    </svg>
  );
}

function shadeHex(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
