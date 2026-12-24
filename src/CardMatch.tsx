import { useEffect, useRef, useState } from 'react'
import { CARD_MISMATCH_MS, CARD_PAIRS, CARD_SECS, cardScore, isPair, makeDeck } from './game/memoryGames'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  pool: string[]
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

// 카드 짝 맞추기. 카드 8장을 두 장씩 뒤집어 같은 그림 짝을 찾는다.
export default function CardMatch({ pool, rule, onDone, onSkip }: Props) {
  const fx = useMiniFx()
  const nowOf = fx.now
  const [deck] = useState(() => makeDeck(pool))
  const [open, setOpen] = useState<number[]>([])
  const [done, setDone] = useState<boolean[]>(() => deck.map(() => false))
  const [left, setLeft] = useState(CARD_SECS)
  const start = useRef(-1)
  const lock = useRef(false)
  const timer = useRef(0)
  const pairs = done.filter(Boolean).length / 2
  const success = pairs >= CARD_PAIRS
  const finished = success || left <= 0 || fx.expired
  useEffect(() => { if (finished) fx.end(success) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // 시계는 놀이가 올라온 때부터 간다. 첫 입력을 기다리지 않는다.
    if (finished) return
    if (start.current < 0) start.current = nowOf()
    let raf = 0
    const tick = () => {
      const rest = Math.max(0, CARD_SECS - (nowOf() - start.current) / 1000)
      setLeft(rest)
      if (rest > 0) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [finished, nowOf])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const flip = (i: number) => {
    if (finished || lock.current || done[i] || open.includes(i)) return
    const next = [...open, i]
    setOpen(next)
    if (next.length < 2) return
    if (isPair(deck, next[0], next[1])) {
      setDone((d) => d.map((v, k) => v || k === next[0] || k === next[1]))
      setOpen([])
    } else {
      lock.current = true
      timer.current = window.setTimeout(() => { setOpen([]); lock.current = false }, CARD_MISMATCH_MS)
    }
  }

  const score = cardScore(pairs, CARD_PAIRS, left)
  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks">{t('minigame.card.progress', { found: pairs, total: CARD_PAIRS })}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / CARD_SECS) * 100}%` }} /></div>
      <div className="card-grid" role="group" aria-label={t('minigame.card.board_label')}>
        {deck.map((sym, i) => {
          const face = done[i] || open.includes(i)
          return (
            <button key={i} type="button" className={`card ${face ? 'face' : ''} ${done[i] ? 'done' : ''}`} disabled={finished || done[i]} aria-label={face ? sym : t('minigame.card.back_label', { n: i + 1 })} data-track={`card.${i}`} onClick={() => flip(i)}>
              {face ? sym : '❔'}
            </button>
          )
        })}
      </div>
      {finished && (
        <>
          <p className="mini-result">{success ? t('minigame.card.success', { score }) : t('minigame.card.fail', { found: pairs, score })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
