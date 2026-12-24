import { describe, expect, it } from 'vitest'
import { createGuest, guestDefs } from '../data/guests'
import { places } from '../data/places'
import { t } from '../strings'
import { streamRng } from './rng'
import { TALK_CLUE_AT, TALK_MAX_ASKS, TOPICS, clueDue, hiddenClue, knownPrefs, recommended, revealFor, talkGroup, variantOf } from './talk'

const TAGS = ['food', 'shopping', 'photo', 'nature', 'rest', 'history', 'family', 'experience']
const guestOf = (id: string, seed = 1) => createGuest(guestDefs.find((d) => d.id === id)!, 5, streamRng(seed, 'guest'))

describe('손님과의 대화', () => {
  it('화제는 여섯 장이고 장소 선호 태그 여덟 개를 빠짐없이 덮는다', () => {
    expect(TOPICS).toHaveLength(6)
    expect(TOPICS.flatMap((x) => x.tags).sort()).toEqual([...TAGS].sort())
    expect(TALK_MAX_ASKS).toBe(4)
  })

  it('모든 화제를 물으면 선호 셋과 숙소 선호를 모두 알게 된다', () => {
    for (const d of guestDefs) {
      const g = createGuest(d, 5, streamRng(3, 'guest'))
      const k = knownPrefs(g, TOPICS.map((x) => x.id))
      expect(k.tags.sort()).toEqual([...g.preferredTags].sort())
      expect(k.lodging).toBe(true)
    }
  })

  it('묻지 않은 선호는 알 수 없다', () => {
    const g = guestOf('family')
    expect(knownPrefs(g, [])).toEqual({ tags: [], lodging: false })
    const k = knownPrefs(g, ['lodging'])
    expect(k.tags).toEqual([])
    expect(k.lodging).toBe(true)
  })

  it('화제가 드러내는 태그는 손님의 선호 태그뿐이다', () => {
    const g = guestOf('couple')
    for (const topic of TOPICS) for (const tag of revealFor(g, topic.id).tags) expect(g.preferredTags).toContain(tag)
    expect(revealFor(g, 'nothing')).toEqual({ tags: [], lodging: false })
  })

  it('추천 장소는 알게 된 선호에만 붙는다', () => {
    const g = guestOf('solo-m')
    expect(recommended(g, [])).toEqual([])
    const all = recommended(g, TOPICS.map((x) => x.id))
    expect(all.map((r) => r.tag).sort()).toEqual([...g.preferredTags].sort())
    for (const r of all) expect(places.find((p) => p.id === r.placeId)?.tags).toContain(r.tag)
  })

  it('숨은 장소 단서는 구역과 대표 태그이고 단서 순서는 한 번뿐이다', () => {
    const g = guestOf('family', 4)
    const c = hiddenClue(g)!
    const p = places.find((x) => x.id === g.hiddenPlace)!
    expect(c.zoneId).toBe(p.zoneId)
    expect(c.tag).toBe(p.tags[0])
    expect([1, 2, 3, 4].filter(clueDue)).toEqual([TALK_CLUE_AT])
  })

  it('괴짜 손님은 혼자 여행자의 말투를 쓰고 변형은 같은 입력에 같다', () => {
    expect(talkGroup(guestOf('riddle'))).toBe('solo')
    expect(talkGroup(guestOf('family'))).toBe('family')
    const g = guestOf('couple')
    expect(variantOf(g, 'photo')).toBe(variantOf(g, 'photo'))
    expect([0, 1]).toContain(variantOf(g, 'rest'))
  })

  it('필요한 대사가 문구 표에 모두 있다', () => {
    const miss: string[] = []
    const need = (k: string) => { if (t(k) === k) miss.push(k) }
    for (const grp of ['family', 'couple', 'solo']) {
      for (const v of [0, 1]) need(`dialogue.talk.greet.${grp}.${v}`)
      for (const tag of TAGS) for (const v of [0, 1]) need(`dialogue.talk.ans.${grp}.${tag}.${v}`)
    }
    for (const topic of TOPICS) {
      need(`dialogue.talk.ask.${topic.id}`)
      if (topic.id !== 'lodging') for (const v of [0, 1]) need(`dialogue.talk.none.${topic.id}.${v}`)
    }
    for (const type of ['hotel', 'resort', 'guesthouse', 'pension']) for (const v of [0, 1]) need(`dialogue.talk.lodging.${type}.${v}`)
    expect(miss).toEqual([])
  })
})
