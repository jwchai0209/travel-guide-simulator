import data from './scenes.json'
import type { SpriteAnim } from './sprites'

// 협동 장면 데이터이다. 캐릭터 시트를 좌표로 조합한다.
// 좌표 단위는 기준 칸 128 픽셀이다. x는 발 중심의 가로 위치이고 y는 바닥선에서 위로 올린 높이이다.
// z가 클수록 앞에 온다. z가 같으면 y가 작은 쪽, 곧 화면 아래쪽이 앞에 온다.
// phase는 걸음과 동작이 시작하는 위치이다. 0에서 1 사이이고 인물마다 어긋나게 해서 박자를 흩는다.
export interface SceneMember {
  role: string
  // 시트 이름에서 변형 번호를 뺀 값이다. 예시는 family-dad 이다.
  base: string
  x: number
  y: number
  z: number
  phase: number
}

export interface SceneDef {
  id: string
  guest: string
  anim: SpriteAnim
  fps: number
  width: number
  height: number
  members: SceneMember[]
}

export const scenes = data as SceneDef[]
export const VARIANTS = ['01', '02', '03', '04']

export const sceneById = (id: string): SceneDef | undefined => scenes.find((s) => s.id === id)

// 역할별 시트 이름을 정한다. variant가 random이면 역할마다 변형을 따로 뽑는다.
export function castFor(scene: SceneDef, variant: string): Record<string, string> {
  const cast: Record<string, string> = {}
  for (const m of scene.members) {
    const v = variant === 'random' ? VARIANTS[Math.floor(Math.random() * VARIANTS.length)] : variant
    cast[m.role] = `${m.base}-${v}`
  }
  return cast
}
