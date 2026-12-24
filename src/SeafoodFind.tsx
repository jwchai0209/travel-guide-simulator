import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent } from 'react'
import displayUrl from '../assets/minigame-resources/seafood-find/display.png'
import { FIND_COUNT, cellOf, cellRect, FIND_HINT_AFTER, FIND_HINT_SHOW_SECS, FIND_PREVIEW_SECS, FIND_SECS, FIND_WRONG_PENALTY, findScore, hitIndex, pickTargets } from './game/seafoodFind'
import type { Seafood } from './game/seafoodFind'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

// 진열 그림에서 대상 주변을 잘라 작은 그림으로 쓴다. 그림이 정사각형이라 비율로 자른다.
const ICON = 40
function iconStyle(s: Seafood): CSSProperties {
  const size = ICON / (s.radius * 2.6)
  return { backgroundImage: `url(${displayUrl})`, backgroundSize: `${size}px ${size}px`, backgroundPosition: `${ICON / 2 - s.x * size}px ${ICON / 2 - s.y * size}px` }
}

// 찾은 칸의 사각 표시이다.
function foundStyle(s: Seafood): CSSProperties {
  const [c, r] = cellOf(s.x, s.y)
  const q = cellRect(c, r)
  return { left: `${q.x * 100}%`, top: `${q.y * 100}%`, width: `${q.w * 100}%`, height: `${q.h * 100}%` }
}

// 해산물 찾기. 대상 5종의 이름을 그림 위에 잠깐 보여 준다. 가린 뒤 기억해서 그림에서 찾는다. 순서는 상관없다.
export default function SeafoodFind({ rule, onDone, onSkip }: Props) {
  const fx = useMiniFx()
  const [targets] = useState(() => pickTargets())
  const [found, setFound] = useState<boolean[]>(() => Array.from({ length: FIND_COUNT }, () => false))
  const [phase, setPhase] = useState<'preview' | 'play'>('preview')
  const [previewLeft, setPreviewLeft] = useState(FIND_PREVIEW_SECS)
  const [left, setLeft] = useState(FIND_SECS)
  const [showNames, setShowNames] = useState(true)
  const [wrong, setWrong] = useState(false)
  const start = useRef(0)
  const penalty = useRef(0)
  const lastFindAt = useRef(0)
  const hinted = useRef(false)
  const hintTimer = useRef(0)
  const count = found.filter(Boolean).length
  const success = count >= FIND_COUNT
  const finished = success || (phase === 'play' && left <= 0) || fx.expired
  useEffect(() => { if (finished) fx.end(success) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  // 미리보기. 시간이 지나거나 화면을 누르면 시작한다.
  useEffect(() => {
    if (phase !== 'preview') return
    const at = performance.now()
    let raf = 0
    const tick = () => {
      const rest = FIND_PREVIEW_SECS - (performance.now() - at) / 1000
      if (rest <= 0) { setShowNames(false); setPhase('play'); return }
      setPreviewLeft(rest)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  useEffect(() => {
    if (phase !== 'play' || finished) return
    if (start.current === 0) start.current = performance.now()
    let raf = 0
    const tick = () => {
      const el = (performance.now() - start.current) / 1000
      const rest = Math.max(0, FIND_SECS - el - penalty.current)
      setLeft(rest)
      if (rest <= 0) return
      // 오래 못 찾으면 대상 이름을 잠깐 다시 보여 준다.
      if (!hinted.current && el - lastFindAt.current >= FIND_HINT_AFTER) {
        hinted.current = true
        setShowNames(true)
        window.clearTimeout(hintTimer.current)
        hintTimer.current = window.setTimeout(() => setShowNames(false), FIND_HINT_SHOW_SECS * 1000)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, finished])

  useEffect(() => () => window.clearTimeout(hintTimer.current), [])

  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    if (phase === 'preview') { setShowNames(false); setPhase('play'); return }
    if (finished) return
    const r = e.currentTarget.getBoundingClientRect()
    const i = hitIndex(targets, found, e.clientX - r.left, e.clientY - r.top, r.width, r.height)
    if (i >= 0) {
      lastFindAt.current = (performance.now() - start.current) / 1000
      hinted.current = false
      setShowNames(false)
      setFound((f) => f.map((v, k) => v || k === i))
    } else {
      penalty.current += FIND_WRONG_PENALTY
      setWrong(true)
      window.setTimeout(() => setWrong(false), 250)
    }
  }

  const score = findScore(count, FIND_COUNT, left)
  const secsShown = phase === 'preview' ? previewLeft : left

  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-label={t('minigame.find.progress_label')}>{t('minigame.find.progress', { found: count, total: FIND_COUNT })}</p>
      {!finished && <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(secsShown / (phase === 'preview' ? FIND_PREVIEW_SECS : FIND_SECS)) * 100}%` }} /></div>}
      {!finished && (
        <p className="mini-target find-status" aria-live="polite">
          {phase === 'preview' ? t('minigame.find.preview', { secs: Math.ceil(previewLeft) }) : t('minigame.find.playing', { secs: Math.ceil(left) })}
        </p>
      )}
      <div data-track="find.board" className={`find-board ${wrong ? 'wrong' : ''}`} onClick={onTap}>
        <img src={displayUrl} alt={t('minigame.find.board_label')} draggable={false} />
        {!finished && showNames && (
          <ul className="find-names" aria-label={t('minigame.find.names_label')}>
            {targets.map((s, i) => <li key={s.name} className={found[i] ? 'done' : ''}><span className="find-icon" style={iconStyle(s)} aria-hidden="true" />{s.name}</li>)}
          </ul>
        )}
        {found.map((f, i) => f && <span key={targets[i].name} className="find-found" style={foundStyle(targets[i])} />)}
      </div>
      {finished && (
        <>
          <p className="mini-result">{success ? t('minigame.find.success', { score }) : t('minigame.find.fail', { found: count, score })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
