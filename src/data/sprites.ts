// 스프라이트 시트 목록. 시트는 assets/sprite/시트이름/동작.png 이고 한 칸은 128 곱하기 128이다.
const files = import.meta.glob('../../assets/sprite/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const urls = new Map(Object.entries(files).map(([path, url]) => [path.split('/').slice(-2).join('/').replace(/\.png$/, ''), url]))

export type SpriteAnim = 'walk' | 'talk' | 'joy' | 'disappointment' | 'move' | 'takeoff' | 'flight' | 'landing'

// 칸 수이다. 걷기와 탈것은 8칸이고 나머지는 4칸이다.
export const frameCount = (anim: SpriteAnim): number => (anim === 'talk' || anim === 'joy' || anim === 'disappointment' ? 4 : 8)

// 반복 구간이다. 걷기 시트는 앞 세 칸이 정면이라 옆모습 다섯 칸만 반복한다. 정지 자세는 첫 칸이다.
export const loopRange = (anim: SpriteAnim): [number, number] => (anim === 'walk' ? [3, 7] : [0, frameCount(anim) - 1])

export const spriteUrl = (sheet: string, anim: SpriteAnim): string | undefined => urls.get(`${sheet}/${anim}`)

const VARIANTS = ['01', '02', '03', '04']
const pickVariant = () => VARIANTS[Math.floor(Math.random() * VARIANTS.length)]

// 손님 id별 등장 인물이다. 손님을 배정할 때 한 번 정해 판 내내 같은 사람을 쓴다.
const CAST: Record<string, string[]> = {
  family: ['family-dad', 'family-mom', 'family-kid'],
  couple: ['couple-m', 'couple-f'],
  'solo-m': ['solo-m'],
  'solo-f': ['solo-f'],
  riddle: ['mystery'],
  fickle: ['fickle'],
}

export function guestSprites(guestId: string): string[] {
  return (CAST[guestId] ?? []).map((base) => `${base}-${pickVariant()}`).filter((s) => urls.has(`${s}/walk`))
}

// 기존 인게임 인물과 같은 시트이다. 제목 화면 행렬에 쓴다.
export const TITLE_SHEETS = ['existing-dad', 'existing-mom', 'existing-kid', 'existing-solo-f', 'existing-couple-m', 'existing-couple-f', 'existing-solo-m']

// 제목 화면 행렬의 걷기 설정이다. 칸 크기와 간격은 index.css의 .title-track 값과 같다.
// 걸음 한 바퀴는 반복 구간 5칸이고 이동 거리는 보폭이다. 보폭은 캐릭터 키(약 84px)의 0.65배로 잡은 추정값이다.
export const TITLE_WALK = { sprite: 96, gap: 8, fps: 6, stride: 54 }
// 걷는 속도(px/s)이다. 한 바퀴 거리를 한 바퀴 시간으로 나눈다.
const titleSpeed = () => (TITLE_WALK.stride * TITLE_WALK.fps) / (loopRange('walk')[1] - loopRange('walk')[0] + 1)
// 행렬 반 바퀴(시트 한 벌)를 지나가는 시간이다. 이 시간 동안 걷는 거리가 행렬 길이와 같다.
export const titleScrollSeconds = (count: number) => (count * (TITLE_WALK.sprite + TITLE_WALK.gap)) / titleSpeed()
// 걷기 시트의 마지막 걸음 때 발바닥 줄이다. 128칸 기준 아래에서 몇 번째 줄인지이다. 바닥선에 발을 맞출 때 쓴다.
export const FEET_ROW: Record<string, number> = { 'existing-dad': 119.8, 'existing-mom': 120.6, 'existing-kid': 120, 'existing-solo-f': 121.4, 'existing-couple-m': 118.8, 'existing-couple-f': 121.6, 'existing-solo-m': 120 }
// 발이 바닥선에 닿도록 아래로 내리는 픽셀이다.
export const feetDrop = (sheet: string, px: number): number => ((128 - (FEET_ROW[sheet] ?? 120.5)) / 128) * px

// 행인과 상인과 택시기사 시트이다. 번호는 1부터 3까지이다.
export type NpcRole = 'passerby' | 'adult' | 'elderly' | 'job' | 'merchant' | 'taxi'
export const npcSheet = (role: NpcRole, seed: string): string => {
  const n = ([...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % 3) + 1
  return `npc-${role}-0${n}`
}

// 이벤트 종류별 대화 상대이다. 긍정은 어른이나 노인, 중립은 행인, 부정은 상인, 특별은 직업인이다.
export const NPC_ROLE_BY_KIND: Record<string, NpcRole> = { positive: 'adult', neutral: 'passerby', negative: 'merchant', special: 'job' }

export type VehicleSheet = 'vehicle-taxi' | 'vehicle-bus' | 'vehicle-train' | 'vehicle-boat' | 'vehicle-plane'
