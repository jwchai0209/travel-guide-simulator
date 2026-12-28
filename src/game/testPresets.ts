import { autoFill, createItinerary } from './itinerary'
import type { Itinerary } from './itinerary'
import { withHighlights } from './highlight'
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
  // 날마다 가장 이른 장소를 하이라이트로 정한다. 놀이 단계에서 미니게임이 날마다 한 번 나온다.
  { id: 'minigame', labelKey: 'ui.test.preset_minigame', build: (g, ps) => withHighlights(autoFill(createItinerary(), g, ps, { perDay: 2 })) },
  // 하루 5곳까지 채운 빡빡한 일정이다.
  { id: 'tight', labelKey: 'ui.test.preset_tight', build: (g, ps) => autoFill(createItinerary(), g, ps, { perDay: 5 }) },
  // 하루 1곳만 넣은 느슨한 일정이다.
  { id: 'relaxed', labelKey: 'ui.test.preset_relaxed', build: (g, ps) => autoFill(createItinerary(), g, ps, { perDay: 1 }) },
]
