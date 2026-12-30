import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import DayTimeline from './DayTimeline'
import PuzzleMap from './PuzzleMap'
import type { MapTip } from './PuzzleMap'
import Sprite, { Party } from './ui/Sprite'
import MotionImg from './ui/MotionImg'
import TicketCard from './TicketCard'
import TicketRush from './TicketRush'

import { AREA_LABEL, CHECK_IN, CHECK_IN_MINUTE, CHECK_OUT, DEPARTURE_LEAD_MINUTES, fixedLodgings, lodgingId, nightCost } from './data/lodgings'
import { pieceCount } from './data/puzzleMap'
import { lodgingArtUrl, lodgingLightAt } from './data/placeImages'
import { bestHoursText } from './data/dayParts'
import { modeById, pickableModes, RENTAL_DAY_COST } from './data/transport'
import { zoneName } from './data/zones'
import {
  autoFill, checkInMinuteOf, isUsedElsewhere, pickedIds, SNAP_MINUTES, earlyCheckInFee, budgetTotal, pushMode, checkOutDeadline, checkSpan, CHECKIN_STAY_MINUTES, autoMode, checkPlacement, nextBandSlot, dropPlacement, movePlacementToDay, dayBounds, dayLegs, dayPenalty, dayRange, dayWarnings, dayWarningList,
  endMinute, luggagePenalty, typicalNightRecovery, pushSpan, dayBonus, flightCost, formatMinute, formatWon, homeEnd, homeStart, isOverBudget, isRentalDay, itineraryCostParts, lodgingCost, missingRequired, newPlacement,
  rentalDays, requiredIds, sortedPlacements, staminaTimeline, stayLodging, stayMinutes, ticketOf,
  travelMinutes,
} from './game/itinerary'
import { legCost, legFatigue, legMinutes } from './game/travel'
import type { Itinerary, PlaceCheck, RentalPlan, Stay } from './game/itinerary'
import type { Guest, Place, TicketGrade } from './data/types'
import { t, withRo } from './strings'
import { portraitArt } from './data/dialogueArt'
import type { Mood } from './data/dialogueArt'
import Cta from './ui/Cta'
import Hud from './ui/Hud'
import { highlightOf, withHighlights } from './game/highlight'
import PlanDialogue from './PlanDialogue'
import { autoPicks, compileDialogue } from './game/planDialogue'
import type { DialoguePick } from './game/planDialogue'
import PrefBar from './ui/PrefBar'
import StepBar from './ui/StepBar'
import ChapterCue from './ui/ChapterCue'
import { FrameSlot } from './ui/frameSlots'
import { useOutsideClose } from './ui/useOutsideClose'
import type { FlowStep } from './ui/flowSteps'
import runwayLoop from '../assets/mihang/runway-loop.webp?url'
import { formatMan } from './ui/hudState'
import { rateProposal } from './game/proposal'
import type { ProposalBonus, ProposalResult } from './game/proposal'
import { TEST_TOOLS } from './game/testMode'
import { makeLodging } from './data/lodgings'
import { validateItinerary } from './game/itineraryRules'
import { HINT_KEY, missingHintTags } from './game/hints'
import { stamps } from './ui/resources'

// 반응별 스트링 키이다. 키를 글자로 그대로 적어 두어 검증 스크립트가 쓰는 키를 알아볼 수 있게 한다.
const REACTION_KEYS = {
  like: { title: 'ui.proposal.title_like', line: 'ui.proposal.line_like' },
  soso: { title: 'ui.proposal.title_soso', line: 'ui.proposal.line_soso' },
  dislike: { title: 'ui.proposal.title_dislike', line: 'ui.proposal.line_dislike' },
} as const
const REACTION_ANIM = { like: 'joy', soso: 'talk', dislike: 'disappointment' } as const
const REACTION_STAMP = { like: stamps.heart, soso: stamps.sea, dislike: stamps.port } as const
const STEP_STAMP = [stamps.flight, stamps.port, stamps.hills, stamps.sea, stamps.tour] as const
// 충돌 이유의 문구 키이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const CONFLICT_REASON: Record<string, string> = {
  time_range: 'ui.planner.conflict_range',
  time_overlap: 'ui.planner.conflict_overlap',
  time_flight: 'ui.planner.conflict_flight',
  time_checkout: 'ui.planner.conflict_checkout',
}

const STEP_DESC = ['ui.planner.desc_flight', 'ui.planner.desc_lodging', 'ui.planner.desc_places', 'ui.planner.desc_table', 'ui.planner.desc_review'] as const
const STEP_KEYS = ['ui.planner.step_flight', 'ui.planner.step_lodging', 'ui.planner.step_places', 'ui.planner.step_table', 'ui.planner.step_review'] as const
// 일정을 추리 대화로 만든다. 끄면 지도에서 장소를 고르고 시간표를 짜는 직접 조작이 돌아온다(난이도 모드 후보).
const DIALOGUE_MODE = true
const STEP_FLIGHT = 0
const STEP_LODGING = 1
const STEP_PLACES = 2
const STEP_TABLE = 3
const STEP_REVIEW = 4
const RENTAL_KEY: Record<RentalPlan, string> = { none: 'ui.planner.rental_none', all: 'ui.planner.rental_all', day: 'ui.planner.rental_day' }
const NOTICE_KEY: Record<Exclude<PlaceCheck, 'ok' | 'flight'> | 'mode' | 'rental', string> = {
  checkout: 'ui.notice.checkout',
  duplicate: 'ui.notice.duplicate',
  used: 'ui.notice.used',
  range: 'ui.notice.range',
  overlap: 'ui.notice.overlap',
  mode: 'ui.notice.mode',
  rental: 'ui.notice.rental',
}
const won = (n: number) => (n === 0 ? t('ui.common.free') : formatWon(n))
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
const shortName = (name: string) => name.replace(/^미항 /, '')

interface Props {
  guest: Guest
  // 대화에서 물어본 화제이다. 알게 된 선호를 아이콘으로 보인다.
  asked?: string[]
  places: Place[]
  itinerary: Itinerary
  onChange: (it: Itinerary) => void
  onConfirm: (bonus: ProposalBonus) => void
  // 판 시드와 추리 대화의 선택 기록이다. 단서는 시드로 정해진다.
  seed?: number
  dialogue?: DialoguePick[]
  onDialogue?: (picks: DialoguePick[]) => void
}

export default function PlannerScreen({ guest, asked = [], places, itinerary, onChange, onConfirm, seed = 0, dialogue = [], onDialogue }: Props) {
  const [step, setStep] = useState(0)
  const [selected, setSelected] = useState(0)
  const [notice, setNotice] = useState('')
  const [legPick, setLegPick] = useState<string | null>(null)
  // 항공권 선착순 판이다. 처음 들어오면 바로 열린다. 표를 잡은 뒤에는 null 이다.
  const [rushKey, setRushKey] = useState<number | null>(0)
  // 최종 제안서에서 설명을 펼친 아이콘이다.
  const [chipTip, setChipTip] = useState<string | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const lodgeNight = 0
  // 2박째 이후에 직접 숙소를 바꾼 박이다. 1박째 변경이 이 박들에는 번지지 않는다.
  const [manualNights, setManualNights] = useState<number[]>([])
  // 최종 제안서를 낸 뒤 보이는 손님 반응이다. 일정을 고치면 지운다.
  const [reactionState, setReaction] = useState<ProposalResult | null>(null)
  // 시간표에서 렌터카 대여기간 선택을 연 상태이다.
  const [rentalOpen, setRentalOpen] = useState(false)
  // 지도에서 확대한 구역이다. 숙소 단계와 장소 단계가 따로 기억한다. null이면 전체 지도이다.

  const bodyRef = useRef<HTMLDivElement>(null)
  // 손님 반응이 뜨면 맨 위로 올려 보여 준다.
  // 최종 제안서에 들어오면 손님 반응을 바로 보인다(2026-12-30 피드백). 시간 충돌이 있으면 반응 없이 고치기 안내만 보인다.
  const reviewReaction = useMemo(() => (step === STEP_REVIEW ? rateProposal(itinerary, guest, places) : null), [step, itinerary, guest, places])
  const reaction = reactionState ?? reviewReaction
  useEffect(() => { if (reaction) bodyRef.current?.scrollTo({ top: 0 }) }, [reaction])

  const dayIndex = Math.min(selected, itinerary.days.length - 1)
  const day = itinerary.days[dayIndex]
  const ticket = ticketOf(itinerary)
  const bounds = dayBounds(itinerary, dayIndex)
  const start = homeStart(itinerary, dayIndex)
  const end = homeEnd(itinerary, dayIndex)
  const rental = isRentalDay(itinerary, dayIndex)
  const setDay = (patch: Partial<typeof day>) =>
    onChange({ ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, ...patch } : d)) })
  const warnings = dayWarningList(itinerary, dayIndex, guest, places)
  // 시간 충돌. 날짜 탭과 시간표 카드 강조와 확정 차단에 쓴다.
  const rules = validateItinerary(itinerary, places)
  const conflictIdsOf = (d: number) => rules.conflicts.filter((c) => c.day === d && c.placeId).map((c) => c.placeId as string)
  const range = dayRange(itinerary, dayIndex, places)
  const costParts = itineraryCostParts(itinerary, guest, places)
  const cost = costParts.places + costParts.travel + costParts.rental + costParts.lodging + costParts.earlyCheckIn + costParts.flight
  const budget = budgetTotal(guest)
  const timeline = staminaTimeline(itinerary, guest, places)
  const sta = timeline[dayIndex]
  const legs = dayLegs(itinerary, dayIndex, places)
  const openLeg = legs.find((l) => l.key === legPick) ?? null
  const returnLeg = legs.find((l) => l.kind === 'return')
  const must = requiredIds(guest)
  const missing = missingRequired(itinerary, guest)
  // 빠진 마음에 둔 곳의 분야 힌트이다. 최종 점검에서만 보인다.
  const hintTags = missingHintTags(itinerary, guest, places)
  const activePlacement = day.placements.find((pl) => pl.placeId === active) ?? null
  const activePlace = places.find((p) => p.id === activePlacement?.placeId) ?? null
  const focusId = activePlace?.id ?? null
  const nameOf = (id: string) => places.find((p) => p.id === id)?.name ?? id

  // 비행기 시간에 걸려 배치할 수 없을 때 보이는 안내. 날짜에 맞는 기준 시각을 알려 준다.
  const flightNotice =
    dayIndex === 0
      ? t('ui.notice.flight_arrival', { arrival: clock(ticket.arrivalMinute), minutes: bounds.transferMinutes ?? 0, from: formatMinute(bounds.from) })
      : t('ui.notice.flight_departure', { departure: clock(ticket.departureMinute), lead: DEPARTURE_LEAD_MINUTES, minutes: bounds.transferMinutes ?? 0, to: formatMinute(bounds.to) })
  const noticeFor = (reason: Exclude<PlaceCheck, 'ok'>) => (reason === 'flight' ? flightNotice : t(NOTICE_KEY[reason]))

  const addPlacement = (placeId: string, startMinute: number) => {
    const check = checkPlacement(itinerary, dayIndex, placeId, startMinute, places)
    if (check !== 'ok') return setNotice(t('ui.notice.with_time', { notice: noticeFor(check), time: formatMinute(startMinute) }))
    setDay({ placements: [...day.placements, newPlacement(placeId, startMinute, places)], picks: pickedIds({ ...day, picks: [...pickedIds(day), placeId] }) })
    setNotice('')
    setActive(placeId)
  }
  // 카드를 시간대에 놓는다. 그 시간대 안에서 들어갈 수 있는 가장 이른 시각을 찾는다. 이미 놓은 카드는 같은 방식으로 옮긴다.
  const dropOn = (placeId: string, band: { from: number; to: number }) => {
    const placed = day.placements.find((pl) => pl.placeId === placeId)
    const name = nameOf(placeId)
    const lo = Math.max(band.from, Math.ceil(bounds.from / SNAP_MINUTES) * SNAP_MINUTES)
    let reason: Exclude<PlaceCheck, 'ok'> = 'range'
    for (let m = lo; m < band.to; m += SNAP_MINUTES) {
      if (placed) {
        const res = pushSpan(itinerary, dayIndex, placeId, { startMinute: m, durationMinutes: placed.durationMinutes }, places)
        if (res.reason === 'ok') {
          setDay({ placements: res.itinerary.days[dayIndex].placements })
          setNotice('')
          setActive(placeId)
          return
        }
        reason = res.reason
      } else {
        const check = checkPlacement(itinerary, dayIndex, placeId, m, places)
        if (check === 'ok') return addPlacement(placeId, m)
        reason = check
      }
    }
    setNotice(t('ui.notice.band_full', { name, notice: noticeFor(reason) }))
  }
  // 시간표에서 카드를 빼 후보 칸으로 돌려보낸다. 고른 장소는 그대로이다.
  // 뺀 뒤 이웃 장소 사이가 겹치면 뒤 일정을 밀어 맞춘다. 밀 수 없으면 빼지 않고 안내한다.
  const takeOut = (placeId: string, keepPick: boolean) => {
    const res = dropPlacement(itinerary, dayIndex, placeId, places)
    if (res.reason !== 'ok') { setNotice(t('ui.notice.drop_blocked', { name: nameOf(placeId), notice: noticeFor(res.reason) })); return }
    const picks = keepPick ? pickedIds(day) : pickedIds(day).filter((id) => id !== placeId)
    onChange({ ...itinerary, days: res.itinerary.days.map((d, i) => (i === dayIndex ? { ...d, picks } : d)) })
    setActive(null)
    setNotice(res.shifted > 0 ? t('ui.notice.shifted', { count: res.shifted }) : '')
  }
  const unplace = (placeId: string) => takeOut(placeId, true)
  // 다른 날로 옮긴다.
  const moveToDay = (placeId: string, toDay: number) => {
    const res = movePlacementToDay(itinerary, dayIndex, placeId, toDay, places)
    if (res.reason !== 'ok') { setNotice(t('ui.notice.move_failed', { name: nameOf(placeId), day: toDay + 1, notice: res.reason === 'no_slot' ? t('ui.notice.move_no_slot') : noticeFor(res.reason) })); return }
    onChange(res.itinerary)
    setActive(null)
    setNotice(t('ui.notice.moved', { name: nameOf(placeId), day: toDay + 1, time: formatMinute(res.startMinute ?? 0) }))
  }
  const update = (placeId: string, span: { startMinute: number; durationMinutes: number }) => {
    const res = pushSpan(itinerary, dayIndex, placeId, span, places)
    if (res.reason !== 'ok') { setNotice(noticeFor(res.reason)); return }
    setDay({ placements: res.itinerary.days[dayIndex].placements })
    setNotice('')
  }
  const remove = (placeId: string) => {
    if (day.placements.some((pl) => pl.placeId === placeId)) return takeOut(placeId, false)
    setDay({ picks: pickedIds(day).filter((id) => id !== placeId) })
    setActive(null)
    setNotice('')
  }
  const openLegPicker = (legKey: string) => {
    if (rental) return setNotice(t(NOTICE_KEY.rental))
    setLegPick(legKey)
    setNotice('')
  }
  // 체크인 카드를 끌어 시간대에 놓는다. 그 시간대에서 들어가는 가장 이른 30분 단위 시각에 놓고 들어갈 자리가 없으면 안내한다.
  const dropCheckIn = (band: { from: number; to: number }) => {
    const lodging = stayLodging(itinerary, dayIndex)
    const first = Math.max(CHECK_IN.min, CHECK_IN.min + Math.ceil((band.from - CHECK_IN.min) / 30) * 30)
    for (let m = first; m < band.to && m <= CHECK_IN.max; m += 30) {
      const next = { ...itinerary, stays: itinerary.stays.map((s, i) => (i === dayIndex ? { ...s, checkIn: m } : s)) }
      if (checkSpan(next, dayIndex, lodging.id, lodging.id, m, m + CHECKIN_STAY_MINUTES, places, next.stays[dayIndex].checkInMode) === 'ok') {
        setStay(dayIndex, { checkIn: m })
        return
      }
    }
    setNotice(t('ui.notice.checkin_no_slot'))
  }
  // 이동 수단을 바꾼다. 새 이동 시간 때문에 카드가 겹치면 다음 카드를 도착 시간만큼 뒤로 민다. 밀린 결과가 일정 끝을 넘으면 바꾸지 않고 안내한다.
  const chooseMode = (legKey: string, modeId: string) => {
    const res = pushMode(itinerary, dayIndex, legKey, modeId, places)
    if (res.reason !== 'ok') return setNotice(t(NOTICE_KEY.mode))
    onChange(res.itinerary)
    setNotice('')
  }
  // 대화 모드에서는 항공권과 숙소와 렌터카가 바뀔 때마다 대화 선택으로 일정을 다시 만든다. 결과가 같으면 아무것도 하지 않는다.
  const compiledRef = useRef('')
  useEffect(() => {
    if (!DIALOGUE_MODE) return
    const next = compileDialogue(itinerary, dialogue, guest, places)
    const sig = JSON.stringify(next)
    if (sig === JSON.stringify(itinerary) || sig === compiledRef.current) return
    compiledRef.current = sig
    onChange(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itinerary, dialogue])
  const goDay = (i: number) => {
    setSelected(i)
    setNotice('')
    setLegPick(null)
    setActive(null)
  }
  const goStep = (i: number) => {
    setStep(i)
    setReaction(null)
    // 일정표 작성은 1일차부터 보여 준다.
    if (i === STEP_TABLE) setSelected(0)
    setNotice('')
    setLegPick(null)
    setActive(null)
  }
  // 티켓을 바꿔도 기존 일정은 지우지 않는다. 겹치게 된 배치는 날짜 경고로 알린다.
  // 바꾼 직후 충돌이 생긴 날짜를 한 줄로 알린다.
  const announce = (next: Itinerary) => {
    const days = [...new Set(validateItinerary(next, places).conflicts.map((c) => (c.day ?? 0) + 1))]
    setNotice(days.length > 0 ? t('ui.notice.changed_conflict', { days: days.map((d) => t('ui.common.day_n', { day: d })).join(', ') }) : '')
  }
  const changeTicket = (grade: TicketGrade) => {
    const next = { ...itinerary, ticket: grade }
    onChange(next)
    announce(next)
  }
  const changeRental = (plan: RentalPlan) => {
    const hasDay = itinerary.days.some((d) => d.rental)
    const next = { ...itinerary, rentalPlan: plan, days: plan === 'day' && !hasDay ? itinerary.days.map((d, k) => ({ ...d, rental: k === dayIndex })) : itinerary.days }
    onChange(next)
    announce(next)
  }
  // 당일 대여는 하루만 고른다. 고른 날만 렌터카이다.
  const pickRentalDay = (i: number) => {
    onChange({ ...itinerary, days: itinerary.days.map((d, k) => ({ ...d, rental: k === i })) })
    setNotice('')
  }
  const setStay = (n: number, patch: Partial<Stay>) => {
    const next = { ...itinerary, stays: itinerary.stays.map((s, i) => (i === n ? { ...s, ...patch } : s)) }
    onChange(next)
    announce(next)
  }

  // 숙소 종류를 바꾼다. 1박째를 바꾸면 직접 바꾸지 않은 나머지 박도 같은 숙소가 된다.
  const setLodging = (n: number, l: { typeId: Stay['typeId']; zoneId: Stay['zoneId'] }) => {
    if (n > 0) {
      setManualNights(manualNights.includes(n) ? manualNights : [...manualNights, n])
      return setStay(n, l)
    }
    onChange({ ...itinerary, stays: itinerary.stays.map((s, i) => (i === 0 || !manualNights.includes(i) ? { ...s, ...l } : s)) })
    setNotice('')
  }

  const endName = (e: { id: string; name: string }) => (e.id === start.id || e.id === end.id ? t('ui.planner.lodging_name', { name: e.name }) : e.name)
  const modeButton = (leg: { key: string; mode: string; minutes: number; fromPlace: { id: string; name: string } }) =>
    rental ? (
      <span className="chip-static" title={t('ui.planner.rental_fixed')}>{t('ui.planner.mode_minutes', { mode: modeById(leg.mode).name, minutes: leg.minutes })}</span>
    ) : (
      <button
        type="button"
        className="chip-button mode"
        aria-label={t('ui.planner.mode_aria', { from: endName(leg.fromPlace), mode: withRo(modeById(leg.mode).name), minutes: leg.minutes })}
        onClick={() => openLegPicker(leg.key)}
      >
        {t('ui.planner.mode_minutes', { mode: modeById(leg.mode).name, minutes: leg.minutes })}
      </button>
    )

  // 지도에서 장소를 누르면 그날의 후보에 넣는다. 시간표에 놓는 일은 다음 단계에서 한다. 이미 고른 장소를 다시 누르면 뺀다. 화면은 지도에 머문다.
  // 손님의 반응 말풍선이다. 잠시 보이고 사라지며 누르면 바로 닫힌다.
  const [ack, setAck] = useState<string | null>(null)
  const showAck = (key: string) => {
    setAck(t(key, { name: guest.name }))
    window.setTimeout(() => setAck((cur) => (cur === t(key, { name: guest.name }) ? null : cur)), 3200)
  }
  const pickOnMap = (id: string) => {
    const place = places.find((p) => p.id === id)
    if (!place) return
    if (pickedIds(day).includes(id)) return remove(id)
    if (isUsedElsewhere(itinerary, dayIndex, id, places)) return setNotice(t(NOTICE_KEY.used))
    // 누른 순서대로 그날 일정표 뒤에 자동 배치한다. 들어갈 자리가 없으면 후보로만 남기고 알린다.
    const withPick = { ...itinerary, days: itinerary.days.map((d, i) => (i === dayIndex ? { ...d, picks: [...pickedIds(d), id] } : d)) }
    const slot = nextBandSlot(withPick, dayIndex, place, places)
    if (slot !== null && checkPlacement(withPick, dayIndex, id, slot, places) === 'ok') {
      const added = { ...withPick, days: withPick.days.map((d, i) => (i === dayIndex ? { ...d, placements: [...d.placements, newPlacement(id, slot, places)] } : d)) }
      // 이동수단은 멀면 대중교통으로 정한다. 걸어서 먼 길을 가게 두면 체력이 바닥난다.
      const legs0 = dayLegs(added, dayIndex, places)
      const into = legs0.find((l) => l.to?.placeId === id)
      const withMode = into && !rental
        ? { ...added, days: added.days.map((d, i) => (i === dayIndex ? { ...d, placements: d.placements.map((pl) => (pl.placeId === id ? { ...pl, travelMode: autoMode(into.fromPlace, into.toPlace) } : pl)) } : d)) }
        : added
      const ret = dayLegs(withMode, dayIndex, places).find((l) => l.kind === 'return')
      onChange(ret && !rental ? { ...withMode, days: withMode.days.map((d, i) => (i === dayIndex ? { ...d, returnMode: autoMode(ret.fromPlace, ret.toPlace) } : d)) } : withMode)
      setNotice('')
    } else {
      onChange(withPick)
      setNotice(t('ui.notice.auto_no_slot', { name: place.name }))
    }
    if (must.includes(id)) {
      const picked = new Set(itinerary.days.flatMap((d) => pickedIds(d)))
      picked.add(id)
      const hit = must.filter((m) => picked.has(m)).length
      showAck(hit === must.length ? 'ui.planner.ack_all' : hit * 2 >= must.length ? 'ui.planner.ack_some' : 'ui.planner.ack_first')
    }
  }

  // 순번은 시간표의 시작 시간 순서이다. 시작 시간을 바꾸면 다시 매긴다. 날짜별로 따로 매긴다.
  const mapMarkers = pickedIds(day).map((id, i) => ({ placeId: id, order: i + 1, day: dayIndex + 1 }))
  const rentalCount = rentalDays(itinerary)

  const legPanel = step === STEP_TABLE && openLeg && (
        <section className="suggest" aria-live="polite">
          <h2 className="sub">{t('ui.common.travel_mode')}</h2>
          <p className="dev-note">
            {t('ui.planner.leg_info', { from: endName(openLeg.fromPlace), to: endName(openLeg.toPlace), fromZone: zoneName(openLeg.fromPlace.zoneId), toZone: zoneName(openLeg.toPlace.zoneId), pieces: pieceCount(openLeg.fromPlace, openLeg.toPlace), slack: openLeg.kind === 'depart' ? openLeg.to!.startMinute - bounds.from : openLeg.kind === 'return' ? bounds.to - endMinute(openLeg.from!) : openLeg.to!.startMinute - endMinute(openLeg.from!) })}
          </p>
          <ul>
            {pickableModes.map((m) => {
              const minutes = legMinutes(openLeg.fromPlace, openLeg.toPlace, m.id)
              const fits = pushMode(itinerary, dayIndex, openLeg.key, m.id, places).reason === 'ok'
              return (
                <li key={m.id} className={m.id === openLeg.mode ? 'picked' : ''}>
                  <strong>{m.name}{m.id === openLeg.mode ? t('ui.planner.leg_selected') : ''}</strong>
                  <span>
                    {t('ui.planner.leg_option', { minutes, cost: won(legCost(openLeg.fromPlace, openLeg.toPlace, m.id, guest.partySize)), fatigue: legFatigue(openLeg.fromPlace, openLeg.toPlace, m.id) })}
                    {fits ? '' : t('ui.planner.leg_blocked')}
                  </span>
                  <button type="button" onClick={() => chooseMode(openLeg.key, m.id)}>{t('ui.planner.leg_use')}</button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="ghost" onClick={() => setLegPick(null)}>{t('ui.common.close')}</button>
        </section>
  )

  const pickLodging = (night: number, id: string) => {
    const l = fixedLodgings.find((x) => x.id === id)
    if (l) setLodging(night, { typeId: l.typeId, zoneId: l.zoneId })
  }
  const timeOptions = (min: number, max: number) => {
    const out: number[] = []
    for (let m = min; m <= max; m += 30) out.push(m)
    return out
  }
  // 그날의 숙소. 아침에 나서는 전날 밤 숙소의 체크아웃과 그날 밤 숙소의 종류와 체크인을 고른다.
  const nightStay = dayIndex < itinerary.nights ? itinerary.stays[dayIndex] : null
  const nightLodging = dayIndex < itinerary.nights ? stayLodging(itinerary, dayIndex) : null
  const morningStay = dayIndex > 0 ? itinerary.stays[dayIndex - 1] : null
  const morningLodging = dayIndex > 0 ? stayLodging(itinerary, dayIndex - 1) : null
  const earlyAt = checkInMinuteOf(itinerary, dayIndex, places)
  const earlyFee = earlyCheckInFee(itinerary, dayIndex, places)
  // 새 숙소에 들어가는 날에는 표 맨 위에 체크인 행이 있다. 첫날은 항상 있다.
  const checkInOptions = timeOptions(CHECK_IN.min, CHECK_IN.max)
  const checkInRow = nightLodging && earlyAt !== null && nightStay ? { name: nightLodging.name, time: nightStay.checkIn, early: earlyAt < nightLodging.checkInMinute, options: checkInOptions, standard: nightLodging.checkInMinute } : null
    const lodgingPanel = (
    <details key={dayIndex} className="panel cream step-panel stay-fold" aria-label={t('ui.planner.lodging_select')}>
      <summary><h2 className="sub">{t('ui.planner.day_lodging', { day: dayIndex + 1 })}</h2></summary>
      {morningStay && morningLodging && (
        <div className="stay-row">
          <span className="field-title">{t('ui.planner.morning_lodging', { name: morningLodging.name })}</span>
          <label>
            {t('ui.planner.checkout')}{' '}
            <select aria-label={t('ui.planner.checkout_time')} value={morningStay.checkOut} onChange={(e) => setStay(dayIndex - 1, { checkOut: Number(e.target.value) })}>
              {timeOptions(CHECK_OUT.min, CHECK_OUT.max).map((m) => <option key={m} value={m}>{clock(m)}</option>)}
            </select>
          </label>
          <span className="field-note">{t('ui.planner.checkout_note')}</span>
        </div>
      )}
      {nightLodging && (
        <figure className="lodging-art">
          <MotionImg src={lodgingArtUrl(nightLodging.id, lodgingLightAt(earlyAt ?? CHECK_IN_MINUTE)) ?? ''} alt={t('ui.planner.lodging_art_alt', { name: nightLodging.name })} />
          <figcaption>{nightLodging.name}</figcaption>
        </figure>
      )}
      {nightStay && nightLodging ? (
        <div className="stay-row">
          <label>
            <span className="field-title">{t('ui.planner.night_lodging_title')}</span>{' '}
            <select aria-label={t('ui.planner.day_night_lodging', { day: dayIndex + 1 })} value={lodgingId(nightStay.typeId, nightStay.zoneId)} onChange={(e) => {
              const l = fixedLodgings.find((x) => x.id === e.target.value)
              if (l) setLodging(dayIndex, { typeId: l.typeId, zoneId: l.zoneId })
            }}>
              {(['downtown', 'outskirts'] as const).map((area) => (
                <optgroup key={area} label={AREA_LABEL[area]}>
                  {fixedLodgings.filter((l) => l.area === area).map((l) => <option key={l.id} value={l.id}>{t('ui.planner.lodging_option', { icon: l.icon, name: l.name, cost: formatWon(nightCost(l)) })}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <span className="field-note">
            {t('ui.planner.checkin_open', { time: clock(nightLodging.checkInMinute) })} {earlyAt === null ? t('ui.planner.checkin_none') : t('ui.planner.checkin_at', { time: clock(earlyAt) })}
            {earlyFee > 0 ? ` ${t('ui.planner.early_fee', { fee: formatWon(earlyFee) })}` : ` ${t('ui.planner.early_fee_none', { fee: formatWon(nightLodging.earlyCheckInFee) })}`}
            {' '}{t('ui.planner.rest_per_hour', { rest: nightLodging.restPerHour, area: AREA_LABEL[nightLodging.area] })}
          </span>
        </div>
      ) : (
        <p className="field-note">{t('ui.planner.last_day_note', { lead: DEPARTURE_LEAD_MINUTES })}</p>
      )}
      <p className="field-note">{t('ui.planner.luggage_note')}</p>
      <p className="field-note">{t('ui.planner.lodging_total_note', { nights: itinerary.nights, total: formatWon(lodgingCost(itinerary)), early: formatWon(costParts.earlyCheckIn) })}</p>
    </details>
  )

  const rentalPanel = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.rental')}>
      <fieldset className="field-block">
        <legend className="field-title">{t('ui.planner.rental_legend', { cost: formatWon(RENTAL_DAY_COST) })}</legend>
        <div className="seg" role="radiogroup" aria-label={t('ui.planner.rental')}>
          {(['none', 'all', 'day'] as RentalPlan[]).map((plan) => (
            <button key={plan} type="button" role="radio" aria-checked={itinerary.rentalPlan === plan} className={itinerary.rentalPlan === plan ? 'on' : ''} onClick={() => changeRental(plan)}>{t(RENTAL_KEY[plan])}</button>
          ))}
        </div>
        {itinerary.rentalPlan === 'day' && (
          <div className="rental-days" role="radiogroup" aria-label={t('ui.planner.rental_pick_day')}>
            {itinerary.days.map((d, i) => (
              <label key={i} className={d.rental ? 'on' : ''}>
                <input type="radio" name="rental-day" checked={!!d.rental} onChange={() => pickRentalDay(i)} /> {t('ui.common.day_n', { day: i + 1 })}
              </label>
            ))}
          </div>
        )}
        <span className="field-note">
          {t('ui.planner.rental_note')}
          {' '}{t('ui.planner.rental_now', { days: rentalCount, cost: formatWon(costParts.rental) })}
        </span>
      </fieldset>
    </section>
  )


  // 대화 모드에서 세 번째 단계의 이름은 일정 상담이다.
  const stepKey = (i: number) => (DIALOGUE_MODE && i === STEP_PLACES ? 'ui.planner.step_dialogue' : STEP_KEYS[i])
  // 일정 설계의 단계 번호를 공통 단계 표시줄의 이름으로 바꾼다.
  const FLOW_OF: FlowStep[] = ['ticket', 'stay', 'places', 'places', 'confirm']
  const STEP_OF: Partial<Record<FlowStep, number>> = { ticket: STEP_FLIGHT, stay: STEP_LODGING, places: STEP_PLACES, confirm: STEP_REVIEW }
  // 선호 아이콘은 하단독 첫 칸을 눌러 본다.
  const [prefOpen, setPrefOpen] = useState(false)
  const prefRef = useRef<HTMLDivElement>(null)
  const closePref = useCallback(() => setPrefOpen(false), [])
  useOutsideClose(prefRef, prefOpen, closePref)

  // 장소 선택 단계에서는 다음 버튼이 다음 날로 넘어간다. 마지막 날에서 누르면 일자별 장소 배치로 간다.
  const lastPlaceDay = dayIndex >= itinerary.days.length - 1
  const goNext = () => {
    if (DIALOGUE_MODE && step === STEP_PLACES) return goStep(STEP_REVIEW)
    if ((step === STEP_PLACES || step === STEP_TABLE) && !lastPlaceDay) return goDay(dayIndex + 1)
    goStep(step + 1)
  }
  // 주요 버튼은 화면 아래에 하나만 둔다. 마지막 단계에서만 일정 설계를 마친다. 이전 단계는 위쪽 작은 버튼이다.
  // 마지막 단계에서는 최종 제안서를 먼저 내고 손님 반응을 본다. 한 번 더 누르면 출발한다.
  const ctaLabel = step === STEP_REVIEW ? t(reaction ? 'ui.planner.depart' : 'ui.planner.confirm') : t((step === STEP_PLACES || step === STEP_TABLE) && !lastPlaceDay ? 'ui.planner.next_day' : 'ui.planner.next_step')
  const ctaAction = step === STEP_REVIEW ? (reaction ? () => onConfirm(reaction.bonus) : () => setReaction(rateProposal(itinerary, guest, places))) : goNext

  // 날짜 이동은 화면 아래 독이다. 날짜는 둥근 아이콘 칩이고 경고와 충돌과 렌터카는 칩 위의 작은 표시이다. 끝의 화살표가 다음 날이나 다음 단계로 간다.
  const dayDock = (
    <nav className="day-dock" aria-label={t('ui.planner.day_tabs')}>
      {itinerary.days.map((_d, i) => {
        const warn = dayWarnings(itinerary, i, guest, places).length > 0
        const clash = rules.conflicts.some((c) => c.day === i)
        const on = i === dayIndex
        return (
          <button key={i} type="button" className={`dock-day ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${t('ui.common.day_n', { day: i + 1 })}${isRentalDay(itinerary, i) ? ' ' + t('ui.planner.dock_rental') : ''}${warn ? ' ' + t('ui.planner.dock_warn') : ''}${clash ? ' ' + t('ui.planner.dock_clash') : ''}`} onClick={() => goDay(i)}>
            <span className="dock-no">{i + 1}</span>
            <span className="dock-badges" aria-hidden="true">{isRentalDay(itinerary, i) ? '🚗' : ''}{warn ? '⚠️' : ''}{clash ? '⛔' : ''}</span>
          </button>
        )
      })}
      <button type="button" className="dock-next" data-track="planner.dock_next" aria-label={ctaLabel} onClick={goNext}>▶</button>
    </nav>
  )

  // 1단계. 비행기 티켓. 티켓이 첫날 도착 시각과 마지막날 출발 시각을 정한다.
  const flightStep = (
    <section className="panel cream step-panel" aria-label={t('ui.planner.step_flight')}>
      {/* 선착순 중에는 활주로 그림을 빼서 열 장이 한 화면에 들어오게 한다. */}
      {rushKey === null && (
        <div className="flight-strip" role="img" aria-label={t('ui.planner.plane_label')} style={{ backgroundImage: `url(${runwayLoop})` }}>
          <span key={itinerary.ticket} className="flight-plane"><Sprite sheet="vehicle-plane" anim="takeoff" once fps={2} /></span>
        </div>
      )}
      {/* 항공권 선착순이다. 표를 잡으면 숙소 단계로 넘어간다. 다시 들어오면 잡은 표를 보여 주고 다시 고를 수 있다. */}
      {rushKey === null ? (
        <div className="ticket-list">
          <TicketCard ticket={ticket} size={guest.partySize} selected onPick={() => {}} onConfirm={() => goStep(STEP_LODGING)} />
          <button type="button" className="ghost" data-track="rush.again" onClick={() => setRushKey(Date.now())}>{t('ui.rush.again')}</button>
        </div>
      ) : (
        <TicketRush key={rushKey} seed={seed} itinerary={itinerary} partySize={guest.partySize} onPick={(g) => { changeTicket(g); setRushKey(null); goStep(STEP_LODGING) }} />
      )}
      {rushKey === null && <p className="field-note">{t('ui.planner.ticket_note', { arrival: clock(ticket.arrivalMinute), departure: clock(ticket.departureMinute), price: formatWon(ticket.pricePerPerson), size: guest.partySize, total: formatWon(flightCost(itinerary, guest)) })}</p>}
    </section>
  )

  // 숙소를 누르면 지도 위에 1박 가격과 총 가격과 1박 체력 회복량을 보여 준다. 일러스트는 체크인 기준 시각의 빛이다.
  const lodgingTips: Record<string, MapTip> = Object.fromEntries(
    fixedLodgings.map((l) => [l.id, { image: lodgingArtUrl(l.id, lodgingLightAt(CHECK_IN_MINUTE)), lines: [l.name, t('ui.planner.tip_night', { cost: formatWon(nightCost(l)) }), t('ui.planner.tip_total', { nights: itinerary.nights, total: formatWon(nightCost(l) * itinerary.nights) }), t('ui.planner.tip_rest', { rest: typicalNightRecovery(makeLodging(l.typeId, l.zoneId)) })], rows: [{ icon: '🌙', text: t('ui.planner.pop_night', { cost: formatWon(nightCost(l)) }) }, { icon: '💰', text: t('ui.planner.pop_total', { nights: itinerary.nights, total: formatWon(nightCost(l) * itinerary.nights) }) }, { icon: '🔋', text: t('ui.planner.pop_rest', { rest: typicalNightRecovery(makeLodging(l.typeId, l.zoneId)) }) }, { icon: '🕒', text: t('ui.planner.pop_early', { fee: formatWon(l.earlyCheckInFee) }) }] }]),
  )
  // 장소를 누르면 이름과 적합 시간대와 구경시간을 보여 준다.
  const placeTips: Record<string, MapTip> = Object.fromEntries(
    places.map((p) => [p.id, { lines: [shortName(p.name), bestHoursText(p.bestStartHour, p.bestEndHour), p.stayMinutes === p.maxStayMinutes ? t('ui.planner.tip_place_stay_fixed', { min: p.stayMinutes }) : t('ui.planner.tip_place_stay', { min: p.stayMinutes, max: p.maxStayMinutes })] }]),
  )

  // 2단계. 숙소만 지도에 보인다. 박마다 버튼으로 고른다.
  const lodgingStepView = (
    <div className="planner-full">
      <div className="panel dark map-panel big">
        <h2 className="sub">{t('ui.planner.map_lodging_title')}</h2>
        <PuzzleMap
          variant="lodging"
          places={places}
          focusId={null}
          markers={[]}
          requiredIds={[]}
          routes={[]}
          homes={null}
          stayMarks={itinerary.stays.map((s, n) => ({ night: n + 1, lodgingId: lodgingId(s.typeId, s.zoneId), selected: n === lodgeNight }))}
          onLodgingClick={(id) => { pickLodging(lodgeNight, id); if (lodgeNight === 0) goStep(STEP_PLACES) }}
          tips={lodgingTips}
          standSheets={guest.sprites}
        />
        <p className="map-legend">{t('ui.planner.map_lodging_legend', { night: lodgeNight + 1 })}</p>
      </div>
    </div>
  )

  // 3단계. 날짜별로 장소를 고른다. 숙소는 앞 단계에서 고른 그대로 고정이다.
  const placesStep = (
    <div className="planner-full">
      <section className="panel cream step-panel" aria-label={t('ui.planner.required_list')}>
        <h2 className="sub">{t('ui.planner.places_title', { day: dayIndex + 1 })}</h2>
        <p className="map-hint">{t('ui.planner.map_hint')}</p>
        <p className="field-note">{pickedIds(day).map((id) => shortName(nameOf(id))).join(' > ') || t('ui.planner.no_places')}</p>
        {pickedIds(day).length > 0 && (
          <div className="highlight-pick" role="group" aria-label={t('ui.planner.highlight_label')}>
            <p className="field-note">{t('ui.planner.highlight_hint')}</p>
            {pickedIds(day).map((id) => (
              <button key={id} type="button" className={`ghost small ${highlightOf(itinerary, dayIndex) === id ? 'on' : ''}`} aria-pressed={highlightOf(itinerary, dayIndex) === id} data-track={`highlight.${id}`} onClick={() => setDay({ highlight: highlightOf(itinerary, dayIndex) === id ? undefined : id })}>⭐ {shortName(nameOf(id))}</button>
            ))}
          </div>
        )}
        {notice && <p className="warn notice" role="alert">{notice}</p>}
      </section>
      <div className="panel dark map-panel big">
        <PuzzleMap
          key={dayIndex}
          variant="places"
          places={places}
          focusId={focusId}
          markers={mapMarkers}
          otherDays={{}}
          requiredIds={[]}
          routes={[]}
          homes={null}
          onPlaceClick={pickOnMap}
          tips={placeTips}
          stayMarks={itinerary.stays.map((s, n) => ({ night: n + 1, lodgingId: lodgingId(s.typeId, s.zoneId), selected: n === dayIndex || n === dayIndex - 1 }))}
        />
        <p className="map-legend">{t('ui.planner.map_legend')} {focusId ? t('ui.planner.map_focus', { name: nameOf(focusId) }) : t('ui.planner.map_focus_none')}</p>
      </div>
    </div>
  )

  // 3단계(대화 모드). 날짜마다 손님의 단서를 듣고 제안을 고른다. 제안이 그날 일정이 된다.
  const dialogueStep = (
    <PlanDialogue guest={guest} itinerary={itinerary} places={places} seed={seed} picks={dialogue} asked={asked} day={dayIndex} onDay={goDay} onPicks={(p, it) => { onDialogue?.(p); onChange(it) }} onDone={() => goStep(STEP_REVIEW)} />
  )

  // 4단계. 날짜별 표이다. 카드를 0.5초 이상 누르면 옮길 수 있다.
  const tableStep = (
    <div className="planner-full">
      {(rentalOpen || rental) && rentalPanel}
      {lodgingPanel}
      <div className="panel dark table-panel">
        <h2 className="sub">{t('ui.planner.table_title', { day: dayIndex + 1 })}</h2>
        <p className="map-hint">{t('ui.planner.table_hint')}</p>
        <DayTimeline
          key={dayIndex}
          placements={day.placements}
          candidates={pickedIds(day).filter((id) => !day.placements.some((pl) => pl.placeId === id))}
          places={places}
          legs={legs}
          bounds={bounds}
          arrivalMinute={dayIndex === 0 ? ticket.arrivalMinute : null}
          requiredIds={[]}
          activeId={active}
          rental={rental}
          checkIn={checkInRow}
          onCheckIn={(minute) => setStay(dayIndex, { checkIn: minute })}
          onCheckInDrop={dropCheckIn}
          checkOutMinute={dayIndex > 0 ? checkOutDeadline(itinerary, dayIndex) : null}
          departureMinute={dayIndex === itinerary.days.length - 1 ? ticket.departureMinute : null}
          onSelect={(id) => { setActive(id); if (id) { setLegPick(null); setNotice('') } }}
          onDrop={dropOn}
          onSpan={update}
          onMode={chooseMode}
          onRental={() => setRentalOpen(true)}
          onUnplace={unplace}
          dayIndex={dayIndex}
          dayCount={itinerary.days.length}
          onMoveDay={moveToDay}
          conflictIds={conflictIdsOf(dayIndex)}
        />
        {notice && <p className="warn notice" role="alert">{notice}</p>}
        {returnLeg && range && (
          <p className="day-line">{t('ui.planner.home_arrive', { time: clock(range.end) })} {modeButton(returnLeg)}</p>
        )}
        <p className="day-line">
          {range
            ? t('ui.planner.day_line', { day: dayIndex + 1, start: formatMinute(range.start), end: formatMinute(range.end), stay: stayMinutes(day), travel: travelMinutes(itinerary, dayIndex, places) })
            : t('ui.planner.day_line_empty', { day: dayIndex + 1 })}
          {' '}{t('ui.planner.day_lodgings', { morning: start.name, night: end.name })}{rental ? t('ui.planner.day_rental') : ''}
          {day.placements.length > 0 && ` ${t('ui.planner.day_score', { bonus: dayBonus(day, places), penalty: dayPenalty(day, places) + luggagePenalty(itinerary, dayIndex, places) })}`}
        </p>
        {warnings.filter((w) => w.kind !== 'required').map((w) => <p key={w.text} className="warn">{w.text}</p>)}
        {isOverBudget(itinerary, guest, places) && <p className="warn">{t('ui.planner.over_budget')}</p>}
      </div>
    </div>
  )

  // 5단계. 최종 제안서이다. 날짜별 시간표로 보여 주고 고치려면 일정표 작성 단계로 돌아간다.
  const proposalRows = (i: number) => {
    const rows: { minute: number; time: string; text: string }[] = sortedPlacements(itinerary.days[i]).map((pl) => ({
      minute: pl.startMinute,
      time: `${clock(pl.startMinute)} ~ ${clock(endMinute(pl))}`,
      text: shortName(nameOf(pl.placeId)),
    }))
    const inAt = checkInMinuteOf(itinerary, i, places)
    if (inAt !== null) rows.push({ minute: inAt, time: clock(inAt), text: t('ui.planner.checkin_row', { name: stayLodging(itinerary, i).name }) })
    if (i === 0) rows.push({ minute: ticket.arrivalMinute, time: clock(ticket.arrivalMinute), text: t('ui.proposal.row_arrival') })
    if (i === itinerary.days.length - 1) rows.push({ minute: ticket.departureMinute, time: clock(ticket.departureMinute), text: t('ui.proposal.row_departure') })
    return rows.sort((x, y) => x.minute - y.minute)
  }
  const proposalReady = missing.length === 0 && !isOverBudget(itinerary, guest, places)
  // 시간 충돌이 있으면 출발할 수 없다. 티켓이나 숙소를 바꾼 뒤 생긴 충돌은 해당 날짜에서 고친다.
  const blocked = rules.hard.length > 0 || rules.conflicts.length > 0
  // 손님 그림은 대화에서 쓴 상반신 그림이다. 반응 표시는 도장 하나만 둔다.
  // 점수와 보너스는 아이콘과 값으로 보이고 아이콘을 누르면 설명이 툴팁으로 뜬다.
  const reactionMood: Mood = reaction?.reaction === 'like' ? 'happy' : reaction?.reaction === 'dislike' ? 'sorry' : 'worry'
  const reactionPortrait = reaction ? portraitArt(guest.id, reactionMood) : undefined
  const reactionChips = reaction ? [
    // 반영 점수와 출발 보너스를 한 칩에 함께 보인다(2026-12-30 피드백).
    { id: 'stamina', icon: '💪', value: `${reaction.stamina}${reaction.bonus.stamina ? ` +${reaction.bonus.stamina}` : ''}`, tip: `${t('ui.proposal.score_stamina', { score: reaction.stamina })}. ${t('ui.proposal.tip_bonus_stamina', { stamina: reaction.bonus.stamina })}` },
    { id: 'budget', icon: '💰', value: `${reaction.budget}${reaction.bonus.budget ? ` +${formatMan(reaction.bonus.budget)}만` : ''}`, tip: `${t('ui.proposal.score_budget', { score: reaction.budget })}. ${t('ui.proposal.tip_bonus_budget', { budget: formatMan(reaction.bonus.budget) })}` },
    { id: 'preference', icon: '⭐', value: `${reaction.preference}`, tip: t('ui.proposal.score_preference', { score: reaction.preference }) },
  ] : []
  const reactionPanel = reaction && (
    <section className="reaction-panel" data-reaction={reaction.reaction} aria-live="polite" aria-label={t('ui.proposal.reaction_label')}>
      <div className="reaction-art" aria-hidden="true">
        <span className="reaction-guests">
          {reactionPortrait ? <img className="reaction-portrait" src={reactionPortrait} alt="" draggable={false} /> : <span className="instax-photo">{guest.sprites.length > 0 ? <Party key={reaction.reaction} sheets={guest.sprites} anim={REACTION_ANIM[reaction.reaction]} /> : guest.icon}</span>}
        </span>
        <img className="reaction-stamp" src={REACTION_STAMP[reaction.reaction]} alt="" title={t('ui.proposal.stamp_hint')} />
      </div>
      <h2>{t(REACTION_KEYS[reaction.reaction].title)}</h2>
      <p className="reaction-line">{t(REACTION_KEYS[reaction.reaction].line)}</p>
      <ul className="reaction-chips">
        {reactionChips.map((c) => (
          <li key={c.id}>
            <button type="button" className="reaction-chip" aria-label={c.tip} aria-expanded={chipTip === c.id} onClick={() => setChipTip(chipTip === c.id ? null : c.id)}>
              <span aria-hidden="true">{c.icon}</span><b>{c.value}</b>
            </button>
            {chipTip === c.id && <span className="reaction-tip" role="tooltip">{c.tip}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
  const reviewStep = (
    <div className="planner-full">
      {blocked && (
        <div className="panel cream conflict-block" role="alert">
          <p>{t('ui.planner.conflict_block', { count: rules.conflicts.length })}</p>
          <ul>
            {rules.conflicts.slice(0, 4).map((c, i) => <li key={`${c.day}-${c.placeId}-${c.code}-${i}`}>
              {t('ui.planner.conflict_item', { day: (c.day ?? 0) + 1, place: shortName(nameOf(c.placeId ?? '')), reason: t(CONFLICT_REASON[c.code] ?? 'ui.planner.conflict_other') })}{' '}
              <button type="button" className="ghost small" onClick={() => { goStep(DIALOGUE_MODE ? STEP_PLACES : STEP_TABLE); goDay(c.day ?? 0) }}>{t('ui.planner.conflict_fix')}</button>
            </li>)}
          </ul>
        </div>
      )}
      {proposalReady && (
        <div className="confirm-stamp" data-ready="true">
          <img src={stamps.tour} alt="" />
          <p>{t('ui.planner.confirm_ready')}</p>
        </div>
      )}
      {reactionPanel}
      {/* 날짜별 일정과 빠진 장소 안내는 상세 일정 펼치기 안에 둔다. */}
      <details className="panel cream proposal-sheet">
        <summary className="proposal-fold">{t('ui.proposal.detail_fold')}</summary>
        {!proposalReady && <p className="warn">{t('ui.planner.confirm_warn')}</p>}
        {itinerary.days.map((_d, i) => (
          <section key={i} aria-label={t('ui.common.day_n', { day: i + 1 })}>
            <h2 className="sub">{t('ui.common.day_n', { day: i + 1 })}{isRentalDay(itinerary, i) ? ' 🚗' : ''}</h2>
            <table className="proposal-table">
              <tbody>
                {proposalRows(i).map((r, k) => <tr key={k}><th scope="row">{r.time}</th><td>{r.text}</td></tr>)}
                {proposalRows(i).length === 0 && <tr><td colSpan={2}>{t('ui.planner.no_places')}</td></tr>}
              </tbody>
            </table>
          </section>
        ))}
        {missing.length > 0 && (
          <div className="warn guest-hint" role="status">
            <p>{t('ui.planner.missing_hint')}</p>
            {hintTags.map((tag) => <p key={tag} className="hint-line">{t(HINT_KEY[tag], { name: guest.name })}</p>)}
          </div>
        )}
        {isOverBudget(itinerary, guest, places) && <p className="warn">{t('ui.planner.over_budget')}</p>}
      </details>
      <button type="button" className="ghost" onClick={() => goStep(DIALOGUE_MODE ? STEP_PLACES : STEP_TABLE)}>{t('ui.proposal.edit')}</button>
    </div>
  )

  return (
    <main className="desk-screen planner-desk">
      {ack && <button type="button" className="guest-ack" role="status" onClick={() => setAck(null)}>{ack}</button>}
      <Hud
        dayLabel={t('ui.hud.day_value', { day: step === STEP_FLIGHT ? 0 : dayIndex + 1 })}
        totalDays={itinerary.days.length}
        budget={budget - cost}
        budgetLimit={budget}
        stamina={sta.end}
        staminaMax={guest.stamina}
      />
      <StepBar current={FLOW_OF[step]} pickable={['ticket', 'stay', 'places', 'confirm']} onPick={(f) => { const to = STEP_OF[f]; if (to !== undefined) goStep(to) }} />
      <ChapterCue key={FLOW_OF[step]} step={FLOW_OF[step]} />
      <FrameSlot id="dock-1">
        <div ref={prefRef} className="dock-wrap">
          <button type="button" className="dock-btn" aria-expanded={prefOpen} data-track="dock.pref" onClick={() => setPrefOpen((v) => !v)}>{t('ui.dock.pref')}</button>
          {prefOpen && <div className="dock-pop"><PrefBar guest={guest} asked={asked} /></div>}
        </div>
      </FrameSlot>
      {DIALOGUE_MODE && [0, 1, 2, 3].map((i) => {
        const answered = dialogue.filter((p) => p.day >= 0).length
        const locked = i > answered || i >= itinerary.days.length
        return (
          <FrameSlot key={i} id={`dock-${i + 2}`}>
            <button type="button" className={`dock-btn ${step === STEP_PLACES && dayIndex === i ? 'current' : i < answered ? 'done' : ''}`} disabled={locked} data-track={`dock.day.${i + 1}`} onClick={() => { goStep(STEP_PLACES); goDay(i) }}>{t('dialogue.plan.day_label', { day: i + 1 })}{i < answered ? <small>✓</small> : null}</button>
          </FrameSlot>
        )
      })}
      <div className="planner-head">
        <img className="step-stamp" src={STEP_STAMP[step]} alt="" />
        <div className="step-title">
          <div className="step-title-row">
            <h1>{t(stepKey(step))}</h1>
          </div>
          <p>{t(DIALOGUE_MODE && step === STEP_PLACES ? 'ui.planner.desc_dialogue' : STEP_DESC[step])}</p>
        </div>
      </div>
      <div ref={bodyRef} className="desk-scroll planner-body" aria-label={t('ui.planner.main_label')}>
        {legPanel}
        {step === STEP_FLIGHT && flightStep}
        {step === STEP_LODGING && lodgingStepView}
        {step === STEP_PLACES && (DIALOGUE_MODE ? dialogueStep : placesStep)}
        {step === STEP_TABLE && !DIALOGUE_MODE && tableStep}
        {step === STEP_REVIEW && reviewStep}
        {TEST_TOOLS && step >= STEP_PLACES && <button type="button" className="ghost" title={t('ui.planner.autofill_title')} onClick={() => { if (DIALOGUE_MODE) { const picks = autoPicks(itinerary, guest, places, 'best'); onDialogue?.(picks); onChange(compileDialogue(itinerary, picks, guest, places)) } else onChange(withHighlights(autoFill(itinerary, guest, places))); setNotice('') }}>{t('ui.planner.autofill')}</button>}
      </div>
      {!DIALOGUE_MODE && (step === STEP_PLACES || step === STEP_TABLE) && dayDock}
      {step === STEP_REVIEW && blocked && <p className="cta-block-note" role="status">{t('ui.planner.cta_blocked', { count: rules.conflicts.length })}</p>}
      {step === STEP_REVIEW && <Cta onClick={ctaAction} disabled={blocked}>{ctaLabel}</Cta>}
    </main>
  )
}
