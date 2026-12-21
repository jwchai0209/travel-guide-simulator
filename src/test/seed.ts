import { vi } from 'vitest'

// 난수를 시드로 고정한다. 같은 시드는 같은 판을 만든다. 테스트가 끝나면 vi.restoreAllMocks 로 되돌린다.
export function seedRandom(seed: number): void {
  let a = seed >>> 0
  vi.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  })
}
