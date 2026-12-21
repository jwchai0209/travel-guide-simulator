import { balance } from '../data/balance'
import type { Guest, Place } from '../data/types'

// 임시 수치이다. 밸런스 조정은 하지 않았다.
// 사진 타이밍 미니게임이 발동하는 장소이다. 전망대(언덕 전망 카페), 해변 산책로, 등대이다.
export const PHOTO_PLACE_IDS: string[] = balance.photo.placeIds
// 한 판에 발동하는 최대 횟수이다.
export const PHOTO_MAX_PER_RUN = balance.photo.maxPerRun
export const PHOTO_SHOTS = balance.photo.shots
// 게이지가 한 번 왕복하는 시간(ms)이다. 촬영이 진행될수록 빨라진다.
export const PHOTO_PERIODS: number[] = balance.photo.periods
// 가장 좋은 구간의 반폭이다. 게이지 전체를 1로 본다.
export const PHOTO_ZONE_HALF = balance.photo.zoneHalf
// 사진 태그 손님 보너스 비율이다.
export const PHOTO_TAG_BONUS = balance.photo.tagBonus

export interface PhotoEffect {
  stamina: number
  satisfaction: number
  cost: number
}

// 게이지 위치(0에서 1)로 한 장의 점수를 낸다. 중앙에서 멀수록 낮고 가장자리는 0점이다.
export function shotScore(pos: number): number {
  return Math.max(0, Math.round(100 * (1 - Math.max(0, Math.abs(pos - 0.5) - PHOTO_ZONE_HALF) / (0.5 - PHOTO_ZONE_HALF))))
}

// 시간(ms)으로 게이지 위치를 구한다. 0에서 1 사이를 삼각파로 오간다.
export function gaugePos(elapsed: number, period: number): number {
  const t = (elapsed % period) / period
  return t < 0.5 ? t * 2 : 2 - t * 2
}

export const averageScore = (shots: number[]) => (shots.length === 0 ? 0 : Math.round(shots.reduce((a, b) => a + b, 0) / shots.length))

// 점수를 수치 변화로 바꾼다. 건너뛰면 변화가 없다.
export function photoEffect(score: number, guest: Guest): PhotoEffect {
  const tagged = guest.preferredTags.includes('photo')
  const fx = balance.photo.effect
  const sat = (score - fx.satisfactionBase) / fx.satisfactionDivisor
  return {
    stamina: score >= fx.highScore ? fx.staminaGain : score < fx.lowScore ? -fx.staminaLoss : 0,
    satisfaction: Math.round((sat > 0 && tagged ? sat * PHOTO_TAG_BONUS : sat) * 10) / 10,
    cost: score >= fx.costSavingScore ? -fx.costSaving : score < fx.lowScore ? fx.costPenalty : 0,
  }
}

export const isPhotoPlace = (place: Place | undefined) => !!place && PHOTO_PLACE_IDS.includes(place.id)
