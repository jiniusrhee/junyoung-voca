import { useState } from 'react';

/**
 * 화면 가운데에 뜨는 고르기 창 (실제 앱 2026-12-07 '핸즈프리 모드 옵션'의 두 창을 플립에서 잼 — 치수는 styles/radiodlg.css):
 * 제목 · 설명이 달린 동그라미 칸 여럿 · [취소] [결정]. 칸을 눌러 고른 뒤 '결정'을 눌러야 적용된다.
 * 바깥(.modal-dim)을 누르거나 폰의 뒤로 가기를 누르면 취소로 닫힌다 (lib/nativeBack.ts 가 .modal-dim 을 누른다).
 */
export default function RadioDialog<T extends string>({
  title,
  value,
  options,
  onCancel,
  onConfirm,
}: {
  title: string;
  value: T;
  /** tag: 이름 옆의 작은 초록 꼬리표 (예: '권장') */
  options: { value: T; label: string; desc: string; tag?: string }[];
  onCancel: () => void;
  onConfirm: (v: T) => void;
}) {
  const [draft, setDraft] = useState<T>(value);
  return (
    <div className="modal-dim rdlg-dim" onClick={onCancel}>
      <div className="rdlg" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <p className="rdlg-title">{title}</p>
        {options.map((o) => (
          <button key={o.value} className={`rdlg-opt${o.value === draft ? ' sel' : ''}`} role="radio" aria-checked={o.value === draft} onClick={() => setDraft(o.value)}>
            <i className="rdlg-dot" />
            <b>
              {o.label}
              {o.tag && <em className="rdlg-tag">{o.tag}</em>}
            </b>
            <span>{o.desc}</span>
          </button>
        ))}
        <div className="rdlg-actions">
          <button className="rdlg-btn" onClick={onCancel}>
            취소
          </button>
          <button className="rdlg-btn ok" onClick={() => onConfirm(draft)}>
            결정
          </button>
        </div>
      </div>
    </div>
  );
}
