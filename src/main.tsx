import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import TestPage from './TestPage.tsx'
import ScenePage from './ScenePage.tsx'
import CrashProbe from './ui/CrashProbe.tsx'
import ErrorBoundary from './ui/ErrorBoundary.tsx'
import { installErrorLog } from './game/errorLog'
import { installScrollGuard } from './game/scrollGuard'
import { installZoomGuard } from './game/zoomGuard'
import ViewportProbe from './ui/ViewportProbe.tsx'
import { TEST_TOOLS } from './game/testMode'
import { currentScreenName, installClickRecorder } from './game/playLog'

// 주소에 page=test가 있으면 테스트 전용 페이지를 연다. page=scene이면 협동 장면 시제품 페이지를 연다.
const params = new URLSearchParams(window.location.search)
const page = params.get('page')

// 테스트 도구가 켜져 있고 crash=1 일 때만 일부러 오류를 내서 복구 화면을 확인한다.
const crash = TEST_TOOLS && params.get('crash') === '1'
// 테스트 도구가 켜져 있고 viewport=1 일 때 화면 크기와 스크롤 상태를 겹쳐 보여 준다.
const probe = TEST_TOOLS && params.get('viewport') === '1'

installClickRecorder()
installErrorLog(currentScreenName)
installScrollGuard()
installZoomGuard()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary getScreen={currentScreenName}>
      {crash ? <CrashProbe /> : page === 'test' ? <TestPage /> : page === 'scene' ? <ScenePage /> : <App />}
    </ErrorBoundary>
    {probe && <ViewportProbe />}
  </StrictMode>,
)
