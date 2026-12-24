import { describe, expect, it } from 'vitest'
import { BOX_FROM, BOX_TO, boxClear, inBox, makeWalkers, trainInFrame, walkerX } from './photoShoot'

describe('사진찍기 지나가는 사람', () => {
  it('같은 시드는 같은 행인이고 둘이 반대 방향에서 온다', () => {
    expect(makeWalkers(0.37)).toEqual(makeWalkers(0.37))
    const [a, b] = makeWalkers(0.37)
    expect(Math.sign(a.speed)).toBe(1)
    expect(Math.sign(b.speed)).toBe(-1)
  })

  it('행인은 시간이 가면서 촬영 영역을 지난다', () => {
    const [a] = makeWalkers(0.5)
    expect(inBox(a, 0)).toBe(false)
    let seen = false
    for (let t = 0; t < 6; t += 0.05) if (inBox(a, t)) seen = true
    expect(seen).toBe(true)
    expect(walkerX(a, 6)).toBeGreaterThan(BOX_TO)
    expect(BOX_FROM).toBeLessThan(BOX_TO)
  })

  it('한 시도 4초 안에 영역이 비는 구간과 막히는 구간이 모두 있다', () => {
    for (let s = 1; s <= 200; s++) {
      const ws = makeWalkers(s / 211)
      let clear = 0
      let blocked = 0
      for (let t = 0; t <= 4; t += 0.05) {
        if (boxClear(ws, t)) clear++
        else blocked++
      }
      expect(clear * 0.05, `seed ${s}`).toBeGreaterThanOrEqual(1.0)
      expect(blocked, `seed ${s}`).toBeGreaterThan(0)
    }
  })

  it('지나가는 기차는 한 시도 안에 촬영 영역을 지나고 머무는 시간이 충분하다', () => {
    for (let s = 0; s <= 20; s++) {
      const phase = s / 20
      let inside = 0
      for (let t = 0; t <= 5; t += 0.05) if (trainInFrame(t, phase)) inside++
      expect(inside * 0.05, `phase ${phase}`).toBeGreaterThanOrEqual(1.0)
    }
    expect(trainInFrame(0, 0.5)).toBe(false)
  })
})
