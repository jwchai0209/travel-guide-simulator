// 복구 화면을 확인하는 도구이다. 그리면 일부러 오류를 낸다.
// 테스트 도구가 켜져 있고 주소에 crash=1 이 있을 때만 main.tsx가 쓴다.
export default function CrashProbe(): never {
  throw new Error('crash probe')
}
