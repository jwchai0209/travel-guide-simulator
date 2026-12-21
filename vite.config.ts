import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // 출력은 기본 방식만 쓴다. 요약 파일을 못 쓰는 환경에서도 테스트가 돈다.
  test: { reporters: ['default'] },
})
