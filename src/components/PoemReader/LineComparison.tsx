import CloseIcon from '@/components/Icon/CloseIcon'
import type { Stop } from '@/itinerary'
import { linesOf } from '@/itinerary/poems'
import { linesInGroup } from '@/itinerary/translations'
import type { Translation } from '@/itinerary/translations'
import styles from './PoemReader.module.css'

type LineComparisonProps = {
  stop: Stop
  group: number
  current: Translation
  translations: Translation[]
  onClose: () => void
}

// Two versions by one translator are told apart by their English titles.
function versionLabel(t: Translation, all: Translation[]) {
  const shared = all.filter((u) => u.translator === t.translator).length > 1
  return shared ? `${t.translator}, “${t.title}”` : t.translator
}

function LineComparison({
  stop,
  group,
  current,
  translations,
  onClose,
}: LineComparisonProps) {
  const zh = stop.properties['poem-notable-zh-cn'] ?? []
  const source = linesOf(stop, 'zh', group).map((j) => zh[j])
  const others = translations.flatMap((t) => {
    if (t.id === current.id) return []
    const lines = linesInGroup(stop, t, group).map((k) => t.lines[k])
    return lines.length
      ? [
          {
            id: t.id,
            by: versionLabel(t, translations),
            text: lines.join(' / '),
          },
        ]
      : []
  })

  return (
    <div
      role="region"
      aria-label="Other versions of this line"
      className={styles.compare}
    >
      <div className={styles.compareHead}>
        <p lang="zh-Hans" className={styles.compareSource}>
          {source.join(' ')}
        </p>
        <button
          type="button"
          aria-label="Close comparison"
          className={styles.compareClose}
          onClick={onClose}
        >
          <CloseIcon size={16} />
        </button>
      </div>
      {others.map((o) => (
        <div key={o.id} className={styles.compareVersion}>
          <p className={styles.compareBy}>{o.by}</p>
          <p className={styles.compareText}>{o.text}</p>
        </div>
      ))}
    </div>
  )
}

export default LineComparison
