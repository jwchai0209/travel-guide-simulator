import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
const sha = (process.env.GITHUB_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? 'local').slice(0, 7)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(`${pkg.version}+${sha}`) },
  // 출력은 기본 방식만 쓴다. 요약 파일을 못 쓰는 환경에서도 테스트가 돈다.
  test: { reporters: ['default'] },
})
