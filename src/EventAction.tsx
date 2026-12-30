import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { mulberry32 } from './game/rng'
import { ACTION_KINDS } from './data/eventActions'
import type { ActionKind, ActionResult } from './data/eventActions'
import { t } from './strings'
import { knifeGrade } from './game/knife'

interface Props {
  kind: ActionKind
  // 배치를 정하는 시드이다. 같은 이벤트는 같은 배치이다.
  seed: number
  // 일행 수이다. 간식 자르기에서 자를 곳 수를 정한다. 둘이면 가운데 한 번, 셋 이상이면 두 번이다.
  party?: number
  onResolve: (result: ActionResult) => void
}

const grade = (misses: number): ActionResult => (misses === 0 ? 'good' : misses === 1 ? 'ok' : 'bad')
const shuffle = <T,>(list: T[], r: () => number): T[] => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 이벤트 행동. 선택지를 고르는 대신 짧은 조작을 한 번 하고 결과가 선택지 하나로 정해진다. 실패해도 진행은 막히지 않는다.
// 세로 화면 아래쪽에서 한 손으로 끝낸다. 시간 제한이 있는 것은 시간이 지나면 가장 낮은 결과로 끝난다.
export default function EventAction({ kind, seed, party = 2, onResolve }: Props) {
  const done = useRef(false)
  const finish = (r: ActionResult) => {
    if (done.current) return
    done.current = true
    onResolve(r)
  }
  const body = (() => {
    switch (kind) {
      case 'phrase': return <FindItems seed={seed} k="phrase" onFinish={finish} />
      case 'price': return <FindItems seed={seed} k="price" onFinish={finish} />
      case 'lost': return <FindItems seed={seed} k="lost" onFinish={finish} />
      case 'bags': return <FindItems seed={seed} k="bags" onFinish={finish} />
      case 'snack': return <KnifeCut cuts={party >= 3 ? 2 : 1} onFinish={finish} />
      case 'frame': return <Slider k="frame" seed={seed} width={0.14} onFinish={finish} />
      case 'volume': return <Slider k="volume" seed={seed} width={0.2} onFinish={finish} />
      case 'detour': return <Detour seed={seed} onFinish={finish} />
      case 'umbrella': return <Umbrella onFinish={finish} />
      case 'sign': return <Sign onFinish={finish} />
      case 'queue': return <Queue seed={seed} onFinish={finish} />
      case 'saddle': return <Slider k='saddle' seed={seed} width={0.12} onFinish={finish} />
      case 'light': return <Slider k='light' seed={seed} width={0.16} onFinish={finish} />
      case 'flashlight': return <Slider k='flashlight' seed={seed} width={0.14} onFinish={finish} />
    }
  })()
  return <div className="act" data-kind={kind} role="group" aria-label={t(`dialogue.event.act.${kind}.title`)}>{body}</div>
}

// 정해진 시간이 지나면 가장 낮은 결과로 끝낸다.
function useTimeout(ms: number, onTimeout: () => void) {
  const cb = useRef(onTimeout)
  useEffect(() => { cb.current = onTimeout })
  useEffect(() => {
    const id = window.setTimeout(() => cb.current(), ms)
    return () => window.clearTimeout(id)
  }, [ms])
}

type FindKey = 'phrase' | 'price' | 'lost' | 'bags'
// 맞는 것을 짚는다. 틀리게 짚은 횟수가 적을수록 좋은 결과이다.
function FindItems({ seed, k, onFinish }: { seed: number; k: FindKey; onFinish: (r: ActionResult) => void }) {
  const items = useMemo(() => {
    const r = mulberry32(seed)
    const labels = t(`dialogue.event.act.${k}.items`).split('|')
    // 문구 표의 앞쪽 rights 개가 정답이다. 정답을 앞에 두고 화면에서는 섞는다.
    const rights = Number(t(`dialogue.event.act.${k}.rights`))
    const list = labels.map((label, i) => ({ id: i, label, right: i < rights }))
    return shuffle(list, r)
  }, [seed, k])
  const [hit, setHit] = useState<number[]>([])
  const [miss, setMiss] = useState(0)
  const rights = items.filter((i) => i.right).length
  useTimeout(k === 'lost' ? 9000 : 12000, () => onFinish('bad'))
  const tap = (id: number, right: boolean) => {
    if (hit.includes(id)) return
    if (right) {
      const next = [...hit, id]
      setHit(next)
      if (next.length >= rights) onFinish(grade(miss))
    } else {
      const m = miss + 1
      setMiss(m)
      if (m >= 2) onFinish('bad')
    }
  }
  return (
    <>
      <p className="act-rule">{t(`dialogue.event.act.${k}.rule`)}</p>
      <div className={`act-items ${k}`}>
        {items.map((i) => (
          <button key={i.id} type="button" className={`act-item ${hit.includes(i.id) ? 'hit' : ''}`} disabled={hit.includes(i.id)} data-track={`act.${k}`} onClick={() => tap(i.id, i.right)}>{i.label}</button>
        ))}
      </div>
      <p className="act-note" aria-live="polite">{t('dialogue.event.act.misses', { n: miss })}</p>
    </>
  )
}

// 간식 자르기(코덱스 기획 .report/plan-snack-cut-2026-12-30.md). 칼이 간식 위를 초당 폭의 40%로 왕복한다.
// 칼날이 표시와 겹칠 때 자르기를 누른다. 둘이면 가운데를 한 번, 셋 이상이면 왼쪽과 오른쪽 표시를 한 번씩 자른다.
// 자를 때마다 표시와의 거리로 판정하고 가장 낮은 판정이 결과이다. 4 이내 좋음, 10 이내 무난, 그 밖은 나쁨이다(간식 폭 100 기준).
const KNIFE_SPEED = 40
function KnifeCut({ cuts, onFinish }: { cuts: number; onFinish: (r: ActionResult) => void }) {
  const marks = useMemo(() => (cuts >= 2 ? [100 / 3, 200 / 3] : [50]), [cuts])
  const [x, setX] = useState(0)
  const [made, setMade] = useState<number[]>([])
  const xRef = useRef(0)
  useTimeout(9000, () => onFinish('bad'))
  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      // 0에서 100까지 갔다가 되돌아오는 삼각파이다.
      const s = (((now - start) / 1000) * KNIFE_SPEED) % 200
      xRef.current = s <= 100 ? s : 200 - s
      setX(xRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const cut = () => {
    if (made.length >= marks.length) return
    const next = [...made, xRef.current]
    setMade(next)
    if (next.length >= marks.length) onFinish(knifeGrade(next, marks))
  }
  return (
    <>
      <p className="act-rule">{t(cuts >= 2 ? 'dialogue.event.act.snack.rule_two' : 'dialogue.event.act.snack.rule')}</p>
      <div className="act-cake" aria-hidden="true">
        <span className="act-cake-body">🍰</span>
        {marks.map((m) => <i key={m} className="act-cake-mark" style={{ left: `${m}%` }} />)}
        {made.map((c, i) => <i key={i} className="act-cake-cut" style={{ left: `${c}%` }} />)}
        <span className="act-knife" style={{ left: `${x}%` }}>🔪</span>
      </div>
      <button type="button" className="act-go" data-track="act.snack" onClick={cut}>{t('dialogue.event.act.snack.go')}</button>
    </>
  )
}

// 움직이는 값을 목표 띠 안에 맞춘다. 사진 구도와 소음 줄이기가 쓴다.
const SLIDER_ICON: Record<string, string> = { frame: '🖼️', volume: '🔊', saddle: '🚲', light: '💡', flashlight: '🔦' }
function Slider({ k, seed, width, onFinish }: { k: 'frame' | 'volume' | 'saddle' | 'light' | 'flashlight'; seed: number; width: number; onFinish: (r: ActionResult) => void }) {
  const target = useMemo(() => 0.25 + mulberry32(seed)() * 0.5, [seed])
  const [v, setV] = useState(k === 'volume' ? 0.9 : 0.1)
  useTimeout(15000, () => onFinish('bad'))
  const confirm = () => {
    const d = Math.abs(v - target)
    onFinish(d <= width / 2 ? 'good' : d <= width ? 'ok' : 'bad')
  }
  return (
    <>
      <p className="act-rule">{t(`dialogue.event.act.${k}.rule`)}</p>
      <div className="act-slider">
        <div className="act-band" style={{ left: `${(target - width / 2) * 100}%`, width: `${width * 100}%` }} aria-hidden="true" />
        <span className="act-knob" style={{ left: `${v * 100}%` }} aria-hidden="true">{SLIDER_ICON[k]}</span>
        <input type="range" min={0} max={100} value={Math.round(v * 100)} aria-label={t(`dialogue.event.act.${k}.title`)} data-track={`act.${k}`} onChange={(e) => setV(Number(e.target.value) / 100)} />
      </div>
      <button type="button" className="act-go" data-track={`act.${k}.go`} onClick={confirm}>{t(`dialogue.event.act.${k}.go`)}</button>
    </>
  )
}

// 막힌 칸을 돌아 도착 칸까지 이어서 누른다. 네 칸이면 좋고 여섯 칸 이하면 무난하다.
function Detour({ seed, onFinish }: { seed: number; onFinish: (r: ActionResult) => void }) {
  const blocked = useMemo(() => [4, 1, 3][Math.floor(mulberry32(seed)() * 3)], [seed])
  const START = 6
  const END = 2
  const [path, setPath] = useState<number[]>([START])
  useTimeout(20000, () => onFinish('bad'))
  const last = path[path.length - 1]
  const near = (a: number, b: number) => Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1
  const step = (c: number) => {
    if (c === blocked || path.includes(c) || !near(last, c)) return
    const next = [...path, c]
    setPath(next)
    if (c === END) onFinish(next.length - 1 <= 4 ? 'good' : next.length - 1 <= 6 ? 'ok' : 'bad')
  }
  return (
    <>
      <p className="act-rule">{t('dialogue.event.act.detour.rule')}</p>
      <div className="act-grid">
        {Array.from({ length: 9 }, (_, c) => (
          <button key={c} type="button" className={`act-cell ${c === blocked ? 'blocked' : ''} ${path.includes(c) ? 'on' : ''}`} disabled={c === blocked} data-track="act.detour" onClick={() => step(c)}>
            {c === blocked ? '🚧' : c === START ? '🧑' : c === END ? '🏁' : path.includes(c) ? '·' : ''}
          </button>
        ))}
      </div>
      <button type="button" className="act-go ghost" onClick={() => setPath([START])}>{t('dialogue.event.act.detour.reset')}</button>
    </>
  )
}

// 우산을 손님에게 끌어다 놓는다. 빨리 건넬수록 좋다. 단추로 건네도 되지만 느린 결과이다.
function Umbrella({ onFinish }: { onFinish: (r: ActionResult) => void }) {
  const t0 = useRef(0)
  useEffect(() => { t0.current = performance.now() }, [])
  const target = useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const drag = useRef(false)
  useTimeout(10000, () => onFinish('bad'))
  const rel = (e: PointerEvent) => {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  const up = (e: PointerEvent) => {
    if (!drag.current) return
    drag.current = false
    const g = target.current?.getBoundingClientRect()
    if (g && e.clientX >= g.left - 20 && e.clientX <= g.right + 20 && e.clientY >= g.top - 20 && e.clientY <= g.bottom + 20) onFinish((performance.now() - t0.current) / 1000 < 5 ? 'good' : 'ok')
    else setPos(null)
  }
  return (
    <>
      <p className="act-rule">{t('dialogue.event.act.umbrella.rule')}</p>
      <div className="act-umb" onPointerMove={(e) => { if (drag.current) setPos(rel(e)) }} onPointerUp={up} onPointerCancel={up}>
        <span className="act-guest" ref={target} aria-hidden="true">🧍</span>
        <span className="act-umbrella" style={pos ? { left: pos.x, top: pos.y, position: 'absolute', transform: 'translate(-50%, -50%)' } : undefined} onPointerDown={(e) => { drag.current = true; ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); const p = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect(); setPos({ x: e.clientX - p.left, y: e.clientY - p.top }) }} role="img" aria-label={t('dialogue.event.act.umbrella.item')}>☂️</span>
      </div>
      <button type="button" className="act-go ghost" data-track="act.umbrella.go" onClick={() => onFinish('ok')}>{t('dialogue.event.act.umbrella.go')}</button>
    </>
  )
}

// 김 서린 안내판을 문질러 닦는다. 여섯 칸을 모두 닦으면 끝난다. 6초 안에 닦으면 좋은 결과이다.
function Sign({ onFinish }: { onFinish: (r: ActionResult) => void }) {
  const t0 = useRef(0)
  useEffect(() => { t0.current = performance.now() }, [])
  const [wiped, setWiped] = useState<number[]>([])
  const drag = useRef(false)
  useTimeout(12000, () => onFinish('bad'))
  const wipe = (c: number) => {
    if (wiped.includes(c)) return
    const next = [...wiped, c]
    setWiped(next)
    if (next.length >= 6) onFinish((performance.now() - t0.current) / 1000 < 6 ? 'good' : 'ok')
  }
  return (
    <>
      <p className="act-rule">{t('dialogue.event.act.sign.rule')}</p>
      {/* 터치는 처음 누른 칸이 손가락을 잡고 있어 다른 칸에 들어가는 신호가 오지 않는다. 손가락 아래 칸을 좌표로 찾아 닦는다. */}
      <div
        className="act-sign"
        onPointerDown={(e) => {
          drag.current = true
          ;(e.target as Element).releasePointerCapture?.(e.pointerId)
          const cell = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-cell]')
          if (cell) wipe(Number(cell.getAttribute('data-cell')))
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const cell = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-cell]')
          if (cell) wipe(Number(cell.getAttribute('data-cell')))
        }}
        onPointerUp={() => { drag.current = false }}
        onPointerCancel={() => { drag.current = false }}
      >
        {Array.from({ length: 6 }, (_, c) => (
          <button key={c} type="button" data-cell={c} className={`act-fog ${wiped.includes(c) ? 'clear' : ''}`} data-track="act.sign" onClick={() => wipe(c)} aria-label={t('dialogue.event.act.sign.cell', { n: c + 1 })}>{wiped.includes(c) ? t(`dialogue.event.act.sign.word_${c}`) : ''}</button>
        ))}
      </div>
    </>
  )
}

// 줄이 줄어드는 동안 호출 단추를 누르고 있다가 표시 근처에서 놓는다.
function Queue({ seed, onFinish }: { seed: number; onFinish: (r: ActionResult) => void }) {
  const mark = useMemo(() => 15 + Math.floor(mulberry32(seed)() * 20), [seed])
  const [bar, setBar] = useState(100)
  const holding = useRef(false)
  // 누르고 있는 동안 단추가 눌린 모양을 유지한다. 길게 누르면 브라우저가 눌림 표시를 풀기 때문이다.
  const [held, setHeld] = useState(false)
  const barRef = useRef(100)
  useEffect(() => {
    const id = window.setInterval(() => {
      barRef.current = Math.max(0, barRef.current - 1.2)
      setBar(barRef.current)
      if (barRef.current <= 0) { window.clearInterval(id); onFinish('bad') }
    }, 50)
    return () => window.clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const release = () => {
    if (!holding.current) return
    holding.current = false
    setHeld(false)
    const d = Math.abs(barRef.current - mark)
    onFinish(d <= 8 ? 'good' : d <= 20 ? 'ok' : 'bad')
  }
  return (
    <>
      <p className="act-rule">{t('dialogue.event.act.queue.rule')}</p>
      <div className="act-queue" aria-hidden="true">
        <span className="act-qfill" style={{ width: `${bar}%` }} />
        <i className="act-qmark" style={{ left: `${mark}%` }} />
      </div>
      <button type="button" className={`act-go act-hold ${held ? 'held' : ''}`} data-track="act.queue" onContextMenu={(e) => e.preventDefault()} onPointerDown={(e) => { holding.current = true; setHeld(true); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId) }} onPointerUp={release} onPointerCancel={release} onKeyDown={(e) => { if (e.key === ' ') { holding.current = true; setHeld(true) } }} onKeyUp={(e) => { if (e.key === ' ') release() }}>{t('dialogue.event.act.queue.go')}</button>
    </>
  )
}

export { ACTION_KINDS }
