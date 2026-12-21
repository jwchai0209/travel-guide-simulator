import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import TestPage from './TestPage.tsx'
import ScenePage from './ScenePage.tsx'
import { installClickRecorder } from './game/playLog'

// 주소에 page=test가 있으면 테스트 전용 페이지를 연다. page=scene이면 협동 장면 시제품 페이지를 연다.
const page = new URLSearchParams(window.location.search).get('page')

installClickRecorder()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {page === 'test' ? <TestPage /> : page === 'scene' ? <ScenePage /> : <App />}
  </StrictMode>,
)
