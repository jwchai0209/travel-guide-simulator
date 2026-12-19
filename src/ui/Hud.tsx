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
  // 손님의 전체 체력이다. 체력 아래 행에 보인다.
  staminaMax: number
}

const STATE_KEY: Record<HudState, string> = { normal: 'ui.hud.state_normal', low: 'ui.hud.state_low', danger: 'ui.hud.state_danger' }

// CMP-HUD-01. 날짜와 예산과 체력을 화면 위 같은 자리에 둔다. 상태는 색과 글자로 함께 구분한다.
// 값 아래 행에는 전체 값을 작게 보여 준다. 예산은 만원 단위이다.
export default function Hud({ dayLabel, totalDays, budget, stamina, budgetLimit, staminaMax }: Props) {
  const bs = budgetState(budget, budgetLimit)
  const ss = staminaState(stamina)
  // 큰 숫자는 쓴 예산이다. 단계 판정은 남은 예산 기준을 그대로 쓴다.
  const used = budgetLimit === undefined ? budget : budgetLimit - budget
  return (
    <header className="hud" aria-label={t('ui.hud.label')}>
      <div className="hud-cell hud-day"><span className="hud-key">{t('ui.hud.day')}</span><span className="hud-val">{dayLabel}</span><span className="hud-sub">{t('ui.hud.day_total', { total: totalDays })}</span></div>
      <div className="hud-cell" data-state={bs}>
        <span className="hud-key">{t('ui.hud.budget')}</span><span className="hud-val">{t('ui.hud.budget_value', { value: formatMan(used) })}</span>
        <span className="hud-sub">{budgetLimit !== undefined ? t('ui.hud.budget_total', { value: formatMan(budgetLimit) }) : ''}<b className="hud-flag">{bs === 'normal' ? '' : t(STATE_KEY[bs])}</b></span>
      </div>
      <div className="hud-cell" data-state={ss}>
        <span className="hud-key">{t('ui.hud.stamina')}</span><span className="hud-val">{Math.max(0, Math.round(stamina))}</span>
        <span className="hud-sub">{t('ui.hud.stamina_total', { value: Math.round(staminaMax) })}<b className="hud-flag">{ss === 'normal' ? '' : t(STATE_KEY[ss])}</b></span>
      </div>
    </header>
  )
}
