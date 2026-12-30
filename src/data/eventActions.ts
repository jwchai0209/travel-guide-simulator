// 이벤트 행동의 종류이다. 선택지를 고르는 대신 짧은 조작을 하고 결과가 선택지 하나로 정해진다.
// saddle, light, flashlight 는 세션 133에서 더한 장소 행동이다(안장 높이, 조명 방향, 손전등).
export const ACTION_KINDS = ['phrase', 'snack', 'price', 'lost', 'frame', 'detour', 'umbrella', 'sign', 'queue', 'volume', 'bags', 'saddle', 'light', 'flashlight'] as const
export type ActionKind = (typeof ACTION_KINDS)[number]
// 장소 방문에만 쓰는 행동이다. 이벤트 데이터에는 없다.
export const PLACE_ONLY_ACTIONS: readonly ActionKind[] = ['saddle', 'light', 'flashlight']
export type ActionResult = 'good' | 'ok' | 'bad'
// 행동 결과를 이벤트의 선택지 id에 잇는다. 정산은 이 선택지 한 번만 센다.
export interface EventAction {
  kind: ActionKind
  map: Record<ActionResult, string>
}
