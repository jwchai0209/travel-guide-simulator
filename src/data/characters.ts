// 인게임 캐릭터 그림. 파일 이름은 인물-계절-복장.webp이다. 계절은 오늘 날짜의 달로 정하고 그림이 없는 계절은 겨울로 대신한다. 용량 때문에 지금은 겨울 그림만 넣었다. 복장은 배정할 때마다 고른다.
const files = import.meta.glob('../assets/characters/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const byName = new Map(Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -5), url]))

// 손님 id별 등장 인물이다. 가족은 세 명이 함께 나온다. 히든 손님은 그림이 없어 이모지를 쓴다.
const MEMBERS: Record<string, string[]> = {
  family: ['dad', 'mom', 'kid'],
  couple: ['couple-man', 'couple-woman'],
  'solo-m': ['solo-man'],
  'solo-f': ['solo-traveler'],
}

const LOOKS = ['normal', 'stylish', 'fashion-terrorist']
const LOOK_WEIGHTS = [6, 3, 1]

const season = (month: number) => (month >= 2 && month <= 4 ? 'spring' : month >= 5 && month <= 7 ? 'summer' : month >= 8 && month <= 10 ? 'autumn' : 'winter')

function pickLook(): string {
  let r = Math.random() * LOOK_WEIGHTS.reduce((a, b) => a + b, 0)
  for (let i = 0; i < LOOKS.length; i++) if ((r -= LOOK_WEIGHTS[i]) < 0) return LOOKS[i]
  return LOOKS[0]
}

export function guestPortraits(guestId: string, now = new Date()): string[] {
  const look = pickLook()
  const s = season(now.getMonth())
  return (MEMBERS[guestId] ?? []).map((m) => (byName.get(`${m}-${s}-${look}`) ?? byName.get(`${m}-winter-${look}`))).filter((u): u is string => !!u)
}
