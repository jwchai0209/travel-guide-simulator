// 일정 설계 대화 흐름의 정식 그림이다. assets/dialogue 의 원본이 src/assets/dialogue 로 자동 반영된다.
const files = import.meta.glob('../assets/dialogue/**/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

// 폴더와 이름으로 그림 주소를 찾는다. 없으면 undefined이다.
export const dialogueArt = (path: string): string | undefined => files[`../assets/dialogue/${path}.webp`]

export type Mood = 'neutral' | 'happy' | 'sorry' | 'worry'

// 손님 상반신 그림이다. 손님 식별자와 표정으로 고른다. 표정 그림이 없으면 기본 표정을 쓴다.
export const portraitArt = (guestId: string, mood: Mood): string | undefined => dialogueArt(`portraits/${guestId}-${mood}`) ?? dialogueArt(`portraits/${guestId}-neutral`)

// 단계 표시줄 아이콘 파일 이름이다.
export const STEP_ART: Record<string, string> = {
  // 도시 선택 그림이 없어 도착 그림을 임시로 쓴다.
  city: 'steps/arrival',
  talk: 'steps/dialogue',
  prefs: 'steps/preferences',
  ticket: 'steps/flight',
  stay: 'steps/lodging',
  places: 'steps/place',
  confirm: 'steps/confirm',
}
