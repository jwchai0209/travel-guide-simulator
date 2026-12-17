import raw from './flights.json'
import type { Ticket, TicketGrade } from './types'

interface FlightData {
  defaultGrade: TicketGrade
  tickets: { grade: TicketGrade; name: string; arrivalHour: number; departureHour: number; pricePerPerson: number }[]
}

const GRADES: TicketGrade[] = ['business', 'economy1', 'economy2', 'economy3']

function validate(d: FlightData): FlightData {
  for (const g of GRADES) if (d.tickets.filter((t) => t.grade === g).length !== 1) throw new Error(`flights.json: 등급 ${g} 티켓이 하나가 아님`)
  for (const t of d.tickets) {
    if (!(t.arrivalHour >= 0 && t.arrivalHour < 24) || !(t.departureHour > 0 && t.departureHour <= 24)) throw new Error(`flights.json: ${t.grade}의 도착이나 출발 시각이 하루 밖`)
    if (!(t.pricePerPerson >= 0)) throw new Error(`flights.json: ${t.grade}의 가격이 없거나 음수`)
  }
  if (!GRADES.includes(d.defaultGrade)) throw new Error(`flights.json: 알 수 없는 기본 등급 ${d.defaultGrade}`)
  return d
}

const data = validate(raw as FlightData)

// 티켓은 첫날 공항 도착 시각과 마지막날 공항 출발 시각을 정한다. 시각은 0시 기준 분 단위로 바꿔 둔다.
export const tickets: Ticket[] = data.tickets.map((t) => ({
  grade: t.grade,
  name: t.name,
  arrivalMinute: t.arrivalHour * 60,
  departureMinute: t.departureHour * 60,
  pricePerPerson: t.pricePerPerson,
}))
export const DEFAULT_TICKET = data.defaultGrade
export const ticketByGrade = (g: TicketGrade) => tickets.find((t) => t.grade === g)!
