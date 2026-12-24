// 브라우저 자체 확대를 막는다. 지도와 미니게임은 앱 안에서 확대와 이동을 직접 처리한다.
// 두 손가락 조작(사파리 제스처, 터치 두 점)과 휠 확대(컨트롤 키와 휠, 트랙패드 핀치)를 막는다.
// 키보드 확대(컨트롤 더하기)는 접근성을 위해 막지 않는다.
export function installZoomGuard(doc: Document = document) {
  const stop = (e: Event) => e.preventDefault()
  // 사파리의 핀치 제스처이다.
  for (const name of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(name, stop, { passive: false } as AddEventListenerOptions)
  // 터치 점이 둘 이상이면 브라우저 확대를 막는다. 지도는 포인터 이벤트로 직접 확대한다.
  doc.addEventListener('touchmove', (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault() }, { passive: false })
  // 트랙패드 핀치와 컨트롤 휠은 컨트롤 키가 눌린 휠 이벤트로 온다.
  doc.addEventListener('wheel', (e: WheelEvent) => { if (e.ctrlKey) e.preventDefault() }, { passive: false })
}
