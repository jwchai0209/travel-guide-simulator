import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import displayUrl from '../assets/minigame-resources/seafood-find/display.png'
import { PUZZLE_COLS, PUZZLE_PIECES, PUZZLE_ROWS, PUZZLE_SECS, correctCount, isSolved, puzzleScore, shufflePerm, swapPieces } from './game/jigsaw'
import { SEAFOOD, cellOf, cellRect } from './game/seafoodFind'
import { useMiniFx } from './miniFxContext'
import { balance } from './data/balance'
import { t } from './strings'

interface Props {
  rule: string
}

// 그림 원본은 해산물 진열 그림의 한 칸이다. 칸 안 그림을 열두 조각으로 자른다.
const IMG_PX = 1254
const rectOf = (i: number) => {
  const s = SEAFOOD[i]
  const [c, r] = cellOf(s.x, s.y)
  return cellRect(c, r)
}

// 완성 사진의 흐림 비율이다(코덱스 .report/plan-play-fx-2026-12-30.md). 처음 4초는 선명하고 16초 동안 흐려진 뒤 윤곽만 남는다.
// 0은 선명이고 1은 가장 흐림이다. 흐림 반경은 사진 폭의 refBlurMax 배이다.
const refBlur = (left: number): number => {
  const { refSharpSecs, refBlurSecs } = balance.puzzle
  const elapsed = PUZZLE_SECS - left
  return Math.max(0, Math.min(1, (elapsed - refSharpSecs) / refBlurSecs))
}

// 교환 애니메이션의 출발 자리이다. 상대 칸에서 내 칸까지의 거리를 조각 크기 단위로 준다.
function swapOffset(swap: { a: number; b: number } | null, at: number): CSSProperties {
  if (!swap || (swap.a !== at && swap.b !== at)) return {}
  const from = swap.a === at ? swap.b : swap.a
  const dx = (from % PUZZLE_COLS) - (at % PUZZLE_COLS)
  const dy = Math.floor(from / PUZZLE_COLS) - Math.floor(at / PUZZLE_COLS)
  return { '--fx': `${dx * 100}%`, '--fy': `${dy * 100}%` } as CSSProperties
}

// 조각 하나의 배경 위치이다. 컨테이너 폭(cqw) 기준으로 계산해 어떤 크기에서도 같은 그림이 잘린다.
function pieceStyle(q: ReturnType<typeof rectOf>, piece: number): CSSProperties {
  const col = piece % PUZZLE_COLS
  const row = Math.floor(piece / PUZZLE_COLS)
  const aspect = (q.w * IMG_PX) / (q.h * IMG_PX)
  const W = 100 / q.w
  const H = 100 / aspect / q.h
  return {
    backgroundImage: `url(${displayUrl})`,
    backgroundSize: `${W}cqw ${H}cqw`,
    backgroundPosition: `${(-(q.x + (col * q.w) / PUZZLE_COLS) * W).toFixed(3)}cqw ${(-(q.y + (row * q.h) / PUZZLE_ROWS) * H).toFixed(3)}cqw`,
  }
}

// 조각 퍼즐. 흩어진 열두 조각을 두 번 눌러 자리를 바꿔 그림을 맞춘다. 위의 작은 그림이 완성 모습이고 4초 뒤부터 흐려져 윤곽만 남는다.
export default function JigsawPuzzle({ rule }: Props) {
  const fx = useMiniFx()
  const nowOf = fx.now
  const [species] = useState(() => Math.floor(Math.random() * SEAFOOD.length))
  const q = useMemo(() => rectOf(species), [species])
  const aspect = q.w / q.h
  const [perm, setPerm] = useState(() => shufflePerm())
  const [picked, setPicked] = useState<number | null>(null)
  // 마지막 교환이다. 두 조각이 서로의 자리에서 출발해 엇갈리며 제자리로 온다(교환 A). 새로 맞은 칸은 모서리가 닫히듯 반짝인다.
  const [swap, setSwap] = useState<{ a: number; b: number; key: number; landed: number[] } | null>(null)
  const [left, setLeft] = useState(PUZZLE_SECS)
  const start = useRef(-1)
  const solved = isSolved(perm)
  const finished = solved || left <= 0 || fx.expired
  const correct = correctCount(perm)
  const score = puzzleScore(correct, PUZZLE_PIECES, left)

  useEffect(() => {
    if (finished) return
    if (start.current < 0) start.current = nowOf()
    let raf = 0
    const tick = () => {
      const rest = Math.max(0, PUZZLE_SECS - (nowOf() - start.current) / 1000)
      setLeft(rest)
      if (rest > 0) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [finished, nowOf])

  useEffect(() => { if (finished) fx.end(solved, { text: solved ? t('minigame.puzzle.success', { score }) : t('minigame.puzzle.fail', { correct, score }), score: score }) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (at: number) => {
    if (finished) return
    if (picked === null) return setPicked(at)
    if (picked === at) return setPicked(null)
    const next = swapPieces(perm, picked, at)
    setSwap({ a: picked, b: at, key: Date.now(), landed: [picked, at].filter((c) => next[c] === c && perm[c] !== c) })
    const gain = correctCount(next) - correctCount(perm)
    setPerm(next)
    setPicked(null)
    if (gain > 0) fx.roundResult(true)
  }

  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-label={t('minigame.puzzle.progress_label')}>{t('minigame.puzzle.progress', { correct, total: PUZZLE_PIECES })}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / PUZZLE_SECS) * 100}%` }} /></div>
      <div className="puzzle-ref" style={{ aspectRatio: `${aspect * (IMG_PX / IMG_PX)}` }} aria-label={t('minigame.puzzle.target_label')}>
        <div className="puzzle-ref-img" style={{ ...pieceStyleFull(q), filter: finished ? 'none' : `blur(${(refBlur(left) * balance.puzzle.refBlurMax * 100).toFixed(2)}cqw)` }} />
      </div>
      <div className="puzzle-board" role="group" aria-label={t('minigame.puzzle.board_label')} style={{ aspectRatio: `${aspect}`, gridTemplateColumns: `repeat(${PUZZLE_COLS}, 1fr)`, gridTemplateRows: `repeat(${PUZZLE_ROWS}, 1fr)` }}>
        {perm.map((piece, at) => (
          <button
            key={at}
            type="button"
            className={`puzzle-piece ${picked === at ? 'picked' : ''} ${piece === at ? 'right' : ''} ${swap && (swap.a === at || swap.b === at) ? (swap.a === at ? 'swap-a' : 'swap-b') : ''} ${swap?.landed.includes(at) ? 'land' : ''}`}
            style={{ ...pieceStyle(q, piece), ...swapOffset(swap, at) }}
            onAnimationEnd={() => setSwap((cur) => (cur && (cur.a === at || cur.b === at) ? null : cur))}
            disabled={finished}
            aria-label={t('minigame.puzzle.piece_label', { n: at + 1 })}
            aria-pressed={picked === at}
            data-track={`puzzle.${at}`}
            onClick={() => tap(at)}
          />
        ))}
      </div>
    </div>
  )
}

// 완성 모습 작은 그림의 배경이다. 칸 전체를 상자에 맞춘다.
function pieceStyleFull(q: ReturnType<typeof rectOf>): CSSProperties {
  return {
    backgroundImage: `url(${displayUrl})`,
    backgroundSize: `${100 / q.w}% ${100 / q.h}%`,
    backgroundPosition: `${(q.x / (1 - q.w)) * 100}% ${(q.y / (1 - q.h)) * 100}%`,
  }
}
