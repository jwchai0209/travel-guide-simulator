import { autoFill, createItinerary } from './itinerary'
import type { Itinerary } from './itinerary'
import { minigameOf } from './minigames'
import type { Guest, Place } from '../data/types'

// 테스트 페이지 전용 일정 사전 설정이다. 일반 플레이 흐름에서는 쓰지 않는다.
export interface TestPreset {
  id: string
  labelKey: string
  build: (guest: Guest, places: Place[]) => Itinerary
}

export const TEST_PRESETS: TestPreset[] = [
  // 필수 장소와 선호 태그 장소를 하루 3곳씩 채운다.
  { id: 'balanced', labelKey: 'ui.test.preset_balanced', build: (g, ps) => autoFill(createItinerary(), g, ps) },
  // 미니게임이 있는 장소를 먼저 넣는다. 놀이 단계에서 미니게임이 바로 나온다.
  { id: 'minigame', labelKey: 'ui.test.preset_minigame', build: (g, ps) => autoFill(createItinerary(), g, ps, { order: [...ps].sort((a, b) => Number(!!minigameOf(b)) - Number(!!minigameOf(a))), perDay: 2 }) },
  // 하루 5곳까지 채운 빡빡한 일정이다.
  { id: 'tight', labelKey: 'ui.test.preset_tight', build: (g, ps) => autoFill(createItinerary(), g, ps, { perDay: 5 }) },
  // 하루 1곳만 넣은 느슨한 일정이다.
  { id: 'relaxed', labelKey: 'ui.test.preset_relaxed', build: (g, ps) => autoFill(createItinerary(), g, ps, { perDay: 1 }) },
]
