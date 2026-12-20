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
// 변형이 하나뿐인 시트는 번호를 고정한다. 커플은 어깨에 기대는 한 장 시트이다.
const FIXED_VARIANT: Record<string, string> = { 'couple-lean': '01' }
const pickVariant = (base: string) => FIXED_VARIANT[base] ?? VARIANTS[Math.floor(Math.random() * VARIANTS.length)]

// 손님 id별 등장 인물이다. 손님을 배정할 때 한 번 정해 판 내내 같은 사람을 쓴다.
const CAST: Record<string, string[]> = {
  family: ['family-dad', 'family-mom', 'family-kid'],
  couple: ['couple-lean'],
  'solo-m': ['solo-m'],
  'solo-f': ['solo-f'],
  riddle: ['mystery'],
  fickle: ['fickle'],
}

export function guestSprites(guestId: string): string[] {
  return (CAST[guestId] ?? []).map((base) => `${base}-${pickVariant(base)}`).filter((s) => urls.has(`${s}/walk`))
}

// 기존 인게임 인물과 같은 시트이다. 제목 화면 행렬에 쓴다.
export const TITLE_SHEETS = ['existing-dad', 'existing-mom', 'existing-kid', 'existing-solo-f', 'existing-couple-m', 'existing-couple-f', 'existing-solo-m']

// 제목 화면 행렬의 걷기 설정이다. 칸 크기와 간격은 index.css의 .title-track 값과 같다.
// 걸음 한 바퀴는 반복 구간 5칸이고 이동 거리는 보폭이다. 보폭은 캐릭터 키(약 84px)의 0.65배로 잡은 추정값이다.
export const TITLE_WALK = { gap: 8, fps: 6, strideCell: 0.47 }

// 전역 인물 크기 기준이다. 가족 아빠의 칸 한 변이 기준 크기이고 지난 크기 96px의 3배이다.
// 인물 키는 칸 안에서 모든 시트가 비슷해서(약 110/128) 칸 크기에 배율을 곱하면 그대로 키 비율이 된다.
export const SPRITE_UNIT = 288

// 시트 이름으로 정하는 배율이다. 여성 0.8, 남성 1.0에서 1.2, 어린이 0.4이다.
// 같은 남성 안에서는 가족 아빠 1.0, 커플 남성 1.1, 혼자 남성 1.2이다. 성별이 없는 시트(수수께끼, 변덕, 행인류 NPC)는 1.0이다.
export function spriteScale(sheet: string): number {
  if (/kid/.test(sheet)) return 0.4
  if (/couple-lean/.test(sheet)) return 1.1
  if (/(mom|-f$|-f-|couple-f|solo-f)/.test(sheet)) return 0.8
  if (/solo-m/.test(sheet)) return 1.2
  if (/couple-m/.test(sheet)) return 1.1
  return 1
}

// 반복 걷기 한 바퀴(5칸)가 땅에 닿은 발을 미는 거리는 칸 한 변의 0.47배이다. 시트 발끝 폭을 재서 얻은 값이다.
// 행렬은 한 속도로 흐르므로 작은 인물은 걸음을 빨리 하고 큰 인물은 천천히 한다. 그래야 발이 미끄러지지 않는다.
export const titleSpeed = () => TITLE_WALK.strideCell * SPRITE_UNIT * (TITLE_WALK.fps / (loopRange('walk')[1] - loopRange('walk')[0] + 1))
export const titleFps = (sheet: string) => Math.min(16, Math.max(3, TITLE_WALK.fps / spriteScale(sheet)))
// 행렬 한 벌을 지나가는 시간이다. 이 시간 동안 걷는 거리가 행렬 길이와 같다.
export const titleScrollSeconds = (sheets: string[]) => sheets.reduce((a, s) => a + SPRITE_UNIT * spriteScale(s) + TITLE_WALK.gap, 0) / titleSpeed()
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

// 스프라이트 방향표이다. 걷기와 이동 시트가 바라보는 방향을 시트 이름별로 적는다. 세션63 방향표 75건이다.
// e 동, w 서, se 남동, sw 남서, s 남, front 정면이다.
export type Facing = 'e' | 'w' | 'se' | 'sw' | 's' | 'front'
const FACING: Record<string, Facing> = {
  'couple-f-01': 'sw', 'couple-f-02': 'sw', 'couple-f-03': 'sw',
  'couple-f-04': 'sw', 'couple-lean-01': 'e', 'couple-m-01': 'w',
  'couple-m-02': 's', 'couple-m-03': 'w', 'couple-m-04': 'sw',
  'existing-couple-f': 's', 'existing-couple-m': 'e', 'existing-dad': 'sw',
  'existing-kid': 'sw', 'existing-mom': 'sw', 'existing-solo-f': 'se',
  'existing-solo-m': 'front', 'family-dad-01': 'w', 'family-dad-02': 'sw',
  'family-dad-03': 'sw', 'family-dad-04': 'sw', 'family-kid-01': 'e',
  'family-kid-02': 's', 'family-kid-03': 'w', 'family-kid-04': 'w',
  'family-mom-01': 'sw', 'family-mom-02': 'sw', 'family-mom-03': 'sw',
  'family-mom-04': 'sw', 'fickle-01': 'se', 'fickle-02': 'front',
  'fickle-03': 'w', 'fickle-04': 'w', 'guest-new-01': 'w',
  'guest-new-02': 'w', 'guest-new-03': 'front', 'guest-new-04': 'sw',
  'guest-new-05': 'w', 'guest-new-06': 'sw', 'guest-new-07': 'sw',
  'guest-new-08': 's', 'mystery-01': 'sw', 'mystery-02': 'w',
  'mystery-03': 'se', 'mystery-04': 'sw', 'npc-adult-01': 'w',
  'npc-adult-02': 'sw', 'npc-adult-03': 'w', 'npc-elderly-01': 's',
  'npc-elderly-02': 'sw', 'npc-elderly-03': 'w', 'npc-job-01': 'w',
  'npc-job-02': 's', 'npc-job-03': 's', 'npc-merchant-01': 'sw',
  'npc-merchant-02': 'w', 'npc-merchant-03': 'sw', 'npc-passerby-01': 'sw',
  'npc-passerby-02': 'w', 'npc-passerby-03': 'sw', 'npc-taxi-01': 'w',
  'npc-taxi-02': 'w', 'npc-taxi-03': 'front', 'solo-f-01': 'sw',
  'solo-f-02': 'sw', 'solo-f-03': 'sw', 'solo-f-04': 'w',
  'solo-m-01': 'se', 'solo-m-02': 's', 'solo-m-03': 's',
  'solo-m-04': 'sw', 'vehicle-plane': 'e', 'vehicle-train': 'e',
  'vehicle-taxi': 'e', 'vehicle-bus': 'e', 'vehicle-boat': 'e'
}
// 시트가 바라보는 좌우 성분이다. 오른쪽이 1이고 왼쪽이 -1이다. 정면과 남은 좌우 성분이 없어 0이다.
// 방향표에 없는 시트는 오른쪽(1)으로 보고 기존 동작을 유지한다.
const sideOf = (sheet: string): -1 | 0 | 1 => {
  const f = FACING[sheet]
  if (!f) return 1
  return f === 'e' || f === 'se' ? 1 : f === 'w' || f === 'sw' ? -1 : 0
}
// 왼쪽으로 가는지 여부를 받아 좌우 반전이 필요한지 정한다. 시트와 이동의 좌우 성분이 반대일 때만 뒤집는다.
export const needsFlip = (sheet: string, movingLeft: boolean): boolean => {
  const side = sideOf(sheet)
  if (side === 0) return false
  return movingLeft ? side === 1 : side === -1
}
