import type { Ticket } from './data/types'
import { formatMinute, formatWon } from './game/itinerary'
import { t } from './strings'
import { ticketBg } from './ui/resources'

interface Props {
  ticket: Ticket
  size: number
  selected: boolean
  onPick: () => void
  // 선택 아이콘을 눌러 이 항공권으로 확정하고 다음 단계로 간다.
  onConfirm?: () => void
}

// CMP-TICKET-01. 등급별 항공권 배경 위에 도착과 출발 시간과 가격을 얹는다. 글자는 배경에 없다.
export default function TicketCard({ ticket, size, selected, onPick, onConfirm }: Props) {
  return (
    <div className="ticket-wrap">
    <button type="button" className="ticket" data-grade={ticket.grade} data-selected={selected ? 'true' : 'false'} aria-pressed={selected} onClick={onPick}>
      <img className="ticket-bg" src={ticketBg[ticket.cls === 'business' ? 'business' : 'economy2']} alt="" />
      <span className="ticket-class">{ticket.name}</span>
      <span className="ticket-times">
        <span className="ticket-time"><em>{t('ui.planner.ticket_arrival')}</em><strong>{formatMinute(ticket.arrivalMinute)}</strong></span>
        <span className="ticket-time"><em>{t('ui.planner.ticket_departure')}</em><strong>{formatMinute(ticket.departureMinute)}</strong></span>
      </span>
      <span className="ticket-price">
        <strong>{formatWon(ticket.pricePerPerson)}</strong>
        <em>{t('ui.planner.ticket_total', { size, total: formatWon(ticket.pricePerPerson * size) })}</em>
      </span>
      {selected && <span className="ticket-check" aria-hidden="true">{t('ui.planner.ticket_selected')}</span>}
    </button>
      {selected && onConfirm && (
        <button type="button" className="ticket-go" aria-label={t('ui.planner.ticket_go_aria', { name: ticket.name })} data-track={`ticket.go.${ticket.grade}`} onClick={onConfirm}>
          <span aria-hidden="true">✈</span>
          <em>{t('ui.planner.ticket_go')}</em>
        </button>
      )}
    </div>
  )
}
