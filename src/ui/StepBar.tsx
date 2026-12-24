import { STEP_ART, dialogueArt } from '../data/dialogueArt'
import { t } from '../strings'
import { FLOW_STEPS } from './flowSteps'
import type { FlowStep } from './flowSteps'

const KEY = {
  guest: 'ui.flow.step.guest',
  talk: 'ui.flow.step.talk',
  prefs: 'ui.flow.step.prefs',
  ticket: 'ui.flow.step.ticket',
  stay: 'ui.flow.step.stay',
  places: 'ui.flow.step.places',
  confirm: 'ui.flow.step.confirm',
} as const

// 지금 어느 단계인지 위에 보이는 표시줄이다. 지난 단계와 지금 단계와 앞 단계를 색과 표시로 함께 구분한다.
export default function StepBar({ current }: { current: FlowStep }) {
  const at = FLOW_STEPS.indexOf(current)
  return (
    <ol className="step-bar" aria-label={t('ui.flow.steps_label')}>
      {FLOW_STEPS.map((s, i) => (
        <li key={s} className={i < at ? 'done' : i === at ? 'now' : 'next'} aria-current={i === at ? 'step' : undefined} title={t(KEY[s])}>
          <span className="step-dot" aria-hidden="true">{dialogueArt(STEP_ART[s]) ? <img src={dialogueArt(STEP_ART[s])} alt="" draggable={false} /> : i < at ? '✓' : i + 1}{i < at && <b className="step-check">✓</b>}</span>
          <span className="step-name">{t(KEY[s])}</span>
        </li>
      ))}
    </ol>
  )
}
