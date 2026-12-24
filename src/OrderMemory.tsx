import { useEffect, useState } from 'react'
import { makeRound } from './game/minigames'
import type { MiniGame as Def, Round } from './game/minigames'
import { ORDER_ANSWER_SECS, ORDER_JUDGED_MS, ORDER_ROUNDS, ORDER_SHOW_SECS, orderScore } from './game/memoryGames'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  game: Def
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

type Phase = 'show' | 'answer' | 'judged'

// 주문 기억. 손님 주문(짝)을 잠깐 보여 주고 가린다. 쟁반 네 개에서 같은 세트를 고른다. 세 번 이어서 한다.
export default function OrderMemory({ game, rule, onDone, onSkip }: Props) {
  const fx = useMiniFx()
  const [rounds] = useState<Round[]>(() => Array.from({ length: ORDER_ROUNDS }, () => makeRound({ ...game, pair: true })))
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>('show')
  const [results, setResults] = useState<boolean[]>([])
  const [picked, setPicked] = useState<number | null>(null)
  const [secs, setSecs] = useState(ORDER_SHOW_SECS)
  const finished = index >= ORDER_ROUNDS || fx.expired
  const round = rounds[Math.min(index, ORDER_ROUNDS - 1)]

  // 단계마다 제한 시간이 있다. 보여 주는 시간이 끝나면 가리고 고르는 시간이 끝나면 틀린 것으로 본다.
  useEffect(() => {
    if (finished || phase === 'judged') return
    const total = phase === 'show' ? ORDER_SHOW_SECS : ORDER_ANSWER_SECS
    const at = performance.now()
    let raf = 0
    const tick = () => {
      const rest = total - (performance.now() - at) / 1000
      if (rest <= 0) {
        if (phase === 'show') { setPhase('answer'); setSecs(ORDER_ANSWER_SECS) } else judge(null)
        return
      }
      setSecs(rest)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // judge는 현재 단계의 값만 쓴다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, index, finished])

  useEffect(() => {
    if (phase !== 'judged') return
    const id = window.setTimeout(() => { setIndex((i) => i + 1); setPhase('show'); setPicked(null); setSecs(ORDER_SHOW_SECS) }, ORDER_JUDGED_MS)
    return () => window.clearTimeout(id)
  }, [phase])

  function judge(i: number | null) {
    setPicked(i)
    setResults((r) => [...r, i === round.answer])
    fx.roundResult(i === round.answer)
    setPhase('judged')
  }

  const hits = results.filter(Boolean).length
  useEffect(() => { if (!finished && phase === 'show') fx.round(index + 1, ORDER_ROUNDS) }, [index, finished]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (finished) fx.end(hits >= 2) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps
  const score = orderScore(hits)
  const total = phase === 'show' ? ORDER_SHOW_SECS : ORDER_ANSWER_SECS
  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks">{t('minigame.order.progress', { n: Math.min(index + 1, ORDER_ROUNDS), total: ORDER_ROUNDS })}</p>
      {!finished && <div className="mini-timer" aria-hidden="true"><span style={{ width: `${phase === 'judged' ? 0 : (secs / total) * 100}%` }} /></div>}
      {finished ? (
        <>
          <p className="mini-result">{t('minigame.order.result', { hits, total: ORDER_ROUNDS, score })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      ) : (
        <>
          <p className="mini-target" aria-label={t('minigame.order.order_label')}>{phase === 'show' ? round.target.join(' ') : '❔ ❔'}</p>
          <p className="find-status mini-target">{phase === 'show' ? t('minigame.order.show', { secs: Math.ceil(secs) }) : phase === 'answer' ? t('minigame.order.answer') : results[results.length - 1] ? t('minigame.order.right') : t('minigame.order.wrong')}</p>
          <div className="mini-options">
            {round.options.map((o, i) => (
              <button key={i} type="button" className={`mini-option ${phase === 'judged' && i === round.answer ? 'right' : ''} ${phase === 'judged' && i === picked && i !== round.answer ? 'wrong' : ''}`} disabled={phase !== 'answer'} data-track={`order.pick.${i}`} onClick={() => judge(i)}>{phase === 'show' ? '❔' : o.join(' ')}</button>
            ))}
          </div>
          <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>
        </>
      )}
    </div>
  )
}
