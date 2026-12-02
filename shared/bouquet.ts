import { FLOWERS, FLOWER_MAP, WRAP_MAP, type Flower, type FlowerRole, type OccasionId, type Selection } from "./catalog";

export interface Line {
  flower: Flower;
  qty: number;
  subtotal: number;
}

export interface BouquetSummary {
  lines: Line[];
  totalStems: number;
  byRole: Record<FlowerRole, number>;
  flowerPrice: number;
  wrapPrice: number;
  totalPrice: number;
  /** 화이트·그린을 제외한 색 계열 */
  accentColors: string[];
  size: "S" | "M" | "L" | "XL";
}

const ROLE_ORDER: FlowerRole[] = ["main", "sub", "green"];

export function summarize(selection: Selection, wrapId?: string): BouquetSummary {
  const lines: Line[] = Object.entries(selection)
    .filter(([id, qty]) => qty > 0 && FLOWER_MAP[id])
    .map(([id, qty]) => ({ flower: FLOWER_MAP[id], qty, subtotal: FLOWER_MAP[id].price * qty }))
    .sort((a, b) => ROLE_ORDER.indexOf(a.flower.role) - ROLE_ORDER.indexOf(b.flower.role) || b.qty - a.qty);

  const byRole: Record<FlowerRole, number> = { main: 0, sub: 0, green: 0 };
  for (const l of lines) byRole[l.flower.role] += l.qty;
  const totalStems = byRole.main + byRole.sub + byRole.green;
  const flowerPrice = lines.reduce((s, l) => s + l.subtotal, 0);
  const wrapPrice = totalStems > 0 && wrapId ? WRAP_MAP[wrapId]?.price ?? 0 : 0;
  const accentColors = [
    ...new Set(
      lines
        .filter((l) => l.flower.role !== "green" && l.flower.colorName !== "화이트")
        .map((l) => l.flower.colorName),
    ),
  ];
  const size = totalStems < 8 ? "S" : totalStems < 15 ? "M" : totalStems < 25 ? "L" : "XL";
  return { lines, totalStems, byRole, flowerPrice, wrapPrice, totalPrice: flowerPrice + wrapPrice, accentColors, size };
}

export const SIZE_LABEL: Record<BouquetSummary["size"], string> = {
  S: "미니 (한 손에 쏙)",
  M: "미디엄 (가장 무난한 선물용)",
  L: "라지 (풍성한 기념일용)",
  XL: "엑스라지 (이벤트용)",
};

export function won(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
}


function hueOf(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

function colorDistance(a: string, b: string) {
  const x = hueOf(a), y = hueOf(b);
  const dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h)) / 180;
  return dh * Math.min(x.s, y.s) + Math.abs(x.l - y.l) + Math.abs(x.s - y.s) * 0.5;
}

/** 시즌 꽃이 없을 때 대신 쓸 수 있는 연중 꽃 (같은 역할 · 비슷한 색) */
export function alternativesFor(flower: Flower, count = 2, occasion?: OccasionId): Flower[] {
  return FLOWERS.filter(
    (f) =>
      f.id !== flower.id &&
      f.role === flower.role &&
      f.season === "연중" &&
      f.id !== "mum-white" &&
      !(occasion && f.avoidFor?.[occasion]),
  )
    .sort((a, b) => colorDistance(a.hex, flower.hex) - colorDistance(b.hex, flower.hex))
    .slice(0, count);
}
