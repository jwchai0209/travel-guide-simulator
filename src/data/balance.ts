import raw from './balance.json'

// 밸런스 수치 표이다. 값은 balance.json 에 있다. 코드는 이 객체에서 읽는다.
// 표에서 하한 없음은 null 로 적는다. 코드에서는 orFloor 로 마이너스 무한대로 바꾼다.
export const balance = raw
export const orFloor = (n: number | null): number => n ?? -Infinity
