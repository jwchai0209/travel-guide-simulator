import { t } from '../strings'

// 적합 시간대를 보여 줄 때 쓰는 구간 이름이다. 시작 시각이 이르는 순서이다. 이름은 스트링 파일에 있다.
const DAY_PARTS: { from: number; key: string }[] = [
  { from: 0, key: 'ui.daypart.dawn' },
  { from: 6, key: 'ui.daypart.morning' },
  { from: 11, key: 'ui.daypart.noon' },
  { from: 14, key: 'ui.daypart.afternoon' },
  { from: 18, key: 'ui.daypart.evening' },
  { from: 21, key: 'ui.daypart.night' },
]

export function dayPartName(hour: number): string {
  const part = [...DAY_PARTS].reverse().find((p) => hour >= p.from) ?? DAY_PARTS[0]
  return t(part.key)
}

// 적합 시간대가 걸치는 구간들의 분 범위이다. 시작 시각이 이 범위 안이면 적합하다. 끝은 그 구간의 끝까지이다.
export function partRange(fromHour: number, toHour: number): { from: number; to: number } {
  const idx = (h: number) => DAY_PARTS.reduce((k, p, i) => (h >= p.from ? i : k), 0)
  const a = idx(fromHour)
  const b = idx(Math.max(fromHour, toHour - 0.01))
  const end = b + 1 < DAY_PARTS.length ? DAY_PARTS[b + 1].from : 24
  return { from: DAY_PARTS[a].from * 60, to: end * 60 }
}

// 적합 시간대의 구간 이름만 돌려준다. 한 구간이면 그 이름이고 아니면 두 이름을 잇는다.
export function bestPartsName(fromHour: number, toHour: number): string {
  const a = dayPartName(fromHour)
  const b = dayPartName(Math.max(fromHour, toHour - 0.01))
  return a === b ? a : `${a}부터 ${b}까지`
}

// 시작 시와 끝 시로 구간 이름 문구를 만든다. 끝 시는 그 시각 직전까지이다.
export function bestHoursText(fromHour: number, toHour: number): string {
  const a = dayPartName(fromHour)
  const b = dayPartName(Math.max(fromHour, toHour - 0.01))
  return a === b ? t('ui.planner.table_best_one', { part: a }) : t('ui.planner.table_best_hours', { from: a, to: b })
}

// 시간표에 크게 나눠 보여 주는 시간대이다. 시작 시와 끝 시는 0시 기준이다.
export const DAY_BANDS: { from: number; to: number; key: string }[] = [
  { from: 6, to: 11, key: 'ui.daypart.morning' },
  { from: 11, to: 14, key: 'ui.daypart.noon' },
  { from: 14, to: 18, key: 'ui.daypart.afternoon' },
  { from: 18, to: 21, key: 'ui.daypart.evening' },
  { from: 21, to: 23, key: 'ui.daypart.night' },
]
