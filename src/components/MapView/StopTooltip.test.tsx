import { act, render, screen } from '@testing-library/react'
import { createAgent } from '@ui-sdk/react/agent'
import { createTooltipController } from '@ui-sdk/react/tooltip'
import { describe, expect, it } from 'vitest'
import StopTooltip from './StopTooltip'

const agent = createAgent()
const flag = { x: 200, y: 120 }

function renderTooltip() {
  const controller = createTooltipController<string>()
  render(<StopTooltip controller={controller} />)
  return controller
}

describe('StopTooltip', () => {
  it('shows the title of the stop the map opens it for', async () => {
    const controller = renderTooltip()
    await act(async () => {
      void controller.open({ payload: 'Birth in Suyab', anchor: flag })
    })
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.hasAttribute('data-open')).toBe(true)
    expect(tooltip.textContent).toBe('Birth in Suyab')
  })

  it('moves to the next stop without closing in between', async () => {
    const controller = renderTooltip()
    await act(async () => {
      void controller.open({ payload: 'Birth in Suyab', anchor: flag })
    })
    await act(async () => {
      void controller.open({ payload: 'Growing up in Qinglian', anchor: flag })
    })
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.hasAttribute('data-open')).toBe(true)
    expect(tooltip.textContent).toBe('Growing up in Qinglian')
  })

  it('closes when the pointer leaves the flags', async () => {
    const controller = renderTooltip()
    await act(async () => {
      void controller.open({ payload: 'Birth in Suyab', anchor: flag })
    })
    act(() => {
      controller.close()
    })
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.hasAttribute('data-open')).toBe(false)
  })

  it('has a name an agent can find', () => {
    renderTooltip()
    const components = agent.snapshot().filter((entry) => !entry.offPage)
    for (const entry of components) {
      expect(
        entry.label,
        `${entry.component} ${entry.ref} has no name`
      ).toBeTruthy()
    }
    expect(components.map((entry) => entry.label)).toContain('Stop name')
  })
})
