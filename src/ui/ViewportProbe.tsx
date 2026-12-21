import { useEffect, useState } from 'react'
import { scrollGuardResets } from '../game/scrollGuard'

// 화면 크기와 스크롤 상태를 보여 주는 진단 표시이다. 테스트 도구가 켜져 있고 주소에 viewport=1 이 있을 때만 나온다.
// 폴더블 기기에서 상단이 잘리는 문제의 원인을 찾을 때 이 화면을 캡처해서 보낸다.
interface Snapshot { [key: string]: string | number }

const num = (n: number | undefined | null) => (n === undefined || n === null ? '-' : Math.round(n * 100) / 100)

function unitHeight(unit: string): number {
  const el = document.createElement('div')
  el.style.cssText = `position:fixed;left:0;top:0;width:1px;height:100${unit};visibility:hidden;pointer-events:none`
  document.body.appendChild(el)
  const h = el.offsetHeight
  el.remove()
  return h
}

function frameInfo(selector: string): string {
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) return '-'
  const r = el.getBoundingClientRect()
  return `top ${num(r.top)} h ${num(r.height)} 스크롤 ${num(el.scrollTop)} 내용 ${num(el.scrollHeight)}/${num(el.clientHeight)}`
}

function take(): Snapshot {
  const vv = window.visualViewport
  return {
    '창 안쪽 가로x세로': `${window.innerWidth}x${window.innerHeight}`,
    '창 바깥 가로x세로': `${window.outerWidth}x${window.outerHeight}`,
    '화면 가로x세로': `${screen.width}x${screen.height}`,
    '화면 방향': screen.orientation?.type ?? '-',
    '화소 비율': num(window.devicePixelRatio),
    'visualViewport': vv ? `${num(vv.width)}x${num(vv.height)} 위 ${num(vv.offsetTop)} 왼 ${num(vv.offsetLeft)} 배율 ${num(vv.scale)}` : '-',
    '문서 스크롤 y': num(window.scrollY),
    '문서 요소 스크롤': num(document.documentElement.scrollTop),
    '본문 스크롤': num(document.body.scrollTop),
    '100dvh/svh/lvh': `${unitHeight('dvh')}/${unitHeight('svh')}/${unitHeight('lvh')}`,
    '.game-shell': frameInfo('.game-shell'),
    '.stage': frameInfo('.stage'),
    '.desk-screen': frameInfo('.desk-screen'),
    '.desk-scroll': frameInfo('.desk-scroll'),
    '방어 장치가 되돌린 횟수': scrollGuardResets(),
  }
}

export default function ViewportProbe() {
  const [snap, setSnap] = useState<Snapshot>(() => take())
  useEffect(() => {
    const update = () => setSnap(take())
    const id = window.setInterval(update, 500)
    const events: [EventTarget, string][] = [[window, 'resize'], [document, 'scroll'], [window, 'orientationchange']]
    if (window.visualViewport) events.push([window.visualViewport, 'resize'], [window.visualViewport, 'scroll'])
    for (const [target, name] of events) target.addEventListener(name, update, true)
    return () => {
      window.clearInterval(id)
      for (const [target, name] of events) target.removeEventListener(name, update, true)
    }
  }, [])
  return (
    <pre className="viewport-probe" aria-hidden="true">
      {Object.entries(snap).map(([k, v]) => `${k}: ${v}`).join('\n')}
    </pre>
  )
}
