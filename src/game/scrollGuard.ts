// 화면 바깥 틀이 밀려 올라가 상단이 잘리고 되돌아오지 않는 문제를 막는 방어 장치이다.
// 이 게임의 바깥 틀은 스크롤하지 않는다. 안쪽의 스크롤 상자(desk-scroll 등)만 스크롤한다.
// overflow 가 hidden 인 틀도 포커스나 시스템 동작으로 scrollTop 이 바뀔 수 있고, 사용자는 되돌릴 수 없다.
// 바깥 틀의 scrollTop 이 0 이 아니게 되면 0 으로 되돌린다.
const FRAME_SELECTOR = '.game-shell, .stage, .desk-screen, .mini-stage'

export function isFrame(target: EventTarget | null): target is HTMLElement {
  return target instanceof HTMLElement && (target === document.documentElement || target === document.body || target.matches(FRAME_SELECTOR))
}

// 바깥 틀의 위치를 처음으로 되돌린다. 되돌린 틀의 수를 돌려준다.
export function resetFrames(root: ParentNode = document): number {
  let count = 0
  const frames: HTMLElement[] = [document.documentElement, document.body, ...root.querySelectorAll<HTMLElement>(FRAME_SELECTOR)]
  for (const el of frames) {
    if (el.scrollTop !== 0 || el.scrollLeft !== 0) {
      el.scrollTop = 0
      el.scrollLeft = 0
      count += 1
    }
  }
  if (window.scrollY !== 0 || window.scrollX !== 0) {
    window.scrollTo(0, 0)
    count += 1
  }
  return count
}

let resets = 0
export const scrollGuardResets = () => resets

export function installScrollGuard() {
  // 스크롤 이벤트는 위로 올라오지 않으므로 캡처 단계에서 듣는다.
  document.addEventListener('scroll', (ev) => {
    if (ev.target === document || isFrame(ev.target)) resets += resetFrames()
  }, { capture: true, passive: true })
  // 화면 크기나 방향이 바뀔 때도 되돌린다. 폴더블 기기는 접고 펼 때 크기가 바뀐다.
  window.addEventListener('resize', () => { resets += resetFrames() })
  window.addEventListener('orientationchange', () => { resets += resetFrames() })
  window.visualViewport?.addEventListener('resize', () => { resets += resetFrames() })
}
