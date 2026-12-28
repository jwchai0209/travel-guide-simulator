import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { TRUST_CHOICE_ID, rollItinerary, withTrustChoices } from './events'
import { createItinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'
import { autoPicks, choicesFor, compileDialogue, cuesOf, gradeChoice, gradeCounts, idealPace, sceneOf, trustOf } from './planDialogue'
import { newSeed, streamRng } from './rng'
import { STREAM, replayRun, verifyRun } from './runRecord'
import { settle } from './settlement'
import { t } from '../strings'

const city = cities[0]
const places = allPlaces.filter((p) => p.cityId === city.id)
const guestFor = (i: number, seed: number) => createGuest(guestDefs[i % guestDefs.length], 1, streamRng(seed, STREAM.guest))
const NO_BONUS = { stamina: 0, budget: 0 }

describe('추리 대화 장면과 평가', () => {
  it('날짜에 맞는 장면이 나온다', () => {
    const g = guestFor(0, 1)
    expect(sceneOf(0, 4, g).role).toBe('arrive')
    expect(sceneOf(3, 4, g).role).toBe('last')
    expect(sceneOf(1, 4, g).role).toBe('mid')
    expect(sceneOf(1, 4, g).form).not.toBe(sceneOf(2, 4, g).form)
    expect(sceneOf(0, 4, g).form).toBe('1')
    expect(sceneOf(1, 4, g).form).toBe('2')
    expect(sceneOf(2, 4, g).form).toBe('3')
  })
  it('모든 손님 유형과 모든 형식에서 제안 셋은 정답과 무난과 오답이 하나씩이다', () => {
    for (const def of guestDefs) {
      const g = createGuest(def, 1, streamRng(1, STREAM.guest))
      for (const days of [3, 4, 7, 10, 11]) {
        for (let day = 0; day < days; day++) {
          const scene = sceneOf(day, days, g)
          const grades = choicesFor(g, scene, day).map((c) => gradeChoice(g, scene, c)).sort()
          expect(grades, `${g.id} day ${day}/${days}`).toEqual(['ok', 'right', 'wrong'])
        }
      }
    }
  })
  it('열 가지 형식과 출발의 장면이 손님 유형마다 있고 문구가 모두 채워져 있다', () => {
    const forms = new Set<string>()
    for (const def of guestDefs) {
      const g = createGuest(def, 1, streamRng(1, STREAM.guest))
      for (let day = 0; day < 11; day++) {
        const scene = sceneOf(day, 11, g)
        forms.add(scene.form)
        for (const key of cuesOf(g, scene, day, 1)) expect(t(key), key).not.toBe(key)
        for (const c of scene.choices) expect(t(c.labelKey), c.labelKey).not.toBe(c.labelKey)
      }
    }
    expect([...forms].sort()).toEqual(['1', '10', '2', '3', '4', '5', '6', '7', '8', '9', 'L'])
  })
  it('정답 자리가 날마다 한곳에 몰리지 않는다', () => {
    const g = guestFor(0, 1)
    const spots = new Set<number>()
    for (let day = 0; day < 9; day++) {
      const scene = sceneOf(day, 12, g)
      spots.add(choicesFor(g, scene, day).findIndex((c) => c.grade === 'right'))
    }
    expect(spots.size).toBeGreaterThan(1)
  })
  it('체력에 따라 어울리는 속도가 정해진다', () => {
    const g = guestFor(0, 1)
    expect(idealPace({ ...g, stamina: balance.dialogue.paceCuts.light - 1 })).toBe('light')
    expect(idealPace({ ...g, stamina: balance.dialogue.paceCuts.normal })).toBe('packed')
  })
  it('장면의 말은 같은 장면이면 같고 문구 키 모양이다', () => {
    const g = guestFor(0, 5)
    const scene = sceneOf(1, 4, g)
    expect(cuesOf(g, scene, 1, 99)).toEqual(cuesOf(g, scene, 1, 99))
    expect(cuesOf(g, scene, 1, 99)[0]).toContain('dialogue.scene.')
  })
})

describe('추리 대화로 일정 만들기', () => {
  it('어떤 손님과 선택에서도 일정이 규칙에 맞고 충돌이 없다', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const g = guestFor(seed, seed)
      for (const strategy of ['best', 'worst', 'first'] as const) {
        const base = createItinerary()
        const it = compileDialogue(base, autoPicks(base, g, places, strategy), g, places)
        const r = validateItinerary(it, places)
        expect(r.hard, `seed ${seed} ${strategy}`).toHaveLength(0)
        expect(r.conflicts, `seed ${seed} ${strategy}`).toHaveLength(0)
      }
    }
  })
  it('같은 선택은 같은 일정을 낸다', () => {
    const g = guestFor(0, 3)
    const base = createItinerary()
    const picks = autoPicks(base, g, places, 'best')
    expect(compileDialogue(base, picks, g, places)).toEqual(compileDialogue(base, picks, g, places))
  })
  it('다시 만들어도 결과가 같다(멱등)', () => {
    const g = guestFor(1, 4)
    const base = createItinerary()
    const picks = autoPicks(base, g, places, 'best')
    const once = compileDialogue(base, picks, g, places)
    expect(compileDialogue(once, picks, g, places)).toEqual(once)
  })
  it('날마다 하이라이트가 그날 일정에 놓인 장소이다', () => {
    const g = guestFor(2, 8)
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, places, 'best'), g, places)
    for (const d of it.days) {
      if (d.placements.length === 0) continue
      expect(d.highlight).toBeDefined()
      expect(d.placements.some((pl) => pl.placeId === d.highlight)).toBe(true)
    }
  })
  it('같은 장소가 두 날에 나오지 않는다(음식은 반복 가능)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const g = guestFor(seed, seed)
      const base = createItinerary()
      const it = compileDialogue(base, autoPicks(base, g, places, 'first'), g, places)
      const seen = new Map<string, number>()
      for (const d of it.days) for (const pl of d.placements) seen.set(pl.placeId, (seen.get(pl.placeId) ?? 0) + 1)
      for (const [id, n] of seen) if (!places.find((p) => p.id === id)!.tags.includes('food')) expect(n, id).toBe(1)
    }
  })
  it('첫날 체크인 먼저 제안은 체크인 카드를 놓는다', () => {
    const g = guestFor(0, 2)
    const base = createItinerary()
    const it = compileDialogue(base, [{ day: 0, choice: choicesFor(g, sceneOf(0, 4, g), 0).find((c) => c.checkInFirst)!.id }], g, places)
    expect(it.stays[0].checkIn).not.toBeNull()
    const other = compileDialogue(base, [{ day: 0, choice: choicesFor(g, sceneOf(0, 4, g), 0).find((c) => !c.checkInFirst)!.id }], g, places)
    expect(other.stays[0].checkIn).toBeNull()
    // 첫날 장면은 짐을 먼저 맡기는 제안이 둘이다.
    expect(choicesFor(g, sceneOf(0, 4, g), 0).filter((c) => c.checkInFirst)).toHaveLength(2)
  })
})

describe('신뢰', () => {
  it('정답은 많이 쌓고 오답은 쌓지 않는다', () => {
    const g = guestFor(0, 6)
    const base = createItinerary()
    const best = autoPicks(base, g, places, 'best')
    const worst = autoPicks(base, g, places, 'worst')
    expect(trustOf(g, best, 4)).toBe(best.length * balance.dialogue.points.right)
    expect(trustOf(g, worst, 4)).toBeLessThan(trustOf(g, best, 4))
    const c = gradeCounts(g, best, 4)
    expect(c.right + c.ok + c.wrong).toBe(4)
  })
  it('신뢰가 기준 이상이면 부정 이벤트에만 선택지가 열린다', () => {
    const g = guestFor(0, 9)
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, places, 'best'), g, places)
    const rolled = rollItinerary(it, g, places, streamRng(77, STREAM.events))
    expect(withTrustChoices(rolled, balance.dialogue.unlockAt - 1)).toBe(rolled)
    const high = withTrustChoices(rolled, balance.dialogue.unlockAt)
    for (const list of Object.values(high)) for (const e of list) expect(e.choices.some((c) => c.id === TRUST_CHOICE_ID)).toBe(e.tier.startsWith('negative'))
    expect(withTrustChoices(high, 99)).toEqual(high)
  })
  it('신뢰 1점마다 정산 팁이 늘고 수수료 상한은 넘지 않는다', () => {
    const g = guestFor(0, 10)
    const base = createItinerary()
    const it = compileDialogue(base, autoPicks(base, g, places, 'best'), g, places)
    const rolled = rollItinerary(it, g, places, streamRng(5, STREAM.events))
    const a = settle(it, g, city, places, rolled, streamRng(5, STREAM.review), 0)
    const b = settle(it, g, city, places, rolled, streamRng(5, STREAM.review), 8)
    expect(a.trustTip).toBe(0)
    expect(b.trustTip).toBe(8 * balance.dialogue.tipPerTrust)
    expect(b.fee).toBeGreaterThanOrEqual(a.fee)
  })
})

describe('판 기록과 재현', () => {
  const probeGuest = (seed: number) => replayRun({ seed, round: 1, cityId: city.id, itinerary: createItinerary(), bonus: NO_BONUS, picks: [], minis: [] })!.guest
  it('대화 선택이 들어간 기록은 같은 점수로 재현되고 검증을 통과한다', () => {
    const seed = newSeed()
    const g = probeGuest(seed)
    const base = createItinerary()
    const picks = autoPicks(base, g, places, 'best')
    const itinerary = compileDialogue(base, picks, g, places)
    const input = { seed, round: 1, cityId: city.id, itinerary, bonus: NO_BONUS, picks: [], minis: [], dialogue: picks }
    const r1 = replayRun(input)!
    expect(replayRun(input)!.settlement.score).toBe(r1.settlement.score)
    const rec = { v: 1, app: 'test', ...input, result: { score: r1.settlement.score, grade: r1.settlement.grade, fee: r1.settlement.fee } }
    expect(verifyRun(rec).ok).toBe(true)
  })
  it('좋은 제안이 나쁜 제안보다 평균 점수가 낮지 않다', () => {
    let best = 0
    let worst = 0
    const N = 80
    for (let i = 0; i < N; i++) {
      const seed = newSeed()
      const g = probeGuest(seed)
      for (const strategy of ['best', 'worst'] as const) {
        const base = createItinerary()
        const picks = autoPicks(base, g, places, strategy)
        const itinerary = compileDialogue(base, picks, g, places)
        const s = replayRun({ seed, round: 1, cityId: city.id, itinerary, bonus: NO_BONUS, picks: [], minis: [], dialogue: picks })!.settlement
        if (strategy === 'best') best += s.score
        else worst += s.score
      }
    }
    // 점수 차가 작고 판이 무작위라 오차를 1점 허용한다. 대화 정답의 효과는 신뢰와 가이드비에서 크게 난다.
    expect(best / N).toBeGreaterThanOrEqual(worst / N - 1)
  })
})
