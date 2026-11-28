import {
  Tooltip,
  TooltipArrow,
  TooltipContent,
  type createTooltipController,
} from '@ui-sdk/react/tooltip'
import styles from './MapView.module.css'

type StopTooltipController = ReturnType<typeof createTooltipController<string>>

type StopTooltipProps = {
  controller: StopTooltipController
}

// The flags are drawn on the map's canvas, so the map opens this with each flag's title and position.
function StopTooltip({ controller }: StopTooltipProps) {
  return (
    <Tooltip controller={controller}>
      <TooltipContent<string>
        side="top"
        sideOffset={6}
        collisionPadding={12}
        className={styles.stopTooltip}
        aria-label="Stop name"
      >
        {(state) => (
          <>
            {state.payload}
            <TooltipArrow className={styles.stopTooltipArrow} />
          </>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

export default StopTooltip
export type { StopTooltipController }
