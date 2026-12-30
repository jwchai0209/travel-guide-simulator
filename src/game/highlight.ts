import type { Place } from '../data/types'
import type { Itinerary } from './itinerary'
import { MINI_ENGINES, miniGameFor, variantFor } from './minigames'
import type { MiniGame, MiniKind } from './minigames'
import { hashSeed, mulberry32, streamRng } from './rng'
import { STREAM } from './runRecord'
import { MEAL_ALWAYS } from '../data/segments'

// 날짜마다 뽑힌 엔진이다. 같은 시드는 같은 순서를 낸다. 하이라이트를 어느 날에 두는지와 상관없이 날짜 번호로 정해진다.
// 엔진 수보다 날이 많으면 다 쓴 뒤 다시 섞는다. 한 묶음 안에서는 같은 엔진이 두 번 나오지 않는다.
export function highlightEngines(seed: number, days: number, engines: readonly MiniKind[] = MINI_ENGINES): MiniKind[] {
  const rnd = streamRng(seed, STREAM.minigame)
  const out: MiniKind[] = []
  while (out.length < days) {
    const bag = [...engines]
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[bag[i], bag[j]] = [bag[j], bag[i]]
    }
    out.push(...bag)
  }
  return out.slice(0, days)
}

// 그날의 하이라이트 장소이다. 그날 일정에 실제로 놓인 장소일 때만 유효하다. 일정에서 빠진 장소는 없는 것으로 본다.
export function highlightOf(it: Itinerary, day: number): string | null {
  const d = it.days[day]
  const id = d?.highlight
  return id && d.placements.some((pl) => pl.placeId === id) ? id : null
}

// 그날의 하이라이트 놀이이다. 하이라이트가 없으면 null이다.
export function highlightGame(seed: number, it: Itinerary, day: number, places: Place[]): MiniGame | null {
  const id = highlightOf(it, day)
  const place = id ? places.find((p) => p.id === id) : undefined
  if (!place) return null
  // 항구 해산물 식당거리에서 식사를 하이라이트로 정하면 오늘의 정식이다. 그날 엔진 자리는 쓰지 않고 넘긴다.
  if (MEAL_ALWAYS.includes(place.id)) return miniGameFor('meal', place)
  const kind = highlightEngines(seed, it.days.length)[day]
  const roll = mulberry32(hashSeed(`${seed >>> 0}:variant:${day}`))()
  return miniGameFor(kind, place, variantFor(kind, roll))
}

// 날마다 가장 이른 장소를 하이라이트로 정한다. 테스트 사전 설정과 자동 완성이 쓴다. 이미 정한 날은 그대로 둔다.
export function withHighlights(it: Itinerary): Itinerary {
  return {
    ...it,
    days: it.days.map((d) => {
      if (d.highlight && d.placements.some((pl) => pl.placeId === d.highlight)) return d
      const first = [...d.placements].sort((a, b) => a.startMinute - b.startMinute)[0]
      return first ? { ...d, highlight: first.placeId } : d
    }),
  }
}
