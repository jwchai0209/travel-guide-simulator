import { describe, expect, it } from 'vitest'
import { balance, orFloor } from './balance'
import labels from './balance.labels.json'

type Tree = { [key: string]: unknown }

// 표의 모든 경로에 설명이 있는지 본다. 설명이 글자이면 그 아래 전체를 덮는다.
function missingLabels(value: unknown, label: unknown, path: string, out: string[]) {
  if (typeof label === 'string') return
  if (!label || typeof label !== 'object') { out.push(path); return }
  if (!value || typeof value !== 'object' || Array.isArray(value)) { out.push(`${path} (설명이 더 깊다)`); return }
  for (const key of Object.keys(value as Tree)) missingLabels((value as Tree)[key], (label as Tree)[key], `${path}.${key}`, out)
}

function extraLabels(value: unknown, label: unknown, path: string, out: string[]) {
  if (!label || typeof label !== 'object') return
  for (const key of Object.keys(label as Tree)) {
    const v = value && typeof value === 'object' ? (value as Tree)[key] : undefined
    if (v === undefined) { out.push(`${path}.${key}`); continue }
    extraLabels(v, (label as Tree)[key], `${path}.${key}`, out)
  }
}

describe('밸런스 표', () => {
  it('표의 모든 항목에 설명이 있다', () => {
    const missing: string[] = []
    missingLabels(balance, labels, 'balance', missing)
    expect(missing).toEqual([])
  })

  it('설명이 가리키는 항목이 표에 있다', () => {
    const extra: string[] = []
    extraLabels(balance, labels, 'balance', extra)
    expect(extra).toEqual([])
  })

  it('수치는 유한한 숫자이다', () => {
    const bad: string[] = []
    const walk = (v: unknown, path: string) => {
      if (typeof v === 'number') { if (!Number.isFinite(v)) bad.push(path) } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`))
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v as Tree)) walk(x, `${path}.${k}`)
    }
    walk(balance, 'balance')
    expect(bad).toEqual([])
  })

  it('하한 없음은 null 로 적고 코드가 마이너스 무한대로 바꾼다', () => {
    expect(orFloor(null)).toBe(-Infinity)
    expect(orFloor(3)).toBe(3)
    for (const table of [balance.proposal.staminaTable, balance.proposal.budgetTable, balance.proposal.preferenceTable]) {
      expect(table.at(-1)?.from).toBeNull()
    }
    expect(balance.proposal.reactionCuts.at(-1)?.from).toBeNull()
  })

  it('가이드비 팁과 고정비 배율은 등급이 높을수록 크거나 같다', () => {
    for (const r of [balance.settlement.fee.tipPerPerson, balance.settlement.fee.fixedRate]) {
      const v = [r.S, r.A, r.B, r.C, r.D, r.F]
      expect(v).toEqual([...v].sort((a, b) => b - a))
    }
  })

  it('등급 경계는 내림차순이다', () => {
    const cuts = balance.settlement.gradeCuts.map(([, n]) => Number(n))
    expect(cuts).toEqual([...cuts].sort((a, b) => b - a))
  })

  it('점수 표는 위에서 아래로 기준이 낮아진다', () => {
    for (const table of [balance.proposal.staminaTable, balance.proposal.budgetTable, balance.proposal.preferenceTable]) {
      const froms = table.slice(0, -1).map((r) => Number(r.from))
      expect(froms).toEqual([...froms].sort((a, b) => b - a))
    }
  })

  it('하루 시각이 올바른 순서이다', () => {
    const i = balance.itinerary
    expect(i.dayStartMinute).toBeLessThan(i.dayEndMinute)
    expect(i.dayEndMinute).toBeLessThanOrEqual(24 * 60)
    expect(i.snapMinutes).toBeLessThanOrEqual(i.slotMinutes)
  })
})
