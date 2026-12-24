import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { MENU_PAGES, MENU_SECS, makeMenu, menuScore } from './game/menuBook'
import type { Food } from './game/menuBook'
import { useMiniFx } from './miniFxContext'
import { t } from './strings'

interface Props {
  rule: string
}

// 음식 사진이 있으면 쓰고 없으면 이모지로 대신한다. 사진은 assets/minigame/menu/foods 에서 자동 반영된다.
const files = import.meta.glob('../assets/minigame/menu/**/*.{webp,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const art = (path: string): string | undefined => files[`../assets/minigame/menu/${path}.webp`] ?? files[`../assets/minigame/menu/${path}.png`]

const SWIPE_MIN = 40

// 메뉴판 고르기. 손님이 말한 음식을 위에 보여 주고 책처럼 넘기는 메뉴판에서 같은 음식 사진을 누른다. 한 번에 한 쪽씩 보이고 쓸거나 화살표로 넘긴다.
export default function MenuBook({ rule }: Props) {
  const fx = useMiniFx()
  const nowOf = fx.now
  const menu = useMemo(() => makeMenu(), [])
  const [page, setPage] = useState(0)
  const [flip, setFlip] = useState<'next' | 'prev' | null>(null)
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [found, setFound] = useState(false)
  const [left, setLeft] = useState(MENU_SECS)
  const [shake, setShake] = useState<string | null>(null)
  const start = useRef(-1)
  const finished = found || left <= 0 || fx.expired
  const score = menuScore(found, wrongIds.length, left)

  useEffect(() => {
    if (finished) return
    if (start.current < 0) start.current = nowOf()
    let raf = 0
    const tick = () => {
      const rest = Math.max(0, MENU_SECS - (nowOf() - start.current) / 1000)
      setLeft(rest)
      if (rest > 0) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [finished, nowOf])

  useEffect(() => { if (finished) fx.end(found, { text: found ? t('minigame.menu.success', { score }) : t('minigame.menu.fail', { score }), score: score }) }, [finished]) // eslint-disable-line react-hooks/exhaustive-deps

  const turn = (dir: 1 | -1) => {
    const next = page + dir
    if (finished || next < 0 || next >= MENU_PAGES) return
    setFlip(dir > 0 ? 'next' : 'prev')
    setPage(next)
    window.setTimeout(() => setFlip(null), 380)
  }
  const down = useRef<number | null>(null)
  const onDown = (e: PointerEvent) => { down.current = e.clientX }
  const onUp = (e: PointerEvent) => {
    const x0 = down.current
    down.current = null
    if (x0 === null) return
    const dx = e.clientX - x0
    if (Math.abs(dx) >= SWIPE_MIN) turn(dx < 0 ? 1 : -1)
  }

  const pick = (food: Food) => {
    if (finished || wrongIds.includes(food.id)) return
    if (food.id === menu.target.id) { setFound(true); fx.roundResult(true); return }
    setWrongIds((w) => [...w, food.id])
    setShake(food.id)
    window.setTimeout(() => setShake(null), 400)
    fx.roundResult(false)
  }

  const photo = (f: Food) => art(`foods/${f.id}`)
  return (
    <div className="mini-game">
      <p className="mini-rule">{rule}</p>
      <div className="mini-timer" aria-hidden="true"><span style={{ width: `${(left / MENU_SECS) * 100}%` }} /></div>
      <div className="menu-order" aria-label={t('minigame.menu.order_label')}>
        <span className="menu-order-title">{t('minigame.menu.order')}</span>
        <span className="menu-order-food">{photo(menu.target) ? <img src={photo(menu.target)} alt="" draggable={false} /> : menu.target.emoji}</span>
        <strong>{menu.target.name}</strong>
      </div>
      <div className="menu-book" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null }} role="group" aria-label={t('minigame.menu.book_label', { page: page + 1, total: MENU_PAGES })}>
        <span className="menu-spine" aria-hidden="true" />
        <div className={`menu-page ${flip ? `flip-${flip}` : ''}`} key={page}>
          <p className="menu-page-title">{t('minigame.menu.page', { page: page + 1, total: MENU_PAGES })}</p>
          <div className="menu-grid">
            {menu.pages[page].map((f) => (
              <button key={f.id} type="button" className={`menu-item ${wrongIds.includes(f.id) ? 'wrong' : ''} ${shake === f.id ? 'shake' : ''} ${found && f.id === menu.target.id ? 'right' : ''}`} disabled={finished || wrongIds.includes(f.id)} aria-label={f.name} data-track="menu.pick" onClick={() => pick(f)}>
                {photo(f) ? <img src={photo(f)} alt="" draggable={false} /> : <span className="menu-emoji">{f.emoji}</span>}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="menu-turn prev" aria-label={t('minigame.menu.prev')} disabled={page === 0 || finished} onClick={() => turn(-1)}>◀</button>
        <button type="button" className="menu-turn next" aria-label={t('minigame.menu.next')} disabled={page === MENU_PAGES - 1 || finished} onClick={() => turn(1)}>▶</button>
      </div>
      <div className="menu-dots" aria-hidden="true">{Array.from({ length: MENU_PAGES }, (_p, i) => <span key={i} className={i === page ? 'on' : ''} />)}</div>
    </div>
  )
}
