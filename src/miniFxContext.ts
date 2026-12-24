import { createContext, useContext } from 'react'

// 미니게임 연출과 전체 시계이다. 놀이는 이 맥락으로 라운드 시작과 결과와 끝을 알린다.
// 라운드가 없는 놀이는 한 라운드로 본다. 놀이가 화면에 올라온 뒤부터 시간을 센다.
export interface MiniFx {
  // 전체 시간 상한에 닿았다. 놀이는 현재 상태로 끝내고 부분 점수를 낸다.
  expired: boolean
  round: (n: number, total: number) => void
  roundResult: (ok: boolean) => void
  end: (success: boolean) => void
}

const noop = () => {}
export const MiniFxContext = createContext<MiniFx>({ expired: false, round: noop, roundResult: noop, end: noop })
export const useMiniFx = () => useContext(MiniFxContext)
