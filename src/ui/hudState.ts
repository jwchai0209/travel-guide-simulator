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
