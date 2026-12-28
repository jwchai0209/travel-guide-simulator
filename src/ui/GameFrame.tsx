import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { t } from '../strings'
import { FrameSlotsContext } from './frameSlotsContext'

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
// 상단바와 하단독의 실제 높이를 재서 문서 뿌리의 CSS 변수로 내려 준다. 미니게임 무대가 이 사이를 꽉 채우는 데 쓴다.
export default function GameFrame({ children }: { children: ReactNode }) {
  // 칸 요소를 모아 화면이 칸 안에 내용을 넣게 한다. 콜백 참조는 칸마다 한 번만 만든다.
  const [slots, setSlots] = useState<Record<string, HTMLElement | null>>({})
  const slotRef = useMemo(() => Object.fromEntries([...TOP_SLOTS, ...DOCK_SLOTS].map((s) => [s.id, (el: HTMLElement | null) => setSlots((cur) => (cur[s.id] === el ? cur : { ...cur, [s.id]: el }))])), [])
  const top = useRef<HTMLElement>(null)
  const dock = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = document.documentElement
    const measure = () => {
      root.style.setProperty('--frame-top-actual', `${top.current?.getBoundingClientRect().height ?? 0}px`)
      root.style.setProperty('--frame-dock-actual', `${dock.current?.getBoundingClientRect().height ?? 0}px`)
    }
    measure()
    root.classList.add('has-frame')
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (ro) for (const el of [top.current, dock.current]) if (el) ro.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      root.classList.remove('has-frame')
      root.style.removeProperty('--frame-top-actual')
      root.style.removeProperty('--frame-dock-actual')
    }
  }, [])
  return (
    <div className="game-frame">
      <header ref={top} className="frame-top" aria-label={t('ui.frame.top_label')}>
        {TOP_SLOTS.map((s) => <div key={s.id} ref={slotRef[s.id]} className="frame-slot" data-slot={s.id}><span className="frame-slot-name">{t(s.label)}</span></div>)}
      </header>
      <FrameSlotsContext.Provider value={slots}><div className="frame-body">{children}</div></FrameSlotsContext.Provider>
      <nav ref={dock} className="frame-dock" aria-label={t('ui.frame.dock_label')}>
        {DOCK_SLOTS.map((s) => <div key={s.id} ref={slotRef[s.id]} className="frame-slot" data-slot={s.id}><span className="frame-slot-name">{t(s.label)}</span></div>)}
      </nav>
    </div>
  )
}
