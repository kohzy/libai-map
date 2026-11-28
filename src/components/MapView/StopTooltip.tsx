import type { Anchor } from '@ui-sdk/core'
import {
  createTooltipController,
  Tooltip,
  TooltipArrow,
  TooltipContent,
} from '@ui-sdk/react/tooltip'
import { useCallback, useState } from 'react'
import { flushSync } from 'react-dom'
import styles from './MapView.module.css'

// The flags are drawn on the map's canvas, so the map shows this with each flag's title and position.
function useStopTooltip() {
  const [controller] = useState(() => createTooltipController())
  const [title, setTitle] = useState('')

  // The payload reaches the content a render after the popup is shown, which flashed the previous title.
  const show = useCallback(
    (nextTitle: string, anchor: Anchor) => {
      flushSync(() => setTitle(nextTitle))
      void controller.open({ anchor })
    },
    [controller]
  )
  const hide = useCallback(() => {
    controller.close()
  }, [controller])

  const tooltip = (
    <Tooltip controller={controller}>
      <TooltipContent
        side="top"
        sideOffset={6}
        collisionPadding={12}
        className={styles.stopTooltip}
        aria-label="Stop name"
      >
        {title}
        <TooltipArrow className={styles.stopTooltipArrow} />
      </TooltipContent>
    </Tooltip>
  )

  return { tooltip, show, hide }
}

export { useStopTooltip }
