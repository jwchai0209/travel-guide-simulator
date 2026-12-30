import { useEffect, useMemo, useRef, useState } from 'react'
import { SEGMENTS } from './data/segments'
import type { Itinerary } from './game/itinerary'
import { formatWon } from './game/itinerary'
import { segmentOpen } from './game/daySegments'
import { RUSH_RESERVE, drawRush, isOpen, rushEndMs } from './game/ticketRush'
import { ticketByGrade } from './data/flights'
import { t } from './strings'

interface Props {
  seed: number
  itinerary: Itinerary
  partySize: number
  // 표를 잡았다. 예비석이면 reserve 가 참이다.
  onPick: (grade: string, reserve: boolean) => void
}

const pad = (h: number) => String(Math.floor(h)).padStart(2, '0')

// 항공권 선착순 화면이다. 열 장을 두 열 다섯 줄로 펼치고 수요가 높은 표부터 매진된다. 한 번 누르면 일행 전원이 예약된다.
// 맨 아래 왼쪽은 가장 싼 표, 오른쪽은 양 끝날 구간이 가장 많은 표이다. 나머지는 가격과 번호 순으로 위에서부터 채운다.
export default function TicketRush({ seed, itinerary, partySize, onPick }: Props) {
  const list = useMemo(() => drawRush(seed), [seed])
  const end = rushEndMs(list)
  const [ms, setMs] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const start = useRef(0)
  useEffect(() => {
    start.current = performance.now()
    let raf = 0
    const tick = () => {
      const e = performance.now() - start.current
      setMs(e)
      if (e < end + 100) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [end])
  const days = itinerary.days.length
  // 표마다 첫날과 귀국일에 열리는 구간 수이다. 표를 바꾼 일정으로 구간 판정을 그대로 쓴다.
  const segCount = (grade: string, d: number) => SEGMENTS.filter((_s, i) => segmentOpen({ ...itinerary, ticket: grade }, d, i)).length
  const span = (grade: string) => segCount(grade, 0) + segCount(grade, days - 1)
  const layout = useMemo(() => {
    const byPrice = [...list].sort((a, b) => a.ticket.pricePerPerson - b.ticket.pricePerPerson || a.ticket.grade.localeCompare(b.ticket.grade))
    const cheapest = byPrice[0]
    const longest = [...list].filter((x) => x !== cheapest).sort((a, b) => span(b.ticket.grade) - span(a.ticket.grade) || a.ticket.pricePerPerson - b.ticket.pricePerPerson || a.ticket.grade.localeCompare(b.ticket.grade))[0]
    const rest = byPrice.filter((x) => x !== cheapest && x !== longest)
    return [...rest, cheapest, longest]
    // 판 동안 배치를 바꾸지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list])
  const openCount = list.filter((x) => isOpen(x, ms)).length
  const next = [...list].filter((x) => isOpen(x, ms)).sort((a, b) => a.closeAt - b.closeAt)[0]
  const allGone = openCount === 0 && !picked
  const take = (grade: string, reserve: boolean) => {
    if (picked) return
    setPicked(grade)
    window.setTimeout(() => onPick(grade, reserve), 500)
  }
  const reserve = ticketByGrade(RUSH_RESERVE)
  return (
    <section className="rush" aria-label={t('ui.rush.label')}>
      <div className="rush-head" aria-live="polite">
        <strong>{t('ui.rush.rule')}</strong>
        <span>{picked ? t('ui.rush.booked', { name: ticketByGrade(picked).name }) : next ? t('ui.rush.next', { id: next.ticket.grade, secs: Math.max(0, (next.closeAt - ms) / 1000).toFixed(1), open: openCount }) : t('ui.rush.all_gone')}</span>
      </div>
      <div className="rush-grid">
        {layout.map((x) => {
          const open = isOpen(x, ms) && !picked
          const tk = x.ticket
          return (
            <button key={tk.grade} type="button" className={`rush-card ${tk.cls} ${!isOpen(x, ms) ? 'sold' : ''} ${next === x && !picked ? 'next' : ''} ${picked === tk.grade ? 'picked' : ''}`} disabled={!open} data-track={`rush.${tk.grade}`} onClick={() => take(tk.grade, false)}>
              <b>{tk.grade} {tk.airline.replace('항공', '')} {tk.cls === 'business' ? t('ui.rush.business') : t('ui.rush.economy')}</b>
              <span>{isOpen(x, ms) || picked === tk.grade ? t('ui.rush.price', { size: partySize, total: formatWon(tk.pricePerPerson * partySize) }) : t('ui.rush.sold')}</span>
              <span>{t('ui.rush.times', { arr: pad(tk.arrivalMinute / 60), dep: pad(tk.departureMinute / 60) })}</span>
              <span>{t('ui.rush.segs', { first: segCount(tk.grade, 0), last: segCount(tk.grade, days - 1) })}</span>
            </button>
          )
        })}
      </div>
      {allGone && (
        <div className="rush-reserve" role="status">
          <p>{t('ui.rush.reserve_note', { name: reserve.name, price: formatWon(reserve.pricePerPerson) })}</p>
          <button type="button" className="cta-main" data-track="rush.reserve" onClick={() => take(RUSH_RESERVE, true)}>{t('ui.rush.reserve_go')}</button>
        </div>
      )}
    </section>
  )
}
