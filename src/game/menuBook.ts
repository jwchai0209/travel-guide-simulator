import { balance } from '../data/balance'

// 메뉴판 고르기. 손님이 말한 음식을 보여 주고 책처럼 넘기는 메뉴판에서 같은 음식 사진을 찾아 누른다. 순수 계산이다.
const B = balance.menu
export const MENU_SECS = B.secs
export const MENU_PAGES = B.pages
export const MENU_PER_PAGE = B.perPage

export interface Food {
  id: string
  name: string
  // 사진이 없을 때 쓰는 이모지이다. 사진은 assets/minigame/menu/foods 에 같은 식별자로 두면 자동으로 쓴다.
  emoji: string
}

export const FOODS: Food[] = [
  { id: 'ramen', name: '라멘', emoji: '🍜' },
  { id: 'sushi', name: '초밥', emoji: '🍣' },
  { id: 'pizza', name: '피자', emoji: '🍕' },
  { id: 'burger', name: '햄버거', emoji: '🍔' },
  { id: 'fries', name: '감자튀김', emoji: '🍟' },
  { id: 'hotdog', name: '핫도그', emoji: '🌭' },
  { id: 'sandwich', name: '샌드위치', emoji: '🥪' },
  { id: 'taco', name: '타코', emoji: '🌮' },
  { id: 'salad', name: '샐러드', emoji: '🥗' },
  { id: 'pasta', name: '파스타', emoji: '🍝' },
  { id: 'curry', name: '카레', emoji: '🍛' },
  { id: 'stew', name: '전골', emoji: '🍲' },
  { id: 'bento', name: '도시락', emoji: '🍱' },
  { id: 'riceball', name: '주먹밥', emoji: '🍙' },
  { id: 'dumpling', name: '만두', emoji: '🥟' },
  { id: 'tempura', name: '새우튀김', emoji: '🍤' },
  { id: 'chicken', name: '닭다리', emoji: '🍗' },
  { id: 'steak', name: '스테이크', emoji: '🥩' },
  { id: 'cake', name: '케이크', emoji: '🍰' },
  { id: 'cupcake', name: '컵케이크', emoji: '🧁' },
  { id: 'donut', name: '도넛', emoji: '🍩' },
  { id: 'cookie', name: '쿠키', emoji: '🍪' },
  { id: 'icecream', name: '아이스크림', emoji: '🍦' },
  { id: 'coffee', name: '커피', emoji: '☕' },
  { id: 'boba', name: '버블티', emoji: '🧋' },
  { id: 'juice', name: '과일 주스', emoji: '🍹' },
]

export interface Menu {
  // 메뉴판 쪽이다. 쪽마다 음식 perPage개이다.
  pages: Food[][]
  target: Food
  // 목표 음식이 있는 쪽 번호이다.
  targetPage: number
}

const shuffle = <T,>(a: T[], rnd: () => number): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

// 음식을 섞어 쪽마다 나눈다. 목표는 그중 하나이고 시작 쪽이 아닌 쪽에 놓일 확률이 높다.
export function makeMenu(rnd: () => number = Math.random, pages = MENU_PAGES, perPage = MENU_PER_PAGE): Menu {
  const picked = shuffle(FOODS, rnd).slice(0, pages * perPage)
  const split: Food[][] = Array.from({ length: pages }, (_p, i) => picked.slice(i * perPage, (i + 1) * perPage))
  const target = picked[Math.floor(rnd() * picked.length)]
  return { pages: split, target, targetPage: split.findIndex((p) => p.some((f) => f.id === target.id)) }
}

// 점수(0에서 100). 찾으면 기본에 남은 시간 몫을 더하고 틀린 횟수만큼 깎는다. 못 찾으면 0이다.
export function menuScore(found: boolean, wrongs: number, leftSecs: number, secs = MENU_SECS): number {
  if (!found) return 0
  const ratio = Math.min(1, Math.max(0, leftSecs / secs))
  const raw = 100 - B.timeShare + B.timeShare * ratio - wrongs * B.wrongPenalty
  return Math.round(Math.max(B.floor, Math.min(100, raw)))
}
