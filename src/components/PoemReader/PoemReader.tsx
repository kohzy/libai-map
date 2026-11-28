import { createMenuController, MenuTrigger } from '@ui-sdk/react/menu'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import ChevronIcon from '@/components/Icon/ChevronIcon'
import CloseIcon from '@/components/Icon/CloseIcon'
import SpeakerIcon from '@/components/Icon/SpeakerIcon'
import StopIcon from '@/components/Icon/StopIcon'
import { matchesQuery } from '@/hooks/useMediaQuery'
import type { Stop } from '@/itinerary'
import { groupOf } from '@/itinerary/poems'
import { lineGroup, translationsOf } from '@/itinerary/translations'
import { useNarration } from '@/narration/useNarration'
import type { NarrationNotice } from '@/narration/useNarration'
import LineComparison from './LineComparison'
import LineMenu from './LineMenu'
import styles from './PoemReader.module.css'
import TranslationSwitcher from './TranslationSwitcher'

type PoemReaderProps = {
  stop: Stop
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}

const VISIBLE_ZH_LINES = 4
const COPIED_MS = 900

const NOTICES: Record<NarrationNotice, string> = {
  started: 'Narration started',
  stopped: 'Narration stopped',
  finished: 'Narration finished',
  unavailable: 'Narration isn’t available in this browser',
}

function menuOpenIn(el: Element) {
  return Boolean(el.querySelector('[data-slot="menu-content"][data-open]'))
}

function prefersReducedMotion() {
  return matchesQuery('(prefers-reduced-motion: reduce)')
}

function PoemReader({ stop, onPrev, onNext, onClose }: PoemReaderProps) {
  const firstButton = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const restoreFrame = useRef(0)

  useEffect(() => {
    // A StrictMode re-run must not restore focus early or record the reader as the opener.
    cancelAnimationFrame(restoreFrame.current)
    openerRef.current ??=
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    firstButton.current?.focus()
    return () => {
      // The opener can be inside a sheet that is still reopening, so wait a frame.
      restoreFrame.current = requestAnimationFrame(() => {
        const opener = openerRef.current
        if (opener?.isConnected) opener.focus()
      })
    }
  }, [])

  const onKeyDown = (event: KeyboardEvent) => {
    // An open menu or comparison takes Escape first; the menus close themselves
    // from a document listener, so the reader also stays open while one is open.
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      !menuOpenIn(event.currentTarget)
    ) {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <section
      aria-label="Poem reader"
      className={styles.reader}
      onKeyDown={onKeyDown}
    >
      <div className={styles.bar}>
        <button
          ref={firstButton}
          type="button"
          aria-label="Previous poem"
          className={styles.iconButton}
          onClick={onPrev}
        >
          <ChevronIcon direction="left" />
        </button>
        <button
          type="button"
          aria-label="Next poem"
          className={styles.iconButton}
          onClick={onNext}
        >
          <ChevronIcon direction="right" />
        </button>
        <span className={styles.spacer} />
        <button type="button" className={styles.closeButton} onClick={onClose}>
          <CloseIcon />
          Close
        </button>
      </div>
      <PoemBody key={stop.properties.title} stop={stop} />
    </section>
  )
}

function PoemBody({ stop }: { stop: Stop }) {
  const p = stop.properties
  const zh = p['poem-notable-zh-cn'] ?? []
  const translations = useMemo(() => translationsOf(stop), [stop])

  // Every poem starts on Ha Jin, the first translation; the choice lasts only while it's open.
  const [translationId, setTranslationId] = useState(translations[0]?.id)
  const translation =
    translations.find((t) => t.id === translationId) ?? translations[0]
  const en = translation?.lines ?? []

  const [hoverGroup, setHoverGroup] = useState<number | null>(null)
  const [focusGroup, setFocusGroup] = useState<number | null>(null)
  const [tapGroup, setTapGroup] = useState<number | null>(null)
  // The English line whose menu is open, and the line being compared.
  const [menuLine, setMenuLine] = useState<number | null>(null)
  const [compareLine, setCompareLine] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  // The English lines fade in when the reader switches versions, not on first open.
  const [swapped, setSwapped] = useState(false)
  const [lineMenu] = useState(() => createMenuController<number>())

  const narration = useNarration(stop)
  const narrating =
    narration.status === 'loading' || narration.status === 'playing'
  const narrationGroup =
    narration.line === null ? null : groupOf(stop, 'zh', narration.line)
  const enGroup = (line: number) => lineGroup(stop, translation, line)
  const pinnedLine = menuLine ?? compareLine
  const pinnedGroup = pinnedLine === null ? null : enGroup(pinnedLine)
  // Hover and keyboard focus override everything while they last. A line with its
  // menu or comparison open comes next, then narration, then a tapped Chinese line.
  const shown =
    hoverGroup ?? focusGroup ?? pinnedGroup ?? narrationGroup ?? tapGroup

  const zhColumn = useRef<HTMLDivElement>(null)
  const zhLines = useRef<(HTMLParagraphElement | null)[]>([])
  const enLines = useRef<(HTMLButtonElement | null)[]>([])
  // Lines are focusable, so a mouse click also focuses one.
  const pointerFocus = useRef(false)
  // Focus coming back to a line from its menu doesn't pair the line again.
  const menuReturn = useRef(false)
  const copiedTimer = useRef(0)

  useEffect(() => () => clearTimeout(copiedTimer.current), [])

  // Follow narration by scrolling only the Chinese column sideways. scrollIntoView
  // would also scroll the reader, pulling phones back up on every line.
  useEffect(() => {
    const column = zhColumn.current
    const line =
      narration.line === null ? null : zhLines.current[narration.line]
    if (!column || !line) return
    const view = column.getBoundingClientRect()
    const box = line.getBoundingClientRect()
    if (box.left >= view.left && box.right <= view.right) return
    // Later lines sit further left, so bring the spoken line to the right edge.
    column.scrollTo({
      left: column.scrollLeft + box.right - view.right,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }, [narration.line])

  const revealZh = (group: number) => {
    const line = zh.findIndex((_, i) => groupOf(stop, 'zh', i) === group)
    zhLines.current[line]?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  const pairingProps = (group: number, reveal: boolean) => ({
    'data-line': '',
    'data-paired': shown === group || undefined,
    'data-dimmed': (shown !== null && shown !== group) || undefined,
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      setHoverGroup(group)
      if (reveal) revealZh(group)
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') setHoverGroup(null)
    },
    onPointerDown: () => {
      pointerFocus.current = true
    },
    onFocus: () => {
      const fromPointer = pointerFocus.current
      pointerFocus.current = false
      if (menuReturn.current) {
        menuReturn.current = false
        return
      }
      if (fromPointer && narrating) return
      setFocusGroup(group)
      if (reveal) revealZh(group)
    },
    onBlur: () => setFocusGroup(null),
  })

  const zhLineProps = (line: number) => {
    const group = groupOf(stop, 'zh', line)
    return {
      ...pairingProps(group, false),
      tabIndex: 0,
      onPointerUp: (event: PointerEvent) => {
        pointerFocus.current = false
        if (event.pointerType === 'touch')
          setTapGroup((current) => (current === group ? null : group))
      },
    }
  }

  const openLineMenuAt = (
    event: MouseEvent<HTMLButtonElement>,
    line: number
  ) => {
    event.preventDefault()
    const el = event.currentTarget
    el.focus()
    lineMenu.open({ payload: line, anchor: el })
  }

  const clearTapOutsideLines = (event: PointerEvent) => {
    if (
      event.pointerType === 'touch' &&
      !(event.target as HTMLElement).closest('[data-line]')
    )
      setTapGroup(null)
  }

  const lastMenuLine = useRef<number | null>(null)

  // The ref keeps the last line after the menu clears it, for returning focus.
  const noteMenuLine = (line: number | null) => {
    lastMenuLine.current = line
    setMenuLine(line)
  }

  const onLineMenuOpenChange = (open: boolean) => {
    if (open) {
      noteMenuLine(lineMenu.getPayload() ?? null)
      return
    }
    setMenuLine(null)
    setCopied(false)
    clearTimeout(copiedTimer.current)
    menuReturn.current = true
    requestAnimationFrame(() => {
      menuReturn.current = false
    })
  }

  // When closing leaves focus on nothing, as after a pointer pick, put it back on the line.
  const onLineMenuClosed = () => {
    const line = lastMenuLine.current
    const active = document.activeElement
    if (line === null || (active && active !== document.body)) return
    menuReturn.current = true
    enLines.current[line]?.focus()
    menuReturn.current = false
  }

  const copyLine = (line: number) => {
    const text = en[line]
    const fail = () => setNotice('Copying isn’t available here')
    try {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true)
        setNotice('Line copied')
        clearTimeout(copiedTimer.current)
        copiedTimer.current = window.setTimeout(
          () => lineMenu.close(),
          COPIED_MS
        )
      }, fail)
    } catch {
      fail()
    }
  }

  const closeCompare = () => {
    const line = compareLine
    setCompareLine(null)
    if (line !== null) enLines.current[line]?.focus()
  }

  const chooseTranslation = (id: string) => {
    const next = translations.find((t) => t.id === id)
    if (!next || next.id === translation.id) return
    setTranslationId(id)
    setSwapped(true)
    setCompareLine(null)
    setHoverGroup(null)
    setNotice(`Now reading ${next.translator}`)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    if (menuOpenIn(event.currentTarget)) return
    if (compareLine !== null) {
      event.preventDefault()
      closeCompare()
    }
  }

  const moreLines = zh.length - VISIBLE_ZH_LINES

  const toggleNarration = () => {
    setTapGroup(null)
    setNotice(null)
    narration.toggle()
  }

  const status = notice ?? (narration.notice ? NOTICES[narration.notice] : '')

  return (
    <div
      className={styles.scroll}
      onPointerDown={clearTapOutsideLines}
      onKeyDown={onKeyDown}
    >
      <div className={styles.body}>
        <div className={styles.columns}>
          <div className={styles.zhColumn}>
            <div
              ref={zhColumn}
              lang="zh-Hans"
              className={styles.zh}
              tabIndex={0}
              role="region"
              aria-label={`${p['poem-notable-title-zh-cn']}, ${zh.length} lines`}
            >
              <h3 className={styles.zhTitle}>
                {p['poem-notable-title-zh-cn']}
              </h3>
              {zh.map((text, i) => (
                <p
                  key={`${i}:${text}`}
                  ref={(el) => {
                    zhLines.current[i] = el
                  }}
                  className={styles.zhLine}
                  {...zhLineProps(i)}
                >
                  {text}
                </p>
              ))}
            </div>
            {moreLines > 0 && (
              <p className={styles.hint}>
                <ChevronIcon direction="left" size={14} />
                Scroll left for {moreLines} more lines
              </p>
            )}
            <div className={styles.narration}>
              <button
                type="button"
                className={styles.narrateButton}
                aria-label={narrating ? 'Stop narration' : 'Play narration'}
                title={narrating ? 'Stop narration' : 'Play narration'}
                aria-busy={narration.status === 'loading' || undefined}
                onClick={toggleNarration}
              >
                {narrating ? <StopIcon size={22} /> : <SpeakerIcon size={22} />}
              </button>
              <p
                role="status"
                className={
                  !notice && narration.notice === 'unavailable'
                    ? styles.hint
                    : styles.visuallyHidden
                }
              >
                {status}
              </p>
            </div>
          </div>

          <div className={styles.enColumn}>
            <h2 className={styles.enTitle}>{translation?.title}</h2>
            <div
              key={translation?.id}
              className={styles.enLines}
              data-swapped={swapped || undefined}
            >
              {en.map((text, i) => (
                <div key={`${i}:${text}`} className={styles.enLineWrap}>
                  <MenuTrigger
                    controller={lineMenu}
                    payload={i}
                    ref={(el: HTMLButtonElement | null) => {
                      enLines.current[i] = el
                    }}
                    className={styles.enLine}
                    {...pairingProps(enGroup(i), true)}
                    onContextMenu={(event: MouseEvent<HTMLButtonElement>) =>
                      openLineMenuAt(event, i)
                    }
                    onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
                      // Focus the line first so closing the menu returns focus to it.
                      pointerFocus.current = true
                      event.currentTarget.focus()
                    }}
                  >
                    {text}
                  </MenuTrigger>
                  {compareLine === i && (
                    <LineComparison
                      stop={stop}
                      group={enGroup(i)}
                      current={translation}
                      translations={translations}
                      onClose={closeCompare}
                    />
                  )}
                </div>
              ))}
            </div>
            <TranslationSwitcher
              translations={translations}
              current={translation}
              onChange={chooseTranslation}
            />
            <LineMenu
              controller={lineMenu}
              otherVersions={translations.length - 1}
              copied={copied}
              onOpenChange={onLineMenuOpenChange}
              onClosed={onLineMenuClosed}
              onPayloadChange={noteMenuLine}
              onCompare={setCompareLine}
              onCopy={copyLine}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default PoemReader
