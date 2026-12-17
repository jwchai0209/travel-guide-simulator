import { t } from '../strings'
import { budgetState, staminaState } from './hudState'
import type { HudState } from './hudState'

interface Props {
  // 표시용 날짜 문구이다. 비우면 날짜 칸을 비워 둔다.
  dayLabel: string
  budget: number
  stamina: number
  budgetLimit?: number
}

const STATE_KEY: Record<HudState, string> = { normal: 'ui.hud.state_normal', low: 'ui.hud.state_low', danger: 'ui.hud.state_danger' }

// CMP-HUD-01. 날짜와 예산과 체력을 화면 위 같은 자리에 둔다. 상태는 색과 글자로 함께 구분한다.
export default function Hud({ dayLabel, budget, stamina, budgetLimit }: Props) {
  const bs = budgetState(budget, budgetLimit)
  const ss = staminaState(stamina)
  return (
    <header className="hud" aria-label={t('ui.hud.label')}>
      <div className="hud-cell hud-day"><span className="hud-key">{t('ui.hud.day')}</span><span className="hud-val">{dayLabel}</span></div>
      <div className="hud-cell" data-state={bs}><span className="hud-key">{t('ui.hud.budget')}</span><span className="hud-val">{Math.round(budget / 1000).toLocaleString('ko-KR')}k</span><span className="hud-flag">{bs === 'normal' ? '' : t(STATE_KEY[bs])}</span></div>
      <div className="hud-cell" data-state={ss}><span className="hud-key">{t('ui.hud.stamina')}</span><span className="hud-val">{Math.max(0, Math.round(stamina))}</span><span className="hud-flag">{ss === 'normal' ? '' : t(STATE_KEY[ss])}</span></div>
    </header>
  )
}
