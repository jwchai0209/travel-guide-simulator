import { useEffect, useRef, useState } from 'react'
import { t } from './strings'
import { PHOTO_PERIODS, PHOTO_SHOTS, PHOTO_ZONE_HALF, averageScore, gaugePos, shotScore } from './game/photo'

interface Props {
  onDone: (score: number) => void
  onSkip: () => void
}

// 사진 타이밍 맞추기. 탭 하나로 조작하고 세 번 찍어 평균을 낸다.
export default function PhotoGame({ onDone, onSkip }: Props) {
  const [shots, setShots] = useState<number[]>([])
  const [pos, setPos] = useState(0)
  const [seconds, setSeconds] = useState<number | null>(null)
  const start = useRef(0)
  const shotStart = useRef(0)
  const posRef = useRef(0)
  const finished = shots.length >= PHOTO_SHOTS

  useEffect(() => {
    start.current = performance.now()
    shotStart.current = start.current
  }, [])

  useEffect(() => {
    if (finished) return
    let raf = 0
    const tick = () => {
      posRef.current = gaugePos(performance.now() - shotStart.current, PHOTO_PERIODS[shots.length] ?? 1400)
      setPos(posRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [shots.length, finished])

  const tap = () => {
    if (finished) return
    const next = [...shots, shotScore(posRef.current)]
    shotStart.current = performance.now()
    setShots(next)
    if (next.length >= PHOTO_SHOTS) setSeconds(Math.round((performance.now() - start.current) / 100) / 10)
  }

  const avg = averageScore(shots)
  return (
    <div className="photo-game">
      <p>{t('minigame.photo.rule')}</p>
      <div className="photo-bar" aria-hidden="true">
        <span className="photo-zone" style={{ left: `${(0.5 - PHOTO_ZONE_HALF) * 100}%`, width: `${PHOTO_ZONE_HALF * 200}%` }} />
        <span className="photo-needle" style={{ left: `${pos * 100}%` }} />
      </div>
      <p>{t('minigame.photo.progress', { count: shots.length, total: PHOTO_SHOTS, detail: shots.length > 0 ? t('minigame.photo.scores', { scores: shots.join(', ') }) : t('minigame.photo.none') })}</p>
      {finished ? (
        <>
          <p>{t('minigame.photo.average', { avg, seconds: seconds ?? 0 })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(avg)}>{t('minigame.common.apply')}</button>
        </>
      ) : (
        <button type="button" className="cta photo-tap" onClick={tap}>{t('minigame.common.shutter')}</button>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
