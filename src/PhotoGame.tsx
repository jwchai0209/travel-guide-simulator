import { useEffect, useRef, useState } from 'react'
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
      <p>게이지가 가운데 구간에 올 때 탭하세요. 세 번 찍습니다.</p>
      <div className="photo-bar" aria-hidden="true">
        <span className="photo-zone" style={{ left: `${(0.5 - PHOTO_ZONE_HALF) * 100}%`, width: `${PHOTO_ZONE_HALF * 200}%` }} />
        <span className="photo-needle" style={{ left: `${pos * 100}%` }} />
      </div>
      <p>{shots.length} / {PHOTO_SHOTS}장. {shots.length > 0 ? `점수 ${shots.join(', ')}` : '아직 찍지 않았습니다.'}</p>
      {finished ? (
        <>
          <p>평균 {avg}점. 걸린 시간 {seconds}초</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(avg)}>결과 반영</button>
        </>
      ) : (
        <button type="button" className="cta photo-tap" onClick={tap}>찰칵</button>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>건너뛰기</button>}
    </div>
  )
}
