import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { t } from '../strings'

// 공통 대화창이다(코덱스 대화창 기획 .report/plan-talk-dialog-2026-12-30.md). 손님 그림 아래 말풍선에 대사를 한 줄씩 보인다.
// 말풍선을 누르거나 엔터나 공백 키로 넘긴다. 자동으로 넘기지 않는다. 마지막 줄이 보이면 선택지(children)가 열린다.
// 앞말 보기로 지난 줄을 다시 읽는다. 넘긴 손을 뗀 뒤 250밀리초 안의 같은 탭은 무시해 선택지를 잘못 누르지 않게 한다.
export interface TalkLine {
  who: 'guest' | 'guide' | 'system'
  name?: string
  text: string
}

interface Props {
  lines: TalkLine[]
  // 말풍선 위에 두는 손님 그림이다.
  portrait?: ReactNode
  // 처음부터 다 읽은 상태로 연다. 이미 답한 날을 다시 볼 때 쓴다.
  startAtEnd?: boolean
  children?: ReactNode
  // 대화를 바꾸면 처음부터 다시 보이도록 부르는 쪽이 key 를 준다.
}

const GUARD_MS = 250

export default function TalkDialog({ lines, portrait, startAtEnd = false, children }: Props) {
  const last = Math.max(0, lines.length - 1)
  const [idx, setIdx] = useState(startAtEnd ? last : 0)
  const [back, setBack] = useState(false)
  const lastTap = useRef(0)
  const done = idx >= last
  const advance = () => {
    const now = performance.now()
    if (now - lastTap.current < GUARD_MS) return
    lastTap.current = now
    if (!done) setIdx(idx + 1)
  }
  useEffect(() => { lastTap.current = performance.now() }, [idx])
  const line = lines[Math.min(idx, last)]
  if (!line) return <>{children}</>
  return (
    <div className="tdlg" data-done={done ? 'true' : 'false'}>
      {portrait && <div className="tdlg-portrait" aria-hidden="true">{portrait}</div>}
      {back && idx > 0 && (
        <ol className="tdlg-back" aria-label={t('ui.talkdlg.back_label')}>
          {lines.slice(0, idx).map((l, i) => <li key={i} data-who={l.who}>{l.name ? <b>{l.name}</b> : null} {l.text}</li>)}
        </ol>
      )}
      <div
        key={idx}
        className="tdlg-bubble"
        data-who={line.who}
        role="button"
        tabIndex={0}
        aria-label={done ? line.text : `${line.text}. ${t('ui.talkdlg.next')}`}
        onClick={advance}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance() } }}
      >
        {line.name && <p className="tdlg-name">{line.name}</p>}
        <p className="tdlg-text" aria-live="polite">{line.text}</p>
        <div className="tdlg-foot">
          <span className="tdlg-count">{Math.min(idx, last) + 1} / {lines.length}</span>
          {idx > 0 && <button type="button" className="tdlg-backbtn" onClick={(e) => { e.stopPropagation(); setBack(!back) }}>{back ? t('ui.talkdlg.back_close') : t('ui.talkdlg.back')}</button>}
          {!done && <span className="tdlg-next" aria-hidden="true">▼</span>}
        </div>
      </div>
      {done && children}
    </div>
  )
}
