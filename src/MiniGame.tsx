import { useMiniFx } from './miniFxContext'
import { useEffect, useRef, useState } from 'react'
import { MINIGAME_ATTEMPTS, SHUTTER_HALF, makeRound, miniScore, shutterHit, shutterPos } from './game/minigames'
import { t } from './strings'
import PhotoView from './PhotoView'
import { photoArt } from './game/photoUrls'
import { boxClear, makeWalkers, trainInFrame } from './game/photoShoot'
import type { MiniGame as Def, Round } from './game/minigames'

interface Props {
  game: Def
  sheets?: string[]
}

// 판정 뒤 다음 라운드까지 남기는 시간이다.
const JUDGED_REMAIN_MS = 1000

// 사진찍기. 시도 5번을 고정 시간으로 연다. 시도마다 첫 입력만 판정한다.
export default function MiniGame({ game, sheets }: Props) {
  const fx = useMiniFx()
  const [attempt, setAttempt] = useState(0)
  const [rounds] = useState<Round[]>(() => Array.from({ length: MINIGAME_ATTEMPTS }, () => makeRound()))
  // 시도별 결과이다. 입력이 없으면 아직 undefined이다.
  const [results, setResults] = useState<boolean[]>([])
  const [pos, setPos] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [left, setLeft] = useState(game.secs)
  const startAt = useRef(0)
  const posRef = useRef(0)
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

  const hits = results.filter(Boolean).length
  // 라운드는 시도 한 번이다. 시작과 끝 연출을 낸다.
  useEffect(() => { if (!finished) fx.round(attempt + 1, MINIGAME_ATTEMPTS) }, [attempt, finished]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (finished) fx.end(hits >= 3, { text: t('minigame.common.result', { hits, score: miniScore(hits) }), score: miniScore(hits) }) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps
  const mark = (i: number) => (i < results.length ? (results[i] ? '⭕' : '❌') : i === attempt ? '▶' : '⚪')
  const shoot = () => judge(game.photo === 'passerby' ? boxClear(makeWalkers(round.phase), elapsedRef.current / 1000) : game.photo === 'passing' ? trainInFrame(elapsedRef.current / 1000, round.phase) : shutterHit(posRef.current))

  return (
    <div className="mini-game">
      <p className="mini-rule">{game.rule}</p>
      <p className="mini-marks" aria-label={t('minigame.common.marks_label')}>{Array.from({ length: MINIGAME_ATTEMPTS }, (_, i) => mark(i)).join(' ')}</p>
      {!finished && <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / game.secs) * 100}%` }} /></div>}
      {finished ? null : (
        <>
          {/* 초점형. 대상이 또렷해졌다 흐려졌다 한다. 또렷할 때 탭한다. */}
          <PhotoView variant={game.photo ?? 'guest'} placeId={game.placeId} sheets={sheets} half={SHUTTER_HALF} scene={game.scene} subject={game.subject} pos={pos} elapsedMs={elapsedMs} phase={round.phase} shot={shot} />
          {photoArt('ui/shutter-button') ? (
            <button type="button" className="shutter-round" disabled={answered} aria-label={t('minigame.common.shutter')} data-track="photo.shutter" onClick={shoot}>
              <img src={shot ? photoArt('ui/shutter-button-pressed') ?? photoArt('ui/shutter-button') : photoArt('ui/shutter-button')} alt="" draggable={false} />
            </button>
          ) : <button type="button" className="cta photo-tap" disabled={answered} onClick={shoot}>{t('minigame.common.shutter')}</button>}
        </>
      )}
    </div>
  )
}
