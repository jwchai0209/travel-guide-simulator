import { createContext, useContext } from 'react'

// 미니게임 연출과 전체 시계이다. 놀이는 이 맥락으로 라운드 시작과 결과와 끝을 알린다.
// 라운드가 없는 놀이는 한 라운드로 본다. 놀이가 화면에 올라온 뒤부터 시간을 센다.
export interface MiniFx {
  // 전체 시간 상한에 닿았다. 놀이는 현재 상태로 끝내고 부분 점수를 낸다.
  expired: boolean
  round: (n: number, total: number) => void
  roundResult: (ok: boolean) => void
  // 놀이가 끝났다. 결과 문구와 점수를 함께 넘기면 모달로 보인다. 모달의 버튼이 점수를 반영한다.
  end: (success: boolean, result?: { text: string; score: number }) => void
  // 놀이 시계이다. 놀이가 올라온 뒤 켜져 있던 시간(밀리초)이고 화면이 숨겨졌거나 일시 정지 중에는 흐르지 않는다.
  now: () => number
  // 일시 정지 중이다. 화면이 숨겨졌다 돌아온 뒤 한 번 누를 때까지 참이다.
  paused: boolean
  // 시계를 잠시 세우거나 다시 흐르게 한다. 등불 순서가 순서를 보여 주는 동안 쓴다.
  hold: (on: boolean) => void
}

const noop = () => {}
export const MiniFxContext = createContext<MiniFx>({ expired: false, round: noop, roundResult: noop, end: noop, now: () => performance.now(), paused: false, hold: noop })
export const useMiniFx = () => useContext(MiniFxContext)
