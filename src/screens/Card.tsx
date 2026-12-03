import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ROLE_LABEL, WRAP_MAP, moodLabel, occasionLabel } from "../../shared/catalog";
import { alternativesFor, summarize, won } from "../../shared/bouquet";
import { FlowerIcon } from "../components/FlowerIcon";
import { TopBar } from "../components/ui";
import { cardText, renderCardImage } from "../lib/cardImage";
import { useStore } from "../store";

/** SC-04 구성표 카드 */
export function CardScreen() {
  const { id } = useParams();
  const nav = useNavigate();
  const { saved, editSaved, removeSaved, renameSaved, startDraft, addMany } = useStore();
  const b = saved.find((x) => x.id === id);
  const [florist, setFlorist] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const s = useMemo(() => (b ? summarize(b.selection, b.wrapId) : null), [b]);

  if (!b || !s) {
    return (
      <main className="screen">
        <TopBar title="구성표 카드" back="/" />
        <div className="empty">
          <span>🥀</span>
          <p>꽃다발을 찾을 수 없어요.</p>
          <button className="btn primary" onClick={() => nav("/")}>홈으로</button>
        </div>
      </main>
    );
  }

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const saveImage = async () => {
    const blob = await renderCardImage(b);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${b.name}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    flash("구성표 이미지를 저장했어요");
  };

  const share = async () => {
    const text = cardText(b);
    try {
      const blob = await renderCardImage(b);
      const file = new File([blob], `${b.name}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: b.name, text, files: [file] });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: b.name, text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    await navigator.clipboard?.writeText(text);
    flash("구성표 내용을 복사했어요");
  };

  const edit = () => {
    editSaved(b.id);
    nav("/pick");
  };

  const remake = () => {
    // 빠른 재방문 플로우: 같은 구성으로 새 꽃다발 시작
    startDraft(b.context);
    addMany(Object.entries(b.selection).map(([flowerId, qty]) => ({ flowerId, qty })));
    nav("/preview");
  };

  const seasonal = s.lines.filter((l) => l.flower.season !== "연중");
  const meanings = s.lines.filter((l) => l.flower.role !== "green");

  return (
    <main className="screen card-screen">
      <TopBar
        title="구성표 카드"
        step="3 / 3"
        back="/"
        right={
          <button
            className="icon-btn"
            aria-label="삭제"
            onClick={() => {
              if (confirm("이 꽃다발을 삭제할까요?")) {
                removeSaved(b.id);
                nav("/");
              }
            }}
          >
            🗑
          </button>
        }
      />

      <div className="card-layout">
      <article className="order-card">
        <div className="order-photo">{b.snapshot ? <img src={b.snapshot} alt={`${b.name} 3D 미리보기`} /> : <span>💐</span>}</div>
        <div className="order-body">
          <span className="eyebrow">
            {occasionLabel(b.context.occasion)} · {moodLabel(b.context.mood)}
            {b.context.recipient ? ` · ${b.context.recipient}님께` : ""}
          </span>
          <input className="order-name" value={b.name} maxLength={24} onChange={(e) => renameSaved(b.id, e.target.value)} aria-label="꽃다발 이름" />

          <table className="order-table">
            <thead>
              <tr>
                <th>꽃</th>
                <th>구분</th>
                <th className="num">수량</th>
                <th className="num">금액</th>
              </tr>
            </thead>
            <tbody>
              {s.lines.map((l) => (
                <tr key={l.flower.id}>
                  <td>
                    <span className="cell-flower">
                      <i className="dot" style={{ background: l.flower.hex }} />
                      {l.flower.name}
                    </span>
                  </td>
                  <td className="muted">{ROLE_LABEL[l.flower.role]}</td>
                  <td className="num strong">{l.qty}</td>
                  <td className="num">{won(l.subtotal)}</td>
                </tr>
              ))}
              <tr>
                <td>포장 · {WRAP_MAP[b.wrapId]?.name}</td>
                <td className="muted">포장</td>
                <td className="num">1</td>
                <td className="num">{won(s.wrapPrice)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>총 {s.totalStems}송이</td>
                <td colSpan={2} className="num total">
                  {won(s.totalPrice)}
                </td>
              </tr>
            </tfoot>
          </table>
          <p className="small muted">* 가격은 평균 시세 기준 예상 금액이에요. 꽃집·시기에 따라 달라질 수 있어요.</p>

          {b.message && <p className="message-card">💌 {b.message}</p>}

          <div className="meanings">
            <h3>이 꽃다발에 담긴 꽃말</h3>
            <ul>
              {meanings.map((l) => (
                <li key={l.flower.id}>
                  <FlowerIcon flower={l.flower} size={24} />
                  <b>{l.flower.name}</b> “{l.flower.meaning}”
                </li>
              ))}
            </ul>
          </div>

          {seasonal.length > 0 && (
            <div className="alt-box">
              <h3>꽃집에 없다면 이렇게 바꿔 주세요</h3>
              <ul>
                {seasonal.map((l) => (
                  <li key={l.flower.id}>
                    {l.flower.name} <span className="muted">({l.flower.season})</span> → {alternativesFor(l.flower, 2, b.context.occasion).map((a) => a.name).join(" 또는 ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </article>

      <div className="card-actions">
        <div className="row">
          <button className="btn outline" onClick={saveImage}>
            이미지 저장
          </button>
          <button className="btn outline" onClick={share}>
            공유하기
          </button>
        </div>
        <button className="btn green block" onClick={() => setFlorist(true)}>
          꽃집에 보여주기
        </button>
        <div className="row">
          <button className="btn ghost" onClick={edit}>
            수정하기
          </button>
          <button className="btn ghost" onClick={remake}>
            같은 구성으로 새로
          </button>
        </div>
      </div>

      </div>

      {florist && (
        <div className="florist" onClick={() => setFlorist(false)} role="dialog" aria-label="꽃집용 주문서">
          <div className="florist-inner">
            <p className="florist-eyebrow">사장님, 이렇게 만들어 주세요 🙏</p>
            <h2>{occasionLabel(b.context.occasion)} 꽃다발</h2>
            <ul className="florist-lines">
              {s.lines.map((l) => (
                <li key={l.flower.id}>
                  <span>
                    <i className="dot lg" style={{ background: l.flower.hex }} />
                    {l.flower.name}
                  </span>
                  <b>{l.qty}송이</b>
                </li>
              ))}
            </ul>
            <div className="florist-meta">
              <span>포장지</span>
              <b>{WRAP_MAP[b.wrapId]?.name}</b>
              <span>예산</span>
              <b>{b.context.budget ? `${won(b.context.budget)} 이내` : `약 ${won(s.totalPrice)}`}</b>
              {b.message && (
                <>
                  <span>메시지 카드</span>
                  <b>“{b.message}”</b>
                </>
              )}
            </div>
            {b.snapshot && <img className="florist-photo" src={b.snapshot} alt="" />}
            <p className="small muted">화면을 탭하면 닫혀요</p>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
