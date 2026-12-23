import { afterEach, describe, expect, it, vi } from 'vitest'
import { cities } from '../data/cities'
import { pickGuest } from '../data/guests'
import { places as allPlaces } from '../data/places'
import { rollItinerary } from './events'
import { autoFill, createItinerary, sortedPlacements } from './itinerary'
import { hashSeed, mulberry32, streamRng } from './rng'
import { applyRunEffects } from './runEffects'
import type { MiniPick, PickRecord } from './runEffects'
import { STREAM, buildRunRecord, replayRun, verifyRun } from './runRecord'
import type { RunInput } from './runRecord'
import { settle } from './settlement'

const city = cities[0]
const places = allPlaces.filter((p) => p.cityId === city.id)

afterEach(() => vi.restoreAllMocks())

// 시드 하나로 한 판을 끝까지 만든다. 선택은 시드에서 정한다. 화면을 거치지 않고 같은 순서로 계산한다.
function playRun(seed: number, perDay = 3, round = 5) {
  const guest = pickGuest(undefined, round, streamRng(seed, STREAM.guest))
  const itinerary = autoFill(createItinerary(), guest, places, { perDay })
  const rolled = rollItinerary(itinerary, guest, places, streamRng(seed, STREAM.events))
  const choose = mulberry32(hashSeed(`choice:${seed}`))
  const picks: PickRecord[] = []
  const minis: MiniPick[] = []
  itinerary.days.forEach((day, d) => {
    for (const pl of sortedPlacements(day)) {
      for (const e of rolled[`${d}-${pl.placeId}`] ?? []) {
        if (e.choices.length > 0) picks.push({ day: d, placeId: pl.placeId, eventId: e.id, choiceId: e.choices[Math.floor(choose() * e.choices.length)].id })
      }
      if (choose() < 0.3) minis.push({ day: d, placeId: pl.placeId, score: Math.round(choose() * 100) })
    }
  })
  const bonus = { stamina: Math.floor(choose() * 5), budget: Math.floor(choose() * 5) * 1000 }
  const out = applyRunEffects(rolled, itinerary, guest, bonus, picks, minis)
  const s = settle(itinerary, guest, city, places, out, streamRng(seed, STREAM.review))
  const input: RunInput = { seed, round, cityId: city.id, itinerary, bonus, picks, minis }
  return { guest, input, settlement: s, record: buildRunRecord(input, { score: s.score, grade: s.grade, fee: s.fee }) }
}

// 점수가 0이나 100에 붙지 않은 판이다. 점수가 한쪽 끝에 붙으면 변조해도 결과가 같아 검증 시험이 약해진다.
// 자동 채우기 일정은 대부분 0점이라 하루 장소 수를 바꿔 가며 중간 점수가 나오는 시드를 찾는다.
function midRuns(n: number) {
  const found: ReturnType<typeof playRun>[] = []
  for (let seed = 1; seed <= 400 && found.length < n; seed++) {
    for (const perDay of [1, 2, 3, 4]) {
      const run = playRun(seed, perDay)
      if (run.settlement.score > 0 && run.settlement.score < 100) { found.push(run); break }
    }
  }
  return found
}

describe('시드 난수', () => {
  it('같은 시드는 같은 수열을 낸다', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
  it('다른 시드는 다른 수열을 낸다', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)())
  })
  it('값은 0 이상 1 미만이다', () => {
    const r = mulberry32(7)
    for (let i = 0; i < 1000; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
  it('이름이 다른 수열은 서로 독립이다', () => {
    expect(streamRng(9, 'guest')()).not.toBe(streamRng(9, 'events')())
    const a = streamRng(9, 'events')
    const first = a()
    const g = streamRng(9, 'guest')
    for (let i = 0; i < 50; i++) g()
    expect(streamRng(9, 'events')()).toBe(first)
  })
})

describe('같은 시드는 같은 판', () => {
  it('손님이 같다', () => {
    const a = pickGuest(undefined, 5, streamRng(100, STREAM.guest))
    const b = pickGuest(undefined, 5, streamRng(100, STREAM.guest))
    expect({ ...a, portraits: [], sprites: [] }).toEqual({ ...b, portraits: [], sprites: [] })
  })
  it('시드가 다르면 손님이 달라질 수 있다', () => {
    const ids = new Set(Array.from({ length: 30 }, (_, i) => pickGuest(undefined, 5, streamRng(i + 1, STREAM.guest)).id))
    expect(ids.size).toBeGreaterThan(1)
  })
  it('이벤트가 같다. 다시 굴려도 같으므로 가이드 진행을 새로 고쳐도 이벤트가 바뀌지 않는다', () => {
    const guest = pickGuest(undefined, 5, streamRng(77, STREAM.guest))
    const it = autoFill(createItinerary(), guest, places)
    const a = rollItinerary(it, guest, places, streamRng(77, STREAM.events))
    const b = rollItinerary(it, guest, places, streamRng(77, STREAM.events))
    expect(a).toEqual(b)
  })
  it('화면 꾸밈의 Math.random 값이 달라도 점수 계산은 같다', () => {
    const spy = vi.spyOn(Math, 'random')
    spy.mockReturnValue(0.11)
    const a = playRun(2024)
    spy.mockReturnValue(0.93)
    const b = playRun(2024)
    expect(a.settlement.score).toBe(b.settlement.score)
    expect(a.settlement.grade).toBe(b.settlement.grade)
    expect(a.settlement.fee).toBe(b.settlement.fee)
    expect(a.input.itinerary).toEqual(b.input.itinerary)
  })
})

describe('판 재현과 검증', () => {
  it('기록으로 다시 계산한 결과가 같다', () => {
    for (const seed of [1, 2, 3, 10, 99, 12345, 4000000000]) {
      const run = playRun(seed)
      const v = verifyRun(run.record)
      expect(v.ok, `시드 ${seed}`).toBe(true)
      const r = replayRun(run.record)!
      expect(r.settlement.score).toBe(run.settlement.score)
      expect(r.guest.id).toBe(run.guest.id)
    }
  })

  it('JSON으로 보내고 읽어도 같은 결과이다', () => {
    const run = playRun(555)
    const back = JSON.parse(JSON.stringify(run.record))
    expect(verifyRun(back).ok).toBe(true)
  })

  it('결과를 고치면 검증이 실패한다', () => {
    const run = midRuns(1)[0]
    expect(verifyRun({ ...run.record, result: { ...run.record.result, score: run.record.result.score + 1 } }).reason).toBe('mismatch')
    expect(verifyRun({ ...run.record, result: { ...run.record.result, fee: run.record.result.fee + 1000 } }).ok).toBe(false)
    expect(verifyRun({ ...run.record, result: { ...run.record.result, grade: run.record.result.grade === 'S' ? 'F' : 'S' } }).ok).toBe(false)
  })

  it('시드나 입력을 바꾸면 검증이 실패한다', () => {
    const runs = midRuns(8)
    expect(runs.length).toBe(8)
    const caught = runs.filter((run) => !verifyRun({ ...run.record, seed: run.record.seed + 1 }).ok).length
    // 시드를 바꾸면 손님과 이벤트가 달라져 결과가 대부분 달라진다.
    expect(caught).toBeGreaterThanOrEqual(7)
  })

  it('일정을 비워서 점수를 올리려는 기록은 다시 계산한 값과 다르다', () => {
    const runs = midRuns(8)
    const caught = runs.filter((run) => {
      const emptied = { ...run.record, itinerary: { ...run.record.itinerary, days: run.record.itinerary.days.map((d, i) => (i === 1 ? { ...d, placements: [] } : d)) } }
      return !verifyRun(emptied).ok
    }).length
    expect(caught).toBeGreaterThanOrEqual(7)
  })

  it('가짜 선택지를 넣어도 정산이 멈추지 않는다', () => {
    const run = playRun(33)
    const bad = { ...run.record, picks: [...run.record.picks, { day: 0, placeId: 'nowhere', eventId: 'x', choiceId: 'y' }] }
    expect(() => verifyRun(bad)).not.toThrow()
  })

  it('없는 도시의 기록은 실패로 돌려준다', () => {
    const run = playRun(8)
    expect(verifyRun({ ...run.record, cityId: 'nowhere' }).reason).toBe('city')
  })

  it('일정이 망가진 기록은 오류로 돌려주고 멈추지 않는다', () => {
    const run = playRun(9)
    const broken = { ...run.record, itinerary: { nights: 3 } } as unknown as typeof run.record
    expect(verifyRun(broken).ok).toBe(false)
  })
})

describe('판 검증과 일정 합법 검사', () => {
  it('정상 기록은 불가능 위반도 충돌도 없다', () => {
    const run = midRuns(1)[0]
    const v = verifyRun(run.record)
    expect(v.ok).toBe(true)
    expect(v.violations).toBeUndefined()
    expect(v.conflicts).toBeUndefined()
  })

  it('체류 시간을 최대보다 늘린 기록은 불가능으로 거절한다', () => {
    const run = midRuns(1)[0]
    const days = run.record.itinerary.days.map((d) => ({ ...d, placements: d.placements.map((pl) => ({ ...pl, durationMinutes: pl.durationMinutes + 6000 })) }))
    const v = verifyRun({ ...run.record, itinerary: { ...run.record.itinerary, days } })
    expect(v.ok).toBe(false)
    expect(v.reason).toBe('illegal')
    expect(v.violations?.some((x) => x.code === 'duration')).toBe(true)
  })

  it('없는 장소를 넣은 기록은 불가능으로 거절한다', () => {
    const run = midRuns(1)[0]
    const days = run.record.itinerary.days.map((d, i) => (i === 1 ? { ...d, placements: [...d.placements, { placeId: 'fake', startMinute: 600, durationMinutes: 60 }] } : d))
    const v = verifyRun({ ...run.record, itinerary: { ...run.record.itinerary, days } })
    expect(v.reason).toBe('illegal')
    expect(v.violations?.some((x) => x.code === 'unknown_place')).toBe(true)
  })

  it('시간이 겹치는 기록은 충돌로 거절한다', () => {
    const run = midRuns(12).find((r) => r.record.itinerary.days.some((x) => x.placements.length >= 2))!
    expect(run).toBeDefined()
    const d = run.record.itinerary.days.findIndex((x) => x.placements.length >= 2)
    const days = run.record.itinerary.days.map((x, i) => (i === d ? { ...x, placements: x.placements.map((pl, k) => (k === 1 ? { ...pl, startMinute: x.placements[0].startMinute } : pl)) } : x))
    const v = verifyRun({ ...run.record, itinerary: { ...run.record.itinerary, days } })
    expect(v.ok).toBe(false)
    expect(v.reason).toBe('conflict')
    expect(v.conflicts?.length).toBeGreaterThan(0)
  })
})
