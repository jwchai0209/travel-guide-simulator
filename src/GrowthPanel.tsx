import { ACHIEVEMENTS, levelOf, reputationAvg, reputationTrend } from './game/growth'
import type { LastGain, Profile } from './game/growth'
import { formatWon } from './game/itinerary'
import { t } from './strings'

const TREND_KEY = { up: 'ui.growth.trend_up', down: 'ui.growth.trend_down', flat: 'ui.growth.trend_flat' } as const

// 정산 뒤에 보이는 성장 요약이다. 평판과 경험치와 가이드비와 새로 연 업적을 보여 준다. 단추를 눌러 메인으로 간다.
export default function GrowthPanel({ profile, last }: { profile: Profile; last: LastGain }) {
  const lv = levelOf(profile.xp)
  const avg = reputationAvg(profile)
  const trend = reputationTrend(profile)
  const opened = last.achievements.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => !!a)
  const shown = opened.slice(0, 2)
  const full = lv.need === 0
  return (
    <section className="panel cream growth-panel" aria-label={t('ui.growth.title')}>
      <h2 className="sub">{t('ui.growth.title')}</h2>
      <p>{t('ui.growth.reputation', { avg: avg ?? 0, runs: profile.runs })}{trend ? ` ${t(TREND_KEY[trend])}` : ''}</p>
      <p>
        {t('ui.growth.xp', { xp: last.xp })}{last.xpBonus > 0 ? ` ${t('ui.growth.xp_bonus', { xp: last.xpBonus })}` : ''}
      </p>
      <div className="growth-bar" role="progressbar" aria-valuemin={0} aria-valuemax={full ? 1 : lv.need} aria-valuenow={full ? 1 : lv.into} aria-label={t('ui.growth.level_label', { level: lv.level })}>
        <span style={{ width: `${full ? 100 : Math.round((lv.into / lv.need) * 100)}%` }} />
      </div>
      <p>{full ? t('ui.growth.level_max', { level: lv.level }) : t('ui.growth.level', { level: lv.level, into: lv.into, need: lv.need })}</p>
      {last.levelAfter > last.levelBefore && <p className="growth-levelup" role="status">{t('ui.growth.level_up', { level: last.levelAfter })}</p>}
      <p>{t('ui.growth.fee', { fee: formatWon(last.feeKept) })}</p>
      {last.feeKept < last.fee && <p className="warn">{t('ui.growth.fee_capped', { lost: formatWon(last.fee - last.feeKept), cap: formatWon(last.cap) })}</p>}
      <p>{t('ui.growth.balance', { balance: formatWon(last.balanceAfter), cap: formatWon(last.cap) })}</p>
      {shown.map((a) => <p key={a.id} className="growth-achv">{t('ui.growth.achv', { name: a.name, desc: a.desc })}</p>)}
      {opened.length > shown.length && <p className="field-note">{t('ui.growth.achv_more', { count: opened.length - shown.length })}</p>}
    </section>
  )
}
