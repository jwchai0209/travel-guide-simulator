import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import PlaceArt from './PlaceArt'
import MiniHost from './MiniHost'
import { photoEffect } from './game/photo'
import { penalizedScore, staminaPenalty } from './game/minigames'
import { highlightGame, highlightOf } from './game/highlight'
import { playSeed } from './game/stickGames'
import { kindOf, tierName } from './data/events'
import type { EventChoice, GameEvent } from './data/events'
import { TRUST_CHOICE_ID, eventKey, rollItinerary, withTrustChoices } from './game/events'
import { trustOf } from './game/planDialogue'
import type { MiniEnd } from './game/playLog'
import type { DialoguePick } from './game/planDialogue'
import { streamRng } from './game/rng'
import { AIRPORT_SPOTS, AIRPORT_SPOT_EVENT, EARLY_DEPARTURE_HOUR, VISIT_ACT_EVENT, applyRunEffects } from './game/runEffects'
import type { MiniPick, PickRecord } from './game/runEffects'
import { STREAM } from './game/runRecord'
import { modeById } from './data/transport'
import { ticketOf, arrivalStamina, budgetTotal, dayCost, dayFrame, dayLegs, endMinute, formatMinute, formatWon, homeEnd, staminaTimeline, staminaWithEvents } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import type { City, Guest, Place } from './data/types'
import { t, withRo } from './strings'
import ChapterCue from './ui/ChapterCue'
import Cta from './ui/Cta'
import Hud from './ui/Hud'
import { Choice, Dialog } from './ui/Dialog'
import Sprite, { Party } from './ui/Sprite'
import MotionImg from './ui/MotionImg'
import GuideMapWalk, { GuideAirportMap } from './GuideMapWalk'
import { NPC_ROLE_BY_KIND, npcSheet } from './data/sprites'
import type { SpriteAnim } from './data/sprites'
import type { ProposalBonus } from './game/proposal'
import * as playLog from './game/playLog'
import { lodgingArtUrl } from './data/placeImages'
import { fixedLodgings } from './data/lodgings'
import { AIRPORT } from './data/zones'
import EventAction from './EventAction'
import { visitActionOf } from './data/placeActions'
import type { ActionKind, ActionResult } from './data/eventActions'

interface Props {
  guest: Guest
  city: City
  places: Place[]
  itinerary: Itinerary
  // 최종 제안서 반응으로 받은 체력과 예산 보너스이다.
  bonus: ProposalBonus
  // 판 시드이다. 이벤트를 이 시드로 굴려서 같은 시드는 같은 이벤트가 나온다.
  seed: number
  // 추리 대화의 선택 기록이다. 없으면 신뢰는 0이다.
  dialogue?: DialoguePick[]
  onFinish: (rolled: Record<string, GameEvent[]>, picks: PickRecord[], minis: MiniPick[]) => void
}

interface Step {
  key: string
  placeId?: string
  kind: 'move' | 'arrive' | 'stay' | 'airport'
  // 이동 단계의 교통수단 id이다.
  mode?: string
  // 이동 단계의 출발지와 도착지 지도 식별자이다.
  fromId?: string
  toId?: string
  from: number
  to: number
  text: string
}

// 카드 한 장. 단계 카드이거나, 체류 뒤에 붙는 이벤트 카드이다.
interface Card {
  key: string
  step: Step
  event?: GameEvent
  eventKey?: string
  // 이벤트와 미니게임이 속한 장소이다.
  placeId?: string
  // 이벤트 직전에 대상 NPC와 나누는 대화 카드이다. 값은 대화 스트링 번호이다.
  talk?: { kind: string; line: number }
  // 사진 타이밍 미니게임 카드이다.
  photoKey?: string
  // 하이라이트가 아닌 장소의 짧은 행동 카드이다.
  visitAct?: { kind: ActionKind; key: string }
  // 이른 출발 날 공항 안에서 들를 곳을 고르는 카드이다.
  airportSpot?: boolean
}

// 하루 일정을 이동, 도착, 체류 순서의 단계 목록으로 펼친다. 이벤트는 체류 단계에 붙는다.
function buildSteps(it: Itinerary, dayIndex: number, places: Place[]): Step[] {
  const legs = dayLegs(it, dayIndex, places)
  // 장소가 아니면 숙소 이름을 찾는다. 첫날 체크인 카드는 숙소 id 를 쓴다.
  const nameOf = (id: string) => places.find((p) => p.id === id)?.name ?? fixedLodgings.find((l) => l.id === id)?.name ?? id
  const steps: Step[] = []
  // 첫날은 공항에서 손님을 만나는 장면으로 시작한다.
  if (dayIndex === 0) {
    steps.push({ key: 'airport-pickup', kind: 'airport', from: 0, to: 0, text: t('ui.guide.airport_pickup_guide') })
    steps.push({ key: 'airport-notice', kind: 'airport', from: 0, to: 0, text: t('ui.guide.airport_notice') })
  }
  const { stops, stopId } = dayFrame(it, dayIndex, places)
  for (const pl of stops) {
    const leg = legs.find((l) => l.to?.placeId === pl.placeId)
    if (leg) {
      steps.push({ key: `${pl.placeId}-move`, kind: 'move', mode: leg.mode, fromId: leg.fromPlace.id, toId: pl.placeId, from: pl.startMinute - leg.minutes, to: pl.startMinute, text: t('ui.guide.step_move', { from: leg.fromPlace.name, to: nameOf(pl.placeId), mode: withRo(modeById(leg.mode).name) }) })
    }
    steps.push({ key: `${pl.placeId}-arrive`, kind: 'arrive', from: pl.startMinute, to: pl.startMinute, text: pl.placeId === stopId ? t('ui.guide.step_checkin', { name: leg?.toPlace.name ?? nameOf(pl.placeId) }) : t('ui.guide.step_arrive', { name: nameOf(pl.placeId) }) })
    if (pl.placeId === stopId) continue
    steps.push({ key: `${pl.placeId}-stay`, placeId: pl.placeId, kind: 'stay', from: pl.startMinute, to: endMinute(pl), text: t('ui.guide.step_stay', { name: nameOf(pl.placeId) }) })
  }
  const back = legs.find((l) => l.kind === 'return')
  const last = stops.at(-1)
  if (back && last) {
    steps.push({ key: 'return', kind: 'move', mode: back.mode, fromId: back.fromPlace.id, toId: back.toPlace.id, from: endMinute(last), to: endMinute(last) + back.minutes, text: t(back.toPlace.id === AIRPORT.id ? 'ui.guide.step_move' : 'ui.guide.step_return', { from: back.fromPlace.name, to: back.toPlace.name, mode: withRo(modeById(back.mode).name) }) })
  }
  return steps
}

// 이벤트 id로 대화 문구를 정한다. 같은 이벤트는 늘 같은 대사이다.
const LINE_COUNT = 3
const lineOf = (id: string) => [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % LINE_COUNT

// 탈것 시트이다. 대중교통은 버스이고 렌터카는 차 시트가 없어 택시 시트를 쓴다. 기차와 배는 이동수단이 없어 쓰지 않는다.
const VEHICLE_SHEET: Record<string, string> = { transit: 'vehicle-bus', taxi: 'vehicle-taxi', rental: 'vehicle-taxi' }
// 이벤트 결과 표정이다. 만족과 체력 변화 합이 양수면 기쁨이고 음수면 실망이다.
const reactionOf = (sat: number, sta: number): SpriteAnim => (sat + sta > 0 ? 'joy' : sat + sta < 0 ? 'disappointment' : 'talk')
const KIND_KEY = { move: 'ui.guide.kind_move', arrive: 'ui.guide.kind_arrive', stay: 'ui.guide.kind_stay', airport: 'ui.guide.kind_airport' } as const

// 공항에서 손님이 오른쪽에서 걸어 나와 멈추고 인사한다. 걷기가 끝나면 대화 자세로 바뀐다.
function PickupParty({ sheets, label }: { sheets: string[]; label: string }) {
  const [arrived, setArrived] = useState(false)
  return (
    <span className="guide-guest pickup" style={{ '--party': sheets.length } as CSSProperties} role="img" aria-label={label} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setArrived(true) }}>
      <Party sheets={sheets} anim={arrived ? 'talk' : 'walk'} flip={!arrived} />
    </span>
  )
}

// 이벤트 결과의 등급이다. 정답과 평범과 오답에 맞는 연출을 띄운다. 수치는 글자로 보이지 않는다.
// trust 는 믿고 따라준다를 골랐을 때의 도장 연출이다.
type ResultGrade = 'good' | 'ok' | 'bad' | 'trust'
const ACTION_GRADE: Record<string, ResultGrade> = { good: 'good', ok: 'ok', bad: 'bad' }
const RESULT_KEY: Record<ResultGrade, string> = { good: 'ui.guide.result_good', ok: 'ui.guide.result_ok', bad: 'ui.guide.result_bad', trust: 'ui.guide.result_trust' }
const VISIT_REACT_KEY: Record<Exclude<ResultGrade, 'trust'>, string> = { good: 'ui.guide.visit_act_good', ok: 'ui.guide.visit_act_ok', bad: 'ui.guide.visit_act_bad' }
// 선택지의 등급은 같은 이벤트의 다른 선택지와 비교해 정한다. 만족도와 체력이 높고 비용이 적을수록 좋다.
const choiceValue = (c: EventChoice) => c.satisfaction + c.stamina * 0.5 - c.cost / 5000
function gradeOfChoice(ev: GameEvent, c: EventChoice): ResultGrade {
  const vals = ev.choices.map(choiceValue)
  const v = choiceValue(c)
  const hi = Math.max(...vals)
  const lo = Math.min(...vals)
  if (hi === lo) return v > 0 ? 'good' : v < 0 ? 'bad' : 'ok'
  return v === hi ? 'good' : v === lo ? 'bad' : 'ok'
}
// 결과 연출이다. 임시이다. 화면 가운데 글자가 튀어 오르고 둘레가 등급 색으로 번쩍인다.
function ResultFx({ grade }: { grade: ResultGrade }) {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    const id = window.setTimeout(() => setShown(false), 1100)
    return () => window.clearTimeout(id)
  }, [])
  if (!shown) return null
  return (
    <div className="result-fx" data-grade={grade} role="status" aria-live="polite">
      <strong>{t(RESULT_KEY[grade])}</strong>
    </div>
  )
}

// 장소에 들어서면 손님이 왼쪽에서 가운데까지 한 번 걸어와 멈춘다. 멈춘 뒤에는 그대로 서 있다(2026-12-30 피드백).
const ROAM_IN_SECS = 2.2
// 날짜 연출이 보이는 시간(밀리초)이다. ChapterCue 와 같다.
const CUE_MS = 1400
function RoamingParty({ sheets, label, hold = false }: { sheets: string[]; label: string; hold?: boolean }) {
  // 0은 왼쪽 끝에 서 있는 첫 그림, 1은 걷는 중, 2는 가운데에 선 뒤이다. hold 이면 날짜 연출이 끝날 때까지 출발하지 않는다.
  const [phase, setPhase] = useState(0)
  useEffect(() => {
    if (hold || phase >= 2) return
    const id = window.setTimeout(() => setPhase(phase + 1), phase === 0 ? 60 : ROAM_IN_SECS * 1000)
    return () => window.clearTimeout(id)
  }, [phase, hold])
  const left = phase === 0 ? 16 : 50
  return (
    <span className="guide-guest roam" style={{ '--party': sheets.length, left: `${left}%`, transition: phase === 1 ? `left ${ROAM_IN_SECS}s linear` : 'none' } as CSSProperties} role="img" aria-label={label}>
      <Party sheets={sheets} anim="walk" paused={phase !== 1} />
    </span>
  )
}

export default function GuideScreen({ guest, places, itinerary, bonus, seed, dialogue, onFinish }: Props) {
  const [day, setDay] = useState(0)
  // 날짜 연출이 떠 있는 동안은 뒤 장면을 그리지 않는다. 연출이 끝난 뒤에 장면과 손님 걷기가 시작된다.
  // 연출이 끝난 날이다. 지금 날과 다르면 연출 중이다.
  const [cueDone, setCueDone] = useState(-1)
  useEffect(() => {
    const id = window.setTimeout(() => setCueDone(day), CUE_MS)
    return () => window.clearTimeout(id)
  }, [day])
  const cueOn = cueDone !== day
  const [cursor, setCursor] = useState(0)
  const trust = trustOf(guest, dialogue, itinerary.days.length)
  const [rolled] = useState(() => withTrustChoices(rollItinerary(itinerary, guest, places, streamRng(seed, STREAM.events)), trust, itinerary))
  // 선택 기록. 키는 이벤트 카드 키이고 값은 선택지 id이다.
  const [chosen, setChosen] = useState<Record<string, string>>({})
  // 이벤트를 고른 뒤 잠깐 뜨는 결과 연출과 예산 칩 위 변화 글자이다.
  const [resultFx, setResultFx] = useState<{ key: string; grade: ResultGrade } | null>(null)
  const [budgetFloat, setBudgetFloat] = useState<{ key: string; text: string } | null>(null)
  const showResult = (ev: GameEvent, key: string, c: EventChoice, grade?: ResultGrade) => {
    setResultFx({ key, grade: c.id === TRUST_CHOICE_ID ? 'trust' : grade ?? gradeOfChoice(ev, c) })
    if (c.cost !== 0) setBudgetFloat({ key, text: `${c.cost > 0 ? '-' : '+'}${formatWon(Math.abs(c.cost))}` })
  }
  // 미니게임 기록. 값은 평균 점수이고 건너뛰면 null이다.
  const [photos, setPhotos] = useState<Record<string, number | null>>({})
  // 장소 행동의 결과이다. 손님 반응만 보이고 정산과 판 기록에는 들어가지 않는다.
  const [acted, setActed] = useState<Record<string, ActionResult>>({})
  // 공항 안에서 고른 곳이다. wait 은 탑승 대기이다.
  const [airportPick, setAirportPick] = useState<string | null>(null)
  // 미니게임이 있는 장소 체류이다. 실제로 발동하는지는 그 순간 손님 체력과 지금까지 한 횟수로 정한다.
  const photoKeys = itinerary.days.flatMap((_d, d) => buildSteps(itinerary, d, places).filter((s) => s.kind === 'stay' && !!s.placeId && s.placeId === highlightOf(itinerary, d)).map((s) => `${d}-${s.key}`))
  const cardsOf = (d: number): Card[] =>
    (() => {
      const steps = buildSteps(itinerary, d, places)
      // 선택지 이벤트는 장소로 이동할 때 뜬다. 이동 단계가 없으면 도착 단계에 붙는다.
      const idOf = (st: Step) => st.key.replace(/-(move|arrive|stay)$/, '')
      const carrier = (st: Step) => (st.kind === 'move' && st.key !== 'return') || (st.kind === 'arrive' && !steps.some((x) => x.kind === 'move' && idOf(x) === idOf(st)))
      // 하이라이트가 아닌 장소에 머무를 때 짧은 행동이 하나 붙는다. 그 장소에 이벤트가 있으면 붙이지 않는다.
      let prevAct: ActionKind | null = null
      return steps.flatMap((step): Card[] => {
        const pid = idOf(step)
        const evs = carrier(step) ? rolled[eventKey(d, pid)] ?? [] : []
        const pk = `${d}-${step.key}`
        const hasEvent = (rolled[eventKey(d, pid)] ?? []).length > 0
        const act = step.kind === 'stay' && step.placeId && !photoKeys.includes(pk) && !hasEvent ? visitActionOf(step.placeId, prevAct, guest.partySize) : null
        if (act) prevAct = act
        return [{ key: step.key, step }, ...evs.flatMap((e, i) => [{ key: `${d}-${step.key}-${e.id}-${i}-talk`, step, placeId: pid, talk: { kind: kindOf(e.tier), line: lineOf(e.id) } }, { key: `${d}-${step.key}-${e.id}-${i}`, step, placeId: pid, event: e, eventKey: `${d}-${step.key}-${e.id}-${i}` }]), ...(photoKeys.includes(pk) ? [{ key: `${pk}-photo`, step, photoKey: pk }] : []), ...(act ? [{ key: `${pk}-act`, step, placeId: step.placeId, visitAct: { kind: act, key: `${pk}-act` } }] : [])]
      })
    })()
  // 마지막 날 출발이 이르면 하루 끝에 공항 안 장소 카드가 붙는다(코덱스 .report/plan-ticket-rush2-2026-12-30.md).
  const earlyDeparture = ticketOf(itinerary).departureMinute <= EARLY_DEPARTURE_HOUR * 60
  const cardsWithAirport = (d: number): Card[] => {
    const base = cardsOf(d)
    if (d !== itinerary.days.length - 1 || !earlyDeparture || base.length === 0) return base
    return [...base, { key: 'airport-spot', step: base[base.length - 1].step, airportSpot: true }]
  }
  const cards = cardsWithAirport(day)
  const lastDay = day === itinerary.days.length - 1
  const stamina = staminaTimeline(itinerary, guest, places)
  const costs = itinerary.days.map((_d, i) => dayCost(itinerary, i, guest, places))
  const costTotal = costs.slice(0, day + 1).reduce((a, b) => a + b, 0)
  const st = stamina[day]
  const delta = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n)}`
  const done = cards.length === 0 || cursor >= cards.length
  const card = done ? undefined : cards[cursor]
  const choiceOf = (e: GameEvent | undefined, k: string | undefined): EventChoice | undefined => e?.choices.find((c) => c.id === (k ? chosen[k] : undefined))
  // 지금까지 드러난 이벤트와 선택 효과를 모은다. 현재 카드의 이벤트도 포함한다.
  const shown: { e: GameEvent; k: string; d: number }[] = []
  for (let d = 0; d <= day; d++) {
    cardsOf(d).forEach((c, i) => {
      if (c.event && c.eventKey && (d < day || i <= cursor)) shown.push({ e: c.event, k: c.eventKey, d })
    })
  }
  // 지금까지 끝낸 미니게임 효과이다. 점수가 있는 것만 반영한다.
  const photoSum = (k: 'stamina' | 'satisfaction' | 'cost') => photoKeys.reduce((a, pk) => (photos[pk] == null ? a : a + photoEffect(photos[pk], guest)[k]), 0)
  const sumOf = (k: 'stamina' | 'satisfaction' | 'cost') => shown.reduce((a, x) => a + x.e[k] + (choiceOf(x.e, x.k)?.[k] ?? 0), 0) + photoSum(k)
  // 미니게임은 상한 횟수를 넘지 않을 때 발동한다. 체력은 막지 않고 장소 도착 시 체력으로 점수 계수를 정한다. 이미 끝낸 것은 결과를 계속 보여 준다.
  // 날짜별 체력 변화이다. 전날 손실은 밤 휴식을 거치므로 다음 날로 그대로 쌓지 않는다. 제안서 보너스는 첫 장소가 있는 날에 넣는다.
  const dayStaminaEv = itinerary.days.map((_d, i) => shown.filter((x) => x.d === i).reduce((a, x) => a + x.e.stamina + (choiceOf(x.e, x.k)?.stamina ?? 0), 0) + photoKeys.filter((pk) => Number(pk.split('-')[0]) === i).reduce((a, pk) => (photos[pk] == null ? a : a + photoEffect(photos[pk], guest).stamina), 0))
  const bonusDay = Math.max(0, itinerary.days.findIndex((x) => x.placements.length > 0))
  dayStaminaEv[bonusDay] += bonus.stamina
  const stNow = staminaWithEvents(itinerary, guest, places, dayStaminaEv)[day]
  const arrival = card?.photoKey && card.step.placeId ? arrivalStamina(itinerary, guest, places, day, card.step.placeId) : null
  const arrivalNow = (arrival ?? guest.stamina) + (stNow.start - st.start) + dayStaminaEv[day]
  const penalty = staminaPenalty(arrivalNow, guest.stamina)
  const needChoice = (!!card?.eventKey && !chosen[card.eventKey]) || (!!card?.photoKey && !(card.photoKey in photos)) || (!!card?.visitAct && !acted[card.visitAct.key]) || (!!card?.airportSpot && airportPick === null)

  const donePhoto = (key: string | undefined, placeId: string | undefined, score: number | null, info?: MiniEnd) => {
    const applied = score == null || penalty === 0 ? null : penalizedScore(score, arrivalNow, guest.stamina)
    const g = highlightGame(seed, itinerary, day, places)
    playLog.recordMini({ day, placeId: placeId ?? '', engine: g ? (g.variant ? `${g.kind}.${g.variant}` : g.kind) : undefined, score: applied, reason: score == null ? 'skip' : info?.reason, ms: info?.ms })
    setPhotos({ ...photos, [key ?? '']: applied })
  }

  const finish = () => {
    // 플레이어의 입력을 기록으로 모으고 정산이 읽는 모양으로 바꾼다. 판 재현도 같은 함수를 쓴다.
    const picks: PickRecord[] = []
    itinerary.days.forEach((_d, d) => {
      for (const c of cardsWithAirport(d)) {
        const ch = choiceOf(c.event, c.eventKey)
        if (ch && c.event && c.placeId) picks.push({ day: d, placeId: c.placeId, eventId: c.event.id, choiceId: ch.id })
        // 공항 안 장소는 마지막 날 카드 하나이다.
        if (c.airportSpot && airportPick && airportPick !== 'wait') picks.push({ day: d, placeId: 'airport', eventId: AIRPORT_SPOT_EVENT, choiceId: airportPick })
        // 장소 행동 결과도 정산에 들어간다. 판 재현이 같은 기록을 읽는다.
        if (c.visitAct && c.placeId && acted[c.visitAct.key]) picks.push({ day: d, placeId: c.placeId, eventId: VISIT_ACT_EVENT, choiceId: acted[c.visitAct.key] })
      }
    })
    const minis: MiniPick[] = []
    for (const [pk, score] of Object.entries(photos)) {
      if (score == null) continue
      const [d, ...rest] = pk.split('-')
      minis.push({ day: Number(d), placeId: rest.join('-').replace(/-stay$/, ''), score })
    }
    onFinish(applyRunEffects(rolled, itinerary, guest, bonus, picks, minis), picks, minis)
  }

  const next = () => {
    if (needChoice) return
    if (!done) return setCursor(cursor + 1)
    if (lastDay) return finish()
    setDay(day + 1)
    setCursor(0)
  }

  // 일러스트 배경은 현재 카드의 장소이다. 이동 카드는 도착지 그림을 쓴다.
  const artPlace = card?.step.placeId ?? card?.step.key.replace(/-(move|arrive|stay)$/, '')
  const place = places.find((p) => p.id === artPlace) ?? null
  // 하루 일정이 끝나면 밤을 보낼 숙소의 저녁 일러스트를 보여 준다. 마지막 날은 공항으로 가므로 보이지 않는다.
  const dayLodgingArt = lastDay ? null : lodgingArtUrl(homeEnd(itinerary, day).id, 'evening')
  const atAirport = card?.step.kind === 'airport'
  const moving = card?.step.kind === 'move' && !card.event && !card.talk
  const vehicle = moving && card?.step.mode ? card.step.mode : null
  const vehicleSheet = vehicle ? VEHICLE_SHEET[vehicle] ?? null : null
  const mapWalk = moving && !!card?.step.fromId && !!card.step.toId
  // 손님 자세이다. 대화와 이벤트에서는 말하거나 표정을 짓고 그 밖에는 서 있다.
  const evChoice = choiceOf(card?.event, card?.eventKey)
  const evDecided = !!card?.event && (card.event.choices.length === 0 || !!evChoice)
  const guestAnim: SpriteAnim | 'stand' = card?.talk ? 'talk' : card?.event ? (evDecided ? reactionOf(card.event.satisfaction + (evChoice?.satisfaction ?? 0), card.event.stamina + (evChoice?.stamina ?? 0)) : 'talk') : 'stand'
  const npcKind = card?.event ? kindOf(card.event.tier) : card?.talk?.kind
  // 직전 카드의 이벤트에서 고른 행동의 결과를 다음 카드에서 손님이 한마디로 돌려준다. 결과가 좋았는지는 만족도와 체력 합으로 본다.
  const before = cursor > 0 && !done ? cards[cursor - 1] : undefined
  const beforeChoice = before?.event ? choiceOf(before.event, before.eventKey) : undefined
  const echo = before?.event && beforeChoice && !card?.event && !card?.talk ? t(`dialogue.echo.${kindOf(before.event.tier)}.${before.event.satisfaction + beforeChoice.satisfaction + (before.event.stamina + beforeChoice.stamina) / 2 >= 0 ? 'good' : 'bad'}`) : null
  // 어제 주민 제보를 표시해 두었으면 오늘 첫 카드에서 알아본다.
  const tipEcho = cursor === 0 && day > 0 && Object.entries(chosen).some(([k, v]) => k.startsWith(`${day - 1}-`) && v === 'c1' && !!rolled[k]?.some((e) => e.id === 'act-tip'))
  const guestLabel = t('ui.guide.guest_label', { name: guest.name })
  // 엔피씨와 마주 설 때는 둘 다 가운데를 보도록 좌우를 뒤집는다. 손님은 오른쪽, 엔피씨는 왼쪽에 선다.
  const facing = !!npcKind && guestAnim !== 'stand'
  const guestBody = guest.sprites.length > 0 ? <Party sheets={guest.sprites} anim={guestAnim === 'stand' ? 'walk' : guestAnim} paused={guestAnim === 'stand'} flip={facing} /> : guest.icon

  return (
    <main className="places guide">
      {/* 날짜가 넘어갈 때마다 [n일차] 임시 연출이 찍힌다. key 가 날짜라서 날이 바뀌면 새로 나타난다. */}
      {cueOn && <ChapterCue key={`day-${day}`} label={t('ui.cue.day', { day: day + 1 })} solid />}
      <Hud dayLabel={t('ui.hud.day_value', { day: day + 1 })} totalDays={itinerary.days.length} budget={budgetTotal(guest) - costTotal - sumOf('cost') + bonus.budget} budgetLimit={budgetTotal(guest)} stamina={stNow.end} staminaMax={guest.stamina} budgetFloat={budgetFloat} />
      {resultFx && <ResultFx key={resultFx.key} grade={resultFx.grade} />}
      <section className="guide-art" aria-label={t('ui.guide.art_label')}>
        {cueOn ? null : mapWalk && card ? (
          <GuideMapWalk key={`mw-${day}-${cursor}`} fromId={card.step.fromId ?? ''} toId={card.step.toId ?? ''} party={guest.sprites} vehicle={vehicleSheet} passerby={vehicle === 'walk' ? npcSheet('passerby', card.step.key) : null} />
        ) : (
          <>
            {atAirport ? <GuideAirportMap /> : place ? <PlaceArt place={place} playing kind={card?.step.kind === 'move' ? 'moving' : 'fixed'} /> : done && dayLodgingArt ? <MotionImg src={dayLodgingArt} className="place-loop" /> : <span className="guide-art-empty">{done ? t(lastDay ? 'ui.guide.all_done' : 'ui.guide.day_done') : t('ui.guide.no_place')}</span>}
            {card?.step.key === 'airport-pickup' && guest.sprites.length > 0 ? (
              <PickupParty key={`pk-${day}`} sheets={guest.sprites} label={guestLabel} />
            ) : (
              guestAnim === 'stand' && !npcKind && guest.sprites.length > 0 ? (
                <RoamingParty key={`${day}-${cursor}`} sheets={guest.sprites} label={guestLabel} />
              ) : (
                <span key={`${day}-${cursor}`} className={`guide-guest ${npcKind ? 'with-npc' : ''}`} style={{ '--party': Math.max(1, guest.sprites.length) } as CSSProperties} role="img" aria-label={guestLabel}>{guestBody}</span>
              )
            )}
            {npcKind && card && <span key={`npc-${card.key}`} className="guide-talker"><Sprite sheet={npcSheet(NPC_ROLE_BY_KIND[npcKind] ?? 'passerby', `${card.placeId ?? ''}${npcKind}`)} anim="talk" flip /></span>}
          </>
        )}
        {card && needChoice && (
          <div className={`guide-modal ${card.photoKey ? '' : 'event'}`} role="dialog" aria-modal="false" aria-label={card.photoKey ? t('minigame.guide.dialog_label') : t('ui.guide.choices_label')}>
            {card.photoKey ? (
              <>
                {(() => {
                  const mg = highlightGame(seed, itinerary, day, places)
                  return mg ? (
                    <MiniHost
                      game={mg}
                      guestId={guest.id}
                      guestSheets={guest.sprites}
                      note={penalty < 1 ? (penalty === 0 ? t('minigame.guide.zero') : t('minigame.guide.penalty', { percent: Math.round(penalty * 100) })) : undefined}
                      trust={trust}
                      playSeed={playSeed(seed, day, card.step.placeId ?? '')}
                      onDone={(sc, info) => donePhoto(card.photoKey, card.step.placeId, sc, info)}
                      onSkip={() => donePhoto(card.photoKey, card.step.placeId, null)}
                    />
                  ) : null
                })()}
              </>
            ) : card.airportSpot ? (
              <>
                <h2>{t('ui.guide.airport_spot_title')}</h2>
                <div className="guide-choices" role="group" aria-label={t('ui.guide.airport_spot_title')}>
                  {AIRPORT_SPOTS.map((sp) => (
                    <Choice key={sp.id} track={`airport.${sp.id}`} onClick={() => { setAirportPick(sp.id); setResultFx({ key: `airport-${sp.id}`, grade: guest.preferredTags.includes(sp.tag as never) ? 'good' : 'ok' }); if (sp.cost > 0) setBudgetFloat({ key: `airport-${sp.id}`, text: `-${formatWon(sp.cost)}` }) }}>
                      {sp.icon} {sp.name}
                    </Choice>
                  ))}
                  <Choice track="airport.wait" onClick={() => setAirportPick('wait')}>{t('ui.guide.airport_wait')}</Choice>
                </div>
              </>
            ) : card.visitAct ? (
              <>
                <h2>{t('ui.guide.visit_act_title')}</h2>
                <EventAction
                  key={card.visitAct.key}
                  kind={card.visitAct.kind}
                  party={guest.partySize}
                  seed={playSeed(seed, day, card.visitAct.key)}
                  onResolve={(r) => {
                    const key = card.visitAct?.key
                    if (!key) return
                    setActed((cur) => ({ ...cur, [key]: r }))
                    setResultFx({ key, grade: ACTION_GRADE[r] })
                  }}
                />
              </>
            ) : card.event ? (
              <>
                <h2>{t('ui.guide.event_memo')}. {t('ui.guide.event_title', { tier: tierName(card.event.tier) })}</h2>
                <p>{formatMinute(card.step.from)}. {card.event.text}</p>
                {card.event.action ? (
                  <EventAction
                    key={card.eventKey}
                    kind={card.event.action.kind}
                    party={guest.partySize}
                    seed={playSeed(seed, day, card.event.id)}
                    onResolve={(r) => {
                      const ev = card.event
                      const key = card.eventKey
                      const c = ev?.choices.find((x) => x.id === ev.action?.map[r])
                      if (!ev || !key || !c) return
                      playLog.recordEventPick({ day, eventId: ev.id, choiceId: c.id, stamina: c.stamina, satisfaction: c.satisfaction, cost: c.cost })
                      setChosen((cur) => ({ ...cur, [key]: c.id }))
                      showResult(ev, key, c, ACTION_GRADE[r])
                    }}
                  />
                ) : (
                  <div className="guide-choices" role="group" aria-label={t('ui.guide.choices_label')}>
                    {card.event.choices.some((c) => c.id === TRUST_CHOICE_ID) && <p className="trust-call" role="status">{t('ui.guide.trust_call', { name: guest.name })}</p>}
                    {card.event.choices.map((c) => (
                      <div key={c.id} className={c.id === TRUST_CHOICE_ID ? 'trust-ult' : undefined}>
                      <Choice track={`choice.${card.event?.id}.${c.id}`} onClick={() => { if (!card.eventKey || !card.event) return; playLog.recordEventPick({ day, eventId: card.event.id, choiceId: c.id, stamina: c.stamina, satisfaction: c.satisfaction, cost: c.cost }); setChosen({ ...chosen, [card.eventKey]: c.id }); showResult(card.event, card.eventKey, c) }}>
                        {c.label}{c.id === TRUST_CHOICE_ID ? ` ${t('ui.guide.trust_once')}` : ''}
                      </Choice>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}
      </section>
      <div className="guide-hud">
      {cards.length === 0 && <p>{t('ui.guide.no_places')}</p>}
      {card && (
        <div className="guide-card-row">
        <article className={`guide-card ${card.event ? kindOf(card.event.tier) : card.talk ? card.talk.kind : card.step.kind}`} aria-live="polite">
          <p className="guide-card-count">{cursor + 1} / {cards.length}</p>
          {tipEcho && <p className="guide-echo" role="status">{t('ui.guide.tip_echo_line', { name: guest.name })}</p>}
          {echo && <p className="guide-echo" role="status">{t('ui.guide.echo_line', { name: guest.name, line: echo })}</p>}
          {card.talk ? (
            <Dialog speaker="npc" name={t(`dialogue.npc.${card.talk.kind}.name`)} avatar={npcKind ? <Sprite sheet={npcSheet(NPC_ROLE_BY_KIND[npcKind] ?? 'passerby', `${card.placeId ?? ''}${npcKind}`)} anim="talk" /> : undefined}>
              <strong>{t('ui.guide.kind_talk')}.</strong> {t('dialogue.npc.line_quote', { line: t(`dialogue.npc.${card.talk.kind}.line_${card.talk.line}`) })}
            </Dialog>
          ) : card.photoKey ? (
            <p>{!(card.photoKey in photos) ? t('minigame.guide.playing') : photos[card.photoKey] == null ? t('minigame.guide.skipped') : t('minigame.guide.result', { score: photos[card.photoKey] ?? 0, satisfaction: delta(photoEffect(photos[card.photoKey] ?? 0, guest).satisfaction), stamina: delta(photoEffect(photos[card.photoKey] ?? 0, guest).stamina), cost: delta(photoEffect(photos[card.photoKey] ?? 0, guest).cost / 1000) })}</p>
          ) : card.airportSpot ? (
            <p>{airportPick === null ? t('ui.guide.airport_spot_prompt', { name: guest.name }) : airportPick === 'wait' ? t('ui.guide.airport_waited') : t('ui.guide.airport_visited', { name: AIRPORT_SPOTS.find((x) => x.id === airportPick)?.name ?? '' })}</p>
          ) : card.visitAct ? (
            <p>{acted[card.visitAct.key] ? t(VISIT_REACT_KEY[acted[card.visitAct.key]], { name: guest.name }) : t('ui.guide.visit_act_prompt', { name: guest.name })}</p>
          ) : card.event ? (
            <p>{formatMinute(card.step.from)}. {card.event.text}{choiceOf(card.event, card.eventKey) ? t('ui.guide.chosen', { label: choiceOf(card.event, card.eventKey)?.label ?? '' }) : t('ui.guide.pick_choice')}</p>
          ) : card.step.kind === 'airport' ? (
            card.step.key === 'airport-pickup' ? (
              <>
                <Dialog speaker="guest" name={guest.name}>{t('ui.guide.airport_pickup_guest')}</Dialog>
                <Dialog speaker="system">{card.step.text}</Dialog>
              </>
            ) : (
              <Dialog speaker="npc">{card.step.text}</Dialog>
            )
          ) : (
            <>
              <p><strong>{t(KIND_KEY[card.step.kind])}.</strong> {card.step.kind === 'arrive' ? formatMinute(card.step.from) : t('ui.guide.time_range', { start: formatMinute(card.step.from), end: formatMinute(card.step.to) })}. {card.step.text}</p>
              {card.step.kind === 'move' && card.step.mode === 'walk' && <p>{t('ui.guide.passerby_meet')}</p>}
              {card.step.kind === 'move' && card.step.mode === 'taxi' && (
                <Dialog speaker="npc" name={t('ui.guide.taxi_driver_name')} avatar={<Sprite sheet={npcSheet('taxi', card.step.key)} anim="talk" />}>{t('ui.guide.taxi_driver_line')}</Dialog>
              )}
            </>
          )}
        </article>
        {/* 다음 카드는 대화 상자 옆 화살표이다. 고를 것이 남았으면 눌리지 않는다. */}
        <button type="button" className="guide-next" disabled={needChoice} aria-label={needChoice ? (card.photoKey ? t('minigame.guide.need_finish') : t('ui.guide.need_choice')) : t('ui.guide.next_card')} data-track="guide.next" onClick={next}>▶</button>
        </div>
      )}
      {done && (
        <Cta onClick={next}>
          {lastDay ? t('ui.guide.to_summary') : t('ui.guide.to_next_day', { day: day + 2 })}
        </Cta>
      )}
      </div>
    </main>
  )
}
