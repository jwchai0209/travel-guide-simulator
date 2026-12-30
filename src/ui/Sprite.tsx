import type { CSSProperties } from 'react'
import { needsFlip, frameCount, loopRange, spriteScale, spriteUrl } from '../data/sprites'
import type { SpriteAnim } from '../data/sprites'

interface SpriteProps {
  sheet: string
  anim: SpriteAnim
  // 왼쪽으로 가는 장면이다. 걷기와 이동에서는 방향표의 시트 방향과 비교해 반전 여부를 정한다.
  flip?: boolean
  // 한 번만 재생하고 마지막 칸에서 멈춘다.
  once?: boolean
  // 멈춘 자세이다. 첫 칸을 보여 준다.
  paused?: boolean
  fps?: number
  // 반복할 칸 범위이다. 걷기 시트에서 정면에 가까운 칸을 쓸 때 정한다.
  range?: [number, number]
  // 동작이 시작하는 위치이다. 0에서 1 사이이다. 여러 명의 박자를 어긋나게 할 때 쓴다.
  phase?: number
  onEnd?: () => void
  className?: string
}

// 스프라이트 한 칸을 보여 주는 상자이다. 크기는 부모 CSS가 정한다. 시트는 이미지 하나이고 steps 애니메이션으로 칸을 넘긴다.
export default function Sprite({ sheet, anim, flip, once, paused, fps = 8, phase = 0, range, onEnd, className }: SpriteProps) {
  const url = spriteUrl(sheet, anim)
  if (!url) return null
  if (anim === 'walk' || anim === 'move') flip = needsFlip(sheet, !!flip)
  const n = frameCount(anim)
  const [from, to] = once ? [0, n - 1] : range ?? loopRange(anim)
  const count = to - from + 1
  const at = (i: number) => `${(-i / n) * 100}%`
  const style = {
    '--x0': at(from),
    '--x1': at(to),
    '--x-still': at(paused ? 0 : from),
    '--s': spriteScale(sheet),
    // 일행이 겹쳐 설 때 작은 인물(아이)이 앞에 오도록 쓰는 겹침 순서이다.
    '--z': Math.round(10 * (2 - spriteScale(sheet))),
  } as CSSProperties
  const imgStyle: CSSProperties = { width: `${n * 100}%` }
  if (!paused) {
    const delay = phase > 0 && !once ? ` ${(-phase * (count / fps)).toFixed(3)}s` : ''
    imgStyle.animation = `sprite-play ${(count / fps).toFixed(3)}s steps(${count}, jump-none)${delay} ${once ? '1 forwards' : 'infinite'}`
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
