import { pinSkin } from './resources'

interface PinProps { n?: number; state?: 'default' | 'selected' | 'required' | 'done' }

// CMP-PIN-01. 지도 핀과 동선 표시가 같은 RES-UI-11 이미지를 쓴다. 번호가 있으면 동선 순서이다. 상태는 모양으로 구분한다.
export default function Pin({ n, state = 'default' }: PinProps) {
  return (
    <span className="pin" data-state={state} aria-hidden="true">
      <img src={pinSkin[state]} alt="" />
      {n !== undefined && state !== 'required' && state !== 'done' && <span className="pin-no">{n}</span>}
    </span>
  )
}
