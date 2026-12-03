import { FLOWER_MAP, type CoachResult } from "../../shared/catalog";
import { FlowerIcon } from "./FlowerIcon";

interface Props {
  result: CoachResult;
  loading: boolean;
  aiAvailable: boolean;
  onAdd: (flowerId: string, qty: number) => void;
  onAddAll: () => void;
  onRefresh: () => void;
}

export function CoachPanel({ result, loading, aiAvailable, onAdd, onAddAll, onRefresh }: Props) {
  return (
    <section className={`coach ${loading ? "is-loading" : ""}`} aria-live="polite">
      <div className="coach-head">
        <span className="coach-avatar">🌷</span>
        <div className="coach-title">
          <span className="coach-label">
            {result.source === "ai" ? "AI 플로리스트 코칭" : "꽃 코칭"}
            {loading && <span className="dots"> · 살펴보는 중</span>}
          </span>
          <strong>{result.headline}</strong>
        </div>
        {result.score > 0 && (
          <span className="score" title="구성 완성도">
            {result.score}
          </span>
        )}
      </div>
      <p className="coach-msg">{result.message}</p>

      {result.warnings.length > 0 && (
        <ul className="coach-warnings">
          {result.warnings.map((w, i) => (
            <li key={i}>⚠️ {w.flowerId && FLOWER_MAP[w.flowerId] ? <b>{FLOWER_MAP[w.flowerId].name} · </b> : null}{w.text}</li>
          ))}
        </ul>
      )}

      {result.suggestions.length > 0 && (
        <div className="coach-suggest">
          {result.suggestions.map((sg) => {
            const f = FLOWER_MAP[sg.flowerId];
            if (!f) return null;
            return (
              <div key={sg.flowerId} className="suggest-row">
                <FlowerIcon flower={f} size={34} />
                <div className="suggest-text">
                  <strong>
                    {f.name} {sg.qty}송이
                  </strong>
                  <span className="small muted">{sg.reason}</span>
                </div>
                <button className="chip-btn" onClick={() => onAdd(sg.flowerId, sg.qty)}>
                  담기
                </button>
              </div>
            );
          })}
          {result.suggestions.length > 1 && (
            <button className="btn soft block small-btn" onClick={onAddAll}>
              추천 모두 담기
            </button>
          )}
        </div>
      )}

      {result.tips.length > 0 && (
        <ul className="coach-tips">
          {result.tips.map((t, i) => (
            <li key={i}>💡 {t}</li>
          ))}
        </ul>
      )}

      <div className="coach-foot">
        <span className="small muted">{aiAvailable ? "Claude가 꽃말·색 조화·예산을 함께 봐요" : "기본 코칭 모드 (AI 서버 미연결)"}</span>
        {aiAvailable && (
          <button className="link-btn" onClick={onRefresh} disabled={loading}>
            다시 코칭받기 ↻
          </button>
        )}
      </div>
    </section>
  );
}
