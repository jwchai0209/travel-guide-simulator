import menu from '../data/mealMenu.json'
import { mulberry32 } from './rng'

// 오늘의 정식. 손님의 조건(먹고 싶은 종류와 한 사람 예산)을 둘 다 맞는 한 상을 세 후보 중 고른다(코덱스 하루 구조 기획).
// 다섯 문제이고 문제마다 조건 하나당 10점이다. 만점은 100점이다. 문제와 후보는 시드로 정해져 같은 시드는 같은 문제를 낸다.
export interface Dish {
  id: string
  icon: string
  name: string
  kind: string
  price: number
}
export interface MealRound {
  kind: string
  cap: number
  options: Dish[]
  answer: string
}
export const MEAL_ROUNDS = 5
export const MEAL_POINT = 10
const DISHES = menu.dishes as Dish[]

export function makeMealRounds(seed: number, n = MEAL_ROUNDS): MealRound[] {
  const r = mulberry32(seed)
  const out: MealRound[] = []
  for (let guard = 0; out.length < n && guard < 500; guard++) {
    const answer = DISHES[Math.floor(r() * DISHES.length)]
    // 예산은 정답 가격을 천 원 단위로 올린 값이다.
    const cap = Math.ceil((answer.price + 1) / 1000) * 1000
    const pricey = DISHES.filter((d) => d.kind === answer.kind && d.price > cap)
    const offKind = DISHES.filter((d) => d.kind !== answer.kind && d.price <= cap)
    if (pricey.length === 0 || offKind.length === 0) continue
    if (out.some((x) => x.answer === answer.id)) continue
    const a = pricey[Math.floor(r() * pricey.length)]
    const b = offKind[Math.floor(r() * offKind.length)]
    const options = [answer, a, b]
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[options[i], options[j]] = [options[j], options[i]]
    }
    out.push({ kind: answer.kind, cap, options, answer: answer.id })
  }
  return out
}

// 고른 한 상의 점수이다. 종류가 맞으면 10, 예산 안이면 10이다.
export const mealPoints = (round: MealRound, dishId: string | null): number => {
  const d = round.options.find((x) => x.id === dishId)
  if (!d) return 0
  return (d.kind === round.kind ? MEAL_POINT : 0) + (d.price <= round.cap ? MEAL_POINT : 0)
}
