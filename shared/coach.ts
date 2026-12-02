// 규칙 기반 꽃 코칭 엔진.
// 네트워크 없이 즉시 동작하며, Claude 코칭을 쓸 수 없을 때의 대체 경로이기도 하다.
import {
  FLOWERS,
  FLOWER_MAP,
  occasionLabel,
  type BouquetContext,
  type CoachResult,
  type CoachSuggestion,
  type CoachWarning,
  type Flower,
  type FlowerRole,
  type MoodId,
  type Selection,
} from "./catalog";
import { summarize, won } from "./bouquet";

const MOOD_PICKS: Record<MoodId, string[]> = {
  lovely: ["rose-pink", "peony", "tulip-pink", "ranunculus", "spray-rose", "babys-breath", "daisy", "eucalyptus"],
  bright: ["sunflower", "gerbera", "rose-yellow", "ranunculus", "tulip-pink", "daisy", "statice", "ruscus"],
  elegant: ["rose-white", "lisianthus", "lily", "peony", "stock", "babys-breath", "eucalyptus"],
  calm: ["hydrangea", "tulip-purple", "lisianthus", "lavender", "stock", "statice", "eucalyptus"],
};

function rank(ctx: BouquetContext, role: FlowerRole, exclude: Set<string> = new Set()): Flower[] {
  const picks = MOOD_PICKS[ctx.mood];
  return FLOWERS.filter((f) => f.role === role && !exclude.has(f.id) && !f.avoidFor?.[ctx.occasion])
    .map((f) => {
      let score = 0;
      if (f.goodFor.includes(ctx.occasion)) score += 2;
      const i = picks.indexOf(f.id);
      if (i >= 0) score += 2.5 - i * 0.15;
      if (ctx.occasion === "proposal" && f.id === "rose-red") score += 1.5;
      if (ctx.occasion === "love" && f.id === "rose-red") score += 0.8;
      if (ctx.occasion === "thanks" && f.id === "carnation") score += 1.5;
      if (ctx.occasion === "cheer" && f.id === "sunflower") score += 1;
      return { f, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.f);
}

/** 상황·분위기에 맞춘 추천 기본 구성 */
export function starterSet(ctx: BouquetContext): CoachSuggestion[] {
  const mains = rank(ctx, "main");
  const subs = rank(ctx, "sub");
  const greens = rank(ctx, "green");
  const out: CoachSuggestion[] = [];
  const occ = occasionLabel(ctx.occasion);
  if (mains[0]) {
    const big = mains[0].size >= 1.3;
    out.push({
      flowerId: mains[0].id,
      qty: big ? 3 : ctx.occasion === "proposal" ? 11 : 5,
      reason: `꽃말 '${mains[0].meaning}' — ${occ}에 잘 어울리는 메인꽃이에요.`,
    });
  }
  if (mains[1] && ctx.occasion !== "proposal") {
    out.push({ flowerId: mains[1].id, qty: mains[1].size >= 1.3 ? 1 : 3, reason: `메인꽃과 톤이 맞아 풍성함을 더해요.` });
  }
  if (subs[0]) out.push({ flowerId: subs[0].id, qty: 2, reason: `빈 공간을 채워 메인꽃을 돋보이게 해요.` });
  if (greens[0]) out.push({ flowerId: greens[0].id, qty: 2, reason: `그린이 들어가면 꽃 색이 더 선명해 보여요.` });

  // 예산에 맞게 줄이기
  if (ctx.budget) {
    const priceOf = (list: CoachSuggestion[]) => list.reduce((s, x) => s + FLOWER_MAP[x.flowerId].price * x.qty, 0) + 4000;
    let guard = 0;
    while (priceOf(out) > ctx.budget && guard++ < 40) {
      const biggest = out.reduce((a, b) => (FLOWER_MAP[a.flowerId].price * a.qty >= FLOWER_MAP[b.flowerId].price * b.qty ? a : b));
      if (biggest.qty > 1) biggest.qty -= 1;
      else out.splice(out.indexOf(biggest), 1);
      if (out.length === 0) break;
    }
  }
  return out;
}

export function ruleCoach(ctx: BouquetContext, selection: Selection, wrapId = "kraft"): CoachResult {
  const s = summarize(selection, wrapId);
  const occ = occasionLabel(ctx.occasion);
  const who = ctx.recipient?.trim() ? `${ctx.recipient.trim()}님께 드릴 ` : "";

  if (s.totalStems === 0) {
    return {
      source: "rules",
      headline: `${who}${occ} 꽃다발, 이렇게 시작해 보세요`,
      message: "꽃을 잘 몰라도 괜찮아요. 아래 추천 구성을 한 번에 담고, 마음에 안 드는 꽃만 바꿔 보세요.",
      suggestions: starterSet(ctx),
      warnings: [],
      tips: ["메인꽃 1~2종 + 서브꽃 1종 + 그린 1종이면 실패 없는 구성이에요."],
      score: 0,
    };
  }

  const warnings: CoachWarning[] = [];
  for (const l of s.lines) {
    const why = l.flower.avoidFor?.[ctx.occasion];
    if (why) warnings.push({ flowerId: l.flower.id, text: why });
  }
  if (s.accentColors.length > 3) {
    warnings.push({ text: `색이 ${s.accentColors.length}가지(${s.accentColors.join("·")})예요. 2~3가지 톤으로 줄이면 훨씬 정돈돼 보여요.` });
  }
  if (ctx.budget && s.totalPrice > ctx.budget) {
    warnings.push({ text: `예상 금액 ${won(s.totalPrice)}이 예산 ${won(ctx.budget)}을 넘었어요.` });
  }

  const suggestions: CoachSuggestion[] = [];
  const chosen = new Set(s.lines.map((l) => l.flower.id));
  let score = 100;
  const tips: string[] = [];

  if (s.byRole.main === 0) {
    score -= 30;
    const m = rank(ctx, "main", chosen)[0];
    if (m) suggestions.push({ flowerId: m.id, qty: 3, reason: `중심을 잡아줄 메인꽃이 없어요. '${m.meaning}'의 ${m.name}을(를) 추천해요.` });
  }
  if (s.byRole.green === 0) {
    score -= 15;
    const g = rank(ctx, "green", chosen)[0];
    if (g) suggestions.push({ flowerId: g.id, qty: Math.max(1, Math.round(s.totalStems / 5)), reason: "그린을 넣으면 자연스럽고 볼륨감 있게 보여요." });
  }
  if (s.byRole.sub === 0 && s.totalStems >= 5) {
    score -= 8;
    const sb = rank(ctx, "sub", chosen)[0];
    if (sb) suggestions.push({ flowerId: sb.id, qty: 2, reason: "서브꽃이 메인꽃 사이 빈틈을 채워 줘요." });
  }
  const mainRatio = s.byRole.main / s.totalStems;
  const greenRatio = s.byRole.green / s.totalStems;
  if (s.byRole.main > 0 && mainRatio < 0.3) {
    score -= 10;
    tips.push("메인꽃 비율이 낮아요. 메인꽃이 전체의 40~60%일 때 가장 예뻐요.");
  }
  if (greenRatio > 0.45) {
    score -= 10;
    tips.push("그린이 많아 꽃이 묻혀 보일 수 있어요.");
  }
  if (s.totalStems < 3) {
    score -= 20;
    tips.push("3송이 이상이면 꽃다발 모양이 잡혀요.");
  }
  score -= warnings.length * 15;
  score = Math.max(5, Math.min(100, score));

  const oddMain = s.lines.find((l) => l.flower.role === "main" && l.qty >= 2 && l.qty % 2 === 0);
  if (oddMain) tips.push(`${oddMain.flower.name}을(를) ${oddMain.qty + 1}송이(홀수)로 맞추면 더 자연스러운 모양이 나와요.`);
  if (s.lines.some((l) => l.flower.season !== "연중")) tips.push("계절 꽃은 시기에 따라 꽃집에 없을 수 있어요. 구성표 카드의 대체 꽃을 참고하세요.");

  const headline =
    warnings.length > 0
      ? "잠깐! 확인해 볼 부분이 있어요"
      : score >= 85
        ? `좋아요! ${occ}에 딱 맞는 구성이에요`
        : score >= 60
          ? "거의 다 왔어요. 조금만 다듬어 볼까요?"
          : "구성을 조금 더 채워 볼까요?";
  const message =
    warnings.length > 0
      ? "꽃말이나 상황에 따라 오해를 살 수 있는 부분을 알려드릴게요."
      : `${s.totalStems}송이 · 예상 ${won(s.totalPrice)}. ${suggestions.length ? "아래 추천을 담으면 더 완성도 있어져요." : "3D로 미리 보고 포장지를 골라 보세요."}`;

  return { source: "rules", headline, message, suggestions, warnings, tips: tips.slice(0, 3), score };
}
