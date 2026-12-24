import { describe, expect, it } from 'vitest'
import { balance } from '../data/balance'
import { FOODS, MENU_PAGES, MENU_PER_PAGE, MENU_SECS, makeMenu, menuScore } from './menuBook'

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

describe('메뉴판 고르기', () => {
  it('음식 종류는 메뉴판에 필요한 수보다 많다', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(24)
    expect(FOODS.length).toBeGreaterThanOrEqual(MENU_PAGES * MENU_PER_PAGE)
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
  })

  it('쪽마다 같은 수의 서로 다른 음식이 있고 목표는 메뉴판에 한 번만 있다', () => {
    for (let s = 1; s <= 100; s++) {
      const m = makeMenu(seeded(s))
      expect(m.pages).toHaveLength(MENU_PAGES)
      const all = m.pages.flat()
      expect(all).toHaveLength(MENU_PAGES * MENU_PER_PAGE)
      expect(new Set(all.map((f) => f.id)).size).toBe(all.length)
      expect(all.filter((f) => f.id === m.target.id)).toHaveLength(1)
      expect(m.pages[m.targetPage].some((f) => f.id === m.target.id)).toBe(true)
    }
  })

  it('목표가 놓이는 쪽이 판마다 달라진다', () => {
    const pages = new Set(Array.from({ length: 60 }, (_x, i) => makeMenu(seeded(i + 1)).targetPage))
    expect(pages.size).toBe(MENU_PAGES)
  })

  it('점수. 못 찾으면 0이고 빨리 찾을수록 높고 틀릴수록 깎이며 바닥이 있다', () => {
    expect(menuScore(false, 0, MENU_SECS)).toBe(0)
    expect(menuScore(true, 0, MENU_SECS)).toBe(100)
    expect(menuScore(true, 0, 0)).toBe(100 - balance.menu.timeShare)
    expect(menuScore(true, 2, MENU_SECS)).toBe(100 - 2 * balance.menu.wrongPenalty)
    expect(menuScore(true, 50, MENU_SECS)).toBe(balance.menu.floor)
  })

  it('한 판 길이가 30초 상한 이내이다', () => {
    expect(MENU_SECS).toBeLessThanOrEqual(balance.minigames.maxSecs)
  })
})
