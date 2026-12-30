import type { ActionResult } from '../data/eventActions'

// 간식 자르기 판정이다. 4 이내 좋음, 10 이내 무난, 그 밖은 나쁨이다(간식 폭 100 기준).
const KNIFE_GOOD = 4
const KNIFE_OK = 10
export function knifeGrade(cuts: number[], marks: number[]): ActionResult {
  // 자른 자리를 가까운 표시에 짝지어 거리를 잰다. 같은 표시를 두 번 자르면 다른 표시는 먼 자리와 짝지어진다.
  const used = new Set<number>()
  let worst: ActionResult = 'good'
  for (const c of cuts) {
    let best = -1
    let bd = Infinity
    marks.forEach((m, mi) => { if (!used.has(mi) && Math.abs(c - m) < bd) { bd = Math.abs(c - m); best = mi } })
    if (best >= 0) used.add(best)
    const g: ActionResult = bd <= KNIFE_GOOD ? 'good' : bd <= KNIFE_OK ? 'ok' : 'bad'
    if (g === 'bad' || (g === 'ok' && worst === 'good')) worst = g
  }
  return worst
}
