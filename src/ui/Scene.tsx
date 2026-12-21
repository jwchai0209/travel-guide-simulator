import type { CSSProperties } from 'react'
import { feetDrop, spriteScale } from '../data/sprites'
import type { SceneDef } from '../data/scenes'
import Sprite from './Sprite'

// 바닥선 아래로 내려가는 칸의 여백이다. 발이 바닥선에 닿도록 칸을 아래로 내리므로 이만큼 비워 둔다.
const GROUND = 12
const CELL = 128

interface SceneProps {
  scene: SceneDef
  // 역할별 시트 이름이다. castFor 가 만든다.
  cast: Record<string, string>
  // 반전하면 가로 좌표가 뒤집히고 모든 인물이 반대쪽을 본다. 걷기는 왼쪽으로 가는 장면이 된다.
  flip?: boolean
  paused?: boolean
  // 바닥선과 기준점을 그린다. 좌표를 맞출 때 쓴다.
  guides?: boolean
  className?: string
}

// 협동 장면이다. 인물마다 시트와 좌표와 박자를 다르게 해서 한 장면으로 조합한다.
// 크기는 부모의 가로 폭을 따른다. 좌표는 장면 폭 대비 비율로 바뀐다.
export default function Scene({ scene, cast, flip = false, paused = false, guides = false, className }: SceneProps) {
  const w = scene.width
  const h = scene.height + GROUND
  return (
    <div className={`scene ${className ?? ''}`} style={{ aspectRatio: `${w} / ${h}` }}>
      {guides && <span className="scene-ground" style={{ bottom: `${(GROUND / h) * 100}%` }} />}
      {scene.members.map((m) => {
        const sheet = cast[m.role]
        if (!sheet) return null
        const size = CELL * spriteScale(sheet)
        const cx = flip ? w - m.x : m.x
        const style: CSSProperties = {
          left: `${((cx - size / 2) / w) * 100}%`,
          bottom: `${((GROUND + m.y - feetDrop(sheet, size)) / h) * 100}%`,
          width: `${(size / w) * 100}%`,
          // 위에 있는 z 가 앞이다. 같은 z 안에서는 바닥선에 가까운 쪽, 곧 y가 작은 쪽이 앞이다.
          zIndex: m.z * 1000 + Math.round(500 - m.y),
        }
        return (
          <span key={m.role} className="scene-member" style={style}>
            <Sprite sheet={sheet} anim={scene.anim} flip={flip} fps={scene.fps} phase={m.phase} paused={paused} />
            {guides && <span className="scene-pivot" />}
          </span>
        )
      })}
    </div>
  )
}
