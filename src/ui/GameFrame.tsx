import type { ReactNode } from 'react'
import { t } from '../strings'

// 상단바와 하단독의 칸이다. 내용과 버튼은 비워 둔다. 사용자가 칸마다 채운다.
// 칸 이름은 data-slot 값이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const TOP_SLOTS = [
  { id: 'top-1', label: 'ui.frame.slot_top_1' },
  { id: 'top-2', label: 'ui.frame.slot_top_2' },
  { id: 'top-3', label: 'ui.frame.slot_top_3' },
] as const
const DOCK_SLOTS = [
  { id: 'dock-1', label: 'ui.frame.slot_dock_1' },
  { id: 'dock-2', label: 'ui.frame.slot_dock_2' },
  { id: 'dock-3', label: 'ui.frame.slot_dock_3' },
  { id: 'dock-4', label: 'ui.frame.slot_dock_4' },
  { id: 'dock-5', label: 'ui.frame.slot_dock_5' },
] as const

// CMP-FRAME-01. 첫 화면과 정산을 뺀 화면이 함께 쓰는 틀이다. 화면이 바뀌어도 상단바와 하단독은 그대로 있고 가운데만 바뀐다.
export default function GameFrame({ children }: { children: ReactNode }) {
  return (
    <div className="game-frame">
      <header className="frame-top" aria-label={t('ui.frame.top_label')}>
        {TOP_SLOTS.map((s) => <div key={s.id} className="frame-slot" data-slot={s.id}><span className="frame-slot-name">{t(s.label)}</span></div>)}
      </header>
      <div className="frame-body">{children}</div>
      <nav className="frame-dock" aria-label={t('ui.frame.dock_label')}>
        {DOCK_SLOTS.map((s) => <div key={s.id} className="frame-slot" data-slot={s.id}><span className="frame-slot-name">{t(s.label)}</span></div>)}
      </nav>
    </div>
  )
}
