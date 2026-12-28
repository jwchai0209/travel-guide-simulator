import { useEffect, useRef } from 'react'
import { useMiniFx } from '../miniFxContext'
import { STEP_SECS } from '../game/stickGames'

// 고정 간격 계산 반복이다. 놀이 시계(fx.now)로 시간을 재서 일시 정지와 숨김 시간은 흐르지 않는다.
// 기기가 느려도 한 번에 계산하는 걸음 수에 상한을 두어 화면이 멈추지 않게 한다.
export function useSimLoop(running: boolean, step: () => void, onFrame: () => void) {
  const fx = useMiniFx()
  const nowRef = useRef(fx.now)
  const stepRef = useRef(step)
  const frameRef = useRef(onFrame)
  useEffect(() => {
    nowRef.current = fx.now
    stepRef.current = step
    frameRef.current = onFrame
  })
  useEffect(() => {
    if (!running) return
    let raf = 0
    let last = nowRef.current()
    let acc = 0
    const loop = () => {
      const now = nowRef.current()
      acc += Math.min(0.1, Math.max(0, (now - last) / 1000))
      last = now
      let n = 0
      while (acc >= STEP_SECS && n < 12) {
        stepRef.current()
        acc -= STEP_SECS
        n++
      }
      frameRef.current()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running])
}
