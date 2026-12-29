import { useCallback, useRef, useState } from 'react'
import { useOutsideClose } from './useOutsideClose'
import { t } from '../strings'
import { budgetState, formatMan, staminaState } from './hudState'
import type { HudState } from './hudState'

interface Props {
  // 표시용 날짜 문구이다. 비우면 날짜 칸을 비워 둔다.
  dayLabel: string
  // 날짜 아래 행에 보이는 전체 일정 일수이다.
  totalDays: number
  budget: number
  stamina: number
  budgetLimit?: number
  // 손님의 전체 체력이다.
  staminaMax: number
  // 예산 칩 위에 잠깐 떠오르는 변화 글자이다(예 -3000원). key 가 바뀔 때마다 새로 뜬다.
  budgetFloat?: { key: string; text: string } | null
}

const STATE_KEY: Record<HudState, string> = { normal: 'ui.hud.state_normal', low: 'ui.hud.state_low', danger: 'ui.hud.state_danger' }
type ChipId = 'day' | 'budget' | 'stamina'
const ICON: Record<ChipId, string> = { day: '📅', budget: '💰', stamina: '⚡' }

// CMP-HUD-01. 날짜와 예산과 체력을 화면 위 한 줄 아이콘 칩으로 둔다. 칩을 누르면 전체 값과 상태가 말풍선으로 열린다.
// 상태는 칩 색과 표시와 글자로 함께 구분한다. 예산은 만원 단위이다.
export default function Hud({ dayLabel, totalDays, budget, stamina, budgetLimit, staminaMax, budgetFloat }: Props) {
  const [open, setOpen] = useState<ChipId | null>(null)
  const ref = useRef<HTMLElement>(null)
  const close = useCallback(() => setOpen(null), [])
  useOutsideClose(ref, open !== null, close)
  const bs = budgetState(budget, budgetLimit)
  const ss = staminaState(stamina)
  // 큰 숫자는 쓴 예산이다. 단계 판정은 남은 예산 기준을 그대로 쓴다.
  const used = budgetLimit === undefined ? budget : budgetLimit - budget
  const sta = Math.max(0, Math.round(stamina))
  const mark = (s: HudState) => (s === 'normal' ? '' : s === 'low' ? '!' : '‼')
  const chips: { id: ChipId; state: HudState; value: string; detail: string }[] = [
    { id: 'day', state: 'normal', value: dayLabel, detail: t('ui.hud.day_total', { total: totalDays }) },
    { id: 'budget', state: bs, value: `${formatMan(used)}${budgetLimit !== undefined ? `/${formatMan(budgetLimit)}` : ''}${t('ui.hud.man')}`, detail: `${t('ui.hud.budget_value', { value: formatMan(used) })}${budgetLimit !== undefined ? `. ${t('ui.hud.budget_total', { value: formatMan(budgetLimit) })}` : ''}` },
    { id: 'stamina', state: ss, value: String(sta), detail: `${t('ui.hud.stamina_total', { value: Math.round(staminaMax) })}` },
  ]
  const name = { day: t('ui.hud.day'), budget: t('ui.hud.budget'), stamina: t('ui.hud.stamina') }
  const cur = chips.find((c) => c.id === open)
  return (
    <header className="hud" ref={ref} aria-label={t('ui.hud.label')}>
      {chips.map((c) => (
        <button key={c.id} type="button" className="hud-chip" data-state={c.state} data-chip={c.id} aria-expanded={open === c.id} aria-label={`${name[c.id]} ${c.value}. ${c.detail}${c.state === 'normal' ? '' : `. ${t(STATE_KEY[c.state])}`}`} onClick={() => setOpen(open === c.id ? null : c.id)}>
          <span className="hud-icon" aria-hidden="true">{ICON[c.id]}</span>
          <span className="hud-val">{c.value}</span>
          {mark(c.state) && <b className="hud-flag" aria-hidden="true">{mark(c.state)}</b>}
          {c.id === 'budget' && budgetFloat && <b key={budgetFloat.key} className="hud-float" aria-hidden="true">{budgetFloat.text}</b>}
        </button>
      ))}
      {cur && (
        <div className="hud-pop" role="status" data-state={cur.state}>
          <strong>{name[cur.id]}</strong> {cur.detail}{cur.state === 'normal' ? '' : ` ${t(STATE_KEY[cur.state])}`}
        </div>
      )}
    </header>
  )
}
