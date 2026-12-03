import { useNavigate } from "react-router-dom";
import { OCCASIONS, occasionLabel, type OccasionId } from "../../shared/catalog";
import { summarize, won } from "../../shared/bouquet";
import { useStore } from "../store";

const STEPS = [
  { n: 1, title: "꽃 담기", desc: "상황만 고르면 시작" },
  { n: 2, title: "AI 코칭", desc: "꽃말·조화를 대신 체크" },
  { n: 3, title: "3D 미리보기", desc: "돌려보며 포장지 고르기" },
  { n: 4, title: "구성표 카드", desc: "꽃집에 그대로 보여주기" },
];

/** SC-01 홈 — 시작 + 내 꽃다발 */
export function Home() {
  const nav = useNavigate();
  const { draft, saved, startDraft } = useStore();
  const hasDraft = draft && !draft.sourceId && Object.keys(draft.selection).length > 0;

  const start = (occasion?: OccasionId) => {
    startDraft(occasion ? { occasion } : undefined);
    nav("/pick");
  };

  return (
    <main className="screen home">
      <header className="home-header">
        <span className="brand">💐 Flowering</span>
        <span className="brand-sub">꽃다발 시뮬레이터</span>
      </header>

      <div className="home-top">
      <section className="hero">
        <p className="eyebrow">꽃을 몰라도,</p>
        <h1>건네는 순간을<br />미리 본다</h1>
        <p className="hero-desc">상황만 고르면 AI가 꽃을 골라주고, 3D로 완성된 모습을 확인한 뒤 꽃집에 보여줄 구성표까지 만들어 드려요.</p>
        <button className="btn primary block" onClick={() => start()}>
          꽃다발 만들기
        </button>
        {hasDraft && (
          <button className="btn ghost block" onClick={() => nav("/pick")}>
            만들던 꽃다발 이어하기 · {summarize(draft.selection).totalStems}송이
          </button>
        )}
      </section>

      <section className="home-occasions">
        <h2 className="section-title">어떤 날인가요?</h2>
        <div className="occasion-grid">
          {OCCASIONS.map((o) => (
            <button key={o.id} className="occasion" onClick={() => start(o.id)}>
              <span className="emoji">{o.emoji}</span>
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      </section>
      </div>

      <section>
        <div className="section-head">
          <h2 className="section-title">내 꽃다발</h2>
          {saved.length > 0 && <span className="muted">{saved.length}개</span>}
        </div>
        {saved.length === 0 ? (
          <div className="empty">
            <span>🌱</span>
            <p>아직 저장한 꽃다발이 없어요.<br />첫 꽃다발을 만들어 보세요!</p>
          </div>
        ) : (
          <div className="saved-grid">
            {saved.map((b) => {
              const s = summarize(b.selection, b.wrapId);
              return (
                <button key={b.id} className="saved-card" onClick={() => nav(`/card/${b.id}`)}>
                  <div className="thumb">{b.snapshot ? <img src={b.snapshot} alt="" /> : <span>💐</span>}</div>
                  <strong>{b.name}</strong>
                  <span className="muted small">
                    {occasionLabel(b.context.occasion)} · {s.totalStems}송이 · {won(s.totalPrice)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="section-title">이렇게 진행돼요</h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span className={`badge ${s.n === 4 ? "green" : ""}`}>{s.n}</span>
              <div>
                <strong>{s.title}</strong>
                <span className="muted small">{s.desc}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
