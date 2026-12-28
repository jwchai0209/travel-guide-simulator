import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { MINI_ENGINES, MINI_ENTRIES, miniGameFor, penalizedScore, skinOf, staminaPenalty, variantFor } from './minigames'
import { highlightEngines, highlightGame, highlightOf, withHighlights } from './highlight'
import { autoFill, createItinerary } from './itinerary'
import { createGuest, guestDefs } from '../data/guests'
import { places } from '../data/places'

describe('체력 불이익 계수', () => {
  const max = 60
  const { fullRatio, lowRatio, lowFactor, veryLowFactor } = balance.minigames
  it('충분 비율 이상이면 계수가 1이다', () => {
    expect(staminaPenalty(max * fullRatio, max)).toBe(1)
    expect(staminaPenalty(max, max)).toBe(1)
  })
  it('낮음 비율 이상이고 충분 비율 아래이면 낮음 계수이다', () => {
    expect(staminaPenalty(max * lowRatio, max)).toBe(lowFactor)
    expect(staminaPenalty(max * fullRatio - 0.01, max)).toBe(lowFactor)
  })
  it('낮음 비율 아래이고 0보다 크면 아주 낮음 계수이다', () => {
    expect(staminaPenalty(max * lowRatio - 0.01, max)).toBe(veryLowFactor)
    expect(staminaPenalty(0.5, max)).toBe(veryLowFactor)
  })
  it('체력이 0 이하이면 점수를 얻지 못한다', () => {
    expect(staminaPenalty(0, max)).toBe(0)
    expect(staminaPenalty(-10, max)).toBe(0)
    expect(penalizedScore(100, 0, max)).toBe(0)
  })
  it('체력이 낮을수록 계수가 작거나 같다', () => {
    const f = [max, max * fullRatio, max * lowRatio, 1, 0].map((s) => staminaPenalty(s, max))
    for (let k = 1; k < f.length; k++) expect(f[k]).toBeLessThanOrEqual(f[k - 1])
  })
  it('점수에 계수를 곱해 반올림한다', () => {
    expect(penalizedScore(100, max * lowRatio, max)).toBe(Math.round(100 * lowFactor))
    expect(penalizedScore(80, max, max)).toBe(80)
  })
  it('값은 범위 안에 있다', () => {
    expect(fullRatio).toBeGreaterThan(lowRatio)
    expect(lowRatio).toBeGreaterThan(0)
    expect(lowFactor).toBeGreaterThan(veryLowFactor)
    expect(veryLowFactor).toBeGreaterThan(0)
    expect(lowFactor).toBeLessThanOrEqual(1)
  })
})

describe('미니게임 엔진', () => {
  it('핵심 풀은 일곱 종이다. 카드와 메뉴판은 없고 과일 합치기는 풀 밖이다', () => {
    expect([...MINI_ENGINES].sort()).toEqual(['balance', 'find', 'puzzle', 'run', 'sequence', 'shutter', 'winding'])
    expect(MINI_ENTRIES.some((e) => e.kind === 'merge')).toBe(true)
  })
  it('변형은 사진과 달리기에만 있고 시드 주사위로 정해진다', () => {
    expect(variantFor('shutter', 0.1)).toBe('track')
    expect(variantFor('run', 0.1)).toBe('steer')
    expect(variantFor('shutter', 0.9)).toBeUndefined()
    expect(variantFor('find', 0.1)).toBeUndefined()
    expect(variantFor('balance', 0.1)).toBeUndefined()
  })
  it('모든 장소가 모든 엔진의 스킨이 된다', () => {
    for (const p of places) {
      expect(skinOf(p.id).scene, p.id).toBeTruthy()
      for (const e of MINI_ENTRIES) {
        const k = e.kind
        const g = miniGameFor(k, p, e.variant)
        expect(g.name, `${p.id} ${k}`).toBeTruthy()
        expect(g.rule, `${p.id} ${k}`).toBeTruthy()
        expect(g.rule).not.toContain('minigame.')
        expect(g.placeId).toBe(p.id)
      }
    }
  })
  it('한 판은 목표 최대 시간 30초를 넘지 않는다', () => {
    const p = places[0]
    for (const e of MINI_ENTRIES) {
      const m = miniGameFor(e.kind, p, e.variant)
      const total = m.kind === 'find' ? m.secs + balance.seafood.previewSecs : m.kind === 'shutter' && !m.variant ? m.secs * balance.minigames.attempts : m.secs
      expect(total, `${e.kind} ${e.variant ?? ''}`).toBeLessThanOrEqual(balance.minigames.maxSecs)
    }
  })
  it('사진찍기 안내가 스킨의 변형과 맞는다', () => {
    for (const p of places) {
      const m = miniGameFor('shutter', p)
      expect(m.photo, p.id).toBeDefined()
      expect(m.variant).toBeUndefined()
      if (m.photo === 'guest') expect(m.rule, p.id).toContain('손님')
      else expect(m.rule, p.id).not.toContain('손님')
      if (m.photo === 'passing') expect(m.rule).toContain('기차 중심')
      if (m.photo === 'passerby') expect(m.rule).toContain('지나가는 사람')
    }
  })
})

describe('하이라이트 엔진 뽑기', () => {
  it('같은 시드는 같은 순서를 낸다', () => {
    expect(highlightEngines(12345, 4)).toEqual(highlightEngines(12345, 4))
  })
  it('날이 엔진 수 이하이면 한 판에 같은 엔진이 두 번 나오지 않는다', () => {
    for (let seed = 1; seed <= 300; seed++) {
      for (const days of [1, 4, 7]) {
        const e = highlightEngines(seed, days)
        expect(e).toHaveLength(days)
        expect(new Set(e).size, `seed ${seed} days ${days}`).toBe(days)
      }
    }
  })
  it('날이 엔진 수보다 많으면 한 묶음씩 다시 섞는다', () => {
    const e = highlightEngines(7, MINI_ENGINES.length * 2)
    expect(new Set(e.slice(0, MINI_ENGINES.length)).size).toBe(MINI_ENGINES.length)
    expect(new Set(e.slice(MINI_ENGINES.length)).size).toBe(MINI_ENGINES.length)
  })
  it('시드마다 순서가 달라진다', () => {
    const firsts = new Set<string>()
    for (let seed = 1; seed <= 100; seed++) firsts.add(highlightEngines(seed, 4).join())
    expect(firsts.size).toBeGreaterThan(20)
  })
  it('모든 엔진이 골고루 첫 날에 나온다', () => {
    const count = new Map<string, number>()
    for (let seed = 1; seed <= 600; seed++) count.set(highlightEngines(seed, 1)[0], (count.get(highlightEngines(seed, 1)[0]) ?? 0) + 1)
    for (const k of MINI_ENGINES) expect(count.get(k) ?? 0, k).toBeGreaterThan(40)
  })
})

describe('하이라이트 장소', () => {
  const guest = createGuest(guestDefs[0])
  const filled = autoFill(createItinerary(), guest, places, { perDay: 2 })
  it('하이라이트를 정하지 않으면 미니게임이 없다', () => {
    for (let d = 0; d < filled.days.length; d++) {
      expect(highlightOf(filled, d)).toBeNull()
      expect(highlightGame(1, filled, d, places)).toBeNull()
    }
  })
  it('날마다 가장 이른 장소가 하이라이트가 된다', () => {
    const it = withHighlights(filled)
    for (let d = 0; d < it.days.length; d++) {
      if (it.days[d].placements.length === 0) continue
      const id = highlightOf(it, d)
      expect(id).not.toBeNull()
      expect(highlightGame(1, it, d, places)?.placeId).toBe(id)
    }
  })
  it('일정에서 빠진 장소는 하이라이트가 아니다', () => {
    const it = withHighlights(filled)
    const d = it.days.findIndex((x) => x.placements.length > 0)
    const gone = { ...it, days: it.days.map((x, i) => (i === d ? { ...x, placements: [] } : x)) }
    expect(highlightOf(gone, d)).toBeNull()
  })
  it('같은 시드와 같은 일정은 같은 엔진을 낸다', () => {
    const it = withHighlights(filled)
    const d = it.days.findIndex((x) => x.placements.length > 0)
    expect(highlightGame(9, it, d, places)?.kind).toBe(highlightGame(9, it, d, places)?.kind)
    expect(highlightGame(9, it, d, places)?.kind).toBe(highlightEngines(9, it.days.length)[d])
  })
})
