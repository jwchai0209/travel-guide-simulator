import { useMemo } from 'react'
import { Choice, Dialog } from './ui/Dialog'
import { t } from './strings'
import type { Guest, Place } from './data/types'
import type { Itinerary } from './game/itinerary'
import { sortedPlacements } from './game/itinerary'
import { choiceLabel, choiceOf, choicesFor, compileDialogue, cuesOf, gradeChoice, gradeCounts, sceneOf, trustOf } from './game/planDialogue'
import type { DialogueGrade, DialoguePick } from './game/planDialogue'

interface Props {
  guest: Guest
  // 항공권과 숙소가 정해진 일정이다. 날짜별 장소는 이 화면의 선택으로 다시 만들어진다.
  itinerary: Itinerary
  places: Place[]
  seed: number
  picks: DialoguePick[]
  onPicks: (picks: DialoguePick[], itinerary: Itinerary) => void
  onDone: () => void
}

const shortName = (name: string) => name.replace(/^미항 /, '')
const GRADE_MARK: Record<DialogueGrade, string> = { right: '⭕', ok: '🔺', wrong: '✖️' }

// 날짜마다 손님의 단서를 듣고 제안을 고르면 그날 일정이 만들어지는 추리 대화이다. 모든 날짜를 대화로 한다.
export default function PlanDialogue({ guest, itinerary, places, seed, picks, onPicks, onDone }: Props) {
  const days = itinerary.days.length
  const nameOf = (id: string) => shortName(places.find((p) => p.id === id)?.name ?? id)
  const compiled = useMemo(() => compileDialogue(itinerary, picks, guest, places), [itinerary, picks, guest, places])
  const apply = (next: DialoguePick[]) => onPicks(next, compileDialogue(itinerary, next, guest, places))

  // 제안을 고른다. 그날 가장 이른 장소를 하이라이트로 먼저 정해 둔다. 바꾸려면 아래 별 단추를 누른다.
  const choose = (day: number, choiceId: string) => {
    const trial = compileDialogue(itinerary, [...picks, { day, choice: choiceId }], guest, places)
    const first = sortedPlacements(trial.days[day])[0]
    apply([...picks, { day, choice: choiceId, highlight: first?.placeId }])
  }
  const setHighlight = (day: number, id: string) => apply(picks.map((p) => (p.day === day ? { ...p, highlight: p.highlight === id ? undefined : id } : p)))
  const redo = (day: number) => apply(picks.filter((p) => p.day < day))

  const current = picks.length < days ? picks.length : -1
  const trust = trustOf(guest, picks, days)
  const counts = gradeCounts(guest, picks, days)

  const cueBlock = (day: number) => {
    const scene = sceneOf(day, days)
    return cuesOf(guest, scene, day, seed).map((key) => <Dialog key={key} speaker="guest" name={guest.name}>{t(key)}</Dialog>)
  }

  return (
    <div className="plan-dialogue">
      <h2 className="sub">{t('dialogue.plan.title')}</h2>
      {picks.map((p) => {
        const scene = sceneOf(p.day, days)
        const choice = choiceOf(guest, scene, p.day, p.choice)
        if (!choice) return null
        const grade = gradeChoice(guest, scene, choice)
        const placed = sortedPlacements(compiled.days[p.day])
        return (
          <section key={p.day} className="pd-day" aria-label={t('dialogue.plan.day_label', { day: p.day + 1 })}>
            <h3 className="pd-day-title">{t('dialogue.plan.day_label', { day: p.day + 1 })}</h3>
            {cueBlock(p.day)}
            <Dialog speaker="system" name={t('dialogue.plan.guide_name')}>{choiceLabel(scene, choice)}</Dialog>
            <Dialog speaker="guest" name={guest.name}>
              <span className={`pd-grade ${grade}`}>{GRADE_MARK[grade]} {t(`dialogue.plan.grade.${grade}`)}</span> {t(`dialogue.plan.react.${grade}`, { name: guest.name })}
            </Dialog>
            <div className="highlight-pick" role="group" aria-label={t('ui.planner.highlight_label')}>
              <p className="field-note">{placed.length > 0 ? t('dialogue.plan.highlight_prompt') : t('dialogue.plan.none_placed')}</p>
              {placed.map((pl) => (
                <button key={pl.placeId} type="button" className={`ghost small ${p.highlight === pl.placeId ? 'on' : ''}`} aria-pressed={p.highlight === pl.placeId} data-track={`highlight.${pl.placeId}`} onClick={() => setHighlight(p.day, pl.placeId)}>⭐ {nameOf(pl.placeId)}</button>
              ))}
            </div>
            <button type="button" className="ghost small pd-redo" data-track={`plandialogue.redo.${p.day}`} onClick={() => redo(p.day)}>{t('dialogue.plan.redo')}</button>
          </section>
        )
      })}
      {current >= 0 && (() => {
        const scene = sceneOf(current, days)
        return (
          <section className="pd-day current" aria-label={t('dialogue.plan.day_label', { day: current + 1 })}>
            <h3 className="pd-day-title">{t('dialogue.plan.day_label', { day: current + 1 })}</h3>
            <Dialog speaker="system">{t(`dialogue.plan.intro_${scene.role}`, { name: guest.name, day: current + 1 })}</Dialog>
            {cueBlock(current)}
            <p className="field-note">{t('dialogue.plan.pick_prompt')}</p>
            <div className="pd-choices" role="group" aria-label={t('dialogue.plan.pick_prompt')}>
              {choicesFor(guest, scene, current).map((c) => (
                <Choice key={c.id} track={`plandialogue.${c.id}`} onClick={() => choose(current, c.id)}>{choiceLabel(scene, c)}</Choice>
              ))}
            </div>
          </section>
        )
      })()}
      {current < 0 && (
        <section className="pd-trust panel cream" aria-label={t('dialogue.plan.trust_title')}>
          <h3 className="pd-day-title">{t('dialogue.plan.trust_title')}</h3>
          <p>{t('dialogue.plan.trust_value', { trust, right: counts.right, ok: counts.ok, wrong: counts.wrong })}</p>
          <p className="field-note">{t('dialogue.plan.trust_use')}</p>
          <button type="button" className="cta-main" data-boundary="true" onClick={onDone}>{t('dialogue.plan.finish')}</button>
        </section>
      )}
    </div>
  )
}
