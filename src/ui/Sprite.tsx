import type { CSSProperties } from 'react'
import { facesLeft, frameCount, loopRange, spriteScale, spriteUrl } from '../data/sprites'
import type { SpriteAnim } from '../data/sprites'

interface SpriteProps {
  sheet: string
  anim: SpriteAnim
  // 오른쪽을 보는 시트를 왼쪽으로 뒤집는다.
  flip?: boolean
  // 한 번만 재생하고 마지막 칸에서 멈춘다.
  once?: boolean
  // 멈춘 자세이다. 첫 칸을 보여 준다.
  paused?: boolean
  fps?: number
  onEnd?: () => void
  className?: string
}

// 스프라이트 한 칸을 보여 주는 상자이다. 크기는 부모 CSS가 정한다. 시트는 이미지 하나이고 steps 애니메이션으로 칸을 넘긴다.
export default function Sprite({ sheet, anim, flip, once, paused, fps = 8, onEnd, className }: SpriteProps) {
  const url = spriteUrl(sheet, anim)
  if (!url) return null
  // flip은 왼쪽으로 가는 장면이다. 걷기에서는 시트가 보는 방향을 따져 뒤집는다.
  if (anim === 'walk' && facesLeft(sheet)) flip = !flip
  const n = frameCount(anim)
  const [from, to] = once ? [0, n - 1] : loopRange(anim)
  const count = to - from + 1
  const at = (i: number) => `${(-i / n) * 100}%`
  const style = {
    '--x0': at(from),
    '--x1': at(to),
    '--x-still': at(paused ? 0 : from),
    '--s': spriteScale(sheet),
  } as CSSProperties
  const imgStyle: CSSProperties = { width: `${n * 100}%` }
  if (!paused) {
    imgStyle.animation = `sprite-play ${(count / fps).toFixed(3)}s steps(${count}, jump-none) ${once ? '1 forwards' : 'infinite'}`
  }
  return (
    <span className={`sprite ${flip ? 'flip' : ''} ${className ?? ''}`} style={style} aria-hidden="true">
      <img src={url} alt="" draggable={false} style={imgStyle} onAnimationEnd={onEnd} />
    </span>
  )
}

// 같은 동작을 여러 명이 나란히 한다. 가족과 커플은 구성원을 나란히 세운다.
export function Party({ sheets, anim, flip, once, paused, onEnd, className }: { sheets: string[]; anim: SpriteAnim; flip?: boolean; once?: boolean; paused?: boolean; onEnd?: () => void; className?: string }) {
  return (
    <span className={`party ${className ?? ''}`} style={{ '--party': sheets.length, '--sum': sheets.reduce((a, s) => a + spriteScale(s), 0), '--max': Math.max(...sheets.map(spriteScale)) } as CSSProperties}>
      {sheets.map((s, i) => <Sprite key={s} sheet={s} anim={anim} flip={flip} once={once} paused={paused} onEnd={i === 0 ? onEnd : undefined} />)}
    </span>
  )
}
