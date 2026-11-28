import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import { useRef } from 'react'
import CheckIcon from '@/components/Icon/CheckIcon'
import ChevronIcon from '@/components/Icon/ChevronIcon'
import type { Translation } from '@/itinerary/translations'
import styles from './PoemReader.module.css'

type TranslationSwitcherProps = {
  translations: Translation[]
  current: Translation
  onChange: (id: string) => void
}

const countLabel = (n: number) =>
  n === 1 ? '1 translation' : `${n} translations`

function TranslationSwitcher({
  translations,
  current,
  onChange,
}: TranslationSwitcherProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const picked = useRef(false)

  if (translations.length < 2) {
    return (
      <p className={styles.switcher}>
        <span className={styles.single}>
          Translated by{' '}
          <span className={styles.translator}>{current.translator}</span>
        </span>
        <span className={styles.countTag}>{countLabel(1)}</span>
      </p>
    )
  }

  return (
    <div className={styles.switcher}>
      <Menu
        onOpenChangeComplete={(open) => {
          // A pointer pick can leave focus elsewhere; return it to the switcher.
          if (open || !picked.current) return
          picked.current = false
          trigger.current?.focus()
        }}
      >
        <MenuTrigger ref={trigger} className={styles.switcherTrigger}>
          Translated by{' '}
          <span className={styles.translator}>{current.translator}</span>
          <span className={styles.switcherChevron}>
            <ChevronIcon direction="down" size={16} />
          </span>
        </MenuTrigger>
        <MenuContent
          className={`${styles.menu} ${styles.switcherMenu}`}
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={16}
        >
          <MenuRadioGroup
            value={current.id}
            onValueChange={(id) => {
              picked.current = true
              onChange(id)
            }}
          >
            <MenuGroupLabel className={styles.menuLabel}>
              {countLabel(translations.length)} of this poem
            </MenuGroupLabel>
            {translations.map((t) => (
              <MenuRadioItem
                key={t.id}
                value={t.id}
                label={t.translator}
                closeOnSelect
                className={styles.versionItem}
              >
                <span className={styles.versionCheck}>
                  <MenuItemIndicator>
                    <CheckIcon />
                  </MenuItemIndicator>
                </span>
                <span className={styles.versionText}>
                  <span className={styles.versionName}>{t.translator}</span>
                  <span className={styles.versionSource}>
                    {t.source ?? `“${t.title}”`}
                  </span>
                </span>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
      <span className={styles.countTag}>{countLabel(translations.length)}</span>
    </div>
  )
}

export default TranslationSwitcher
