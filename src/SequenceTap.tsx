import { useEffect, useState } from 'react'
import { SEQ_FLASH_MS, SEQ_GAP_MS, SEQ_LAMPS, SEQ_MAX_LEN, makeSequence, sequenceScore } from './game/memoryGames'
import { t } from './strings'

interface Props {
  lamps: string[]
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

type Phase = 'watch' | 'input' | 'over'

// 순서 따라 하기. 등이 차례로 켜진다. 같은 순서로 탭한다. 길이가 1씩 늘고 틀리면 끝난다.
export default function SequenceTap({ lamps, rule, onDone, onSkip }: Props) {
  const [seq] = useState(() => makeSequence())
  const [len, setLen] = useState(1)
  const [phase, setPhase] = useState<Phase>('watch')
  const [lit, setLit] = useState<number | null>(null)
  const [step, setStep] = useState(0)
  const [cleared, setCleared] = useState(0)
  const [bad, setBad] = useState(false)
  const finished = phase === 'over'

  // 지금 길이만큼 등을 차례로 켠다.
  useEffect(() => {
    if (phase !== 'watch') return
    let i = 0
    let id = 0
    const play = () => {
      if (i >= len) { setLit(null); setStep(0); setPhase('input'); return }
      setLit(seq[i])
      id = window.setTimeout(() => { setLit(null); i++; id = window.setTimeout(play, SEQ_GAP_MS) }, SEQ_FLASH_MS)
    }
    id = window.setTimeout(play, 500)
    return () => window.clearTimeout(id)
  }, [phase, len, seq])

  const tap = (lamp: number) => {
    if (phase !== 'input') return
    setLit(lamp)
    window.setTimeout(() => setLit(null), 150)
    if (lamp !== seq[step]) { setBad(true); setPhase('over'); return }
    if (step + 1 < len) { setStep(step + 1); return }
    setCleared(len)
    if (len >= SEQ_MAX_LEN) { setPhase('over'); return }
    setLen(len + 1)
    setPhase('watch')
  }

  const score = sequenceScore(cleared)
  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks">{t('minigame.sequence.progress', { len, max: SEQ_MAX_LEN })}</p>
      <p className="find-status mini-target">{phase === 'watch' ? t('minigame.sequence.watch') : phase === 'input' ? t('minigame.sequence.input', { left: len - step }) : bad ? t('minigame.sequence.wrong') : t('minigame.sequence.perfect')}</p>
      <div className="seq-grid" role="group" aria-label={t('minigame.sequence.board_label')}>
        {Array.from({ length: SEQ_LAMPS }, (_l, i) => (
          <button key={i} type="button" className={`seq-lamp ${lit === i ? 'lit' : ''}`} disabled={phase !== 'input'} aria-label={t('minigame.sequence.lamp_label', { n: i + 1 })} data-track={`seq.${i}`} onClick={() => tap(i)}>{lamps[i % lamps.length]}</button>
        ))}
      </div>
      {finished && (
        <>
          <p className="mini-result">{t('minigame.sequence.result', { cleared, score })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
