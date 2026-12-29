// 일정 설계 단계이다. 도시 선택이 첫 단계이고 손님 등장은 대화에 합쳤다. 항공권은 대화 뒤에 있다. 가이드 진행은 설계가 아니므로 넣지 않는다.
export const FLOW_STEPS = ['city', 'talk', 'prefs', 'ticket', 'stay', 'places', 'confirm'] as const
export type FlowStep = (typeof FLOW_STEPS)[number]

// 단계 이름의 문구 키이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
export const FLOW_STEP_KEY = {
  city: 'ui.flow.step.city',
  talk: 'ui.flow.step.talk',
  prefs: 'ui.flow.step.prefs',
  ticket: 'ui.flow.step.ticket',
  stay: 'ui.flow.step.stay',
  places: 'ui.flow.step.places',
  confirm: 'ui.flow.step.confirm',
} as const
