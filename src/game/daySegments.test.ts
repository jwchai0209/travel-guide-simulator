import { describe, expect, it } from 'vitest'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { SEGMENTS, segmentIndexOf, segmentOptions, segmentsOf } from './daySegments'
import { createItinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'
import { SEG_PICK_DAY, autoPicks, compileDialogue, trustOf, withSegPick } from './planDialogue'
import { streamRng } from './rng'
import { STREAM } from './runRecord'

const places = allPlaces.filter((p) => p.cityId === cities[0].id)
const guestFor = (i: number, seed: number) => createGuest(guestDefs[i % guestDefs.length], 1, streamRng(seed, STREAM.guest))

describe('하루 네 구간', () => {
  it('구간은 오전, 점심, 오후, 저녁이고 시각으로 구간을 찾는다', () => {
    expect(SEGMENTS.map((s) => s.id)).toEqual(['morning', 'lunch', 'afternoon', 'evening'])
    expect(segmentIndexOf(9 * 60)).toBe(0)
    expect(segmentIndexOf(12 * 60)).toBe(1)
    expect(segmentIndexOf(15 * 60)).toBe(2)
    expect(segmentIndexOf(20 * 60)).toBe(3)
  })
  it('빈 구간에 후보를 골라 넣으면 규칙에 맞고 그 구간에 들어가며 신뢰는 그대로이다', () => {
    let filled = 0
    for (let k = 0; k < guestDefs.length * 4; k++) {
      const g = guestFor(k, 700 + k)
      const base = createItinerary()
      let picks = autoPicks(base, g, places, 'best')
      const before = trustOf(g, picks, 4)
      for (let d = 1; d < 3; d++) {
        const it = compileDialogue(base, picks, g, places)
        const segs = segmentsOf(it, d)
        const empty = segs.findIndex((s) => s.open && s.placeIds.length === 0)
        if (empty < 0) continue
        const opts = segmentOptions(it, d, empty, g, places)
        if (opts.length === 0) continue
        picks = withSegPick(picks, d, empty, opts[0].placeId)
        const next = compileDialogue(base, picks, g, places)
        expect(segmentsOf(next, d)[empty].placeIds).toContain(opts[0].placeId)
        const r = validateItinerary(next, places)
        expect(r.hard).toHaveLength(0)
        expect(r.conflicts).toHaveLength(0)
        filled++
      }
      expect(trustOf(g, picks, 4)).toBe(before)
      // 같은 기록은 같은 일정이다.
      expect(compileDialogue(base, picks, g, places)).toEqual(compileDialogue(base, picks, g, places))
    }
    expect(filled).toBeGreaterThan(5)
  })
  it('휴식을 고르면 그 구간이 비고 하이라이트 구간은 바꿀 수 없다', () => {
    const g = guestFor(1, 42)
    const base = createItinerary()
    const picks = autoPicks(base, g, places, 'best')
    const it = compileDialogue(base, picks, g, places)
    const d = 0
    const hl = it.days[d].highlight
    const segs = segmentsOf(it, d)
    const other = segs.findIndex((s) => s.placeIds.length > 0 && !s.placeIds.includes(hl ?? ''))
    if (other >= 0) {
      const rested = compileDialogue(base, withSegPick(picks, d, other, null), g, places)
      expect(segmentsOf(rested, d)[other].placeIds).toHaveLength(0)
    }
    const hlSeg = segs.findIndex((s) => s.placeIds.includes(hl ?? ''))
    if (hlSeg >= 0) {
      expect(segmentOptions(it, d, hlSeg, g, places)).toHaveLength(0)
      const tried = compileDialogue(base, withSegPick(picks, d, hlSeg, null), g, places)
      expect(tried.days[d].placements.map((p) => p.placeId)).toContain(hl)
    }
    expect(withSegPick(withSegPick(picks, 1, 2, 'lighthouse'), 1, 2, null).filter((p) => p.day === SEG_PICK_DAY)).toHaveLength(1)
  })
})

describe('허기와 시장 카드', () => {
  it('점심과 저녁에 식사가 아닌 곳을 가면 4와 6이 더 들고 식사와 휴식은 0이다', async () => {
    const { dayHunger, createItinerary: make, newPlacement } = await import('./itinerary')
    const base = make()
    const day = (pls: { id: string; at: number; meal?: boolean }[]) => ({ ...base, days: base.days.map((d, i) => (i === 1 ? { ...d, placements: pls.map((p) => ({ ...newPlacement(p.id, p.at, places), ...(p.meal === false ? { meal: false } : {}) })) } : d)) })
    expect(dayHunger(day([]), 1, places)).toBe(0)
    expect(dayHunger(day([{ id: 'lighthouse', at: 12 * 60 }]), 1, places)).toBe(4)
    expect(dayHunger(day([{ id: 'lighthouse', at: 12 * 60 }, { id: 'night-sea-promenade', at: 19 * 60 }]), 1, places)).toBe(10)
    expect(dayHunger(day([{ id: 'seafood-street', at: 12 * 60 }, { id: 'night-market', at: 19 * 60 }]), 1, places)).toBe(0)
    expect(dayHunger(day([{ id: 'night-market', at: 19 * 60, meal: false }]), 1, places)).toBe(6)
    expect(dayHunger(day([{ id: 'beach-cafe', at: 12 * 60 }]), 1, places)).toBe(4)
  })
  it('점심 구간 후보에서 시장은 식사와 구경 카드 둘이고 구경 카드는 허기를 알린다', () => {
    const g = guestFor(2, 77)
    const base = createItinerary()
    const picks = autoPicks(base, g, places, 'best')
    const it = compileDialogue(base, picks, g, places)
    for (let d = 1; d < 3; d++) {
      const opts = segmentOptions(it, d, 1, g, places)
      const market = opts.filter((o) => o.placeId === 'traditional-market-food-alley')
      if (market.length === 0) continue
      expect(market.map((o) => o.meal).sort()).toEqual([false, true])
      expect(market.find((o) => o.meal === false)?.hunger).toBe(4)
      const sight = market.find((o) => o.meal === false)!
      const next = compileDialogue(base, withSegPick(picks, d, 1, sight.value), g, places)
      expect(next.days[d].placements.find((p) => p.placeId === 'traditional-market-food-alley')?.meal).toBe(false)
      return
    }
  })
})

describe('장소 행동 점수', () => {
  it('행동 결과가 그 장소의 만족도로 들어가고 모르는 결과는 무시한다', async () => {
    const { applyRunEffects, VISIT_ACT_EVENT } = await import('./runEffects')
    const { eventKey } = await import('./events')
    const g = guestFor(0, 5)
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, places, 'best'), g, places)
    const pl = it.days[0].placements[0]
    const key = eventKey(0, pl.placeId)
    const sat = (choiceId: string) => (applyRunEffects({}, it, g, { stamina: 0, budget: 0 }, [{ day: 0, placeId: pl.placeId, eventId: VISIT_ACT_EVENT, choiceId }], [])[key] ?? []).reduce((a, e) => a + e.satisfaction, 0)
    expect(sat('good')).toBe(2)
    expect(sat('ok')).toBe(0)
    expect(sat('bad')).toBe(-2)
    expect(sat('weird')).toBe(0)
  })
})

describe('추천 시간 판정 일치 (DOT-PM-20261231-001)', () => {
  it('정상 오전과 18시와 일반 장소 비추천 시간과 휴식과 이른 출발', async () => {
    const { OUT_OF_HOURS_PENALTY, isInBestHours, newPlacement, createItinerary: make, dayBounds } = await import('./itinerary')
    const pl = (id: string, h: number) => newPlacement(id, h * 60, places)
    // 정상 오전: 새벽 어시장 투어는 새벽부터 오전 끝까지 추천이다.
    expect(isInBestHours(pl('dawn-fish-tour', 6), places)).toBe(true)
    expect(isInBestHours(pl('dawn-fish-tour', 10.5), places)).toBe(true)
    // 18시: 추천 시간 밖이다.
    expect(isInBestHours(pl('dawn-fish-tour', 18), places)).toBe(false)
    // 일반 장소 비추천 시간: 등대 전망대를 오전에 둔다.
    expect(isInBestHours(pl('lighthouse', 9), places)).toBe(false)
    // 구간 카드의 fits 와 penalty 는 일정 판정과 같다.
    const g = guestFor(3, 11)
    const base = make()
    const it = compileDialogue(base, autoPicks(base, g, places, 'best'), g, places)
    let checked = 0
    for (let d = 0; d < it.days.length; d++) {
      for (let i = 0; i < SEGMENTS.length; i++) {
        for (const o of segmentOptions(it, d, i, g, places)) {
          const best = isInBestHours(pl(o.placeId, o.start / 60), places)
          expect(o.fits, `${d} ${i} ${o.placeId}`).toBe(best)
          expect(o.penalty).toBe(best ? 0 : OUT_OF_HOURS_PENALTY)
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThan(20)
    // 휴식: 쉬어 가기를 고르면 그 구간에 장소가 없어 감점도 없다.
    const picks = autoPicks(base, g, places, 'best')
    const rested = compileDialogue(base, withSegPick(picks, 1, 3, null), g, places)
    expect(segmentsOf(rested, 1)[3].placeIds).toHaveLength(0)
    // 이른 출발: 마지막 날 해산 뒤의 구간은 닫혀 후보가 없다.
    const last = it.days.length - 1
    const b = dayBounds(it, last)
    for (let i = 0; i < SEGMENTS.length; i++) {
      if (SEGMENTS[i].from * 60 >= b.to) expect(segmentOptions(it, last, i, g, places)).toHaveLength(0)
    }
  })
  it('저녁 구간의 새벽 어시장 투어 카드는 감점 안내 대상이다', () => {
    const def = guestDefs.find((d) => d.id === 'solo-m')!
    const g = createGuest(def, 1, streamRng(1, STREAM.guest))
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, places, 'best'), g, places)
    const card = segmentOptions(it, 2, 3, g, places).find((o) => o.placeId === 'dawn-fish-tour')
    if (card) {
      expect(card.fits).toBe(false)
      expect(card.penalty).toBeGreaterThan(0)
    }
  })
})

describe('QA 136 회귀', () => {
  it('늦게 도착한 날 상담은 새벽 투어처럼 추천 시간 밖 장소를 밤에 넣지 않는다', async () => {
    const { isInBestHours } = await import('./itinerary')
    let checked = 0
    for (const ticket of ['C1', 'C2', 'C3', 'C4']) {
      for (let k = 0; k < guestDefs.length * 5; k++) {
        const g = guestFor(k, 900 + k)
        const base = { ...createItinerary(), ticket }
        for (const st of ['best', 'first', 'worst'] as const) {
          const it = compileDialogue(base, autoPicks(base, g, places, st), g, places)
          for (const pl of it.days[0].placements) {
            if (!places.some((p) => p.id === pl.placeId)) continue
            expect(pl.placeId === 'dawn-fish-tour' && pl.startMinute >= 12 * 60, `${ticket} ${g.id} ${st}`).toBe(false)
            checked++
            if (pl.placeId === 'dawn-fish-tour') expect(isInBestHours(pl, places)).toBe(true)
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
  })
  it('구간에서 추가한 장소에 단 별이 일정에 남는다', () => {
    let tested = 0
    for (let k = 0; k < guestDefs.length * 6; k++) {
      const g = guestFor(k, 1200 + k)
      const base = createItinerary()
      let picks = autoPicks(base, g, places, 'best')
      const d = 1
      const it = compileDialogue(base, picks, g, places)
      const empty = segmentsOf(it, d).findIndex((s) => s.open && s.placeIds.length === 0)
      if (empty < 0) continue
      const opt = segmentOptions(it, d, empty, g, places)[0]
      if (!opt) continue
      picks = withSegPick(picks, d, empty, opt.value)
      picks = picks.map((p) => (p.day === d ? { ...p, highlight: opt.placeId } : p))
      const next = compileDialogue(base, picks, g, places)
      expect(next.days[d].highlight, g.id).toBe(opt.placeId)
      tested++
    }
    expect(tested).toBeGreaterThan(3)
  })
})
