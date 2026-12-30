import { useMemo, useRef, useState } from 'react'
import { dialogueArt, portraitArt } from './data/dialogueArt'
import { lodgingTypeById } from './data/lodgings'
import { places } from './data/places'
import { tagLabel } from './data/tags'
import { zoneName } from './data/zones'
import type { Mood } from './data/dialogueArt'
import type { Guest, Tag } from './data/types'
import { TALK_MAX_ASKS, TOPICS, clueDue, hiddenClue, knownPrefs, quizOptions, revealFor, talkGroup, variantOf } from './game/talk'
import { t } from './strings'
import StepBar from './ui/StepBar'
import ChapterCue from './ui/ChapterCue'
import { Party } from './ui/Sprite'
import * as playLog from './game/playLog'
import { balance } from './data/balance'
import { budgetTotal } from './game/itinerary'
import { formatMan } from './ui/hudState'
import { FrameSlot } from './ui/frameSlots'
import type { BudgetLevel } from './data/types'

// 수첩 칸의 아이콘이다. 선호 태그나 숙소 종류의 그림이다.
const noteIcon = (key: string, guest: Guest): string | undefined => dialogueArt(`notebook/${key === 'lodging' ? guest.lodgingPref : key.replace('tag-', '')}`)

// 화제 카드 그림 이름이다. 가족과 체험 카드의 그림 이름은 family 이다.
const CARD_ART: Record<string, string> = { food: 'food', scenery: 'scenery', rest: 'rest', culture: 'culture', activity: 'family', lodging: 'lodging' }

// 화제 카드 이름이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const CARD_KEY: Record<string, string> = {
  food: 'ui.talk.card.food',
  scenery: 'ui.talk.card.scenery',
  rest: 'ui.talk.card.rest',
  culture: 'ui.talk.card.culture',
  activity: 'ui.talk.card.activity',
  lodging: 'ui.talk.card.lodging',
}

// 예산 단계 이름이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const BUDGET_KEY: Record<BudgetLevel, string> = { low: 'ui.budget.low', medium: 'ui.budget.medium', high: 'ui.budget.high' }
// 체력 단계이다. 일정 속도를 정하는 기준과 같다.
const staminaLevel = (guest: Guest): 'low' | 'mid' | 'high' => (guest.stamina < balance.dialogue.paceCuts.light ? 'low' : guest.stamina < balance.dialogue.paceCuts.normal ? 'mid' : 'high')

interface Props {
  guest: Guest
  // 상단 메뉴에서 제목으로 나간다.
  onExit?: () => void
  // 이미 물어본 화제이다. 이어하기로 들어올 때 쓴다.
  initialAsked?: string[]
  onChange?: (asked: string[]) => void
  // 선호 퀴즈를 맞힌 태그를 함께 넘긴다. 하나 맞힐 때마다 신뢰가 쌓인다.
  onDone: (asked: string[], quizRight: string[]) => void
}

interface Line {
  who: 'guest' | 'guide'
  text: string
  // 이 대사가 나올 때 수첩에 적히는 것이다.
  note?: { tag?: Tag; lodging?: boolean; stamina?: boolean; budget?: boolean }
  mood?: Mood
}

// 화제 한 번의 대사 묶음을 만든다. 가이드의 질문과 손님의 답과 필요하면 숨은 장소 단서이다.
function linesFor(guest: Guest, topicId: string, askedCount: number): Line[] {
  const grp = talkGroup(guest)
  const out: Line[] = [{ who: 'guide', text: t(`dialogue.talk.ask.${topicId}`) }]
  const r = revealFor(guest, topicId)
  if (topicId === 'lodging') {
    out.push({ who: 'guest', text: t(`dialogue.talk.lodging.${guest.lodgingPref}.${variantOf(guest, guest.lodgingPref)}`), note: { lodging: true }, mood: 'happy' })
  } else if (r.tags.length === 0) {
    out.push({ who: 'guest', text: t(`dialogue.talk.none.${topicId}.${variantOf(guest, topicId)}`), mood: 'neutral' })
  } else {
    for (const tag of r.tags) out.push({ who: 'guest', text: t(`dialogue.talk.ans.${grp}.${tag}.${variantOf(guest, tag)}`), note: { tag }, mood: 'happy' })
  }
  const clue = clueDue(askedCount) ? hiddenClue(guest) : null
  if (clue) out.push({ who: 'guest', text: t('dialogue.talk.clue', { zone: zoneName(clue.zoneId), tag: tagLabel(clue.tag) }), mood: 'neutral' })
  return out
}

// 손님과의 대화와 선호 확인이다. 화제 카드를 골라 묻고 손님이 답하면 수첩에 적힌다. 질문은 정해진 횟수까지이다.
export default function TalkScreen({ guest, initialAsked = [], onChange, onExit, onDone }: Props) {
  const [asked, setAsked] = useState<string[]>(initialAsked)
  // 선호 퀴즈에서 고른 장소이다. 태그마다 한 번만 고른다.
  const [quiz, setQuiz] = useState<Record<string, string>>({})
  const [phase, setPhase] = useState<'talk' | 'ask' | 'review'>(initialAsked.length > 0 ? 'ask' : 'talk')
  // 지금 말하는 줄과 대기 줄이다.
  const greet = useMemo<Line>(() => ({ who: 'guest', text: t(`dialogue.talk.greet.${talkGroup(guest)}.${variantOf(guest, 'greet')}`), mood: 'neutral' }), [guest])
  // 첫 대화 전에 손님이 체력과 예산을 말한다. 말할 때마다 상단바 칸이 하나씩 채워진다.
  const intro = useMemo<Line[]>(() => {
    const grp = talkGroup(guest)
    return [
      { who: 'guest', text: t(`dialogue.talk.intro.stamina.${staminaLevel(guest)}.${grp}`), note: { stamina: true }, mood: 'neutral' },
      { who: 'guest', text: t(`dialogue.talk.intro.budget.${guest.budgetLevel}.${grp}`), note: { budget: true }, mood: 'happy' },
    ]
  }, [guest])
  const [queue, setQueue] = useState<Line[]>(initialAsked.length > 0 ? [] : [greet, ...intro])
  // 상단바에 채운 손님 정보이다. 이어하기로 들어오면 이미 들은 것으로 본다.
  const [info, setInfo] = useState({ stamina: initialAsked.length > 0, budget: initialAsked.length > 0 })
  const [menuOpen, setMenuOpen] = useState(false)
  const [idx, setIdx] = useState(0)
  // 이번 접속에서 대사로 알게 된 것이다. 이어하기로 들어오면 이미 물은 화제로 채운다.
  const [seen, setSeen] = useState(() => knownPrefs(guest, initialAsked))
  const [fresh, setFresh] = useState<string | null>(null)
  const [mood, setMood] = useState<Mood>('neutral')
  const bodyRef = useRef<HTMLDivElement>(null)

  const line = queue[idx]
  const left = TALK_MAX_ASKS - asked.length

  // 대사가 나오면 그 대사가 알려 주는 것을 수첩에 적는다.
  const applyLine = (l: Line | undefined) => {
    if (!l) return
    if (l.mood) setMood(l.mood)
    const n = l.note
    if (n?.tag) { setSeen((s) => (s.tags.includes(n.tag as Tag) ? s : { ...s, tags: [...s.tags, n.tag as Tag] })); setFresh(`tag-${n.tag}`) }
    if (n?.lodging) { setSeen((s) => ({ ...s, lodging: true })); setFresh('lodging') }
    if (n?.stamina) { setInfo((s) => ({ ...s, stamina: true })); setFresh('info-stamina') }
    if (n?.budget) { setInfo((s) => ({ ...s, budget: true })); setFresh('info-budget') }
  }

  const advance = () => {
    if (phase !== 'talk') return
    if (idx + 1 < queue.length) { applyLine(queue[idx + 1]); setIdx(idx + 1); return }
    setPhase(asked.length >= TALK_MAX_ASKS ? 'review' : 'ask')
  }

  const ask = (topicId: string) => {
    if (phase !== 'ask' || asked.includes(topicId) || left <= 0) return
    const next = [...asked, topicId]
    playLog.track(`talk.ask.${topicId}`, 'talk')
    setAsked(next)
    onChange?.(next)
    const lines = linesFor(guest, topicId, next.length)
    if (next.length >= TALK_MAX_ASKS) lines.push({ who: 'guest', text: t('dialogue.talk.outro'), mood: 'happy' })
    setQueue(lines)
    setIdx(0)
    setFresh(null)
    applyLine(lines[0])
    setPhase('talk')
  }

  const review = knownPrefs(guest, asked)
  const clueSeen = asked.length >= 2
  const clue = clueSeen ? hiddenClue(guest) : null

  const slots: { key: string; name: string; known: boolean }[] = [
    ...guest.preferredTags.map((tag) => ({ key: `tag-${tag}`, name: tagLabel(tag), known: seen.tags.includes(tag) })),
    { key: 'lodging', name: t('ui.talk.slot_lodging'), known: seen.lodging },
  ]

  return (
    <main className="talk-screen" ref={bodyRef}>
      <FrameSlot id="top-1">
        <span className={`talk-info ${info.stamina ? 'known' : 'unknown'} ${fresh === 'info-stamina' ? 'fresh' : ''}`} aria-label={t('ui.talk.info_stamina', { value: info.stamina ? Math.round(guest.stamina) : '?' })}>
          <span aria-hidden="true">⚡</span><b>{info.stamina ? Math.round(guest.stamina) : '?'}</b>
        </span>
      </FrameSlot>
      <FrameSlot id="top-2">
        <span className={`talk-info ${info.budget ? 'known' : 'unknown'} ${fresh === 'info-budget' ? 'fresh' : ''}`} aria-label={t('ui.talk.info_budget', { value: info.budget ? `${t(BUDGET_KEY[guest.budgetLevel])} ${formatMan(budgetTotal(guest))}${t('ui.hud.man')}` : '?' })}>
          <span aria-hidden="true">💰</span><b>{info.budget ? `${t(BUDGET_KEY[guest.budgetLevel])} ${formatMan(budgetTotal(guest))}${t('ui.hud.man')}` : '?'}</b>
        </span>
      </FrameSlot>
      <FrameSlot id="top-3">
        <button type="button" className="talk-menu-btn" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰ {t('ui.talk.menu')}</button>
        {menuOpen && (
          <div className="talk-menu" role="menu">
            {onExit && <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onExit() }}>{t('ui.common.to_title')}</button>}
            <button type="button" role="menuitem" onClick={() => setMenuOpen(false)}>{t('ui.talk.menu_close')}</button>
          </div>
        )}
      </FrameSlot>
      <StepBar current={phase === 'review' ? 'prefs' : 'talk'} />
      <ChapterCue key={phase === 'review' ? 'prefs' : 'talk'} step={phase === 'review' ? 'prefs' : 'talk'} />
      {/* 수첩은 손님 그림 위의 띠이다. 그림과 겹치지 않는다. 선호 확인에서는 목록이 같은 일을 한다. */}
      {phase !== 'review' && (
      <section className="talk-notebook" aria-label={t('ui.talk.notebook')}>
        <h2 className="sr-only">{t('ui.talk.notebook')}</h2>
        <ul>
          {slots.map((s) => (
            <li key={s.key} className={`${s.known ? 'known' : 'unknown'} ${fresh === s.key ? 'fresh' : ''}`} aria-label={t('ui.talk.slot_label', { name: s.name, state: s.known ? '' : t('ui.talk.slot_unknown') })}>
              {noteIcon(s.key, guest) ? <img className="slot-icon" src={s.known ? noteIcon(s.key, guest) : dialogueArt('notebook/unknown')} alt="" draggable={false} /> : null}
              <span className="slot-name">{s.known ? <span className="ink">{s.name}</span> : noteIcon(s.key, guest) ? '' : '?'}</span>
              {fresh === s.key && dialogueArt('notebook/stamp') && <img className="slot-stamp" src={dialogueArt('notebook/stamp')} alt="" draggable={false} />}
            </li>
          ))}
        </ul>
      </section>
      )}
      <div className="talk-stage">
        <div className={`talk-guest mood-${mood}`} aria-hidden="true">
          {portraitArt(guest.id, mood) ? <img key={mood} className="talk-portrait" src={portraitArt(guest.id, mood)} alt="" draggable={false} /> : guest.sprites.length > 0 ? <Party sheets={guest.sprites} anim="talk" /> : <span className="talk-icon">{guest.icon}</span>}
        </div>
      </div>

      {phase === 'review' ? (
        <section className="talk-review" aria-label={t('ui.talk.review_title')}>
          <h2>{t('ui.talk.review_title')}</h2>
          <p className="talk-line">{t('dialogue.talk.review_line')}</p>
          <ul className="review-chips">
            {guest.preferredTags.map((tag) => (
              <li key={tag} className={review.tags.includes(tag) ? 'known' : 'unknown'}>
                {review.tags.includes(tag) && dialogueArt(`notebook/${tag}`) ? <img src={dialogueArt(`notebook/${tag}`)} alt="" draggable={false} /> : null}
                <strong>{review.tags.includes(tag) ? tagLabel(tag) : '?'}</strong>
              </li>
            ))}
            <li className={review.lodging ? 'known' : 'unknown'}>
              <strong>{review.lodging ? (() => { const l = lodgingTypeById(guest.lodgingPref); return l ? `${l.icon} ${l.name}` : guest.lodgingPref })() : '?'}</strong>
            </li>
          </ul>
          {clue && <p className="review-clue">{t('ui.talk.review_clue', { zone: zoneName(clue.zoneId), tag: tagLabel(clue.tag) })}</p>}
          {(review.tags.length < guest.preferredTags.length || !review.lodging) && <p className="field-note">{t('ui.talk.review_unknown_note')}</p>}
          {review.tags.length > 0 && <p className="field-note">{t('ui.talk.quiz_hint')}</p>}
          {guest.preferredTags.filter((tag) => review.tags.includes(tag)).map((tag) => {
            const picked = quiz[tag]
            const right = picked !== undefined && picked === guest.prefPlaces[tag]
            return (
              <fieldset key={tag} className="quiz" aria-label={t('ui.talk.quiz_q', { tag: tagLabel(tag) })}>
                <legend>{t('ui.talk.quiz_q', { tag: tagLabel(tag) })}</legend>
                {/* 손님이 원하는 곳의 특징을 바꿔 말한다. 보기 설명과 맞춰 본다. */}
                <p className="quiz-clue">{t('ui.talk.quiz_clue', { name: guest.name, line: t(`dialogue.quiz.clue.${guest.prefPlaces[tag]}`) })}</p>
                <div className="quiz-options">
                  {quizOptions(guest, tag, places).map((id) => {
                    const p = places.find((x) => x.id === id)
                    return (
                      <button key={id} type="button" className={`quiz-opt ${picked === id ? (right ? 'right' : 'wrong') : ''}`} disabled={picked !== undefined} data-track={`talk.quiz.${tag}`} onClick={() => setQuiz({ ...quiz, [tag]: id })}>
                        <span aria-hidden="true">{p?.icon}</span> {p?.name.replace(/^미항 /, '')}
                        <small className="quiz-desc">{t(`dialogue.quiz.desc.${id}`)}</small>
                      </button>
                    )
                  })}
                </div>
                {picked !== undefined && <p className={`quiz-result ${right ? 'right' : 'wrong'}`} role="status">{right ? t('ui.talk.quiz_ok') : t('ui.talk.quiz_no')}</p>}
              </fieldset>
            )
          })}
          <button type="button" className="cta talk-confirm" data-boundary="true" onClick={() => onDone(asked, guest.preferredTags.filter((tag) => quiz[tag] !== undefined && quiz[tag] === guest.prefPlaces[tag]))}>{t('ui.talk.review_confirm')}</button>
        </section>
      ) : (
        <>
          <section className="talk-dialog" onClick={advance} role="button" tabIndex={0} aria-label={t('ui.talk.next')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') advance() }} data-phase={phase}>
            {phase === 'talk' && line ? (
              <>
                <p className="talk-name">{line.who === 'guest' ? guest.name : t('ui.talk.guide_name')}</p>
                <p className="talk-line" data-who={line.who} aria-live="polite">{line.text}</p>
                <p className="talk-tap">{t('ui.talk.tap_hint')}</p>
              </>
            ) : (
              <p className="talk-line ask-prompt">{t('ui.talk.ask_prompt', { left })}</p>
            )}
          </section>
          {phase === 'ask' && (
            <div className="talk-cards" role="group" aria-label={t('ui.talk.cards_label')}>
              {TOPICS.map((topic) => {
                const done = asked.includes(topic.id)
                return (
                  <button key={topic.id} type="button" className={`talk-card ${done ? 'asked' : ''}`} disabled={done} data-track={`talk.card.${topic.id}`} onClick={() => ask(topic.id)}>
                    {dialogueArt(`cards/${CARD_ART[topic.id]}`) ? <img className="card-art" src={dialogueArt(`cards/${CARD_ART[topic.id]}`)} alt="" draggable={false} /> : null}
                    <span className="card-title">{t(CARD_KEY[topic.id])}</span>
                    {done && <span className="card-state">{t('ui.talk.card_asked')}</span>}
                  </button>
                )
              })}
              {asked.length >= 1 && <button type="button" className="ghost talk-finish" onClick={() => setPhase('review')}>{t('ui.talk.finish_early')}</button>}
            </div>
          )}
        </>
      )}
    </main>
  )
}
