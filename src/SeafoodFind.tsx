import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import displayUrl from '../assets/minigame-resources/seafood-find/display.png'
import { FIND_COUNT, FIND_HINT_AFTER, FIND_SECS, FIND_WRONG_PENALTY, findScore, isHit, pickTargets } from './game/seafoodFind'
import { t } from './strings'

interface Props {
  name: string
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

// 해산물 찾기. 3개를 20초 안에 찾는다. 남은 시간이 점수이다.
export default function SeafoodFind({ name, rule, onDone, onSkip }: Props) {
  const [targets] = useState(() => pickTargets())
  const [index, setIndex] = useState(0)
  const [left, setLeft] = useState(FIND_SECS)
  const [flash, setFlash] = useState(false)
  const [wrong, setWrong] = useState(false)
  const start = useRef(0)
  const flashTimer = useRef(0)
  const penalty = useRef(0)
  const stepStart = useRef(0)
  const hinted = useRef(false)
  const finished = index >= FIND_COUNT || left <= 0
  const success = index >= FIND_COUNT

  useEffect(() => {
    if (finished) return
    if (start.current === 0) start.current = performance.now()
    let raf = 0
    const tick = () => {
      const el = (performance.now() - start.current) / 1000
      const rest = Math.max(0, FIND_SECS - el - penalty.current)
      setLeft(rest)
      if (rest <= 0) return
      if (!hinted.current && el - stepStart.current >= FIND_HINT_AFTER) {
        hinted.current = true
        setFlash(true)
        window.clearTimeout(flashTimer.current)
        flashTimer.current = window.setTimeout(() => setFlash(false), 1200)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [finished])

  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    if (finished) return
    const r = e.currentTarget.getBoundingClientRect()
    if (isHit(targets[index], e.clientX - r.left, e.clientY - r.top, r.width, r.height)) {
      stepStart.current = (performance.now() - start.current) / 1000
      hinted.current = false
      setFlash(false)
      setIndex((i) => i + 1)
    } else {
      penalty.current += FIND_WRONG_PENALTY
      setWrong(true)
      window.setTimeout(() => setWrong(false), 250)
    }
  }

  const cur = targets[Math.min(index, FIND_COUNT - 1)]
  const score = success ? findScore(left) : 0

  return (
    <div className="mini-game">
      <p className="mini-rule">{t('minigame.common.rule_line', { name, rule })}</p>
      <p className="mini-marks" aria-label={t('minigame.find.progress_label')}>{t('minigame.find.progress', { found: Math.min(index, FIND_COUNT), total: FIND_COUNT })}</p>
      {!finished && <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / FIND_SECS) * 100}%` }} /></div>}
      {!finished && <p className="mini-target" aria-label={t('minigame.common.target_label')}>{t('minigame.find.target', { name: cur.name, secs: Math.ceil(left) })}</p>}
      <div data-track="find.board" className={`find-board ${wrong ? 'wrong' : ''}`} onClick={onTap}>
        <img src={displayUrl} alt={t('minigame.find.board_label')} draggable={false} />
        {!finished && flash && <span className="find-hint" style={{ left: `${cur.x * 100}%`, top: `${cur.y * 100}%`, width: `${cur.radius * 200}%`, height: `${cur.radius * 200}%` }} />}
      </div>
      {finished && (
        <>
          <p className="mini-result">{success ? t('minigame.find.success', { score }) : t('minigame.find.fail', { found: index })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
