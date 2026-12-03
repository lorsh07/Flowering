import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

export function TopBar({ title, step, back, right }: { title: string; step?: string; back?: string | (() => void); right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="topbar">
      {back ? (
        <button className="icon-btn" aria-label="뒤로" onClick={() => (typeof back === "string" ? nav(back) : back())}>
          ‹
        </button>
      ) : (
        <span className="icon-btn ghost" />
      )}
      <div className="topbar-title">
        {step && <span className="step">{step}</span>}
        <strong>{title}</strong>
      </div>
      <div className="topbar-right">{right ?? <span className="icon-btn ghost" />}</div>
    </header>
  );
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="stepper" onClick={(e) => e.stopPropagation()}>
      <button aria-label="빼기" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M2 7h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      <span>{value}</span>
      <button aria-label="더하기" onClick={() => onChange(value + 1)}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <path d="M2 7h10M7 2v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="sheet-handle" />
        {children}
      </div>
    </div>
  );
}
