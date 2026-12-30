import raw from './flights.json'
import type { Ticket, TicketGrade } from './types'

// 항공권 표 풀이다(코덱스 .report/plan-ticket-rush2-2026-12-30.md, 2026-12-31 사용자 승인). 묶음 A에서 E까지 네 장씩 스무 장이다.
// A 실속, B 이른 귀국, C 늦은 도착, D 양 끝날 시내 시간이 긴 표, E 비즈니스이다. 판마다 묶음에서 두 장씩 열 장을 뽑는다.
// 옛 등급 이름(business, economy1, economy2, economy3)은 같은 운임과 시각의 표 번호로 읽는다. 옛 저장과 기록이 이어진다.
interface FlightRow {
  grade: string
  group: string
  airline: string
  cls: 'economy' | 'business'
  arrivalHour: number
  departureHour: number
  pricePerPerson: number
}
interface FlightData {
  defaultGrade: string
  aliases: Record<string, string>
  reserve: string
  tickets: FlightRow[]
}

const CLASS_NAME: Record<FlightRow['cls'], string> = { economy: '이코노미', business: '비즈니스' }

function validate(d: FlightData): FlightData {
  const ids = new Set<string>()
  for (const t of d.tickets) {
    if (ids.has(t.grade)) throw new Error(`flights.json: 표 번호 ${t.grade} 가 겹침`)
    ids.add(t.grade)
    if (!(t.arrivalHour >= 0 && t.arrivalHour < 24) || !(t.departureHour > 0 && t.departureHour <= 24)) throw new Error(`flights.json: ${t.grade}의 도착이나 출발 시각이 하루 밖`)
    if (!(t.pricePerPerson >= 0)) throw new Error(`flights.json: ${t.grade}의 가격이 없거나 음수`)
  }
  for (const [a, id] of Object.entries(d.aliases)) if (!ids.has(id)) throw new Error(`flights.json: 옛 등급 ${a} 의 표 ${id} 가 없음`)
  if (!ids.has(d.defaultGrade)) throw new Error(`flights.json: 알 수 없는 기본 표 ${d.defaultGrade}`)
  if (!ids.has(d.reserve)) throw new Error(`flights.json: 알 수 없는 예비석 표 ${d.reserve}`)
  return d
}

const data = validate(raw as FlightData)

// 티켓은 첫날 공항 도착 시각과 마지막날 공항 출발 시각을 정한다. 시각은 0시 기준 분 단위로 바꿔 둔다.
export const tickets: Ticket[] = data.tickets.map((t) => ({
  grade: t.grade,
  group: t.group,
  airline: t.airline,
  cls: t.cls,
  name: `${t.grade} ${t.airline} ${CLASS_NAME[t.cls]}`,
  arrivalMinute: t.arrivalHour * 60,
  departureMinute: t.departureHour * 60,
  pricePerPerson: t.pricePerPerson,
}))
export const DEFAULT_TICKET: TicketGrade = data.defaultGrade
export const RESERVE_TICKET: TicketGrade = data.reserve
export const TICKET_GROUPS = ['A', 'B', 'C', 'D', 'E'] as const
// 옛 등급 이름도 받는다. 모르는 번호는 기본 표이다.
export const ticketByGrade = (g: TicketGrade): Ticket => tickets.find((t) => t.grade === (data.aliases[g] ?? g)) ?? tickets.find((t) => t.grade === data.defaultGrade)!

// 아는 표 번호이거나 옛 등급 이름이다. 일정 검사가 쓴다.
export const isKnownTicket = (g: string): boolean => tickets.some((t) => t.grade === g) || g in data.aliases
