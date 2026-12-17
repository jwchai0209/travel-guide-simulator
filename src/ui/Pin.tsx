interface PinProps { n?: number; state?: 'default' | 'selected' | 'required' | 'done' }

// CMP-PIN-01. 지도 핀과 동선 표시가 같은 모양을 쓴다. 번호가 있으면 동선 순서이다.
export default function Pin({ n, state = 'default' }: PinProps) {
  const mark = state === 'done' ? '✔' : state === 'required' ? '★' : n ?? ''
  return <span className="pin" data-state={state} aria-hidden="true"><span className="pin-head">{mark}</span></span>
}
