import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  // 완료 상태이다. 도장이 찍힌 모양으로 보인다.
  done?: boolean
}

// CMP-CTA-01. 화면 아래에 하나만 두는 주요 행동 버튼이다.
export default function Cta({ children, onClick, disabled, done }: Props) {
  return (
    <div className="cta-bar">
      <button type="button" className="cta-main" data-done={done ? 'true' : 'false'} disabled={disabled} onClick={onClick}>{children}</button>
    </div>
  )
}
