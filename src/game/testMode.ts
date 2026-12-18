// 자동 완성과 다시 배정 같은 개발 확인용 버튼은 개발 서버나 주소에 test=1이 있을 때만 보인다.
export const TEST_TOOLS = import.meta.env.DEV || new URLSearchParams(window.location.search).has('test')
