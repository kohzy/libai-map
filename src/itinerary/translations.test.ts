import { describe, expect, it } from 'vitest'
import alternates from '@/data/translations.json'
import { stops } from './index'
import { groupOf } from './poems'
import {
  HA_JIN_SOURCE,
  lineGroup,
  linesInGroup,
  translationsOf,
} from './translations'

const stopByZhTitle = (title: string) =>
  stops.find((s) => s.properties['poem-notable-title-zh-cn'] === title)

describe('translationsOf', () => {
  it('lists Ha Jin first, then the alternates for 静夜思', () => {
    const list = translationsOf(stops[13])
    expect(list.map((t) => [t.translator, t.title])).toEqual([
      ['Ha Jin', 'Reflection in a Quiet Night'],
      ['Xu Yuanchong', 'A Tranquil Night'],
      ['Shigeyoshi Obata', 'The Moon Shines Everywhere'],
      ['Shigeyoshi Obata', 'On a Quiet Night'],
    ])
    expect(list.every((t) => t.lines.length === 4)).toBe(true)
    expect(list[1].lines[0]).toBe('A bed, I see a silver light,')
    expect(new Set(list.map((t) => t.id)).size).toBe(4)
  })

  it('gives a poem without alternates only Ha Jin, with the book as source', () => {
    const list = translationsOf(stops[14])
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: 'hajin',
      translator: 'Ha Jin',
      title: 'For Meng Haoran',
      source: HA_JIN_SOURCE,
    })
    expect(list[0].lines[0]).toBe('I love Master Meng,')
  })

  it('returns nothing for a stop without a poem', () => {
    expect(translationsOf(stops[0])).toEqual([])
  })
})

describe('lineGroup and linesInGroup', () => {
  it('keeps the hand-paired groups for Ha Jin', () => {
    const stop = stops[32]
    const [haJin] = translationsOf(stop)
    haJin.lines.forEach((_, line) =>
      expect(lineGroup(stop, haJin, line)).toBe(groupOf(stop, 'en', line))
    )
  })

  it('pairs an alternate line by line with the Chinese', () => {
    const stop = stops[13]
    const xu = translationsOf(stop)[1]
    expect(lineGroup(stop, xu, 2)).toBe(2)
    expect(linesInGroup(stop, xu, 2)).toEqual([2])
  })
})

describe('translations.json', () => {
  it('keys each poem by a Chinese title in the stops data, one English line per Chinese line', () => {
    for (const [title, list] of Object.entries(alternates)) {
      const stop = stopByZhTitle(title)
      expect(stop, title).toBeTruthy()
      const zh = stop!.properties['poem-notable-zh-cn'] ?? []
      for (const t of list) expect(t.lines).toHaveLength(zh.length)
    }
  })
})
