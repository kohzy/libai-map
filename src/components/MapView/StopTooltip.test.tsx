import { act, render, screen } from '@testing-library/react'
import { createAgent } from '@ui-sdk/react/agent'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useStopTooltip } from './StopTooltip'

const agent = createAgent()
const flag = { x: 200, y: 120 }

function renderTooltip() {
  const handle: { current?: ReturnType<typeof useStopTooltip> } = {}
  function Harness() {
    handle.current = useStopTooltip()
    return handle.current.tooltip
  }
  render(<Harness />)
  return {
    show: (title: string) => act(async () => handle.current!.show(title, flag)),
    hide: () => act(() => handle.current!.hide()),
  }
}

// What the tooltip reads at the moment it becomes visible.
function recordTextOnShow() {
  const shown: (string | null)[] = []
  const showPopover = HTMLElement.prototype.showPopover
  vi.spyOn(HTMLElement.prototype, 'showPopover').mockImplementation(function (
    this: HTMLElement
  ) {
    shown.push(this.textContent)
    showPopover.call(this)
  })
  return shown
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useStopTooltip', () => {
  it('shows the title of the stop the map shows it for', async () => {
    const { show } = renderTooltip()
    await show('Birth in Suyab')
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.hasAttribute('data-open')).toBe(true)
    expect(tooltip.textContent).toBe('Birth in Suyab')
  })

  it('already holds the right title when it becomes visible', async () => {
    const shown = recordTextOnShow()
    const { show, hide } = renderTooltip()
    await show('Birth in Suyab')
    await hide()
    await show('Travelling South along the Coast')
    expect(shown).toEqual([
      'Birth in Suyab',
      'Travelling South along the Coast',
    ])
  })

  it('moves to the next stop without closing in between', async () => {
    const { show } = renderTooltip()
    await show('Birth in Suyab')
    await show('Growing up in Qinglian')
    const tooltip = screen.getByRole('tooltip', { hidden: true })
    expect(tooltip.hasAttribute('data-open')).toBe(true)
    expect(tooltip.textContent).toBe('Growing up in Qinglian')
  })

  it('closes when the pointer leaves the flags', async () => {
    const { show, hide } = renderTooltip()
    await show('Birth in Suyab')
    await hide()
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
