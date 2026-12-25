import { useEffect, useRef, useState } from 'react'
import { endMinute, formatMinute, isInBestHours, sortedPlacements, SLOT_MINUTES } from './game/itinerary'
import type { DayBounds, Leg, Placement } from './game/itinerary'
import type { Place } from './data/types'
import { DAY_BANDS, bestHoursText, bestPartsName } from './data/dayParts'
import { modeIcons } from './ui/transportIcons'
import { pickableModes, RENTAL_MODE, modeById } from './data/transport'
import { t } from './strings'

// 이 거리 이상 움직이면 탭이 아니라 이동으로 본다.
const DRAG_TOLERANCE = 8
// 카드를 이 시간 이상 누르고 있어야 끌 수 있다. 그 전에 움직이면 스크롤로 본다.
const HOLD_MS = 500

// 끌고 있는 카드가 스크롤 영역 위아래 끝에서 이 거리 안에 들어오면 화면이 스크롤된다.
const EDGE_ZONE = 72
const EDGE_SPEED = 14

const shortName = (name: string) => name.replace(/^미항 /, '')

// 체크인 카드를 끌 때 쓰는 가짜 식별자이다. 장소 카드와 같은 끌기 동작을 쓴다.
const CHECKIN_DRAG = '__checkin__'

interface Props {
  placements: Placement[]
  // 시간표에 아직 놓지 않은 후보 장소 id이다.
  candidates: string[]
  places: Place[]
  legs: Leg[]
  bounds: DayBounds
  arrivalMinute: number | null
  requiredIds: string[]
  activeId: string | null
  rental: boolean
  // time이 null이면 체크인 카드를 놓지 않은 것이다. 하루 끝에 숙소로 돌아오는 것이 체크인이다.
  checkIn: { name: string; time: number | null; early: boolean; options: number[]; standard: number } | null
  onCheckIn: (minute: number | null) => void
  // 체크인 카드를 시간대에 놓는다. 시작 시각은 화면 밖에서 정한다.
  onCheckInDrop: (band: { from: number; to: number }) => void
  // 아침 숙소의 체크아웃 마감과 마지막날의 출발 비행기 시각이다. 없으면 null이다.
  checkOutMinute: number | null
  departureMinute: number | null
  onSelect: (placeId: string | null) => void
  // 카드를 시간대에 놓는다. 시작 시각은 화면 밖에서 정한다.
  onDrop: (placeId: string, band: { from: number; to: number }) => void
  onSpan: (placeId: string, span: { startMinute: number; durationMinutes: number }) => void
  onMode: (legKey: string, modeId: string) => void
  onRental: () => void
  onUnplace: (placeId: string) => void
  dayIndex: number
  dayCount: number
  // 장소를 다른 날로 옮긴다.
  onMoveDay: (placeId: string, toDay: number) => void
  // 시간 충돌이 있는 장소이다. 카드를 붉게 강조한다.
  conflictIds: string[]
}

export default function DayTimeline({ placements, candidates, places, legs, bounds, arrivalMinute, requiredIds, activeId, rental, checkIn, onCheckIn, onCheckInDrop, onSelect, onDrop, onSpan, onMode, onRental, onUnplace, dayIndex, dayCount, onMoveDay, conflictIds, checkOutMinute, departureMinute }: Props) {
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null)
  const origin = useRef<{ x: number; y: number; id: string; moved: boolean; held: boolean } | null>(null)
  const holdTimer = useRef<number | null>(null)
  // 0.5초 눌러 끌 수 있게 된 카드이다.
  const [held, setHeld] = useState<string | null>(null)
  // 시간대가 맞지 않는 장소의 경고 말풍선이다.
  const [unfitTip, setUnfitTip] = useState<string | null>(null)
  // 이동수단 선택 줄을 펼친 구간의 키이다.
  const [openLeg, setOpenLeg] = useState<string | null>(null)
  const clearHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current)
    holdTimer.current = null
  }
  useEffect(() => clearHold, [])
  // 끌 수 있는 상태에서는 손가락 움직임이 화면 스크롤로 넘어가지 않게 막는다.
  useEffect(() => {
    if (!held) return
    const stop = (e: TouchEvent) => { if (e.cancelable) e.preventDefault() }
    window.addEventListener('touchmove', stop, { passive: false })
    return () => window.removeEventListener('touchmove', stop)
  }, [held])
  const pointer = useRef({ x: 0, y: 0 })
  // 카드를 끄는 동안 화면 위아래 끝에 닿으면 스크롤 영역을 움직인다. 가까울수록 빠르다.
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    const scroller = document.querySelector<HTMLElement>('.planner-body')
    if (!scroller) return
    let raf = 0
    const step = () => {
      const r = scroller.getBoundingClientRect()
      const y = pointer.current.y
      const top = Math.max(r.top, 0)
      const bottom = Math.min(r.bottom, window.innerHeight)
      if (y < top + EDGE_ZONE) scroller.scrollTop -= EDGE_SPEED * Math.min(1, (top + EDGE_ZONE - y) / EDGE_ZONE)
      else if (y > bottom - EDGE_ZONE) scroller.scrollTop += EDGE_SPEED * Math.min(1, (y - (bottom - EDGE_ZONE)) / EDGE_ZONE)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [dragging])
  const placed = sortedPlacements({ placements })
  const placeOf = (id: string) => places.find((p) => p.id === id)
  const activePlaced = placements.find((pl) => pl.placeId === activeId) ?? null

  const bandEnabled = (b: { from: number; to: number }) => b.to * 60 > bounds.from && b.from * 60 < bounds.to

  const bandAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-band]')
    if (!el || el.dataset.enabled !== 'true') return null
    const idx = Number(el.dataset.band)
    const b = DAY_BANDS[idx]
    return { from: b.from * 60, to: b.to * 60 }
  }

  const reset = () => {
    clearHold()
    origin.current = null
    setHeld(null)
    setDrag(null)
  }
  const onDown = (e: React.PointerEvent<HTMLElement>, id: string) => {
    origin.current = { x: e.clientX, y: e.clientY, id, moved: false, held: false }
    pointer.current = { x: e.clientX, y: e.clientY }
    clearHold()
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null
      if (!origin.current) return
      origin.current.held = true
      setHeld(id)
    }, HOLD_MS)
  }
  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    const o = origin.current
    if (!o) return
    const far = Math.hypot(e.clientX - o.x, e.clientY - o.y) > DRAG_TOLERANCE
    if (!o.held) {
      // 0.5초 전에 움직이면 끌기가 아니다. 스크롤이 되도록 누름을 취소한다.
      if (far) reset()
      return
    }
    try { if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId) } catch { /* 포인터가 이미 끝난 경우이다 */ }
    if (far) o.moved = true
    pointer.current = { x: e.clientX, y: e.clientY }
    if (o.moved) setDrag({ id: o.id, x: e.clientX, y: e.clientY })
  }
  const onUp = (e: React.PointerEvent<HTMLElement>) => {
    const o = origin.current
    reset()
    if (!o) return
    if (o.id === CHECKIN_DRAG) {
      if (!o.held || !o.moved) return
      const target = bandAt(e.clientX, e.clientY)
      if (target) onCheckInDrop(target)
      return
    }
    if (!o.held) return onSelect(o.id === activeId ? null : o.id)
    if (!o.moved) return
    // 배치 후보 칸에 놓으면 시간표에서 빼 후보로 돌려보낸다.
    if (placements.some((pl) => pl.placeId === o.id) && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-tray]')) return onUnplace(o.id)
    const band = bandAt(e.clientX, e.clientY)
    if (band) onDrop(o.id, band)
  }

  // 구간 하나의 이동수단 줄이다. 누르면 아래에 수단 고르기가 펼쳐진다. 구간은 카드에서 출발하는 이동이다.
  const legRow = (leg: Leg, label?: string) => {
    const m = modeById(rental ? RENTAL_MODE : leg.mode)
    const open = openLeg === leg.key && !rental
    return (
      <div className={`tl-leg ${leg.kind}`} key={leg.key}>
        <button
          type="button"
          className={`tl-next ${open ? 'open' : ''}`}
          aria-expanded={open}
          aria-label={t('ui.planner.tl_next_aria', { minutes: leg.minutes, mode: m.name })}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); if (!rental) setOpenLeg(open ? null : leg.key) }}
        >
          {label && <span className="tl-next-label">{label}</span>}
          <img src={modeIcons[m.id]} alt="" title={m.name} />
          <span className="tl-next-min">{t('ui.planner.tl_next_minutes', { minutes: leg.minutes })}</span>
        </button>
        {open && (
          <div className="mode-icons tl-modes" role="radiogroup" aria-label={t('ui.planner.table_mode_aria', { name: leg.toPlace.name })} onPointerDown={(e) => e.stopPropagation()}>
            {pickableModes.map((pm) => (
              <button key={pm.id} type="button" role="radio" aria-checked={leg.mode === pm.id} aria-label={pm.name} title={pm.name} className={`mode-icon ${leg.mode === pm.id ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); onMode(leg.key, pm.id) }}>
                <img src={modeIcons[pm.id]} alt="" /><span>{pm.name}</span>
              </button>
            ))}
            <button type="button" role="radio" aria-checked={false} aria-label={modeById(RENTAL_MODE).name} title={modeById(RENTAL_MODE).name} className="mode-icon" onClick={(e) => { e.stopPropagation(); onRental() }}>
              <img src={modeIcons[RENTAL_MODE]} alt="" /><span>{modeById(RENTAL_MODE).name}</span>
            </button>
          </div>
        )}
      </div>
    )
  }

  const card = (id: string, pl?: Placement) => {
    const p = placeOf(id)
    if (!p) return null
    const fit = pl ? isInBestHours(pl, places) : null
    // 다음 장소까지의 이동이다. 마지막 장소는 숙소로 돌아가는 이동이다.
    const next = pl ? legs.find((l) => l.from?.placeId === id) : undefined
    // 첫 카드는 숙소에서 오는 이동도 설정한다.
    const depart = pl ? legs.find((l) => l.kind === 'depart' && l.to?.placeId === id) : undefined
    return (
      <div
        key={id}
        role="button"
        tabIndex={0}
        data-card={id}
        className={`tl-card ${pl ? 'placed' : 'candidate'} ${id === activeId ? 'active' : ''} ${drag?.id === id ? 'lifted' : ''} ${held === id ? 'held' : ''} ${conflictIds.includes(id) ? 'clash' : ''} ${pl && !fit ? 'unfit-card' : ''}`}
        aria-pressed={id === activeId}
        aria-label={pl ? t('ui.planner.tl_card_placed_aria', { name: p.name, start: formatMinute(pl.startMinute), end: formatMinute(endMinute(pl)) }) : t('ui.planner.tl_card_aria', { name: p.name })}
        onPointerDown={(e) => onDown(e, id)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={reset}
        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(id === activeId ? null : id) } }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {depart && legRow(depart, t('ui.planner.tl_depart'))}
        <div className="tl-card-main">
        <strong>{requiredIds.includes(id) && <span className="star">★ </span>}{shortName(p.name)}</strong>
        {pl ? (
          <span className="tl-time">
            {formatMinute(pl.startMinute)} ~ {formatMinute(endMinute(pl))}
            {fit ? <span className="fit" role="img" aria-label={t('ui.planner.table_fit_label')}>{t('ui.planner.table_fit')}</span> : (
              <button type="button" className="unfit-icon" aria-label={t('ui.planner.unfit_aria', { name: p.name })} aria-expanded={unfitTip === id} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setUnfitTip(unfitTip === id ? null : id) }}>⏰</button>
            )}
          </span>
        ) : (
          <span className="tl-time">{bestHoursText(p.bestStartHour, p.bestEndHour)}</span>
        )}
        </div>
        {pl && !fit && unfitTip === id && (
          <p className="unfit-tip" role="status" onPointerDown={(e) => e.stopPropagation()}>{t('ui.planner.unfit_tip', { name: shortName(p.name), part: bestPartsName(p.bestStartHour, p.bestEndHour) })}</p>
        )}
        {next && legRow(next)}
        {pl && id === activeId && (
          <button type="button" className="tl-card-x" aria-label={t('ui.planner.tl_unplace_aria', { name: p.name })} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onUnplace(id) }}>×</button>
        )}
      </div>
    )
  }

  const activePlace = activeId ? placeOf(activeId) : null
  const armed = !!activeId && !activePlaced

  // 체크인 시각을 고른다. 자동은 카드를 놓지 않고 하루 끝에 숙소로 돌아오는 것을 체크인으로 본다.
  const checkInSelect = (c: NonNullable<Props['checkIn']>) => (
    <select aria-label={t('ui.planner.checkin_time_aria', { name: c.name })} onPointerDown={(e) => e.stopPropagation()} value={c.time ?? ''} onChange={(e) => onCheckIn(e.target.value === '' ? null : Number(e.target.value))}>
      <option value="">{t('ui.planner.checkin_auto_option')}</option>
      {c.options.map((m) => <option key={m} value={m}>{formatMinute(m)}</option>)}
    </select>
  )

  const detail = activePlace && activePlaced && (
    <section className="tl-detail" aria-label={t('ui.planner.tl_detail_aria', { name: activePlace.name })}>
      <h3>{activePlace.name}</h3>
      <div className="tl-row">
        <span className="field-title">{t('ui.planner.tl_stay')}</span>
        <button type="button" className="ghost small" aria-label={t('ui.planner.table_shorter', { name: activePlace.name })} disabled={activePlaced.durationMinutes - SLOT_MINUTES < activePlace.stayMinutes} onClick={() => onSpan(activePlace.id, { startMinute: activePlaced.startMinute, durationMinutes: activePlaced.durationMinutes - SLOT_MINUTES })}>-</button>
        <span className="slots">{t('ui.planner.table_minutes', { minutes: activePlaced.durationMinutes })}</span>
        <button type="button" className="ghost small" aria-label={t('ui.planner.table_longer', { name: activePlace.name })} disabled={activePlaced.durationMinutes + SLOT_MINUTES > activePlace.maxStayMinutes} onClick={() => onSpan(activePlace.id, { startMinute: activePlaced.startMinute, durationMinutes: activePlaced.durationMinutes + SLOT_MINUTES })}>+</button>
      </div>
      {rental && <p className="field-note">{t('ui.planner.tl_rental_locked')}</p>}
      <button type="button" className="ghost small" onClick={() => onUnplace(activePlace.id)}>{t('ui.planner.tl_unplace')}</button>
      <label className="tl-move">
        <span className="field-title">{t('ui.planner.tl_move')}</span>{' '}
        <select aria-label={t('ui.planner.tl_move_aria', { name: activePlace.name })} value="" onChange={(e) => { if (e.target.value !== '') onMoveDay(activePlace.id, Number(e.target.value)) }}>
          <option value="">{t('ui.planner.tl_move_pick')}</option>
          {Array.from({ length: dayCount }, (_x, d) => d).filter((d) => d !== dayIndex).map((d) => <option key={d} value={d}>{t('ui.common.day_n', { day: d + 1 })}</option>)}
        </select>
      </label>
    </section>
  )

  return (
    <div className={`timeline ${drag ? 'dragging' : ''}`}>
      <section className="tl-tray" data-tray="true" aria-label={t('ui.planner.tl_tray')}>
        <h3>{t('ui.planner.tl_tray')}</h3>
        <div className="tl-tray-cards">
          {candidates.length === 0 ? <p className="chip-empty">{t('ui.planner.tl_tray_empty')}</p> : candidates.map((id) => card(id))}
        </div>
        {armed && <p className="map-hint">{t('ui.planner.tl_armed', { name: placeOf(activeId!)?.name ?? '' })}</p>}
      </section>
      {arrivalMinute !== null && (
        <div className="tl-fixed" aria-label={t('ui.proposal.row_arrival')}>
          <strong>{formatMinute(arrivalMinute)}</strong> {t('ui.proposal.row_arrival')}
        </div>
      )}
      {checkOutMinute !== null && (
        <div className="tl-fixed checkout" aria-label={t('ui.planner.checkout_card')}>
          <strong>{formatMinute(checkOutMinute)}</strong> {t('ui.planner.checkout_card')}
        </div>
      )}
      <div className="tl-axis">
        {DAY_BANDS.map((b, i) => {
          const enabled = bandEnabled(b)
          const from = b.from * 60
          const to = b.to * 60
          const inBand = placed.filter((pl) => pl.startMinute >= from && pl.startMinute < to)
          const checkInHere = checkIn && checkIn.time !== null && checkIn.time >= from && checkIn.time < to
          return (
            <section
              key={b.key}
              data-band={i}
              data-enabled={enabled}
              className={`tl-band ${enabled ? '' : 'off'} ${armed && enabled ? 'target' : ''}`}
              aria-label={t('ui.planner.tl_band_aria', { name: t(b.key), from: formatMinute(from), to: formatMinute(to) })}
              onClick={() => { if (armed && enabled) onDrop(activeId!, { from, to }) }}
            >
              <header>
                <strong>{t(b.key)}</strong>
                <span>{formatMinute(from)} ~ {formatMinute(to)}</span>
              </header>
              {!enabled && <p className="field-note">{t('ui.planner.tl_band_off')}</p>}
              {inBand.map((pl) => card(pl.placeId, pl))}
              {checkInHere && checkIn && (
                <div className={`tl-checkin ${checkIn.early ? 'early' : ''} ${drag?.id === CHECKIN_DRAG ? 'lifted' : ''} ${held === CHECKIN_DRAG ? 'held' : ''}`} data-card="checkin" onPointerDown={(e) => onDown(e, CHECKIN_DRAG)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={reset} onContextMenu={(e) => e.preventDefault()}>
                  <span>{t('ui.planner.checkin_row', { name: checkIn.name })}{checkIn.early && <span className="best-hours">{t('ui.planner.checkin_row_early', { standard: formatMinute(checkIn.standard) })}</span>}</span>
                  {checkInSelect(checkIn)}
                </div>
              )}
            </section>
          )
        })}
      </div>
      {checkIn && checkIn.time === null && (
        <div className={`tl-checkin auto ${drag?.id === CHECKIN_DRAG ? 'lifted' : ''} ${held === CHECKIN_DRAG ? 'held' : ''}`} data-card="checkin" onPointerDown={(e) => onDown(e, CHECKIN_DRAG)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={reset} onContextMenu={(e) => e.preventDefault()}>
          <span>{t('ui.planner.checkin_auto', { name: checkIn.name })}</span>
          {checkInSelect(checkIn)}
        </div>
      )}
      {departureMinute !== null && (
        <div className="tl-fixed departure" aria-label={t('ui.proposal.row_departure')}>
          <strong>{formatMinute(departureMinute)}</strong> {t('ui.proposal.row_departure')}
        </div>
      )}
      {detail}
      {drag && (placeOf(drag.id) || (drag.id === CHECKIN_DRAG && checkIn)) && <div className="tl-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{drag.id === CHECKIN_DRAG ? t('ui.planner.checkin_row', { name: shortName(checkIn?.name ?? '') }) : shortName(placeOf(drag.id)!.name)}</div>}
    </div>
  )
}
