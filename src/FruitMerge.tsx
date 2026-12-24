import { useEffect, useState } from 'react'
import { MERGE_COLS, MERGE_DROPS, MERGE_TARGET, columnsOpen, dropFruit, emptyBoard, highest, landingRow, mergeScore, nextLevel } from './game/fruitMerge'
import type { Board } from './game/fruitMerge'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  rule: string
  onDone: (score: number) => void
  onSkip: () => void
}

const FRUIT = '🍊'

// 과일 한 알이다. 단계가 높을수록 크게 그린다.
function Fruit({ level }: { level: number }) {
  return (
    <span className="merge-fruit" style={{ fontSize: `${0.6 + level * 0.14}em` }} aria-label={t('minigame.merge.fruit_label', { level })}>
      {FRUIT}
      <b>{level}</b>
    </span>
  )
}

// 과일 합치기. 칸을 눌러 과일을 떨어뜨린다. 정해진 횟수 안에 목표 단계를 만든다.
export default function FruitMerge({ rule, onDone, onSkip }: Props) {
  const fx = useMiniFx()
  const [board, setBoard] = useState<Board>(emptyBoard)
  const [next, setNext] = useState(() => nextLevel())
  const [left, setLeft] = useState(MERGE_DROPS)
  // 방금 합쳐진 칸을 눌림 효과로 보이기 위한 값이다. 칸 이름에 넣어 다시 그리게 한다.
  const [pulse, setPulse] = useState(0)
  const top = highest(board)
  const success = top >= MERGE_TARGET
  const stuck = columnsOpen(board).length === 0
  const finished = success || left <= 0 || stuck || fx.expired
  useEffect(() => { if (finished) fx.end(success) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps
  const score = mergeScore(top, left)

  const drop = (col: number) => {
    if (finished) return
    const res = dropFruit(board, col, next)
    if (!res.ok) return
    setBoard(res.board)
    if (res.chain > 0) fx.roundResult(true)
    setLeft((n) => n - 1)
    setNext(nextLevel())
    setPulse((p) => p + 1)
  }

  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <p className="mini-marks" aria-label={t('minigame.merge.status_label')}>{t('minigame.merge.status', { left, top, target: MERGE_TARGET })}</p>
      <div className="merge-info">
        <span>{t('minigame.merge.next')}</span>
        <Fruit level={next} />
        <span className="merge-goal">{t('minigame.merge.goal', { target: MERGE_TARGET })}</span>
      </div>
      <div className="merge-board" role="group" aria-label={t('minigame.merge.board_label')} data-pulse={pulse}>
        {Array.from({ length: MERGE_COLS }, (_c, col) => (
          <button
            key={col}
            type="button"
            className="merge-col"
            disabled={finished || landingRow(board, col) < 0}
            aria-label={t('minigame.merge.col_label', { n: col + 1 })}
            data-track={`merge.col.${col}`}
            onClick={() => drop(col)}
          >
            {board.map((row, r) => (
              <span key={r} className={`merge-cell ${row[col] ? 'full' : ''}`}>{row[col] ? <Fruit key={`${r}-${row[col]}`} level={row[col]} /> : null}</span>
            ))}
          </button>
        ))}
      </div>
      {finished && (
        <>
          <p className="mini-result">{success ? t('minigame.merge.success', { score }) : t('minigame.merge.fail', { top, score })}</p>
          <button type="button" className="cta photo-tap" onClick={() => onDone(score)}>{t('minigame.common.apply')}</button>
        </>
      )}
      {!finished && <button type="button" className="ghost" onClick={onSkip}>{t('minigame.common.skip')}</button>}
    </div>
  )
}
