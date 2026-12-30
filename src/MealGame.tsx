import { useEffect, useMemo, useState } from 'react'
import { MEAL_ROUNDS, makeMealRounds, mealPoints } from './game/mealGame'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

// 오늘의 정식 미니게임 화면이다. 위에 손님 조건이 늘 보이고 아래 세 후보 중 하나를 누른다. 누르면 다음 문제로 간다.
const KIND_KEY: Record<string, string> = {
  grill: 'minigame.meal.kind_grill',
  raw: 'minigame.meal.kind_raw',
  soup: 'minigame.meal.kind_soup',
  noodle: 'minigame.meal.kind_noodle',
}

export default function MealGame({ rule, seed }: { rule: string; seed: number }) {
  const fx = useMiniFx()
  const rounds = useMemo(() => makeMealRounds(seed), [seed])
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const over = i >= rounds.length || fx.expired
  useEffect(() => { if (!over) fx.round(i + 1, rounds.length) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!over) return
    fx.end(score >= 60, { text: t('minigame.meal.result', { score }), score })
  }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const round = rounds[Math.min(i, rounds.length - 1)]
  const pick = (id: string) => {
    if (over) return
    const p = mealPoints(round, id)
    fx.roundResult(p === 20)
    setScore((s) => s + p)
    setI(i + 1)
  }
  if (!round) return null
  return (
    <div className="mini-game meal-game">
      <p className="mini-rule">{rule}</p>
      <div className="meal-order" aria-live="polite">
        <span className="meal-q">{t('minigame.meal.round', { n: Math.min(i + 1, MEAL_ROUNDS), total: rounds.length })}</span>
        <strong>{t('minigame.meal.order', { kind: t(KIND_KEY[round.kind] ?? round.kind), cap: round.cap.toLocaleString('ko-KR') })}</strong>
      </div>
      <div className="meal-options" role="group" aria-label={t('minigame.meal.options_label')}>
        {round.options.map((d) => (
          <button key={`${i}-${d.id}`} type="button" className="meal-card" disabled={over} data-track={`meal.${d.id}`} onClick={() => pick(d.id)}>
            <span className="meal-icon" aria-hidden="true">{d.icon}</span>
            <span className="meal-name">{d.name}</span>
            <span className="meal-meta">{t('minigame.meal.meta', { kind: t(KIND_KEY[d.kind] ?? d.kind), price: d.price.toLocaleString('ko-KR') })}</span>
          </button>
        ))}
      </div>
      <p className="mini-marks">{t('minigame.meal.score', { score })}</p>
    </div>
  )
}
