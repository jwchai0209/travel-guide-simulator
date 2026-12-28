import { useState } from 'react'
import { listErrors, clearErrors } from './game/errorLog'
import { buildExport, clicksByScreen, exportFileName, screenSeconds } from './game/logExport'
import { clearSessions, listSessions } from './game/playLog'
import { verifyRun } from './game/runRecord'
import { t } from './strings'

// 테스트 페이지의 기록 보기이다. 이 브라우저에 쌓인 플레이 기록과 오류 기록을 보고 복사하거나 내려받거나 지운다. 서버로 보내지 않는다.
export default function LogViewer() {
  const [rev, setRev] = useState(0)
  const [note, setNote] = useState('')
  // rev 가 바뀔 때마다 다시 읽는다.
  const sessions = rev >= 0 ? [...listSessions()].reverse() : []
  const errors = rev >= 0 ? [...listErrors()].reverse() : []

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(buildExport(), null, 1))
      setNote(t('ui.test.log_copied'))
    } catch {
      setNote(t('ui.test.log_copy_failed'))
    }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(buildExport(), null, 1)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = exportFileName()
    a.click()
    URL.revokeObjectURL(url)
    setNote(t('ui.test.log_downloaded'))
  }
  const clear = () => {
    if (!window.confirm(t('ui.test.log_clear_confirm'))) return
    clearSessions()
    clearErrors()
    setRev(rev + 1)
    setNote(t('ui.test.log_cleared'))
  }
  const none = t('ui.test.log_none')

  return (
    <section className="log-viewer">
      <h2>{t('ui.test.log_heading')}</h2>
      <p className="desk-help">{t('ui.test.log_help')}</p>
      <div className="dev-row">
        <button type="button" onClick={copy}>{t('ui.test.log_copy')}</button>
        <button type="button" className="ghost" onClick={download}>{t('ui.test.log_download')}</button>
        <button type="button" className="ghost" onClick={clear}>{t('ui.test.log_clear')}</button>
      </div>
      {note && <p role="status">{note}</p>}
      <p>{t('ui.test.log_counts', { sessions: sessions.length, errors: errors.length })}</p>

      {sessions.length === 0 ? <p>{t('ui.test.log_empty')}</p> : sessions.map((s) => (
        <details key={s.id} className="log-session">
          <summary>{t('ui.test.log_line', {
            mode: s.mode === 'normal' ? t('ui.test.log_mode_normal') : t('ui.test.log_mode_test'),
            status: s.status === 'complete' ? t('ui.test.log_complete') : t('ui.test.log_incomplete'),
            clicks: s.clicks.length,
            secs: s.durationMs === null ? none : Math.round(s.durationMs / 1000),
            guest: s.result?.guestId ?? s.guest?.id ?? none,
            grade: s.result?.grade ?? none,
          })}</summary>
          <ul>
            <li>{t('ui.test.log_started', { at: new Date(s.startedAt).toLocaleString() })}</li>
            {s.env && <li>{t('ui.test.log_env', { app: s.env.app, w: s.env.width, h: s.env.height, dpr: s.env.dpr, touch: s.env.touch ? t('ui.test.log_yes') : t('ui.test.log_no') })}</li>}
            {s.guest && <li>{t('ui.test.log_guest', { id: s.guest.id, round: s.guest.round, budget: s.guest.budgetLevel, stamina: s.guest.stamina })}</li>}
            {s.cityId && <li>{t('ui.test.log_city', { id: s.cityId })}</li>}
            {s.plan && <li>{t('ui.test.log_plan', { nights: s.plan.nights, count: s.plan.placeCount, perDay: s.plan.perDay.join(', ') })}</li>}
            <li>{t('ui.test.log_screens', { list: screenSeconds(s).map((x) => `${x.screen} ${x.seconds}초`).join(', ') || none })}</li>
            <li>{t('ui.test.log_clicks_by', { list: clicksByScreen(s).map((x) => `${x.screen} ${x.clicks}`).join(', ') || none })}</li>
            <li>{t('ui.test.log_picks', { list: s.eventPicks.map((p) => `${p.day + 1}일 ${p.eventId}:${p.choiceId}`).join(', ') || none })}</li>
            <li>{t('ui.test.log_minis', { list: s.minigames.map((m) => `${m.placeId}${m.engine ? ` ${m.engine}` : ''} ${m.score ?? none}`).join(', ') || none })}</li>
            {s.run && <li>{t('ui.test.log_run', { seed: s.run.seed, picks: s.run.picks.length, minis: s.run.minis.length, verdict: verifyRun(s.run).ok ? t('ui.test.log_run_ok') : t('ui.test.log_run_no') })}</li>}
            {s.result?.score !== undefined && <li>{t('ui.test.log_result', { score: s.result.score, grade: s.result.grade ?? '', fee: s.result.fee ?? 0 })}</li>}
          </ul>
        </details>
      ))}

      <h3>{t('ui.test.log_errors_heading')}</h3>
      {errors.length === 0 ? <p>{t('ui.test.log_errors_empty')}</p> : errors.map((e) => (
        <details key={`${e.at}${e.message}`} className="log-error">
          <summary>{t('ui.test.log_error_line', { at: new Date(e.at).toLocaleString(), source: e.source, screen: e.screen || none, message: e.message.slice(0, 60) })}</summary>
          <pre>{e.message}{'\n'}{e.stack}{e.sessionId ? `\n${t('ui.test.log_error_session', { id: e.sessionId.slice(0, 8) })}` : ''}</pre>
        </details>
      ))}
    </section>
  )
}
