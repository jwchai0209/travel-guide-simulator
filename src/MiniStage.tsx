import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  title: string
  // 체력 때문에 점수가 줄어드는 안내이다. 없으면 보이지 않는다.
  note?: string
  children: ReactNode
}

// 미니게임 무대이다. 화면 전체를 덮고 스크롤이 없다. 안쪽 놀이는 이 상자 크기에 맞춰 그려야 한다.
// 가이드 대화상자는 변환이 걸려 있어 고정 배치가 그 안에 갇히므로 문서 맨 위로 꺼내 그린다.
export default function MiniStage({ title, note, children }: Props) {
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('mini-lock')
    return () => root.classList.remove('mini-lock')
  }, [])
  return createPortal(
    <div className="mini-stage" role="dialog" aria-modal="true" aria-label={title}>
      <header className="mini-head">
        <h2>{title}</h2>
        {note && <p className="mini-penalty">{note}</p>}
      </header>
      <div className="mini-body">{children}</div>
    </div>,
    document.body,
  )
}
