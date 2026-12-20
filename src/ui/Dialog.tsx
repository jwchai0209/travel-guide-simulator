import type { ReactNode } from 'react'

interface DialogProps {
  // 말하는 쪽이다. NPC와 손님과 시스템이 있다.
  speaker: 'npc' | 'guest' | 'system'
  name?: string
  // 말하는 쪽 스프라이트 등을 말풍선 옆에 둔다.
  avatar?: ReactNode
  children: ReactNode
}

// CMP-DIALOG-01. 대화와 이벤트 설명이 같은 틀을 쓴다.
export function Dialog({ speaker, name, avatar, children }: DialogProps) {
  return (
    <div className="dialog" data-speaker={speaker}>
      {avatar && <div className="dialog-avatar" aria-hidden="true">{avatar}</div>}
      <div className="dialog-main">
        {name && <p className="dialog-name">{name}</p>}
        <div className="dialog-body">{children}</div>
      </div>
    </div>
  )
}

interface ChoiceProps { children: ReactNode; track?: string; onClick: () => void; picked?: boolean; result?: boolean }

// CMP-CHOICE-01. 선택 상태는 색과 테두리와 표시로 함께 구분한다.
export function Choice({ children, onClick, picked, track }: ChoiceProps) {
  return (
    <button type="button" className="choice" data-track={track} data-picked={picked ? 'true' : 'false'} onClick={onClick}>
      <span className="choice-mark" aria-hidden="true">{picked ? '✔' : '○'}</span>
      <span className="choice-text">{children}</span>
    </button>
  )
}
