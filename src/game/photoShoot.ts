// 사진찍기. 세 변형이다. 손님 초점(guest)과 랜드마크 초점(landmark)과 지나가는 사람 피하기(passerby). 순수 계산이다.
export type PhotoVariant = 'guest' | 'landmark' | 'passerby' | 'passing'

// 촬영 영역의 가로 범위이다. 화면 폭을 1로 본다.
export const BOX_FROM = 0.34
export const BOX_TO = 0.66

export interface Walker {
  // 가로 이동 속도(초당 화면 폭)이다. 부호가 방향이다.
  speed: number
  // 시작 위치이다.
  start: number
  // 세로 줄이다. 0이 위이고 1이 아래이다.
  row: number
  kind: number
}

// 한 시도의 행인 둘이다. 시드는 시도의 위상값이다. 같은 값은 같은 행인을 낸다.
export function makeWalkers(seed: number): Walker[] {
  let s = Math.floor(seed * 1e9) % 2147483647 || 1
  const rnd = () => { s = (s * 48271) % 2147483647; return s / 2147483647 }
  // 첫 행인은 촬영 영역 안에서 시작한다. 시작하자마자 누르면 실패이고 지나가기를 기다려야 한다.
  const a: Walker = { speed: 0.22 + rnd() * 0.06, start: 0.44 + rnd() * 0.06, row: 0.15, kind: Math.floor(rnd() * 4) }
  // 둘째는 반대 방향에서 온다. 첫 행인이 빠진 뒤에 영역이 잠깐 비고 둘째가 들어온다.
  const b: Walker = { speed: -(0.2 + rnd() * 0.06), start: 1.1 + rnd() * 0.25, row: 0.6, kind: Math.floor(rnd() * 4) }
  return [a, b]
}

// 시간 t초에서 행인의 가로 위치이다.
export const walkerX = (w: Walker, t: number): number => w.start + w.speed * t

// 촬영 영역 안에 행인이 있는가. margin은 몸 폭의 절반이다.
export function inBox(w: Walker, t: number, margin = 0.03): boolean {
  const x = walkerX(w, t)
  return x > BOX_FROM - margin && x < BOX_TO + margin
}

// 영역에 행인이 없을 때 찍어야 성공이다.
export const boxClear = (ws: Walker[], t: number): boolean => ws.every((w) => !inBox(w, t))

// 지나가는 기차. 왼쪽 바깥에서 들어와 오른쪽으로 빠진다. 기차 중심이 촬영 영역 안에 있을 때 찍으면 성공이다.
export const TRAIN_SPEED = 0.27
export const trainX = (t: number, phase: number): number => -0.3 - phase * 0.15 + TRAIN_SPEED * t
// 판정 구간은 화면에 보이는 촬영 사각형과 같다.
export const TRAIN_FROM = BOX_FROM
export const TRAIN_TO = BOX_TO
export const trainInFrame = (t: number, phase: number): boolean => {
  const x = trainX(t, phase)
  return x >= TRAIN_FROM && x <= TRAIN_TO
}
