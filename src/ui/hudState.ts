// HUD 상태 단계. 정상, 부족, 경고 순서이다.
export type HudState = 'normal' | 'low' | 'danger'

export function budgetState(left: number, limit?: number): HudState {
  if (left < 0) return 'danger'
  return limit && left < limit * 0.2 ? 'low' : 'normal'
}

export function staminaState(stamina: number): HudState {
  if (stamina <= 0) return 'danger'
  return stamina < 30 ? 'low' : 'normal'
}

// 원 단위 금액을 만원 단위 숫자로 바꾼다. 소수 첫째 자리까지 쓰고 나누어떨어지면 정수이다.
export const formatMan = (won: number) => String(Math.round(won / 1000) / 10)
