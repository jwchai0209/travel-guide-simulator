import { useEffect, useMemo, useState } from 'react'
import { cities } from './data/cities'
import { createGuest, guestDefs } from './data/guests'
import { places } from './data/places'
import type { Guest } from './data/types'
import { photoEffect } from './game/photo'
import { MINI_ENTRIES, miniGameFor } from './game/minigames'
import { TEST_PRESETS } from './game/testPresets'
import type { Itinerary } from './game/itinerary'
import GuideScreen from './GuideScreen'
import { newSeed } from './game/rng'
import MiniHost from './MiniHost'
import * as playLog from './game/playLog'
import LogViewer from './LogViewer'
import EventAction from './EventAction'
import { ACTION_KINDS } from './data/eventActions'
import type { ActionKind, ActionResult } from './data/eventActions'
import { t } from './strings'

type Mode = 'menu' | 'minigame' | 'guide'

// 테스트 전용 페이지이다. 주소에 page=test가 있을 때만 열린다. 일반 플레이 흐름과 분리되어 있다.
export default function TestPage() {
  const [defId, setDefId] = useState(guestDefs[0].id)
  const [guest, setGuest] = useState<Guest>(() => createGuest(guestDefs[0]))
  const [entry, setEntry] = useState(0)
  const [trust, setTrust] = useState(0)
  const [placeId, setPlaceId] = useState(places[0].id)
  const [mode, setMode] = useState<Mode>('menu')
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [playKey, setPlayKey] = useState(0)
  const [seed, setSeed] = useState(() => newSeed())
  const [score, setScore] = useState<number | null | undefined>(undefined)
  // 이벤트 행동을 따로 해 본다. 결과는 아래에 적힌다.
  const [actKind, setActKind] = useState<ActionKind>(ACTION_KINDS[0])
  const [actRun, setActRun] = useState<{ key: number; result: ActionResult | null } | null>(null)
  const city = cities[0]
  const cityPlaces = useMemo(() => places.filter((p) => p.cityId === city.id), [city.id])
  const game = useMemo(() => { const p = places.find((x) => x.id === placeId); const e = MINI_ENTRIES[entry]; return p ? miniGameFor(e.kind, p, e.variant) : undefined }, [entry, placeId])
  const back = () => { setMode('menu'); setScore(undefined) }
  useEffect(() => { playLog.setScreen(`test.${mode}`) }, [mode])
  // 미니게임이 끝나거나 건너뛰면 기록하고 테스트 세션을 완료한다.
  const finishMini = (sc: number | null) => {
    playLog.recordMini({ day: 0, placeId, score: sc })
    playLog.complete({ guestId: guest.id })
    setScore(sc)
  }

  const pickGuest = (id: string) => { setDefId(id); setGuest(createGuest(guestDefs.find((d) => d.id === id)!)) }
  const startMini = () => { playLog.begin('test', 'test.mini_start'); setScore(undefined); setPlayKey((k) => k + 1); setMode('minigame') }
  const startPreset = (id: string) => {
    const preset = TEST_PRESETS.find((p) => p.id === id)!
    playLog.begin('test', `test.preset.${id}`)
    setSeed(newSeed())
    setItinerary(preset.build(guest, cityPlaces))
    setPlayKey((k) => k + 1)
    setMode('guide')
  }

  if (mode === 'guide' && itinerary) {
    return (
      <div className="game-shell">
        <GuideScreen key={playKey} guest={guest} city={city} places={cityPlaces} itinerary={itinerary} bonus={{ stamina: 0, budget: 0 }} seed={seed} onFinish={() => { playLog.complete({ guestId: guest.id, cityId: city.id }); back() }} />
        <div className="dev-row"><button type="button" className="ghost" onClick={back}>{t('ui.test.back')}</button></div>
      </div>
    )
  }

  if (mode === 'minigame' && game) {
    const fx = typeof score === 'number' ? photoEffect(score, guest) : null
    return (
      <div className="game-shell">
        <main className="desk-screen">
          <div className="desk-scroll">
            <h1 className="desk-title">{game.name}</h1>
            {score === undefined ? (
              <MiniHost key={playKey} guestId={guest.id} guestSheets={guest.sprites} trust={trust} playSeed={playKey + 1} game={game} onDone={finishMini} onSkip={() => finishMini(null)} />
            ) : (
              <p>{fx ? t('ui.test.mini_result', { score: score ?? 0, satisfaction: fx.satisfaction, stamina: fx.stamina, cost: fx.cost }) : t('ui.test.mini_skipped')}</p>
            )}
            <div className="dev-row">
              <button type="button" className="ghost" data-boundary="true" onClick={startMini}>{t('ui.test.retry')}</button>
              <button type="button" className="ghost" onClick={back}>{t('ui.test.back')}</button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="game-shell">
      <main className="desk-screen">
        <div className="desk-scroll">
          <h1 className="desk-title">{t('ui.test.title')}</h1>
          <p className="desk-help">{t('ui.test.help')}</p>
          <h2>{t('ui.test.guest_heading')}</h2>
          <div className="dev-row" role="group" aria-label={t('ui.test.guest_heading')}>
            {guestDefs.map((d) => (
              <button key={d.id} type="button" className={d.id === defId ? '' : 'ghost'} aria-pressed={d.id === defId} onClick={() => pickGuest(d.id)}>{d.name}</button>
            ))}
          </div>
          <p>{t('ui.test.guest_info', { name: guest.name, tags: guest.preferredTags.join(', '), stamina: guest.stamina })}</p>
          <button type="button" className="ghost" onClick={() => pickGuest(defId)}>{t('ui.test.guest_reroll')}</button>
          <h2>{t('ui.test.mini_heading')}</h2>
          <div className="dev-row">
            <select value={placeId} onChange={(e) => setPlaceId(e.target.value)} aria-label={t('ui.test.mini_heading')}>
              {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={entry} onChange={(e) => setEntry(Number(e.target.value))} aria-label={t('ui.test.mini_engine')}>
              {MINI_ENTRIES.map((en, i) => <option key={i} value={i}>{miniGameFor(en.kind, places[0], en.variant).name}</option>)}
            </select>
            <label>{t('ui.test.mini_trust')} <input type="number" min={0} max={8} value={trust} onChange={(e) => setTrust(Number(e.target.value))} /></label>
            <button type="button" data-boundary="true" onClick={startMini}>{t('ui.test.mini_start')}</button>
          </div>
          <h2>{t('ui.test.act_heading')}</h2>
          <div className="dev-row">
            <select value={actKind} onChange={(e) => setActKind(e.target.value as ActionKind)} aria-label={t('ui.test.act_heading')}>
              {ACTION_KINDS.map((k) => <option key={k} value={k}>{t(`dialogue.event.act.${k}.title`)}</option>)}
            </select>
            <button type="button" onClick={() => setActRun({ key: Date.now(), result: null })}>{t('ui.test.act_start')}</button>
          </div>
          {actRun && (
            <div className="panel cream">
              <EventAction key={actRun.key} kind={actKind} seed={actRun.key} onResolve={(r) => setActRun({ key: actRun.key, result: r })} />
              {actRun.result && <p role="status">{t('ui.test.act_result', { result: actRun.result })}</p>}
            </div>
          )}
          <h2>{t('ui.test.preset_heading')}</h2>
          <div className="dev-row">
            {TEST_PRESETS.map((p) => <button key={p.id} type="button" data-boundary="true" onClick={() => startPreset(p.id)}>{t(p.labelKey)}</button>)}
          </div>
          <LogViewer />
          <a href={window.location.pathname}>{t('ui.test.to_game')}</a>
        </div>
      </main>
    </div>
  )
}
