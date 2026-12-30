import { RESERVE_TICKET, TICKET_GROUPS, tickets } from '../data/flights'
import type { Ticket } from '../data/types'
import { hashSeed, mulberry32 } from './rng'

// 항공권 선착순(코덱스 .report/plan-ticket-rush2-2026-12-30.md). 판마다 묶음 다섯 곳에서 두 장씩 열 장을 뽑는다.
// 수요점이 높은 표부터 닫힌다. 수요점은 (22 - 가격 만원) + (19 - 도착 시) + (출발 시 - 10)이다. 동점은 표 번호 순이다.
// 순위 r 의 마감은 5000 + 500 x (r - 1) 밀리초이다. 처음 5초는 모두 살 수 있다. 모두 놓치면 예비석이다.
export const RUSH_FIRST_MS = 5000
export const RUSH_STEP_MS = 500
const PAIRS: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]

export interface RushTicket {
  ticket: Ticket
  demand: number
  closeAt: number
}

export const demandOf = (t: Ticket): number => (22 - t.pricePerPerson / 10000) + (19 - t.arrivalMinute / 60) + (t.departureMinute / 60 - 10)

// 판 시드로 열 장을 뽑고 마감 시각을 정한다. 같은 시드는 같은 열 장과 같은 순서이다.
export function drawRush(seed: number): RushTicket[] {
  const picked: Ticket[] = []
  for (const g of TICKET_GROUPS) {
    const list = tickets.filter((t) => t.group === g).sort((a, b) => a.grade.localeCompare(b.grade))
    const r = mulberry32(hashSeed(`${seed >>> 0}:rush2/${g}`))()
    const [i, j] = PAIRS[Math.floor(r * PAIRS.length) % PAIRS.length]
    picked.push(list[i], list[j])
  }
  const ranked = [...picked].sort((a, b) => demandOf(b) - demandOf(a) || a.grade.localeCompare(b.grade))
  return ranked.map((ticket, r) => ({ ticket, demand: demandOf(ticket), closeAt: RUSH_FIRST_MS + RUSH_STEP_MS * r }))
}

// 경과 밀리초에 아직 살 수 있는 표인지 본다. 마감과 같으면 매진이다.
export const isOpen = (t: RushTicket, elapsedMs: number): boolean => elapsedMs < t.closeAt
export const RUSH_RESERVE = RESERVE_TICKET
export const rushEndMs = (list: RushTicket[]): number => Math.max(...list.map((t) => t.closeAt))
