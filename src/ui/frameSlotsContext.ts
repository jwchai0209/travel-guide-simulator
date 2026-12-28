import { createContext } from 'react'

// 상단바와 하단독의 칸 요소이다. GameFrame 이 채우고 화면이 FrameSlot 으로 칸 안에 내용을 넣는다.
export const FrameSlotsContext = createContext<Record<string, HTMLElement | null>>({})
