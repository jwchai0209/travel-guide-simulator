import type { ReactNode } from 'react'

// 화면 전환 틀. 키가 바뀌면 새로 그려지며 확대와 이동 애니메이션이 한 번 돈다.
export default function Stage({ screenKey, children }: { screenKey: string; children: ReactNode }) {
  return <div key={screenKey} className="stage">{children}</div>
}
