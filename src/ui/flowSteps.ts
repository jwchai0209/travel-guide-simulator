// 일정 설계 단계이다. 항공권은 대화 뒤에 있다. 가이드 진행은 설계가 아니므로 넣지 않는다.
export const FLOW_STEPS = ['guest', 'talk', 'prefs', 'ticket', 'stay', 'places', 'confirm'] as const
export type FlowStep = (typeof FLOW_STEPS)[number]
