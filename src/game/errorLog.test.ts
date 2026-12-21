import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ERRORLOG_KEY, ERRORLOG_MAX, clearErrors, listErrors, recordError } from './errorLog'

function fakeStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, String(v)) },
  }
}

beforeEach(() => { vi.stubGlobal('localStorage', fakeStorage()) })
afterEach(() => { vi.unstubAllGlobals() })

describe('오류 기록', () => {
  it('오류 메시지와 화면을 남긴다', () => {
    recordError('render', new Error('깨짐'), 'planner')
    const [rec] = listErrors()
    expect(rec.message).toBe('깨짐')
    expect(rec.source).toBe('render')
    expect(rec.screen).toBe('planner')
    expect(Date.parse(rec.at)).not.toBeNaN()
  })

  it('Error 가 아닌 값도 기록한다', () => {
    recordError('promise', 'plain text')
    recordError('promise', { code: 1 })
    expect(listErrors().map((r) => r.message)).toEqual(['plain text', '{"code":1}'])
  })

  it('기록은 상한을 넘으면 오래된 것부터 지운다', () => {
    for (let i = 0; i < ERRORLOG_MAX + 5; i++) recordError('window', new Error(`e${i}`))
    const items = listErrors()
    expect(items).toHaveLength(ERRORLOG_MAX)
    expect(items[0].message).toBe('e5')
    expect(items.at(-1)?.message).toBe(`e${ERRORLOG_MAX + 4}`)
  })

  it('긴 메시지와 스택은 잘라 낸다', () => {
    const e = new Error('x'.repeat(1000))
    recordError('window', e)
    const [rec] = listErrors()
    expect(rec.message.length).toBeLessThanOrEqual(300)
    expect(rec.stack.split('\n').length).toBeLessThanOrEqual(6)
  })

  it('지우면 비어 있다', () => {
    recordError('window', new Error('a'))
    clearErrors()
    expect(listErrors()).toEqual([])
  })

  it('깨진 저장 내용이 있어도 새로 시작한다', () => {
    localStorage.setItem(ERRORLOG_KEY, '{깨짐')
    expect(listErrors()).toEqual([])
    recordError('window', new Error('b'))
    expect(listErrors()).toHaveLength(1)
  })

  it('저장소를 쓸 수 없어도 오류를 던지지 않는다', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('막힘') },
      setItem: () => { throw new Error('막힘') },
    })
    expect(() => recordError('window', new Error('c'))).not.toThrow()
  })
})
