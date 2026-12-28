import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'

// 떠 있는 스틱 하나와 손 떼기로 모든 스틱 놀이를 조작한다. 엄지 하나와 포인터 하나로 끝나고 동시 입력이 없다.
// 누른 자리가 스틱의 중심이고 끌면 값이 정해진다. 손을 떼면 놓는 동작(셔터와 해제)이다.
// 키보드는 방향키와 WASD가 스틱이고 스페이스와 엔터가 누르기와 떼기이다.
export interface StickValue {
  x: number
  y: number
  // 누르고 있는지이다. 포인터를 누르고 있거나 스페이스를 누르고 있다.
  down: boolean
}

interface Options {
  // 값이 1이 되는 끌기 거리(픽셀)이다.
  radius: number
  // 손을 떼었을 때(스페이스를 뗐을 때 포함)이다. 취소된 입력은 부르지 않는다.
  onRelease?: (v: StickValue) => void
  enabled?: boolean
}

export interface StickVisual {
  // 패드 안 좌표(픽셀)이다. 고리의 중심과 손잡이 위치이다.
  ox: number
  oy: number
  kx: number
  ky: number
}

const KEY_AXIS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1],
}
const ACTION_KEYS = new Set([' ', 'Enter'])

export function useStick({ radius, onRelease, enabled = true }: Options) {
  const value = useRef<StickValue>({ x: 0, y: 0, down: false })
  const padRef = useRef<HTMLDivElement>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const pointer = useRef<number | null>(null)
  const keys = useRef(new Set<string>())
  const release = useRef(onRelease)
  useEffect(() => { release.current = onRelease })
  const [visual, setVisual] = useState<StickVisual | null>(null)

  const reset = () => {
    value.current = { x: 0, y: 0, down: keys.current.has(' ') || keys.current.has('Enter') }
    origin.current = null
    pointer.current = null
    setVisual(null)
  }
  const local = (cx: number, cy: number) => {
    const r = padRef.current?.getBoundingClientRect()
    return r ? { x: cx - r.left, y: cy - r.top } : { x: 0, y: 0 }
  }

  const onPointerDown = (e: ReactPointerEvent) => {
    if (!enabled || pointer.current !== null) return
    pointer.current = e.pointerId
    origin.current = { x: e.clientX, y: e.clientY }
    value.current = { x: 0, y: 0, down: true }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const p = local(e.clientX, e.clientY)
    setVisual({ ox: p.x, oy: p.y, kx: p.x, ky: p.y })
  }
  const onPointerMove = (e: ReactPointerEvent) => {
    if (e.pointerId !== pointer.current || !origin.current) return
    let dx = e.clientX - origin.current.x
    let dy = e.clientY - origin.current.y
    const len = Math.hypot(dx, dy)
    if (len > radius) {
      dx = (dx / len) * radius
      dy = (dy / len) * radius
    }
    value.current = { x: dx / radius, y: dy / radius, down: true }
    const o = local(origin.current.x, origin.current.y)
    setVisual({ ox: o.x, oy: o.y, kx: o.x + dx, ky: o.y + dy })
  }
  const onPointerUp = (e: ReactPointerEvent) => {
    if (e.pointerId !== pointer.current) return
    const v = { ...value.current, down: false }
    reset()
    release.current?.(v)
  }
  // 시스템 제스처나 손가락 이탈로 취소된 입력은 놓은 것으로 치지 않는다. 중립으로 돌리고 놀이는 계속한다.
  const onPointerCancel = (e: ReactPointerEvent) => {
    if (e.pointerId !== pointer.current) return
    reset()
  }

  // 키보드. 포인터를 누르는 동안에는 포인터가 우선이다.
  useEffect(() => {
    if (!enabled) return
    const apply = () => {
      if (pointer.current !== null) return
      let x = 0
      let y = 0
      for (const k of keys.current) {
        const a = KEY_AXIS[k]
        if (a) {
          x += a[0]
          y += a[1]
        }
      }
      const len = Math.hypot(x, y) || 1
      value.current = { x: x / Math.max(1, len), y: y / Math.max(1, len), down: keys.current.has(' ') || keys.current.has('Enter') }
    }
    const down = (e: KeyboardEvent) => {
      if (!(e.key in KEY_AXIS) && !ACTION_KEYS.has(e.key)) return
      e.preventDefault()
      if (e.repeat) return
      keys.current.add(e.key)
      apply()
    }
    const up = (e: KeyboardEvent) => {
      if (!(e.key in KEY_AXIS) && !ACTION_KEYS.has(e.key)) return
      const wasAction = ACTION_KEYS.has(e.key) && keys.current.has(e.key) && pointer.current === null
      keys.current.delete(e.key)
      const before = value.current
      apply()
      if (wasAction) release.current?.({ ...before, down: false })
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    const held = keys.current
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      held.clear()
    }
  }, [enabled])

  return {
    value,
    visual,
    padProps: { ref: padRef, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, 'data-track': 'stick.pad' },
  }
}
