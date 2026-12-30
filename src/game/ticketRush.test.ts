import { describe, expect, it } from 'vitest'
import { places } from '../data/places'
import { createGuest, guestDefs } from '../data/guests'
import { ticketByGrade, tickets } from '../data/flights'
import { balance } from '../data/balance'
import { createItinerary } from './itinerary'
import { rateProposal } from './proposal'
import { AIRPORT_SPOT_EVENT, applyRunEffects } from './runEffects'
import { autoPicks, compileDialogue } from './planDialogue'
import { RUSH_FIRST_MS, RUSH_STEP_MS, demandOf, drawRush, isOpen } from './ticketRush'
import { streamRng } from './rng'
import { STREAM } from './runRecord'

const mihang = places.filter((p) => p.cityId === 'mihang')

describe('항공권 선착순', () => {
  it('표 풀은 스무 장이고 옛 등급 이름은 같은 운임의 표로 읽힌다', () => {
    expect(tickets).toHaveLength(20)
    expect(ticketByGrade('economy2').grade).toBe('A1')
    expect(ticketByGrade('business').cls).toBe('business')
    expect(ticketByGrade('economy1').pricePerPerson).toBe(90000)
  })
  it('판마다 묶음에서 두 장씩 열 장을 뽑고 수요가 높은 표부터 0.5초 간격으로 닫힌다', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const list = drawRush(seed)
      expect(list).toHaveLength(10)
      expect(drawRush(seed)).toEqual(list)
      for (const g of ['A', 'B', 'C', 'D', 'E']) expect(list.filter((x) => x.ticket.group === g)).toHaveLength(2)
      list.forEach((x, r) => {
        expect(x.closeAt).toBe(RUSH_FIRST_MS + RUSH_STEP_MS * r)
        if (r > 0) expect(demandOf(list[r - 1].ticket)).toBeGreaterThanOrEqual(x.demand)
      })
      expect(list.every((x) => isOpen(x, RUSH_FIRST_MS - 1))).toBe(true)
      expect(list.some((x) => isOpen(x, RUSH_FIRST_MS))).toBe(true)
      expect(list.every((x) => !isOpen(x, RUSH_FIRST_MS + RUSH_STEP_MS * 9))).toBe(true)
    }
  })
  it('비즈니스석은 출발 보너스 체력이 더 붙는다', () => {
    const g = createGuest(guestDefs[0], 1, streamRng(3, STREAM.guest))
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, mihang, 'best'), g, mihang)
    const eco = rateProposal({ ...it, ticket: 'A1' }, g, mihang)
    const biz = rateProposal({ ...it, ticket: 'E1' }, g, mihang)
    expect(biz.bonus.stamina - eco.bonus.stamina + (eco.reaction === biz.reaction ? 0 : 99)).toBe(eco.reaction === biz.reaction ? balance.flights.businessStamina : 99)
  })
  it('공항 안 장소는 여행의 마지막 배치에 만족도로 붙고 취향이면 더 붙는다', () => {
    const def = guestDefs.find((d) => d.id === 'couple')!
    const g = createGuest(def, 1, streamRng(5, STREAM.guest))
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, mihang, 'best'), g, mihang)
    const out = applyRunEffects({}, it, g, { stamina: 0, budget: 0 }, [{ day: 3, placeId: 'airport', eventId: AIRPORT_SPOT_EVENT, choiceId: 'runway-window' }], [])
    const evs = Object.values(out).flat().filter((e) => e.id === 'airport-runway-window')
    expect(evs).toHaveLength(1)
    expect(evs[0].satisfaction).toBe(2 + (g.preferredTags.includes('photo') ? 2 : 0))
  })
})
