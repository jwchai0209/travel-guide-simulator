import raw from './reviews.json'
import type { Grade } from '../game/settlement'

type Pool = Record<Grade, string[]>
const GRADES: Grade[] = ['S', 'A', 'B', 'C', 'D', 'F']

// 공통 문장과 손님 유형 전용 문장. 히든 손님은 riddle과 fickle 키를 쓴다.
export const reviewPools = raw as unknown as Record<string, Pool>

for (const [key, pool] of Object.entries(reviewPools)) {
  for (const g of GRADES) if (!pool[g] || pool[g].length === 0) throw new Error(`reviews.json: ${key} ${g} 문장이 없음`)
}

// 손님 id를 전용 풀 키로 바꾼다. 혼자 여행자 남녀는 같은 풀을 쓴다.
export const poolKeyOf = (guestId: string) => (guestId === 'solo_m' || guestId === 'solo_f' ? 'solo' : guestId)
