import * as playLog from './game/playLog'
import { useMiniFx } from './miniFxContext'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { MINIGAME_ATTEMPTS, SHUTTER_HALF, SWIPE_DIRS, makeRound, miniScore, shutterHit, shutterPos, swipeDir } from './game/minigames'
import { t } from './strings'
import PhotoView from './PhotoView'
import { photoArt } from './game/photoUrls'
import { boxClear, makeWalkers, trainInFrame } from './game/photoShoot'
import type { MiniGame as Def, Round, SwipeDir } from './game/minigames'

interface Props {
  game: Def
  sheets?: string[]
}

// 판정 뒤 다음 라운드까지 남기는 시간이다.
const JUDGED_REMAIN_MS = 1000

// 정식 리소스가 있는 장소의 프레임 그림이다.
const frameFiles = import.meta.glob('../assets/minigame-resources/*/frame.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const frameOf = (placeId: string) => Object.entries(frameFiles).find(([path]) => path.includes(`/${placeId}/`))?.[1]
// 초점이 가장 흐릴 때의 블러 크기(px)이다. 코드 블러로 조절한다.
const MAX_BLUR = 10

const ARROW: Record<SwipeDir, string> = { left: '⬅️', up: '⬆️', right: '➡️' }

// 장소 미니게임. 시도 5번을 고정 시간으로 연다. 시도마다 첫 입력만 판정한다.
export default function MiniGame({ game, sheets }: Props) {
  const fx = useMiniFx()
  const [attempt, setAttempt] = useState(0)
  const [rounds] = useState<Round[]>(() => Array.from({ length: MINIGAME_ATTEMPTS }, () => makeRound(game)))
  // 시도별 결과이다. 입력이 없으면 아직 undefined이다.
  const [results, setResults] = useState<boolean[]>([])
  const [pos, setPos] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [left, setLeft] = useState(game.secs)
  const startAt = useRef(0)
  const posRef = useRef(0)
  const swipeStart = useRef<[number, number] | null>(null)
  // 스와이프 흔적이다. 패드 안 좌표이다.
  const [trail, setTrail] = useState<[number, number][]>([])
  // 방금 입력한 방향이다. 잠깐 크게 보인다.
  const [shownDir, setShownDir] = useState<SwipeDir | null>(null)
  const padRect = useRef<DOMRect | null>(null)
  // 판정이 내려졌는지와 이번 시도가 끝나는 시각(ms)이다. 판정 뒤에는 남은 시간을 1초로 줄인다.
  const judged = useRef(false)
  const deadline = useRef(game.secs * 1000)
  const elapsedRef = useRef(0)
  const finished = attempt >= MINIGAME_ATTEMPTS || fx.expired
  const answered = results.length > attempt
  const round = rounds[Math.min(attempt, MINIGAME_ATTEMPTS - 1)]

  useEffect(() => {
    if (finished) return
    startAt.current = fx.now()
    judged.current = false
    deadline.current = game.secs * 1000
    let raf = 0
    const tick = () => {
      const el = fx.now() - startAt.current
      elapsedRef.current = el
      setElapsedMs(el)
      // 판정이 내려지면 움직이던 이미지는 그 자리에 멈춘다.
      if (!judged.current) {
        posRef.current = shutterPos(el, round.phase)
        setPos(posRef.current)
      }
      setLeft(Math.max(0, (deadline.current - el) / 1000))
      if (el >= deadline.current) {
        // 시간이 끝나면 입력이 없는 시도는 0점으로 두고 다음 시도를 연다.
        setResults((r) => (r.length > attempt ? r : [...r, false]))
        if (!judged.current) fx.roundResult(false)
        setAttempt((a) => a + 1)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // fx의 함수는 바뀌지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, finished, game.secs, round.phase])

  const [shot, setShot] = useState(false)
  const judge = (ok: boolean) => {
    if (finished || answered) return
    setShot(true)
    window.setTimeout(() => setShot(false), 180)
    judged.current = true
    deadline.current = Math.min(deadline.current, elapsedRef.current + JUDGED_REMAIN_MS)
    setResults((r) => [...r, ok])
    fx.roundResult(ok)
  }
  const onSwipeEnd = (e: PointerEvent) => {
    const s = swipeStart.current
    swipeStart.current = null
    // 흔적은 잠깐 남겼다가 지운다.
    window.setTimeout(() => setTrail([]), 350)
    if (!s) return
    const dir = swipeDir(e.clientX - s[0], e.clientY - s[1])
    if (dir) {
      setShownDir(dir)
      window.setTimeout(() => setShownDir(null), 500)
      judge(SWIPE_DIRS.indexOf(dir) === round.answer)
    }
  }

  const trailAt = (e: PointerEvent): [number, number] => {
    const r = padRect.current
    return r ? [e.clientX - r.left, e.clientY - r.top] : [0, 0]
  }

  const hits = results.filter(Boolean).length
  // 라운드는 시도 한 번이다. 시작과 끝 연출을 낸다.
  useEffect(() => { if (!finished) fx.round(attempt + 1, MINIGAME_ATTEMPTS) }, [attempt, finished]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (finished) fx.end(hits >= 3, { text: t('minigame.common.result', { hits, score: miniScore(hits) }), score: miniScore(hits) }) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps
  const mark = (i: number) => (i < results.length ? (results[i] ? '⭕' : '❌') : i === attempt ? '▶' : '⚪')

  return (
    <div className="mini-game">
      <p className="mini-rule">{game.rule}</p>
      <p className="mini-marks" aria-label={t('minigame.common.marks_label')}>{Array.from({ length: MINIGAME_ATTEMPTS }, (_, i) => mark(i)).join(' ')}</p>
      {!finished && <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / game.secs) * 100}%` }} /></div>}
      {finished ? null : game.kind === 'pick' ? (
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
          {/* 초점형. 대상이 또렷해졌다 흐려졌다 한다. 또렷할 때 탭한다. */}
          {game.photo ? (
            <PhotoView variant={game.photo} placeId={game.placeId} sheets={sheets} half={SHUTTER_HALF} scene={game.scene} subject={game.subject} pos={pos} elapsedMs={elapsedMs} phase={round.phase} shot={shot} />
          ) : (
            <div className="mini-view" aria-hidden="true">
              <span className="mini-scene">{game.scene}</span>
              {frameOf(game.placeId) ? <img className="mini-frame-art" src={frameOf(game.placeId)} alt="" /> : <span className="mini-frame" />}
              <span className="mini-subject focus" style={{ filter: `blur(${(Math.abs(pos - 0.5) * 2 * MAX_BLUR).toFixed(1)}px)` }}>{game.subject}</span>
            </div>
          )}
          {photoArt('ui/shutter-button') ? (
            <button type="button" className="shutter-round" disabled={answered} aria-label={t('minigame.common.shutter')} data-track="photo.shutter" onClick={() => judge(game.photo === 'passerby' ? boxClear(makeWalkers(round.phase), elapsedRef.current / 1000) : game.photo === 'passing' ? trainInFrame(elapsedRef.current / 1000, round.phase) : shutterHit(posRef.current))}>
              <img src={shot ? photoArt('ui/shutter-button-pressed') ?? photoArt('ui/shutter-button') : photoArt('ui/shutter-button')} alt="" draggable={false} />
            </button>
          ) : <button type="button" className="cta photo-tap" disabled={answered} onClick={() => judge(game.photo === 'passerby' ? boxClear(makeWalkers(round.phase), elapsedRef.current / 1000) : game.photo === 'passing' ? trainInFrame(elapsedRef.current / 1000, round.phase) : shutterHit(posRef.current))}>{t('minigame.common.shutter')}</button>}
        </>
      ) : (
        <>
          <p className="mini-target" aria-label={t('minigame.common.target_label')}>{round.target.join(' ')}</p>
          <div className="mini-options mini-dirs">
            {SWIPE_DIRS.map((d, i) => <span key={d} className={`mini-option dir-${d}`}>{ARROW[d]} {round.options[i].join(' ')}</span>)}
          </div>
          <div
            className="mini-pad"
            data-track="mini.swipe"
            onPointerDown={(e) => {
              playLog.track('mini.swipe', 'swipe')
              swipeStart.current = [e.clientX, e.clientY]
              padRect.current = e.currentTarget.getBoundingClientRect()
              setTrail([trailAt(e)])
            }}
            onPointerMove={(e) => { if (swipeStart.current) setTrail((tr) => [...tr, trailAt(e)]) }}
            onPointerUp={onSwipeEnd}
            onPointerCancel={() => { swipeStart.current = null; setTrail([]) }}
          >
            {t('minigame.common.swipe_pad')}
            {shownDir && <span className="mini-dir-flash" aria-live="polite">{ARROW[shownDir]}</span>}
            {trail.length > 1 && (
              <svg className="mini-trail" aria-hidden="true"><polyline points={trail.map((p) => p.join(',')).join(' ')} /></svg>
            )}
          </div>
        </>
      )}
    </div>
  )
}
