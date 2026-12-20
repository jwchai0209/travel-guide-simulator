import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import TestPage from './TestPage.tsx'
import { installClickRecorder } from './game/playLog'

// 주소에 page=test가 있으면 테스트 전용 페이지를 연다.
const isTestPage = new URLSearchParams(window.location.search).get('page') === 'test'

installClickRecorder()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isTestPage ? <TestPage /> : <App />}
  </StrictMode>,
)
