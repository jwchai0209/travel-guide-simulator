// 원형 시간표의 좌표 계산. 0시가 위쪽이고 시간은 시계 방향으로 흐른다. 6시는 오른쪽, 12시는 아래쪽, 18시는 왼쪽이다.
// 그림 크기(2C)는 바깥 라벨이 잘리지 않도록 라벨 반지름보다 넉넉하게 잡는다.
export const C = 260
export const R_GUEST = [186, 198] as const
export const R_DAY = [172, 184] as const
export const R_BLOCK = [60, 168] as const
export const R_FACE = R_BLOCK[1] + 2
export const R_LABEL = 226

// 분을 각도로 바꾼다. 위쪽이 0도이고 시계 방향이다. 0시가 0도, 6시가 90도, 12시가 180도, 18시가 270도이다.
export const toDeg = (minute: number) => (minute / 1440) * 360

export const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const
}

export function arc([r0, r1]: readonly [number, number], fromMin: number, toMin: number): string {
  const a1 = toDeg(fromMin)
  const a2 = Math.min(toDeg(toMin), a1 + 359.99)
  const large = a2 - a1 > 180 ? 1 : 0
  const [x1, y1] = pt(r1, a1)
  const [x2, y2] = pt(r1, a2)
  const [x3, y3] = pt(r0, a2)
  const [x4, y4] = pt(r0, a1)
  return `M ${x1} ${y1} A ${r1} ${r1} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${r0} ${r0} 0 ${large} 0 ${x4} ${y4} Z`
}

// 반지름 방향으로 읽히는 글자의 위치와 회전각. 왼쪽 반은 뒤집어 읽기 쉽게 한다.
export function radialLabel(fromMin: number, toMin: number) {
  const mid = (((toDeg((fromMin + toMin) / 2) % 360) + 360) % 360)
  const [x, y] = pt((R_BLOCK[0] + R_BLOCK[1]) / 2, mid)
  return { x, y, rot: mid <= 180 ? mid - 90 : mid + 90 }
}

// 화면 좌표를 0시 기준 분으로 바꾼다. inside는 시간표 원 안(바깥 띠까지)인지이다.
export function minuteFromPoint(
  rect: { left: number; top: number; width: number },
  clientX: number,
  clientY: number,
): { minute: number; inside: boolean } {
  const dx = clientX - (rect.left + rect.width / 2)
  const dy = clientY - (rect.top + rect.width / 2)
  const deg = (((Math.atan2(dx, -dy) * 180) / Math.PI) + 360) % 360
  const minute = (deg / 360) * 1440
  return { minute, inside: Math.hypot(dx, dy) <= ((R_GUEST[1] + 12) * rect.width) / (2 * C) }
}
