import { useMemo, useState } from 'react'
import { Choice, Dialog } from './ui/Dialog'
import { t } from './strings'
import type { Guest, Place } from './data/types'
import type { Itinerary } from './game/itinerary'
import { sortedPlacements } from './game/itinerary'
import { HIDDEN_ASK_DAY, HIDDEN_PICK_DAY, pickDayOf, withSegPick, choiceLabel, choiceOf, choicesFor, compileDialogue, cuesOf, hiddenAskable, hiddenPickId, hiddenPickOf, sceneOf, trustOf, yesterdayOf } from './game/planDialogue'
import { hiddenClue } from './game/talk'
import { SEGMENTS, segmentOptions, segmentsOf } from './game/daySegments'
import { formatMinute, isInBestHours } from './game/itinerary'
import { zoneName } from './data/zones'
import { tagLabel } from './data/tags'
import { dialogueArt, portraitArt } from './data/dialogueArt'
import TalkDialog from './ui/TalkDialog'
import type { TalkLine } from './ui/TalkDialog'
import type { DialoguePick } from './game/planDialogue'

interface Props {
  guest: Guest
  // 항공권과 숙소가 정해진 일정이다. 날짜별 장소는 이 화면의 선택으로 다시 만들어진다.
  itinerary: Itinerary
  places: Place[]
  seed: number
  picks: DialoguePick[]
  // 대화에서 물어본 화제이다. 히든 장소 질문을 낼지 정한다.
  asked?: string[]
  // 지금 보는 날이다(0부터). 아직 답하지 않은 날은 첫 미답 날까지만 열린다.
  day: number
  onDay: (day: number) => void
  onPicks: (picks: DialoguePick[], itinerary: Itinerary) => void
  onDone: () => void
}

// 구간 이름 문구 키이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const SEG_KEY: Record<string, string> = { morning: 'dialogue.plan.seg_morning', lunch: 'dialogue.plan.seg_lunch', afternoon: 'dialogue.plan.seg_afternoon', evening: 'dialogue.plan.seg_evening' }
const shortName = (name: string) => name.replace(/^미항 /, '')

// 날짜마다 손님의 단서를 듣고 제안을 고르면 그날 일정이 만들어지는 추리 대화이다. 모든 날짜를 대화로 한다.
// 날마다 한 화면이다. 고르면 그날 장소가 나오고 정답이었는지는 알려 주지 않는다. 손님의 반응으로만 짐작한다.
export default function PlanDialogue({ guest, itinerary, places, seed, picks, asked = [], day, onDay, onPicks, onDone }: Props) {
  const days = itinerary.days.length
  const dayPicks = picks.filter((p) => p.day >= 0)
  const open = Math.min(dayPicks.length, days - 1)
  const view = Math.min(Math.max(0, day), open)
  const pick = dayPicks.find((p) => p.day === view)
  const nameOf = (id: string) => shortName(places.find((p) => p.id === id)?.name ?? id)
  const iconOf = (id: string) => places.find((p) => p.id === id)?.icon ?? ''
  const tagsOf = (id: string) => places.find((p) => p.id === id)?.tags ?? []
  const compiled = useMemo(() => compileDialogue(itinerary, picks, guest, places), [itinerary, picks, guest, places])
  // 놓인 장소가 추천 시간 밖인지 본다. 구간 칸에 ⏰ 를 붙인다.
  const offHours = (id: string) => { const pl = compiled.days[view]?.placements.find((x) => x.placeId === id); return !!pl && !isInBestHours(pl, places) }
  // 고르는 장면은 어제 확정된 일정으로 정한다. 이미 고른 날은 선택 값의 형식으로 되살린다.
  const scene = useMemo(() => sceneOf(view, days, guest, yesterdayOf(compiled, view - 1, places)), [view, days, guest, compiled, places])
  const apply = (next: DialoguePick[]) => onPicks(next, compileDialogue(itinerary, next, guest, places))

  // 제안을 고른다. 그날 가장 이른 장소를 하이라이트로 먼저 정해 둔다. 바꾸려면 아래 장소를 누른다.
  const choose = (choiceId: string) => {
    const trial = compileDialogue(itinerary, [...picks, { day: view, choice: choiceId }], guest, places)
    const first = sortedPlacements(trial.days[view])[0]
    apply([...picks, { day: view, choice: choiceId, highlight: first?.placeId }])
  }
  const setHighlight = (id: string) => apply(picks.map((p) => (p.day === view ? { ...p, highlight: p.highlight === id ? undefined : id } : p)))
  // 이날 다시 고르면 이후 날의 선택은 지워진다. 퀴즈로 얻은 신뢰(날이 음수)는 남는다.
  const redo = () => apply(picks.filter((p) => p.day === -1 || pickDayOf(p) < view))
  // 히든 장소 질문이다. 둘째 날 제안을 고른 뒤에 한 번 나온다.
  const hiddenPick = hiddenPickOf(picks)
  const clue = hiddenClue(guest)
  const hiddenInPlan = compiled.days.some((x) => x.placements.some((pl) => pl.placeId === guest.hiddenPlace))
  const askHidden = view === HIDDEN_ASK_DAY && !!clue && hiddenAskable(guest, asked, days) && (hiddenPick ? hiddenPick.choice.startsWith(`hidden:${view}:`) : !hiddenInPlan)
  // 구간 고르기이다. 연 구간의 후보 카드 셋과 전체 목록과 휴식을 보인다.
  const [segAt, setSegAt] = useState<{ day: number; seg: number } | null>(null)
  const segOpen = segAt && segAt.day === view ? segAt.seg : null
  const setSegOpen = (seg: number | null) => setSegAt(seg === null ? null : { day: view, seg })
  const [segAll, setSegAll] = useState(false)
  const segs = pick ? segmentsOf(compiled, view) : []
  const segChoose = (i: number, placeId: string | null) => { apply(withSegPick(picks, view, i, placeId)); setSegOpen(null); setSegAll(false) }
  const segOpts = pick && segOpen !== null ? segmentOptions(compiled, view, segOpen, guest, places) : []
  const answerHidden = (yes: boolean) => apply([...picks.filter((p) => p.day !== HIDDEN_PICK_DAY), { day: HIDDEN_PICK_DAY, choice: hiddenPickId(view, yes) }])

  const choice = pick ? choiceOf(guest, scene, view, pick.choice) : undefined
  const grade = choice ? choice.grade : null
  const placed = pick ? sortedPlacements(compiled.days[view]) : []
  const allDone = dayPicks.length >= days
  const trust = trustOf(guest, picks, days)

  return (
    <div className="plan-dialogue">
      <h2 className="sub">{t('dialogue.plan.title')}</h2>
      <section className="pd-day current" aria-label={t('dialogue.plan.day_label', { day: view + 1 })}>
        <h3 className="pd-day-title">{t('dialogue.plan.day_label', { day: view + 1 })}</h3>
        {/* 상황 설명과 손님 단서를 공통 대화창으로 한 줄씩 보인다. 마지막 줄에서 제안 셋이 열린다. 이미 고른 날은 다 읽은 상태로 연다. */}
        <TalkDialog
          key={`${view}-${scene.id}`}
          startAtEnd={!!pick && !!choice}
          portrait={portraitArt(guest.id, pick && choice ? (choice.grade === 'right' ? 'happy' : choice.grade === 'wrong' ? 'sorry' : 'neutral') : 'neutral') ? <img src={portraitArt(guest.id, pick && choice ? (choice.grade === 'right' ? 'happy' : choice.grade === 'wrong' ? 'sorry' : 'neutral') : 'neutral')} alt="" draggable={false} /> : undefined}
          lines={[
            { who: 'system', text: t(`dialogue.plan.intro_${scene.role}`, { name: guest.name, day: view + 1 }) },
            ...cuesOf(guest, scene, view, seed).map((key): TalkLine => (key.endsWith('.note') ? { who: 'system', text: t('dialogue.plan.note_prefix', { note: t(key) }) } : { who: 'guest', name: guest.name, text: t(key) })),
          ]}
        >
          {(!pick || !choice) && (
            <div className="pd-choices" role="group" aria-label={t('dialogue.plan.pick_prompt')}>
              {choicesFor(guest, scene, view).map((c) => (
                <Choice key={c.id} track={`plandialogue.${c.id}`} onClick={() => choose(c.id)}>{choiceLabel(scene, c)}</Choice>
              ))}
            </div>
          )}
        </TalkDialog>
        {!pick || !choice ? null : (
          <>
            <Dialog speaker="system" name={t('dialogue.plan.guide_name')}>{choiceLabel(scene, choice)}</Dialog>
            {grade && <Dialog speaker="guest" name={guest.name}>{t(`dialogue.plan.react.${grade}`, { name: guest.name })}</Dialog>}
            {askHidden && clue && (
              <div className="pd-hidden" role="group" aria-label={t('dialogue.plan.hidden_label')}>
                <Dialog speaker="system" name={t('dialogue.plan.guide_name')}>{t('dialogue.plan.hidden_ask', { name: guest.name, zone: zoneName(clue.zoneId), tag: tagLabel(clue.tag) })}</Dialog>
                {!hiddenPick ? (
                  <div className="pd-choices">
                    <Choice track="plandialogue.hidden.yes" onClick={() => answerHidden(true)}>{t('dialogue.plan.hidden_yes')}</Choice>
                    <Choice track="plandialogue.hidden.no" onClick={() => answerHidden(false)}>{t('dialogue.plan.hidden_no')}</Choice>
                  </div>
                ) : (
                  <Dialog speaker="guest" name={guest.name}>{hiddenPick.choice.endsWith(':yes') ? (hiddenInPlan ? t('dialogue.plan.hidden_react_yes') : t('dialogue.plan.hidden_react_full')) : t('dialogue.plan.hidden_react_no')}</Dialog>
                )}
              </div>
            )}
            <div className="pd-places" role="group" aria-label={t('dialogue.plan.placed')}>
              <p className="field-note">{placed.length > 0 ? t('dialogue.plan.highlight_prompt') : t('dialogue.plan.none_placed')}</p>
              {placed.map((pl) => (
                <button key={pl.placeId} type="button" className={`pd-place ${pick.highlight === pl.placeId ? 'on' : ''}`} aria-pressed={pick.highlight === pl.placeId} data-track={`highlight.${pl.placeId}`} onClick={() => setHighlight(pl.placeId)}>
                  <span aria-hidden="true">{iconOf(pl.placeId)}</span> {nameOf(pl.placeId)}<span className="pd-place-star" aria-hidden="true">{pick.highlight === pl.placeId ? '⭐' : '☆'}</span>
                </button>
              ))}
            </div>
            <div className="pd-segs" role="group" aria-label={t('dialogue.plan.seg_label')}>
              <p className="field-note">{t('dialogue.plan.seg_prompt')}</p>
              {SEGMENTS.map((sg, i) => {
                const cell = segs[i]
                const ids = cell?.placeIds ?? []
                const locked = ids.includes(pick.highlight ?? '')
                return (
                  <div key={sg.id} className={`pd-seg ${cell?.open ? '' : 'closed'} ${segOpen === i ? 'on' : ''}`}>
                    <button type="button" className="pd-seg-row" disabled={!cell?.open || locked} aria-expanded={segOpen === i} data-track={`plandialogue.seg.${view}.${i}`} onClick={() => { setSegOpen(segOpen === i ? null : i); setSegAll(false) }}>
                      <span className="pd-seg-name">{t(SEG_KEY[sg.id] ?? sg.id)}</span>
                      <span className="pd-seg-place">{!cell?.open ? t('dialogue.plan.seg_closed') : ids.length === 0 ? t('dialogue.plan.seg_rest') : ids.map((id) => `${iconOf(id)} ${nameOf(id)}${id === pick.highlight ? ' ⭐' : ''}${offHours(id) ? ' ⏰' : ''}`).join(', ')}</span>
                    </button>
                    {segOpen === i && (
                      <div className="pd-seg-pick">
                        {(segAll ? segOpts : segOpts.slice(0, 3)).map((o) => (
                          <button key={o.value} type="button" className="pd-seg-card" data-track={`plandialogue.segpick.${o.value}`} onClick={() => segChoose(i, o.value)}>
                            <strong>{iconOf(o.placeId)} {nameOf(o.placeId)}{o.meal === true ? ` ${t('dialogue.plan.seg_meal')}` : o.meal === false && o.hunger > 0 && o.value.includes('@') ? ` ${t('dialogue.plan.seg_sight')}` : ''}</strong>
                            <small className="pd-seg-meta">
                              {t('dialogue.plan.seg_card', { time: formatMinute(o.start), move: o.travelMinutes })}
                              {/* 손님 취향과 겹치는 태그를 수첩 아이콘으로 보인다. */}
                              {tagsOf(o.placeId).filter((tag) => guest.preferredTags.includes(tag)).map((tag) => (dialogueArt(`notebook/${tag}`) ? <img key={tag} className="pd-like-icon" src={dialogueArt(`notebook/${tag}`)} alt={t('dialogue.plan.seg_like')} title={tagLabel(tag)} /> : null))}
                            </small>
                            {!o.fits && <small className="pd-seg-hunger">{t('dialogue.plan.seg_offhours', { penalty: o.penalty })}</small>}
                            {o.hunger > 0 && <small className="pd-seg-hunger">{t(sg.id === 'lunch' ? 'dialogue.plan.seg_hunger_lunch' : 'dialogue.plan.seg_hunger_dinner', { hunger: o.hunger })}</small>}
                          </button>
                        ))}
                        {segOpts.length === 0 && <p className="field-note">{t('dialogue.plan.seg_none')}</p>}
                        <div className="pd-seg-more">
                          {!segAll && segOpts.length > 3 && <button type="button" className="ghost small" onClick={() => setSegAll(true)}>{t('dialogue.plan.seg_all')}</button>}
                          <button type="button" className="ghost small" onClick={() => segChoose(i, null)}>{t('dialogue.plan.seg_rest_pick')}</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="pd-nav">
              <button type="button" className="ghost small pd-redo" data-track={`plandialogue.redo.${view}`} onClick={redo}>{t('dialogue.plan.redo')}</button>
              {view < days - 1 && <button type="button" className="cta-main pd-next" data-track={`plandialogue.next.${view}`} onClick={() => onDay(view + 1)}>{t('dialogue.plan.next_day')}</button>}
            </div>
          </>
        )}
      </section>
      {allDone && view === days - 1 && pick && (
        <section className="pd-trust panel cream" aria-label={t('dialogue.plan.trust_title')}>
          <h3 className="pd-day-title">{t('dialogue.plan.trust_title')}</h3>
          <p>{t('dialogue.plan.trust_value', { trust })}</p>
          <p className="field-note">{t('dialogue.plan.trust_use')}</p>
          <button type="button" className="cta-main" data-boundary="true" onClick={onDone}>{t('dialogue.plan.finish')}</button>
        </section>
      )}
    </div>
  )
}
