import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { recordError } from '../game/errorLog'
import { t } from '../strings'

interface Props {
  children: ReactNode
  // 지금 화면 이름을 돌려준다. 오류 기록에 남긴다.
  getScreen?: () => string
}

interface State {
  failed: boolean
}

// 화면을 그리다 난 오류를 잡아 복구 화면을 보여 준다. 오류는 이 브라우저에만 기록한다.
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    recordError('render', error, this.props.getScreen?.() ?? '')
    void info
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="desk-screen error-screen" role="alert">
        <h1 className="desk-title">{t('ui.error.title')}</h1>
        <p>{t('ui.error.body')}</p>
        <div className="error-actions">
          <button type="button" className="cta-main" onClick={() => this.setState({ failed: false })}>{t('ui.error.retry')}</button>
          <button type="button" className="ghost" onClick={() => window.location.reload()}>{t('ui.error.reload')}</button>
        </div>
      </main>
    )
  }
}
