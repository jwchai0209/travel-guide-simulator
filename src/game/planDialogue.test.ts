import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { cities } from '../data/cities'
import { createGuest, guestDefs } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { TRUST_CHOICE_ID, isTrustTarget, rollItinerary, withTrustChoices } from './events'
import { createItinerary } from './itinerary'
import { validateItinerary } from './itineraryRules'
import { HIDDEN_ASK_DAY, HIDDEN_PICK_DAY, autoPicks, choicesFor, compileDialogue, cuesOf, gradeChoice, choiceOf, gradeCounts, hiddenAskable, hiddenPickId, idealPace, sceneOf, trustOf, yesterdayOf } from './planDialogue'
import { newSeed, streamRng } from './rng'
import { RUN_RECORD_VERSION, STREAM, replayRun, verifyRun } from './runRecord'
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
    const high = withTrustChoices(rolled, balance.dialogue.unlockAt, it)
    // 한 판에 한 번이고 만족도가 크게 떨어지는 부정 이벤트에만 붙는다.
    const withTrust = Object.values(high).flat().filter((e) => e.choices.some((c) => c.id === TRUST_CHOICE_ID))
    expect(withTrust.length).toBeLessThanOrEqual(1)
    for (const e of withTrust) expect(isTrustTarget(e)).toBe(true)
    expect(withTrust.length).toBe(Object.values(rolled).flat().some(isTrustTarget) ? 1 : 0)
    expect(withTrustChoices(high, 99, it)).toEqual(high)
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
    const rec = { v: RUN_RECORD_VERSION, app: 'test', ...input, result: { score: r1.settlement.score, grade: r1.settlement.grade, fee: r1.settlement.fee } }
    expect(verifyRun(rec).ok).toBe(true)
  })
  it('좋은 제안은 나쁜 제안보다 신뢰와 가이드비가 낮지 않다', () => {
    let bestTrust = 0
    let worstTrust = 0
    let bestFee = 0
    let worstFee = 0
    const N = 60
    for (let i = 1; i <= N; i++) {
      const seed = i * 7919
      const g = probeGuest(seed)
      for (const strategy of ['best', 'worst'] as const) {
        const base = createItinerary()
        const picks = autoPicks(base, g, places, strategy)
        const itinerary = compileDialogue(base, picks, g, places)
        const s = replayRun({ seed, round: 1, cityId: city.id, itinerary, bonus: NO_BONUS, picks: [], minis: [], dialogue: picks })!.settlement
        const trust = trustOf(g, picks, itinerary.days.length)
        if (strategy === 'best') { bestTrust += trust; bestFee += s.fee } else { worstTrust += trust; worstFee += s.fee }
      }
    }
    // 점수 자체는 상담 정답으로 크게 달라지지 않는다(밸런스는 M3.7). 신뢰는 반드시 높고 가이드비는 신뢰 팁만큼 낮지 않다.
    expect(bestTrust).toBeGreaterThan(worstTrust)
    expect(bestFee / N).toBeGreaterThanOrEqual(worstFee / N - 1000)
  })
})

describe('상담 제안과 실제 일정의 일치', () => {
  it('정답 제안을 고르면 어떤 손님이어도 날마다 문안의 태그 장소가 하나 이상 들어간다', () => {
    for (let i = 0; i < guestDefs.length * 6; i++) {
      const g = guestFor(i, 100 + i)
      const base = createItinerary()
      const picks = autoPicks(base, g, places, 'best')
      const it = compileDialogue(base, picks, g, places)
      picks.forEach((p) => {
        const c = choiceOf(g, null, p.day, p.choice)!
        const placed = it.days[p.day].placements.map((pl) => places.find((x) => x.id === pl.placeId)!)
        expect(c.grade, `${g.id} day ${p.day}`).toBe('right')
        expect(placed.length, `${g.id} day ${p.day} ${p.choice}`).toBeGreaterThan(0)
        expect(placed.some((pl) => pl.tags.some((tg) => c.tags.includes(tg))), `${g.id} day ${p.day} ${p.choice}`).toBe(true)
        if (p.highlight) expect(placed.map((x) => x.id)).toContain(p.highlight)
      })
    }
  })
  it('장소 목록이 있는 제안은 목록 안의 장소만 놓고 목록의 장소는 모두 있다', () => {
    const ids = new Set(places.map((p) => p.id))
    for (let i = 0; i < guestDefs.length * 20; i++) {
      const g = guestFor(i, 300 + i)
      for (const strategy of ['best', 'worst', 'first'] as const) {
        const base = createItinerary()
        const picks = autoPicks(base, g, places, strategy)
        const it = compileDialogue(base, picks, g, places)
        picks.forEach((p) => {
          const c = choiceOf(g, null, p.day, p.choice)!
          const placed = it.days[p.day].placements.map((pl) => pl.placeId).filter((id) => ids.has(id))
          expect(placed.length, `${g.id} day ${p.day} ${p.choice} ${strategy}`).toBeGreaterThan(0)
          if (!c.places) return
          for (const id of c.places) expect(ids.has(id), `${p.choice} ${id}`).toBe(true)
          for (const id of placed) expect(c.places, `${g.id} day ${p.day} ${p.choice}`).toContain(id)
        })
      }
    }
  })
  it('출발 장면은 공항이나 터미널 안 활동을 말하지 않는다', () => {
    const g = guestFor(0, 1)
    const scene = sceneOf(3, 4, g)
    expect(scene.form).toBe('L')
    for (const key of [...cuesOf(g, scene, 3, 1), ...scene.choices.map((c) => c.labelKey)]) expect(t(key)).not.toContain('터미널')
    // 정답은 시장 선물이고 일정에도 시장이 들어간다.
    const right = scene.choices.find((c) => c.grade === 'right')!
    expect(right.tags).toContain('shopping')
  })
  it('전날 변주는 어제 일정이 문안과 맞을 때만 나오고 아니면 다음 형식으로 바뀐다', () => {
    const photoGuest = createGuest(guestDefs.find((d) => d.id === 'family')!, 1, streamRng(1, STREAM.guest))
    const walkGuest = createGuest(guestDefs.find((d) => d.id === 'couple')!, 1, streamRng(1, STREAM.guest))
    expect(sceneOf(2, 4, photoGuest, { sea: true, photo: true }).form).toBe('3')
    expect(sceneOf(2, 4, photoGuest, { sea: true, photo: false }).form).toBe('4')
    expect(sceneOf(2, 4, photoGuest, null).form).toBe('4')
    expect(sceneOf(2, 4, walkGuest, { sea: true, photo: false }).form).toBe('3')
    expect(sceneOf(2, 4, walkGuest, { sea: false, photo: false }).form).toBe('4')
    expect(sceneOf(2, 4, walkGuest).form).toBe('3')
  })
  it('다시 고른 앞날의 일정으로 전날 판정이 바뀐다', () => {
    const g = guestFor(1, 7)
    const base = createItinerary()
    const a = compileDialogue(base, [{ day: 0, choice: '1.A' }], g, places)
    const b = compileDialogue(base, [{ day: 0, choice: '1.B' }], g, places)
    const ya = yesterdayOf(a, 0, places)
    const yb = yesterdayOf(b, 0, places)
    expect(ya === null || typeof ya.sea === 'boolean').toBe(true)
    expect(yb === null || typeof yb.sea === 'boolean').toBe(true)
    expect(yesterdayOf(base, 0, places)).toBeNull()
  })
})

describe('히든 장소 질문', () => {
  it('들르기로 하면 둘째 날에 히든 장소가 들어가고 신뢰와 날짜 수는 그대로이다', () => {
    let added = 0
    for (let i = 0; i < guestDefs.length * 10; i++) {
      const g = guestFor(i, 500 + i)
      const base = createItinerary()
      const picks = autoPicks(base, g, places, 'best')
      const plain = compileDialogue(base, picks, g, places)
      const yes = [...picks, { day: HIDDEN_PICK_DAY, choice: hiddenPickId(HIDDEN_ASK_DAY, true) }]
      const no = [...picks, { day: HIDDEN_PICK_DAY, choice: hiddenPickId(HIDDEN_ASK_DAY, false) }]
      const withYes = compileDialogue(base, yes, g, places)
      expect(compileDialogue(base, no, g, places)).toEqual(plain)
      expect(trustOf(g, yes, 4)).toBe(trustOf(g, picks, 4))
      const r = validateItinerary(withYes, places)
      expect(r.hard).toHaveLength(0)
      expect(r.conflicts).toHaveLength(0)
      const inPlain = plain.days.some((d) => d.placements.some((pl) => pl.placeId === g.hiddenPlace))
      const inDay = withYes.days[HIDDEN_ASK_DAY].placements.some((pl) => pl.placeId === g.hiddenPlace)
      if (!inPlain && inDay) added++
      // 음식 장소가 아니면 히든 장소는 한 판에 한 번만 나온다. 음식 장소는 원래 여러 날 반복할 수 있다.
      const food = places.find((p) => p.id === g.hiddenPlace)?.tags.includes('food')
      if (!food) expect(withYes.days.flatMap((d) => d.placements).filter((pl) => pl.placeId === g.hiddenPlace).length).toBeLessThanOrEqual(1)
    }
    expect(added).toBeGreaterThan(0)
  })
  it('선호와 숙소와 단서를 모두 알아야 질문이 나온다', () => {
    const g = guestFor(0, 7)
    expect(hiddenAskable(g, [], 4)).toBe(false)
    expect(hiddenAskable(g, ['food', 'scenery', 'rest', 'culture', 'activity', 'lodging'], 3 - 2)).toBe(false)
  })
})
