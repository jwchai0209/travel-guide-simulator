import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { MINIGAME_ATTEMPTS, SWIPE_DIRS, makeRound, miniScore, shutterHit, shutterPos, swipeDir } from './game/minigames'
import { t } from './strings'
import type { MiniGame as Def, Round, SwipeDir } from './game/minigames'

interface Props {
  game: Def
  onDone: (score: number) => void
  onSkip: () => void
}

// 판정 뒤 다음 라운드까지 남기는 시간이다.
const JUDGED_REMAIN_MS = 1000

const ARROW: Record<SwipeDir, string> = { left: '⬅️', up: '⬆️', right: '➡️' }

// 장소 미니게임. 시도 5번을 고정 시간으로 연다. 시도마다 첫 입력만 판정한다.
export default function MiniGame({ game, onDone, onSkip }: Props) {
  const [attempt, setAttempt] = useState(0)
  const [rounds] = useState<Round[]>(() => Array.from({ length: MINIGAME_ATTEMPTS }, () => makeRound(game)))
  // 시도별 결과이다. 입력이 없으면 아직 undefined이다.
  const [results, setResults] = useState<boolean[]>([])
  const [pos, setPos] = useState(0)
  const [left, setLeft] = useState(game.secs)
  const startAt = useRef(0)
  const posRef = useRef(0)
  const swipeStart = useRef<[number, number] | null>(null)
  // 판정이 내려졌는지와 이번 시도가 끝나는 시각(ms)이다. 판정 뒤에는 남은 시간을 1초로 줄인다.
  const judged = useRef(false)
  const deadline = useRef(game.secs * 1000)
  const elapsedRef = useRef(0)
  const finished = attempt >= MINIGAME_ATTEMPTS
  const answered = results.length > attempt
  const round = rounds[Math.min(attempt, MINIGAME_ATTEMPTS - 1)]

  useEffect(() => {
    if (finished) return
    startAt.current = performance.now()
    judged.current = false
    deadline.current = game.secs * 1000
    let raf = 0
    const tick = () => {
      const el = performance.now() - startAt.current
      elapsedRef.current = el
      // 판정이 내려지면 움직이던 이미지는 그 자리에 멈춘다.
      if (!judged.current) {
        posRef.current = shutterPos(el, round.phase)
        setPos(posRef.current)
      }
      setLeft(Math.max(0, (deadline.current - el) / 1000))
      if (el >= deadline.current) {
        // 시간이 끝나면 입력이 없는 시도는 0점으로 두고 다음 시도를 연다.
        setResults((r) => (r.length > attempt ? r : [...r, false]))
        setAttempt((a) => a + 1)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [attempt, finished, game.secs, round.phase])

  const judge = (ok: boolean) => {
    if (finished || answered) return
    judged.current = true
    deadline.current = Math.min(deadline.current, elapsedRef.current + JUDGED_REMAIN_MS)
    setResults((r) => [...r, ok])
  }
  const onSwipeEnd = (e: PointerEvent) => {
    const s = swipeStart.current
    swipeStart.current = null
    if (!s) return
    const dir = swipeDir(e.clientX - s[0], e.clientY - s[1])
    if (dir) judge(SWIPE_DIRS.indexOf(dir) === round.answer)
  }

  const hits = results.filter(Boolean).length
  const mark = (i: number) => (i < results.length ? (results[i] ? '⭕' : '❌') : i === attempt ? '▶' : '⚪')

  return (
    <div className="mini-game">
      <p className="mini-rule">{t('minigame.common.rule_line', { name: game.name, rule: game.rule })}</p>
      <p className="mini-marks" aria-label={t('minigame.common.marks_label')}>{Array.from({ length: MINIGAME_ATTEMPTS }, (_, i) => mark(i)).join(' ')}</p>
      {!finished && <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / game.secs) * 100}%` }} /></div>}
      {finished ? (
        <>
          <p className="mini-result">{t('minigame.common.result', { hits, score: miniScore(hits) })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(miniScore(hits))}>{t('minigame.common.apply')}</button>
        </>
      ) : game.kind === 'pick' ? (
        <>
          <p className="mini-target" aria-label={t('minigame.common.target_label')}>{round.target.join(' ')}</p>
          <div className="mini-options">
            {round.options.map((o, i) => (
              <button key={i} type="button" className="mini-option" disabled={answered} onClick={() => judge(i === round.answer)}>{o.join(' ')}</button>
            ))}
          </div>
        </>
      ) : game.kind === 'shutter' ? (
        <>
          <div className="mini-view" aria-hidden="true">
            <span className="mini-scene">{game.scene}</span>
            <span className="mini-frame" />
            <span className="mini-subject" style={{ left: `${pos * 100}%` }}>{game.subject}</span>
          </div>
          <button type="button" className="cta photo-tap" disabled={answered} onClick={() => judge(shutterHit(posRef.current))}>{t('minigame.common.shutter')}</button>
        </>
      ) : (
        <>
          <p className="mini-target" aria-label={t('minigame.common.target_label')}>{round.target.join(' ')}</p>
          <div className="mini-options mini-dirs">
            {SWIPE_DIRS.map((d, i) => <span key={d} className={`mini-option dir-${d}`}>{ARROW[d]} {round.options[i].join(' ')}</span>)}
          </div>
          <div
            className="mini-pad"
            onPointerDown={(e) => { swipeStart.current = [e.clientX, e.clientY] }}
            onPointerUp={onSwipeEnd}
            onPointerCancel={() => { swipeStart.current = null }}
          >
            {t('minigame.common.swipe_pad')}
          </div>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
