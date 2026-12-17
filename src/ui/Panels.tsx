import type { ReactNode } from 'react'

interface PanelProps { title?: string; stamp?: string; children: ReactNode }

// 의뢰서 패널. 종이 위에 도장이 찍힌 모양이다.
export function RequestPanel({ title, stamp, children }: PanelProps) {
  return (
    <section className="paper request-panel">
      {stamp && <span className="stamp" aria-hidden="true">{stamp}</span>}
      {title && <h2 className="paper-title">{title}</h2>}
      {children}
    </section>
  )
}

// 티켓 카드. 왼쪽 절취선이 있는 종이 조각이다.
export function TicketPanel({ title, children }: PanelProps) {
  return (
    <section className="paper ticket-panel">
      {title && <h2 className="paper-title">{title}</h2>}
      {children}
    </section>
  )
}

// 영수증 패널. 점선 구분선과 줄 단위 금액을 쓴다.
export function ReceiptPanel({ title, children }: PanelProps) {
  return (
    <section className="paper receipt-panel">
      {title && <h2 className="paper-title">{title}</h2>}
      {children}
    </section>
  )
}

export function ReceiptLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <p className={`receipt-line ${strong ? 'strong' : ''}`}><span>{label}</span><span className="receipt-dots" aria-hidden="true" /><span className="receipt-val">{value}</span></p>
  )
}
