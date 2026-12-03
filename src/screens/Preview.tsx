import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useProgress } from "@react-three/drei";
import { WRAPS } from "../../shared/catalog";
import { SIZE_LABEL, summarize, won } from "../../shared/bouquet";
import { Bouquet3D, type Bouquet3DHandle } from "../components/Bouquet3D";
import { FlowerIcon } from "../components/FlowerIcon";
import { TopBar } from "../components/ui";
import { useStore } from "../store";
import { ARRANGEMENT_MODELS } from "../lib/model";

/** SC-03 3D 꽃다발 미리보기 */
export default function Preview() {
  const nav = useNavigate();
  const { draft, setWrap, setMessage, setSnapshot, saveDraft } = useStore();
  const viewer = useRef<Bouquet3DHandle>(null);
  const [spin, setSpin] = useState(true);
  const [modelId, setModelId] = useState(ARRANGEMENT_MODELS[0].id);
  const [modelFailed, setModelFailed] = useState(false);
  const { active: loading, progress } = useProgress();
  const model = ARRANGEMENT_MODELS.find((m) => m.id === modelId) ?? ARRANGEMENT_MODELS[0];
  const summary = useMemo(() => (draft ? summarize(draft.selection, draft.wrapId) : null), [draft]);

  useEffect(() => {
    if (!draft || summary?.totalStems === 0) nav("/pick", { replace: true });
  }, [draft, summary, nav]);
  if (!draft || !summary || summary.totalStems === 0) return null;

  const makeCard = () => {
    const snap = viewer.current?.capture(720);
    if (snap) setSnapshot(snap);
    const id = saveDraft();
    nav(`/card/${id}`);
  };

  return (
    <main className="screen preview">
      <TopBar
        title="3D 꽃다발 미리보기"
        step="2 / 3"
        back="/pick"
        right={
          <button className="icon-btn" aria-label={spin ? "회전 멈추기" : "자동 회전"} onClick={() => setSpin((v) => !v)}>
            {spin ? "⏸" : "⟳"}
          </button>
        }
      />

      <div className="preview-layout">
      <div className="viewer-wrap">
        <Bouquet3D
          ref={viewer}
          className="viewer"
          selection={draft.selection}
          wrapId={draft.wrapId}
          modelUrl={modelFailed ? null : model.url}
          onModelError={() => setModelFailed(true)}
          autoRotate={spin}
        />
        {!modelFailed && (
          <div className="view-toggle" role="radiogroup" aria-label="디자인">
            {ARRANGEMENT_MODELS.map((m) => (
              <button key={m.id} role="radio" aria-checked={m.id === modelId} className={m.id === modelId ? "on" : ""} onClick={() => setModelId(m.id)}>
                {m.name}
              </button>
            ))}
          </div>
        )}
        {loading && <span className="viewer-loading">3D 모델 불러오는 중… {Math.round(progress)}%</span>}
        <span className="viewer-hint">손가락으로 돌려보고, 두 손가락으로 확대해 보세요</span>
        <span className="viewer-size">{summary.size} · {SIZE_LABEL[summary.size]}</span>
      </div>

      <div className="preview-side">
      <section className="panel">
        <h2 className="section-title">담은 꽃</h2>
        <div className="mini-lines">
          {summary.lines.map((l) => (
            <span key={l.flower.id} className="mini-line">
              <FlowerIcon flower={l.flower} size={22} /> {l.flower.name} ×{l.qty}
            </span>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">포장지</h2>
        <div className="wrap-row" role="radiogroup" aria-label="포장지">
          {WRAPS.map((w) => (
            <button
              key={w.id}
              role="radio"
              aria-checked={draft.wrapId === w.id}
              className={`wrap ${draft.wrapId === w.id ? "on" : ""}`}
              onClick={() => setWrap(w.id)}
            >
              <span className="wrap-swatch" style={{ background: w.hex }}>
                <i style={{ background: w.ribbon }} />
              </span>
              <span className="small">{w.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title">함께 전할 메시지 <span className="muted small">(선택)</span></h2>
        <textarea
          className="message-input"
          rows={2}
          maxLength={80}
          placeholder="예: 늘 고마워요. 생일 축하해!"
          value={draft.message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </section>


      <div className="bottom-bar">
        <div className="bottom-info">
          <strong>{won(summary.totalPrice)}</strong>
          <span className="muted small">포장 포함 · {summary.totalStems}송이</span>
        </div>
        <div className="bottom-actions">
          <button className="btn outline" onClick={() => nav("/pick")}>
            꽃 수정
          </button>
          <button className="btn primary" onClick={makeCard}>
            구성표 만들기
          </button>
        </div>
      </div>
      </div>
      </div>

    </main>
  );
}
