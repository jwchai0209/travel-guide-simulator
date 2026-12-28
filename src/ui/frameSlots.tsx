import { useContext } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FrameSlotsContext } from './frameSlotsContext'

export function FrameSlot({ id, children }: { id: string; children: ReactNode }) {
  const slots = useContext(FrameSlotsContext)
  const el = slots[id]
  return el ? createPortal(<div className="slot-content">{children}</div>, el) : null
}
