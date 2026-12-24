import { useEffect, useState } from 'react'
import { SEQ_FLASH_MS, SEQ_GAP_MS, SEQ_LAMPS, SEQ_MAX_LEN, SEQ_MAX_MISTAKES, SEQ_START_LEN, makeSequence, sequenceScore } from './game/memoryGames'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  lamps: string[]
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

type Phase = 'watch' | 'input' | 'over'

// 배경 위에 등이 놓이는 자리이다. 화면 비율(퍼센트)이다.
const SPOTS: [number, number][] = [[20, 18], [52, 12], [82, 20], [26, 50], [58, 46], [84, 58], [18, 82], [50, 78], [80, 86]]

// 순서 따라 하기. 야시장 배경에 놓인 등이 차례로 켜진다. 같은 순서로 탭한다. 길이가 늘고 두 번 틀리면 끝난다.
export default function SequenceTap({ lamps, rule, onDone, onSkip }: Props) {
  const fx = useMiniFx()
  const [seq] = useState(() => makeSequence())
  const [len, setLen] = useState(SEQ_START_LEN)
  const [phase, setPhase] = useState<Phase>('watch')
  const [lit, setLit] = useState<number | null>(null)
  const [step, setStep] = useState(0)
  const [cleared, setCleared] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [replay, setReplay] = useState(0)
  const finished = phase === 'over' || fx.expired
  useEffect(() => { if (!finished && phase === 'watch') fx.round(len - SEQ_START_LEN + 1, SEQ_MAX_LEN - SEQ_START_LEN + 1) }, [len, replay, finished]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (finished) fx.end(cleared >= SEQ_MAX_LEN) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  // 지금 길이만큼 등을 차례로 켠다. 틀린 뒤에도 같은 길이를 다시 보여 준다.
  useEffect(() => {
    // 일시 정지 중에는 보여 주지 않는다. 돌아오면 현재 길이를 처음부터 다시 보여 준다. 틀린 횟수는 세지 않는다.
    if (phase !== 'watch' || finished || fx.paused) return
    let i = 0
    let id = 0
    const play = () => {
      if (i >= len) { setLit(null); setStep(0); setPhase('input'); return }
      setLit(seq[i])
      id = window.setTimeout(() => { setLit(null); i++; id = window.setTimeout(play, SEQ_GAP_MS) }, SEQ_FLASH_MS)
    }
    id = window.setTimeout(play, 600)
    return () => window.clearTimeout(id)
  }, [phase, len, seq, replay, finished, fx.paused])

  const tap = (lamp: number) => {
    if (phase !== 'input' || finished) return
    setLit(lamp)
    window.setTimeout(() => setLit(null), 150)
    if (lamp !== seq[step]) {
      fx.roundResult(false)
      const m = mistakes + 1
      setMistakes(m)
      if (m >= SEQ_MAX_MISTAKES) { setPhase('over'); return }
      setReplay((r) => r + 1)
      setPhase('watch')
      return
    }
    if (step + 1 < len) { setStep(step + 1); return }
    setCleared(len)
    fx.roundResult(true)
    if (len >= SEQ_MAX_LEN) { setPhase('over'); return }
    setLen(len + 1)
    setPhase('watch')
  }

  const score = sequenceScore(cleared)
  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks">{t('minigame.sequence.progress', { len, max: SEQ_MAX_LEN, lives: SEQ_MAX_MISTAKES - mistakes })}</p>
      <p className="find-status mini-target">{phase === 'watch' ? t('minigame.sequence.watch') : phase === 'input' ? t('minigame.sequence.input', { left: len - step }) : mistakes >= SEQ_MAX_MISTAKES ? t('minigame.sequence.wrong') : t('minigame.sequence.perfect')}</p>
      <div className="seq-scene" role="group" aria-label={t('minigame.sequence.board_label')}>
        {Array.from({ length: SEQ_LAMPS }, (_l, i) => (
          <button key={i} type="button" className={`seq-lamp ${lit === i ? 'lit' : ''}`} style={{ left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%` }} disabled={phase !== 'input' || finished} aria-label={t('minigame.sequence.lamp_label', { n: i + 1 })} data-track={`seq.${i}`} onClick={() => tap(i)}>{lamps[i % lamps.length]}</button>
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
