import alternates from '@/data/translations.json'
import { groupOf } from './poems'
import type { Stop } from './types'

export type Translation = {
  id: string
  translator: string
  title: string
  lines: string[]
  source?: string
}

export const HA_JIN_SOURCE = 'The Banished Immortal: A Life of Li Bai, 2019'

const HA_JIN_ID = 'hajin'

const ALTERNATES: Record<string, Translation[] | undefined> = alternates

// Ha Jin's version comes from the book and is always first. Other versions are
// keyed by the poem's Chinese title in translations.json.
export function translationsOf(stop: Stop): Translation[] {
  const p = stop.properties
  if (!p['poem-trans-hajin-en']?.length) return []
  const haJin: Translation = {
    id: HA_JIN_ID,
    translator: 'Ha Jin',
    title: p['poem-trans-title-hajin-en'] ?? '',
    lines: p['poem-trans-hajin-en'],
    source: HA_JIN_SOURCE,
  }
  return [haJin, ...(ALTERNATES[p['poem-notable-title-zh-cn'] ?? ''] ?? [])]
}

// Ha Jin's lines use the hand-paired groups; other versions follow the Chinese line by line.
export function lineGroup(stop: Stop, t: Translation, line: number): number {
  return groupOf(stop, t.id === HA_JIN_ID ? 'en' : 'zh', line)
}

export function linesInGroup(
  stop: Stop,
  t: Translation,
  group: number
): number[] {
  return t.lines.flatMap((_, line) =>
    lineGroup(stop, t, line) === group ? [line] : []
  )
}
