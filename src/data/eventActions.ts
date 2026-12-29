// 이벤트 행동의 종류이다. 선택지를 고르는 대신 짧은 조작을 하고 결과가 선택지 하나로 정해진다.
export const ACTION_KINDS = ['phrase', 'snack', 'price', 'lost', 'frame', 'detour', 'umbrella', 'sign', 'queue', 'volume', 'bags'] as const
export type ActionKind = (typeof ACTION_KINDS)[number]
export type ActionResult = 'good' | 'ok' | 'bad'
// 행동 결과를 이벤트의 선택지 id에 잇는다. 정산은 이 선택지 한 번만 센다.
export interface EventAction {
  kind: ActionKind
  map: Record<ActionResult, string>
}
