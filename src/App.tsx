import { useState } from 'react'
import type { GameEvent } from './data/events'
import { cities } from './data/cities'
import { pickGuest } from './data/guests'
import { places } from './data/places'
import type { BudgetLevel, City, Guest } from './data/types'
import { createItinerary, requiredIds } from './game/itinerary'
import type { Itinerary } from './game/itinerary'
import { GENEROUS_ROUNDS, isGenerousRound, startRound } from './game/rounds'
import GuideScreen from './GuideScreen'
import PlannerScreen from './PlannerScreen'
import SummaryScreen from './SummaryScreen'
import { t } from './strings'

const BUDGET_KEY: Record<BudgetLevel, string> = { low: 'ui.budget.low', medium: 'ui.budget.medium', high: 'ui.budget.high' }

export default function App() {
  const [screen, setScreen] = useState<'title' | 'guest' | 'city' | 'plan' | 'guide' | 'summary'>('title')
  const [guest, setGuest] = useState<Guest | null>(null)
  const [city, setCity] = useState<City | null>(null)
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [round, setRound] = useState(0)
  const [rolled, setRolled] = useState<Record<string, GameEvent[]>>({})

  if (screen === 'guest' && guest) {
    return (
      <main className="places">
        <h1>{t('ui.guest.title')}</h1>
        <ul>
          <li>
            <h2>{guest.name}</h2>
            <p>{t('ui.guest.party', { party: guest.party })}</p>
            <p>{t('ui.guest.tags', { tags: guest.preferredTags.join(', ') })}</p>
            <p>{t('ui.guest.budget', { level: t(BUDGET_KEY[guest.budgetLevel]) })}</p>
            <p>{t('ui.guest.stamina', { stamina: guest.stamina })}</p>
            <p>{isGenerousRound(round) ? t('ui.guest.round_generous', { round, count: GENEROUS_ROUNDS }) : t('ui.guest.round_normal', { round })}</p>
            <p>
              {t('ui.guest.required', { places: requiredIds(guest).map((id) => t('ui.guest.required_item', { name: places.find((p) => p.id === id)?.name ?? id })).join(', ') })}
            </p>
            <p>{t('ui.guest.flight_note')}</p>
          </li>
        </ul>
        <div className="row">
          <button type="button" onClick={() => setScreen('city')}>{t('ui.guest.to_city')}</button>
        </div>
        <p className="dev-note">{t('ui.guest.dev_note')}</p>
        <div className="row">
          <button type="button" onClick={() => setGuest(pickGuest(undefined, round))}>{t('ui.guest.reroll')}</button>
          <button type="button" onClick={() => setScreen('title')}>{t('ui.common.to_title')}</button>
        </div>
      </main>
    )
  }

  if (screen === 'city' && guest) {
    return (
      <main className="places">
        <h1>{t('ui.city.title')}</h1>
        <ul>
          {cities.map((c) => (
            <li key={c.id}>
              <h2>{c.name}</h2>
              <p>{c.description}</p>
              <button type="button" onClick={() => { setCity(c); setItinerary(createItinerary()); setScreen('plan') }}>{t('ui.city.pick')}</button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setScreen('guest')}>{t('ui.city.back')}</button>
      </main>
    )
  }

  if (screen === 'plan' && guest && city && itinerary) {
    return (
      <PlannerScreen
        guest={guest}
        city={city}
        places={places.filter((p) => p.cityId === city.id)}
        itinerary={itinerary}
        onChange={setItinerary}
        onConfirm={() => setScreen('guide')}
      />
    )
  }

  if (screen === 'guide' && guest && city && itinerary) {
    return <GuideScreen guest={guest} city={city} places={places.filter((p) => p.cityId === city.id)} itinerary={itinerary} onFinish={(r) => { setRolled(r); setScreen('summary') }} />
  }

  if (screen === 'summary' && guest && city && itinerary) {
    return <SummaryScreen guest={guest} city={city} places={places} itinerary={itinerary} rolled={rolled} onRestart={() => setScreen('title')} />
  }

  return (
    <main className="title">
      <h1>{t('ui.app.title')}</h1>
      <p>{t('ui.app.intro')}</p>
      <button type="button" onClick={() => { const r = startRound(); setRound(r); setGuest(pickGuest(undefined, r)); setScreen('guest') }}>{t('ui.app.start')}</button>
    </main>
  )
}
