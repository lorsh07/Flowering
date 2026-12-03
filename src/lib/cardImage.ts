import { ROLE_LABEL, WRAP_MAP, occasionLabel } from "../../shared/catalog";
import { summarize, won } from "../../shared/bouquet";
import type { SavedBouquet } from "../store";

const FONT = `"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** 구성표 카드를 PNG 이미지로 그린다 (꽃집에 보여주거나 메신저로 보내기용) */
export async function renderCardImage(b: SavedBouquet): Promise<Blob> {
  const s = summarize(b.selection, b.wrapId);
  const W = 1080;
  const rowH = 76;
  const H = 860 + s.lines.length * rowH + 260 + (b.message ? 140 : 0);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#F5F5F7";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 48, 48, W - 96, H - 96, 40);
  ctx.fill();

  // 스냅샷
  if (b.snapshot) {
    try {
      const img = await loadImage(b.snapshot);
      ctx.save();
      roundRect(ctx, 88, 88, W - 176, 520, 28);
      ctx.clip();
      const scale = Math.max((W - 176) / img.width, 520 / img.height);
      const iw = img.width * scale, ih = img.height * scale;
      ctx.drawImage(img, 88 + (W - 176 - iw) / 2, 88 + (520 - ih) / 2, iw, ih);
      ctx.restore();
    } catch {
      /* 스냅샷이 깨졌으면 생략 */
    }
  }

  let y = 680;
  ctx.fillStyle = "#A8455E";
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText(`꽃다발 구성표 · ${occasionLabel(b.context.occasion)}${b.context.recipient ? ` · ${b.context.recipient}님께` : ""}`, 96, y);
  y += 64;
  ctx.fillStyle = "#1D1D1F";
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText(b.name, 96, y);
  y += 60;

  ctx.strokeStyle = "#E8E8ED";
  ctx.lineWidth = 2;
  for (const l of s.lines) {
    ctx.beginPath();
    ctx.moveTo(96, y);
    ctx.lineTo(W - 96, y);
    ctx.stroke();
    ctx.fillStyle = l.flower.hex;
    ctx.beginPath();
    ctx.arc(116, y + rowH / 2, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.stroke();
    ctx.strokeStyle = "#E8E8ED";
    ctx.fillStyle = "#1D1D1F";
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(l.flower.name, 150, y + rowH / 2 + 12);
    ctx.fillStyle = "#86868B";
    ctx.font = `500 26px ${FONT}`;
    ctx.fillText(`${ROLE_LABEL[l.flower.role]} · ${l.flower.colorName}`, 430, y + rowH / 2 + 10);
    ctx.fillStyle = "#1D1D1F";
    ctx.font = `800 36px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(`${l.qty}송이`, W - 96, y + rowH / 2 + 12);
    ctx.textAlign = "left";
    y += rowH;
  }
  ctx.beginPath();
  ctx.moveTo(96, y);
  ctx.lineTo(W - 96, y);
  ctx.stroke();
  y += 60;

  ctx.fillStyle = "#424245";
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(`포장지  ${WRAP_MAP[b.wrapId]?.name ?? "-"}`, 96, y);
  ctx.fillText(`총 ${s.totalStems}송이`, 96, y + 52);
  ctx.textAlign = "right";
  ctx.fillStyle = "#1D1D1F";
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(`예상 ${won(s.totalPrice)}`, W - 96, y + 40);
  ctx.textAlign = "left";
  y += 110;

  if (b.message) {
    ctx.fillStyle = "rgba(168,69,94,0.1)";
    roundRect(ctx, 96, y, W - 192, 110, 22);
    ctx.fill();
    ctx.fillStyle = "#A8455E";
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(`💌 ${b.message}`.slice(0, 40), 126, y + 66);
    y += 140;
  }

  ctx.fillStyle = "#86868B";
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText("Flowering · 꽃을 몰라도, 건네는 순간을 미리 본다", 96, H - 90);

  return new Promise((resolve, reject) => c.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("이미지 생성 실패"))), "image/png"));
}

export function cardText(b: SavedBouquet) {
  const s = summarize(b.selection, b.wrapId);
  return [
    `💐 ${b.name} (${occasionLabel(b.context.occasion)})`,
    ...s.lines.map((l) => `· ${l.flower.name} ${l.qty}송이`),
    `· 포장지: ${WRAP_MAP[b.wrapId]?.name ?? "-"}`,
    `총 ${s.totalStems}송이 · 예상 ${won(s.totalPrice)}`,
    b.message ? `메시지 카드: "${b.message}"` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
