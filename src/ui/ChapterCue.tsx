import { useEffect, useState } from 'react'
import { STEP_ART, dialogueArt } from '../data/dialogueArt'
import { t } from '../strings'
import { FLOW_STEP_KEY } from './flowSteps'
import type { FlowStep } from './flowSteps'

// 단계가 바뀔 때 잠깐 보이는 임시 연출이다. 단계 그림과 이름이 도장처럼 찍히고 사라진다. 누르는 것은 막지 않는다.
// 부르는 쪽이 key={step} 을 주면 단계가 바뀔 때마다 새로 나타난다.
// 단계가 아닌 곳(사무실 진입과 날짜 넘김)은 label 로 글자만 찍는다.
// solid 이면 뒤 화면을 가리는 짙은 바탕이다. 날짜 넘김처럼 뒤 장면이 움직이면 어색한 곳에 쓴다.
export default function ChapterCue({ step, label, solid = false }: { step?: FlowStep; label?: string; solid?: boolean }) {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    const id = window.setTimeout(() => setShown(false), 1400)
    return () => window.clearTimeout(id)
  }, [])
  if (!shown) return null
  const art = step ? dialogueArt(STEP_ART[step]) : undefined
  return (
    <div className={`chapter-cue ${solid ? 'solid' : ''}`} role="status" aria-live="polite">
      <div className="chapter-card">
        {art && <img src={art} alt="" draggable={false} />}
        <strong>{label ?? (step ? t(FLOW_STEP_KEY[step]) : '')}</strong>
      </div>
    </div>
  )
}
