import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FLOWERS,
  MOODS,
  OCCASIONS,
  ROLE_LABEL,
  type CoachResult,
  type Flower,
  type FlowerRole,
} from "../../shared/catalog";
import { alternativesFor, summarize, won } from "../../shared/bouquet";
import { ruleCoach } from "../../shared/coach";
import { CoachPanel } from "../components/CoachPanel";
import { FlowerIcon } from "../components/FlowerIcon";
import { Sheet, Stepper, TopBar } from "../components/ui";
import { fetchCoach } from "../lib/api";
import { useAiAvailable } from "../lib/useAiAvailable";
import { useStore } from "../store";

type Filter = "all" | "recommended" | FlowerRole;
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "recommended", label: "상황 추천" },
  { id: "main", label: "메인꽃" },
  { id: "sub", label: "서브꽃" },
  { id: "green", label: "그린" },
];
const BUDGETS = [undefined, 30000, 50000, 70000, 100000];

/** SC-02 꽃 고르기 + AI 코칭 */
export function Pick() {
  const nav = useNavigate();
  const { draft, startDraft, setContext, setQty, addMany } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [detail, setDetail] = useState<Flower | null>(null);
  const aiAvailable = useAiAvailable();

  useEffect(() => {
    if (!draft) startDraft();
  }, [draft, startDraft]);

  const context = draft?.context ?? { occasion: "birthday" as const, mood: "lovely" as const };
  const selection = draft?.selection ?? {};
  const wrapId = draft?.wrapId ?? "kraft";
  const summary = useMemo(() => summarize(selection, wrapId), [selection, wrapId]);

  // 규칙 기반 코칭은 즉시, AI 코칭은 입력이 멈춘 뒤 반영
  const instant = useMemo(() => ruleCoach(context, selection, wrapId), [context, selection, wrapId]);
  const [ai, setAi] = useState<{ key: string; result: CoachResult } | null>(null);
  const [loading, setLoading] = useState(false);
  const [nonce, setNonce] = useState(0);
  const reqKey = JSON.stringify([context, selection]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!aiAvailable || !draft) return;
    const t = setTimeout(() => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLoading(true);
      fetchCoach(context, selection, wrapId, ac.signal)
        .then((result) => setAi({ key: reqKey, result }))
        .catch(() => {})
        .finally(() => !ac.signal.aborted && setLoading(false));
    }, 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reqKey, aiAvailable, nonce]);

  // 빈 상태에서 추천 구성(즉시)은 항상 규칙 기반이 정확하므로 그대로 보여준다.
  // 그 외에는 최신 AI 결과가 있으면 우선, 아니면 즉시 결과.
  const coach = ai && ai.key === reqKey && summary.totalStems > 0 ? ai.result : instant;
  const recommendedIds = useMemo(
    () => new Set(FLOWERS.filter((f) => f.goodFor.includes(context.occasion)).map((f) => f.id)),
    [context.occasion],
  );

  const list = FLOWERS.filter((f) =>
    filter === "all" ? true : filter === "recommended" ? recommendedIds.has(f.id) : f.role === filter,
  );

  if (!draft) return null;

  return (
    <main className="screen pick">
      <TopBar title="꽃 고르기" step="1 / 3" back="/" />

      <div className="pick-layout">
      <aside className="pick-side">
      <section className="context-panel">
        <div className="chip-row" role="radiogroup" aria-label="상황">
          {OCCASIONS.map((o) => (
            <button
              key={o.id}
              role="radio"
              aria-checked={context.occasion === o.id}
              className={`chip ${context.occasion === o.id ? "on" : ""}`}
              onClick={() => setContext({ occasion: o.id })}
            >
              {o.emoji} {o.label}
            </button>
          ))}
        </div>
        <div className="mood-row" role="radiogroup" aria-label="분위기">
          {MOODS.map((m) => (
            <button
              key={m.id}
              role="radio"
              aria-checked={context.mood === m.id}
              className={`mood ${context.mood === m.id ? "on" : ""}`}
              onClick={() => setContext({ mood: m.id })}
            >
              <span className="swatch">
                {m.swatch.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
              {m.label}
            </button>
          ))}
        </div>
        <div className="inline-fields">
          <label>
            <span>받는 사람</span>
            <input
              value={context.recipient ?? ""}
              maxLength={20}
              placeholder="예: 엄마, 친구"
              onChange={(e) => setContext({ recipient: e.target.value })}
            />
          </label>
          <label>
            <span>예산</span>
            <select
              value={context.budget ?? ""}
              onChange={(e) => setContext({ budget: e.target.value ? Number(e.target.value) : undefined })}
            >
              {BUDGETS.map((b) => (
                <option key={b ?? "none"} value={b ?? ""}>
                  {b ? `${b / 10000}만원` : "미정"}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <CoachPanel
        result={coach}
        loading={loading}
        aiAvailable={aiAvailable}
        onAdd={(id, qty) => addMany([{ flowerId: id, qty }])}
        onAddAll={() => addMany(coach.suggestions)}
        onRefresh={() => setNonce((n) => n + 1)}
      />

      </aside>

      <div className="pick-main">
      <div className="chip-row filters">
        {FILTERS.map((f) => (
          <button key={f.id} className={`chip small ${filter === f.id ? "dark" : ""}`} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="flower-grid">
        {list.map((f) => {
          const qty = selection[f.id] ?? 0;
          const warn = f.avoidFor?.[context.occasion];
          return (
            <article key={f.id} className={`flower-card ${qty ? "picked" : ""}`} onClick={() => setDetail(f)}>
              <div className="flower-visual" style={{ background: `${f.hex}22` }}>
                <FlowerIcon flower={f} size={64} />
                <span className="role-tag">{ROLE_LABEL[f.role]}</span>
                {warn && <span className="warn-tag" title={warn}>주의</span>}
              </div>
              <div className="flower-info">
                <strong>{f.name}</strong>
                <span className="meaning">“{f.meaning}”</span>
                <span className="price">{won(f.price)}</span>
              </div>
              {qty > 0 ? (
                <Stepper value={qty} onChange={(v) => setQty(f.id, v)} />
              ) : (
                <button
                  className="add-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQty(f.id, f.role === "main" ? 3 : 1);
                  }}
                >
                  + 담기
                </button>
              )}
            </article>
          );
        })}
      </div>

      </div>
      </div>

      <div className="bottom-bar">
        <div className="bottom-info">
          <strong>{summary.totalStems}송이</strong>
          <span className="muted small">예상 {won(summary.totalPrice)}{context.budget ? ` / 예산 ${won(context.budget)}` : ""}</span>
        </div>
        <button className="btn primary" disabled={summary.totalStems === 0} onClick={() => nav("/preview")}>
          3D로 미리보기
        </button>
      </div>

      <Sheet open={!!detail} onClose={() => setDetail(null)}>
        {detail && (
          <div className="detail">
            <div className="detail-head">
              <div className="flower-visual lg" style={{ background: `${detail.hex}22` }}>
                <FlowerIcon flower={detail} size={88} />
              </div>
              <div>
                <span className="role-tag inline">{ROLE_LABEL[detail.role]}</span>
                <h3>{detail.name}</h3>
                <p className="meaning lg">꽃말 “{detail.meaning}”</p>
              </div>
            </div>
            <p>{detail.description}</p>
            {detail.avoidFor?.[context.occasion] && <p className="warn-box">⚠️ {detail.avoidFor[context.occasion]}</p>}
            <dl className="detail-list">
              <dt>가격</dt>
              <dd>1송이 약 {won(detail.price)}</dd>
              <dt>색</dt>
              <dd>
                <i className="dot" style={{ background: detail.hex }} /> {detail.colorName}
              </dd>
              <dt>시즌</dt>
              <dd>
                {detail.season}
                {detail.season !== "연중" && ` · 없으면 ${alternativesFor(detail, 2, context.occasion).map((a) => a.name).join(", ")}`}
              </dd>
              <dt>관리</dt>
              <dd>{detail.care}</dd>
            </dl>
            <div className="detail-actions">
              <Stepper value={selection[detail.id] ?? 0} onChange={(v) => setQty(detail.id, v)} />
              <button className="btn primary" onClick={() => setDetail(null)}>
                확인
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </main>
  );
}
