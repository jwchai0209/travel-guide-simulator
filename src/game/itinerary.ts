import type { Guest, Place } from '../data/types'

export interface DayPlan {
  start: number
  end: number
  placeIds: string[]
}

export interface Itinerary {
  nights: number
  days: DayPlan[]
}

// 장소 사이 이동 시간은 임시로 30분 고정한다. 실제 이동 시간 데이터는 이후 세션에서 붙인다.
export const TRAVEL_MINUTES = 30
export const MIN_NIGHTS = 1
export const MAX_NIGHTS = 5

const newDay = (guest: Guest): DayPlan => ({ start: guest.earliestStart, end: guest.latestEnd, placeIds: [] })

export function createItinerary(guest: Guest, nights: number): Itinerary {
  return { nights, days: Array.from({ length: nights + 1 }, () => newDay(guest)) }
}

// 날짜가 줄면 뒤쪽 날짜를 버리고, 늘면 손님 기본 시간으로 새 날짜를 붙인다.
export function resizeItinerary(it: Itinerary, guest: Guest, nights: number): Itinerary {
  const days = it.days.slice(0, nights + 1)
  while (days.length < nights + 1) days.push(newDay(guest))
  return { nights, days }
}

export const stayMinutes = (day: DayPlan, places: Place[]) =>
  day.placeIds.reduce((sum, id) => sum + (places.find((p) => p.id === id)?.stayMinutes ?? 0), 0)

export const travelMinutes = (day: DayPlan) => Math.max(0, day.placeIds.length - 1) * TRAVEL_MINUTES

export const availableMinutes = (day: DayPlan) => (day.end - day.start) * 60

export function dayWarnings(day: DayPlan, guest: Guest, places: Place[]): string[] {
  const warnings: string[] = []
  if (day.end <= day.start) warnings.push('해산 시간이 집결 시간보다 빠르거나 같습니다.')
  else if (stayMinutes(day, places) + travelMinutes(day) > availableMinutes(day)) warnings.push('필요 시간이 가능 시간을 넘습니다.')
  if (day.start < guest.earliestStart) warnings.push(`집결 시간이 손님 소화 가능 시작(${guest.earliestStart}시)보다 이릅니다.`)
  if (day.end > guest.latestEnd) warnings.push(`해산 시간이 손님 소화 가능 끝(${guest.latestEnd}시)보다 늦습니다.`)
  return warnings
}
