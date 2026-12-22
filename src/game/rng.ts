// 시드 난수. 같은 시드는 같은 수열을 낸다. 판의 결과를 바꾸는 무작위는 모두 이 난수로 뽑는다.
// 화면 꾸밈(옷차림과 영상 고르기 같은 것)은 점수에 영향이 없어 Math.random 을 그대로 쓴다.
export type Rng = () => number

// 문자열을 32비트 시드로 바꾼다(FNV-1a).
export function hashSeed(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

// 0 이상 1 미만의 수를 내는 난수이다(mulberry32).
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 판 시드에서 이름이 다른 독립 수열을 만든다. 손님과 이벤트와 후기가 서로의 뽑는 횟수에 영향을 받지 않는다.
export const streamRng = (seed: number, name: string): Rng => mulberry32(hashSeed(`${seed >>> 0}:${name}`))

// 새 판의 시드이다. 브라우저의 보안 난수를 쓰고 없으면 Math.random 으로 대신한다.
export function newSeed(): number {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0]
  } catch {
    return Math.floor(Math.random() * 4294967296) >>> 0
  }
}
