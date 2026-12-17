import businessUrl from './assets/tickets/ticket-business.svg'
import economyUrl from './assets/tickets/ticket-economy.svg'
import type { Ticket } from './data/types'
import { formatMinute, formatWon } from './game/itinerary'
import { t } from './strings'

interface Props {
  ticket: Ticket
  size: number
  selected: boolean
  onPick: () => void
}

// 비행기 티켓 그림 위에 도착 시간과 출발 시간과 가격을 얹는다.
export default function TicketCard({ ticket, size, selected, onPick }: Props) {
  const business = ticket.grade === 'business'
  return (
    <button type="button" className={`ticket ${business ? 'business' : 'economy'} ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onPick}>
      <img className="ticket-bg" src={business ? businessUrl : economyUrl} alt="" />
      <span className="ticket-class">{ticket.name}</span>
      <span className="ticket-body">
        <span className="ticket-row"><em>{t('ui.planner.ticket_arrival')}</em><strong>{formatMinute(ticket.arrivalMinute)}</strong></span>
        <span className="ticket-row"><em>{t('ui.planner.ticket_departure')}</em><strong>{formatMinute(ticket.departureMinute)}</strong></span>
      </span>
      <span className="ticket-price">
        <strong>{formatWon(ticket.pricePerPerson)}</strong>
        <em>{t('ui.planner.ticket_total', { size, total: formatWon(ticket.pricePerPerson * size) })}</em>
      </span>
    </button>
  )
}
