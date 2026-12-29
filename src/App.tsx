import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { GameEvent } from './data/events'
import { cities } from './data/cities'
import { pickGuest } from './data/guests'
import { places } from './data/places'
import type { BudgetLevel, City, Guest } from './data/types'
import { createItinerary, formatWon } from './game/itinerary'
import { emptyProfile, levelOf, reputationAvg } from './game/growth'
import { loadProfile } from './game/profile'
import { guestPortraits } from './data/characters'
import TalkScreen from './TalkScreen'
import { buildSave, clearSave, loadSave, writeSave } from './game/saveGame'
import type { SavedGame } from './game/saveGame'
import type { Itinerary } from './game/itinerary'
import type { DialoguePick } from './game/planDialogue'
import { startRound } from './game/rounds'
import GuideScreen from './GuideScreen'
import { newSeed, streamRng } from './game/rng'
import type { MiniPick, PickRecord } from './game/runEffects'
import { STREAM } from './game/runRecord'
import OfficeScreen from './OfficeScreen'
import PlannerScreen from './PlannerScreen'
import SummaryScreen from './SummaryScreen'
import { t } from './strings'
import CompareScreen from './CompareScreen'
import CityReel from './CityReel'
import * as playLog from './game/playLog'
import { TEST_TOOLS } from './game/testMode'
import type { ProposalBonus } from './game/proposal'
import Cta from './ui/Cta'
import StepBar from './ui/StepBar'
import ChapterCue from './ui/ChapterCue'
import { RequestPanel } from './ui/Panels'
import GameFrame from './ui/GameFrame'
import Stage from './ui/Stage'
import { Party } from './ui/Sprite'
import MotionImg from './ui/MotionImg'
import candidates from './data/cityCandidates.json'
import { loopByStem, randomPlaceLoop } from './data/placeImages'
import { TITLE_SHEETS } from './data/sprites'

const BUDGET_KEY: Record<BudgetLevel, string> = { low: 'ui.budget.low', medium: 'ui.budget.medium', high: 'ui.budget.high' }
// 이어하기 단추에 보여 주는 단계 이름이다. 키를 글자 그대로 적어야 검증기가 쓰는 키로 센다.
const SAVE_STEP_KEY: Record<SavedGame['screen'], string> = {
  guest: 'ui.save.step.guest',
  city: 'ui.save.step.city',
  talk: 'ui.save.step.talk',
  plan: 'ui.save.step.plan',
  guide: 'ui.save.step.guide',
  summary: 'ui.save.step.summary',
}

// 상단바와 하단독을 유지하는 화면이다.
const FRAMED_SCREENS: readonly string[] = ['office', 'guest', 'city', 'talk', 'plan', 'guide']

export default function App() {
  const [screen, setScreen] = useState<'title' | 'office' | 'guest' | 'city' | 'talk' | 'plan' | 'guide' | 'summary' | 'compare'>('title')
  const [guest, setGuest] = useState<Guest | null>(null)
  const [city, setCity] = useState<City | null>(null)
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [round, setRound] = useState(0)
  const [bonus, setBonus] = useState<ProposalBonus>({ stamina: 0, budget: 0 })
  const [rolled, setRolled] = useState<Record<string, GameEvent[]>>({})
  // 판 시드와 플레이어의 입력이다. 같은 시드와 같은 입력은 같은 판을 만든다.
  const [seed, setSeed] = useState(0)
  const [picks, setPicks] = useState<PickRecord[]>([])
  const [minis, setMinis] = useState<MiniPick[]>([])
  // 손님과의 대화에서 물어본 화제이다.
  const [asked, setAsked] = useState<string[]>([])
  // 추리 대화에서 날짜마다 고른 제안이다. 일정과 신뢰가 이 기록에서 나온다.
  const [dialogue, setDialogue] = useState<DialoguePick[]>([])
  // 지난 접속에서 저장된 판이다. 제목 화면에서 이어할 수 있다.
  const [saved, setSaved] = useState<SavedGame | null>(() => loadSave())

  // 제목 화면을 열 때마다 장소 루핑 하나를 무작위로 고른다.
  const titleLoop = useMemo(() => (screen === 'title' ? randomPlaceLoop() : null), [screen])

  // 손님이 정해지거나 바뀌면 플레이 기록에 남긴다.
  useEffect(() => { if (guest) playLog.recordGuest({ id: guest.id, round, budgetLevel: guest.budgetLevel, stamina: guest.stamina }) }, [guest, round])
  useEffect(() => { if (city) playLog.recordCity(city.id) }, [city])

  // 화면 단계가 바뀌면 플레이 기록에 알린다.
  useEffect(() => { playLog.setScreen(screen) }, [screen])

  // 판이 바뀔 때마다 저장한다. 제목 화면과 비교 화면은 저장하지 않는다. 저장은 정산 뒤 다시 하기를 누를 때 지운다.
  useEffect(() => {
    const s = buildSave({ screen, round, guest, cityId: city?.id ?? null, itinerary, bonus, rolled, seed, picks, minis, asked, dialogue })
    if (s) writeSave(s)
  }, [screen, round, guest, city, itinerary, bonus, rolled, seed, picks, minis, asked, dialogue])

  // 저장된 판을 이어 한다. 가이드 진행 중이던 판은 가이드 진행을 처음부터 다시 한다.
  const resumeGame = (s: SavedGame) => {
    playLog.begin('normal', 'title.resume')
    setRound(s.round)
    setGuest({ ...s.guest, portraits: guestPortraits(s.guest.id) })
    setCity(cities.find((c) => c.id === s.cityId) ?? null)
    setItinerary(s.itinerary)
    setBonus(s.bonus)
    setRolled(s.rolled)
    setSeed(s.seed)
    setPicks(s.picks)
    setMinis(s.minis)
    setAsked(s.asked)
    setDialogue(s.dialogue)
    setScreen(s.screen)
    setSaved(null)
  }

  let body: ReactNode = null
  // 제목 화면에 레벨과 잔액과 평판을 한 줄로 보인다. 제목으로 돌아올 때마다 다시 읽는다.
  const profile = useMemo(() => (screen === 'title' ? loadProfile() : emptyProfile()), [screen])

  // 새 시드로 손님을 정한다. 손님은 시드의 손님 수열로만 뽑는다.
  const dealGuest = (r: number) => { const s = newSeed(); setSeed(s); setPicks([]); setMinis([]); setGuest(pickGuest(undefined, r, streamRng(s, STREAM.guest))) }
  const startRun = () => { const r = startRound(); setRound(r); dealGuest(r); setScreen('guest') }

  if (screen === 'office') {
    body = <OfficeScreen onStart={startRun} onBack={() => setScreen('title')} />
  } else if (screen === 'guest' && guest) {
    body = (
      <main className="desk-screen">
        <StepBar current="guest" />
        <ChapterCue key="guest" step="guest" />
        <div className="desk-scroll">
          <RequestPanel title={t('ui.guest.request_title')} stamp={t('ui.guest.request_stamp')}>
            <div className="request-body">
            <div className="request-text">
            <h3 className="request-name">{guest.name}</h3>
            <p>{t('ui.guest.party', { party: guest.party })}</p>
            <p>{t('ui.guest.budget', { level: t(BUDGET_KEY[guest.budgetLevel]) })}</p>
            <p>{t('ui.guest.stamina', { stamina: guest.stamina })}</p>
            </div>
            <figure className="instax" aria-label={t('ui.guest.photo_label', { name: guest.name })}>
              <div className="instax-photo">{guest.sprites.length > 0 ? <Party sheets={guest.sprites} anim="talk" /> : <span className="instax-icon">{guest.icon}</span>}</div>
              <figcaption>{guest.name}</figcaption>
            </figure>
            </div>
          </RequestPanel>
          <p className="desk-help">{t('ui.guest.help')}</p>
          {TEST_TOOLS && (
            <div className="dev-row">
              <button type="button" className="ghost" onClick={() => dealGuest(round)}>{t('ui.guest.reroll')}</button>
              <button type="button" className="ghost" onClick={() => setScreen('title')}>{t('ui.common.to_title')}</button>
            </div>
          )}
        </div>
        <Cta onClick={() => setScreen('city')}>{t('ui.guest.accept')}</Cta>
      </main>
    )
  } else if (screen === 'city' && guest) {
    body = (
      <main className="desk-screen">
        <StepBar current="guest" />
        <div className="desk-scroll">
          <h1 className="desk-title">{t('ui.city.desk_title')}</h1>
          {cities.map((c) => (
            <RequestPanel key={c.id} title={c.name}>
              <CityReel places={places.filter((p) => p.cityId === c.id)} />
              <p>{c.description}</p>
              <button type="button" className="desk-pick" onClick={() => { setCity(c); setItinerary(createItinerary()); setAsked([]); setDialogue([]); setScreen('talk') }}>{t('ui.city.pick')}</button>
            </RequestPanel>
          ))}
          {candidates.map((c) => (
            <RequestPanel key={c.id} title={t(`ui.city.candidate_${c.id}_name`)}>
              <div className="city-soon" aria-label={t('ui.city.soon_label', { name: t(`ui.city.candidate_${c.id}_name`) })}>
                {loopByStem(c.art) && <MotionImg src={loopByStem(c.art) ?? ""} />}
                <span className="city-soon-text">{t('ui.city.soon')}</span>
              </div>
              <p>{t(`ui.city.candidate_${c.id}_desc`)}</p>
            </RequestPanel>
          ))}
          <p className="desk-help">{t('ui.city.help')}</p>
          {TEST_TOOLS && <div className="dev-row"><button type="button" className="ghost" onClick={() => setScreen('guest')}>{t('ui.city.back')}</button></div>}
        </div>
      </main>
    )
  } else if (screen === 'talk' && guest && city) {
    body = <TalkScreen key={`${seed}-${round}`} guest={guest} initialAsked={asked} onChange={setAsked} onDone={(a, quizRight) => { setAsked(a); setDialogue(quizRight.map((tag) => ({ day: -1, choice: `quiz:${tag}` }))); setScreen('plan') }} />
  } else if (screen === 'plan' && guest && city && itinerary) {
    body = (
      <PlannerScreen
          guest={guest}
          asked={asked}
          places={places.filter((p) => p.cityId === city.id)}
          itinerary={itinerary}
          seed={seed}
          dialogue={dialogue}
          onDialogue={setDialogue}
          onChange={setItinerary}
          onConfirm={(b) => { setBonus(b); playLog.recordPlan(itinerary); setScreen('guide') }}
        />
    )
  } else if (screen === 'guide' && guest && city && itinerary) {
    body = <GuideScreen guest={guest} city={city} places={places.filter((p) => p.cityId === city.id)} itinerary={itinerary} bonus={bonus} seed={seed} dialogue={dialogue} onFinish={(r, p, m) => { setRolled(r); setPicks(p); setMinis(m); setScreen('summary') }} />
  } else if (screen === 'summary' && guest && city && itinerary) {
    body = <SummaryScreen guest={guest} city={city} places={places} itinerary={itinerary} rolled={rolled} run={{ seed, round, cityId: city.id, itinerary, bonus, picks, minis, dialogue }} onRestart={() => { playLog.begin('normal', 'summary.restart', { fromRestart: true }); clearSave(); setSaved(null); setScreen('title') }} />
  } else if (screen === 'compare') {
    body = <CompareScreen onBack={() => setScreen('title')} />
  } else {
    body = (
      <main className="desk-screen title-screen">
        <div className="title-scene">
          {titleLoop && <MotionImg className="title-bg" src={titleLoop} />}
          <div className="title-sign">
            <p className="title-agency">{t('ui.start.agency')}</p>
            <h1>{t('ui.app.title')}</h1>
            <p>{t('ui.app.intro')}</p>
          </div>
          <div className="title-guests" aria-hidden="true">
            <Party className="title-party" sheets={TITLE_SHEETS} anim="joy" />
          </div>
          <p className="title-tag">{t('ui.start.tagline')}</p>
          {profile.runs > 0 && <p className="title-profile">{t('ui.growth.title_line', { level: levelOf(profile.xp).level, balance: formatWon(profile.balance), avg: reputationAvg(profile) ?? 0 })}</p>}
          <div className="title-actions">
            {saved && (
              <div className="resume-row">
                <button type="button" className="ghost title-btn" onClick={() => resumeGame(saved)}>{t('ui.save.resume')}</button>
                <span className="resume-info">{t('ui.save.resume_info', { name: saved.guest.name, step: t(SAVE_STEP_KEY[saved.screen]) })}</span>
                {saved.screen === 'guide' && <span className="resume-info">{t('ui.save.guide_note')}</span>}
                {(saved.legacyDialogue?.length ?? 0) > 0 && <span className="resume-info">{t('ui.save.legacy_note')}</span>}
              </div>
            )}
            <button type="button" className="ghost title-btn" data-boundary="true" onClick={() => { playLog.begin('normal', 'title.start'); setSaved(null); setScreen('office') }}>{t('ui.start.new_request')}</button>
          </div>
        </div>
        {TEST_TOOLS && <a className="ghost" href="?page=test">{t('ui.test.open')}</a>}
      </main>
    )
  }

  // 첫 화면과 정산과 비교 화면을 뺀 화면은 상단바와 하단독 틀 안에 둔다.
  const framed = FRAMED_SCREENS.includes(screen)
  const stage = <Stage screenKey={screen}>{body}</Stage>
  return <div className="game-shell">{framed ? <GameFrame>{stage}</GameFrame> : stage}</div>
}
