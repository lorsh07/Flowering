import type { BouquetContext, CoachResult, Selection } from "../../shared/catalog";
import { ruleCoach } from "../../shared/coach";

/** 서버의 AI 코칭을 호출하고, 서버가 없거나 실패하면 브라우저에서 규칙 기반 코칭으로 대체한다. */
export async function fetchCoach(
  context: BouquetContext,
  selection: Selection,
  wrapId: string,
  signal?: AbortSignal,
): Promise<CoachResult> {
  try {
    const res = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ context, selection, wrapId }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as CoachResult;
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    return ruleCoach(context, selection, wrapId);
  }
}
