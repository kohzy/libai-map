import { Menu, MenuContent, MenuItem, MenuItemIcon } from '@ui-sdk/react/menu'
import { useId } from 'react'
import type { MenuController } from '@ui-sdk/react/menu'
import CompareIcon from '@/components/Icon/CompareIcon'
import CopyIcon from '@/components/Icon/CopyIcon'
import styles from './PoemReader.module.css'

type LineMenuProps = {
  controller: MenuController<number>
  otherVersions: number
  copied: boolean
  onOpenChange: (open: boolean) => void
  onClosed: () => void
  onPayloadChange: (line: number) => void
  onCompare: (line: number) => void
  onCopy: (line: number) => void
}

// One menu serves every English line; the line that opened it is the payload.
function LineMenu({
  controller,
  otherVersions,
  copied,
  onOpenChange,
  onClosed,
  onPayloadChange,
  onCompare,
  onCopy,
}: LineMenuProps) {
  const labelId = useId()
  return (
    <Menu
      controller={controller}
      onOpenChange={(open) => onOpenChange(open)}
      onOpenChangeComplete={(open) => {
        if (!open) onClosed()
      }}
      onPayloadChange={(payload) => onPayloadChange(payload as number)}
    >
      <MenuContent<number>
        aria-labelledby={labelId}
        className={`${styles.menu} ${styles.lineMenu}`}
        side="bottom"
        align="start"
        sideOffset={6}
        alignOffset={-8}
        collisionPadding={16}
      >
        {(state) => {
          const line = state.payload ?? 0
          return (
            <>
              <span id={labelId} className={styles.visuallyHidden}>
                Line options
              </span>
              {otherVersions > 0 ? (
                <MenuItem
                  className={styles.menuItem}
                  onSelect={() => onCompare(line)}
                >
                  <MenuItemIcon>
                    <CompareIcon />
                  </MenuItemIcon>
                  <span className={styles.menuItemLabel}>
                    Compare this line
                  </span>
                  <span className={styles.menuItemHint}>
                    {otherVersions === 1
                      ? '1 other version'
                      : `${otherVersions} other versions`}
                  </span>
                </MenuItem>
              ) : (
                <p className={styles.menuNote}>
                  Only one translation of this poem so far.
                </p>
              )}
              <MenuItem
                className={styles.menuItem}
                closeOnSelect={false}
                onSelect={() => onCopy(line)}
              >
                <MenuItemIcon>
                  <CopyIcon />
                </MenuItemIcon>
                <span className={styles.menuItemLabel}>
                  {copied ? 'Copied' : 'Copy line'}
                </span>
              </MenuItem>
            </>
          )
        }}
      </MenuContent>
    </Menu>
  )
}

export default LineMenu
