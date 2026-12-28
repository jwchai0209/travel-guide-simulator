import { STEP_ART, dialogueArt } from '../data/dialogueArt'
import { t } from '../strings'
import { FLOW_STEPS, FLOW_STEP_KEY } from './flowSteps'
import type { FlowStep } from './flowSteps'


// 지금 어느 단계인지 위에 보이는 표시줄이다. 지난 단계와 지금 단계와 앞 단계를 색과 표시로 함께 구분한다.
// pickable 에 든 단계는 누르면 onPick 으로 알린다. 지난 단계로 돌아가거나 앞 단계로 가는 데 쓴다.
export default function StepBar({ current, pickable = [], onPick }: { current: FlowStep; pickable?: FlowStep[]; onPick?: (s: FlowStep) => void }) {
  const at = FLOW_STEPS.indexOf(current)
  return (
    <ol className="step-bar" aria-label={t('ui.flow.steps_label')}>
      {FLOW_STEPS.map((s, i) => (
        <li key={s} className={`${i < at ? 'done' : i === at ? 'now' : 'next'} ${onPick && pickable.includes(s) ? 'pickable' : ''}`} aria-current={i === at ? 'step' : undefined} title={t(FLOW_STEP_KEY[s])} onClick={onPick && pickable.includes(s) ? () => onPick(s) : undefined}>
          <span className="step-dot" aria-hidden="true">{dialogueArt(STEP_ART[s]) ? <img src={dialogueArt(STEP_ART[s])} alt="" draggable={false} /> : i < at ? '✓' : i + 1}{i < at && <b className="step-check">✓</b>}</span>
          <span className="step-name">{t(FLOW_STEP_KEY[s])}</span>
        </li>
      ))}
    </ol>
  )
}
