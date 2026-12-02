// Claude 기반 AI 꽃 코칭.
// 카탈로그 안의 꽃만 추천하도록 구조화 출력(JSON 스키마)으로 응답을 받는다.
import { existsSync } from "node:fs";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import {
  FLOWERS,
  FLOWER_MAP,
  ROLE_LABEL,
  WRAP_MAP,
  moodLabel,
  occasionLabel,
  type BouquetContext,
  type CoachResult,
  type Selection,
} from "../shared/catalog";
import { summarize, won } from "../shared/bouquet";
import { ruleCoach } from "../shared/coach";

const MODEL = "claude-opus-5-5";

const CoachSchema = z.object({
  headline: z.string().describe("한 줄 요약 (25자 이내, 친근한 존댓말)"),
  message: z.string().describe("2~3문장 코칭 메시지"),
  suggestions: z
    .array(
      z.object({
        flowerId: z.string().describe("카탈로그의 id 그대로"),
        qty: z.number().int().describe("추가로 담을 송이 수 (1~11)"),
        reason: z.string().describe("추천 이유 한 문장"),
      }),
    )
    .describe("추가로 담으면 좋은 꽃 (0~3개)"),
  warnings: z
    .array(z.object({ flowerId: z.string().nullable(), text: z.string() }))
    .describe("꽃말·문화·상황상 주의할 점. 없으면 빈 배열"),
  tips: z.array(z.string()).describe("짧은 팁 0~3개"),
  score: z.number().int().describe("현재 구성의 완성도 0~100"),
});

// 카탈로그는 매 요청 동일하므로 시스템 프롬프트 앞부분에 고정해 캐시 적중을 노린다.
const CATALOG_TEXT = FLOWERS.map(
  (f) =>
    `- ${f.id} | ${f.name} | ${ROLE_LABEL[f.role]} | ${f.colorName} | 꽃말: ${f.meaning} | ${won(f.price)} | 시즌: ${f.season}` +
    (f.avoidFor ? ` | 주의: ${Object.entries(f.avoidFor).map(([k, v]) => `${occasionLabel(k as never)}: ${v}`).join(" / ")}` : ""),
).join("\n");

const SYSTEM = `당신은 '꽃을 몰라도, 건네는 순간을 미리 본다'는 꽃다발 시뮬레이션 앱의 AI 플로리스트 코치입니다.
사용자는 꽃에 대한 지식이 거의 없는 일반 소비자입니다. 전문 용어 없이 쉽고 따뜻한 한국어 존댓말로 코칭하세요.

역할:
- 사용자의 상황(선물 목적·분위기·받는 사람·예산)과 지금 담은 꽃을 보고 구성의 균형(메인꽃 40~60%, 서브꽃, 그린 15~30%), 색 조화(2~3톤), 꽃말과 한국의 선물 문화상 주의점을 짚어 줍니다.
- 추천(suggestions)은 반드시 아래 카탈로그의 id만 사용하고, 이미 충분히 담긴 꽃은 다시 추천하지 않습니다. 구성이 이미 좋다면 빈 배열이어도 됩니다.
- 예산이 주어졌다면 추천을 더해도 예산을 넘지 않게 하세요.
- message는 2~3문장, tips는 각각 한 문장으로 짧게 씁니다.

꽃 카탈로그 (id | 이름 | 역할 | 색 | 꽃말 | 1송이 가격 | 시즌 | 주의):
${CATALOG_TEXT}`;

let client: Anthropic | null = null;
let disabledReason: string | null = detectMissingCredentials();

/** 자격 증명이 전혀 없으면 첫 요청을 기다리지 않고 바로 규칙 기반 코칭으로 동작한다. */
function detectMissingCredentials(): string | null {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE) return null;
  if (process.env.ANTHROPIC_FEDERATION_RULE_ID) return null;
  const home = process.env.HOME ?? process.env.USERPROFILE;
  if (home && existsSync(join(home, ".config", "anthropic"))) return null;
  return "ANTHROPIC_API_KEY가 설정되지 않았어요.";
}

function getClient() {
  if (!client) client = new Anthropic({ timeout: 30_000, maxRetries: 1 });
  return client;
}

export function aiStatus() {
  return { available: disabledReason === null, reason: disabledReason };
}

function describe(ctx: BouquetContext, selection: Selection, wrapId: string) {
  const s = summarize(selection, wrapId);
  const lines = s.lines.length
    ? s.lines.map((l) => `- ${l.flower.id} (${l.flower.name}) × ${l.qty}`).join("\n")
    : "(아직 아무 꽃도 담지 않음)";
  return `상황: ${occasionLabel(ctx.occasion)}
분위기: ${moodLabel(ctx.mood)}
받는 사람: ${ctx.recipient?.trim() || "미입력"}
예산: ${ctx.budget ? won(ctx.budget) : "미정"}
포장지: ${WRAP_MAP[wrapId]?.name ?? "미정"}

지금 담은 꽃 (총 ${s.totalStems}송이, 예상 ${won(s.totalPrice)}):
${lines}`;
}

export async function aiCoach(ctx: BouquetContext, selection: Selection, wrapId = "kraft"): Promise<CoachResult> {
  const fallback = () => ruleCoach(ctx, selection, wrapId);
  if (disabledReason) return fallback();

  try {
    const response = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(CoachSchema) },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: describe(ctx, selection, wrapId) }],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) return fallback();
    const out = response.parsed_output;

    // 카탈로그 밖 id·이상한 수량은 걸러낸다.
    const suggestions = out.suggestions
      .filter((x) => FLOWER_MAP[x.flowerId])
      .slice(0, 3)
      .map((x) => ({ ...x, qty: Math.min(11, Math.max(1, x.qty)) }));
    const warnings = out.warnings.map((w) => ({
      flowerId: w.flowerId && FLOWER_MAP[w.flowerId] ? w.flowerId : undefined,
      text: w.text,
    }));

    return {
      source: "ai",
      headline: out.headline,
      message: out.message,
      suggestions,
      warnings,
      tips: out.tips.slice(0, 3),
      score: Math.min(100, Math.max(0, out.score)),
    };
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      disabledReason = "Claude API 인증에 실패했어요.";
    } else if (err instanceof Anthropic.APIError) {
      console.warn(`[coach] Claude API 오류 ${err.status}: ${err.message}`);
    } else if (err instanceof Error && /authentication method/i.test(err.message)) {
      // SDK가 자격 증명을 찾지 못함 → 이번 실행 동안은 규칙 기반 코칭만 사용
      disabledReason = "ANTHROPIC_API_KEY가 설정되지 않았어요.";
    } else {
      console.warn("[coach] 알 수 없는 오류:", err);
    }
    if (disabledReason) console.info(`[coach] AI 코칭 비활성화: ${disabledReason} 규칙 기반 코칭으로 대체합니다.`);
    return fallback();
  }
}
