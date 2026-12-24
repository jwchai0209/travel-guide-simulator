import { useEffect } from 'react'
import type { RefObject } from 'react'

// 말풍선이 열려 있을 때 바깥을 누르면 닫는다.
export function useOutsideClose(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const on = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close() }
    document.addEventListener('pointerdown', on, true)
    return () => document.removeEventListener('pointerdown', on, true)
  }, [ref, open, close])
}
