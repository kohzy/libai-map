import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NarrationCallbacks } from '@/narration/engines'
import { openStop, renderApp } from '@/test/renderApp'

// jsdom cannot play audio, so the tests drive narration line by line.
// It also treats open popups as hidden, so menu queries pass `hidden: true`.
const engine = vi.hoisted(() => ({
  callbacks: null as NarrationCallbacks | null,
  stop: vi.fn(),
}))
vi.mock('@/narration/engines', () => ({
  playClips: (
    _audio: unknown,
    _urls: unknown,
    callbacks: NarrationCallbacks
  ) => {
    engine.callbacks = callbacks
    return { stop: engine.stop }
  },
  speakLines: vi.fn(),
  findChineseVoice: vi.fn(async () => null),
  preloadVoices: vi.fn(),
  unlockSpeech: vi.fn(),
}))

afterEach(() => {
  engine.callbacks = null
  engine.stop.mockClear()
  vi.restoreAllMocks()
})

async function openPoemAt(title: string) {
  const app = renderApp()
  await openStop(app.user, title)
  await app.user.click(
    app.screen.getByRole('button', { name: /Read the poem/ })
  )
  return {
    ...app,
    reader: app.screen.getByRole('region', { name: 'Poem reader' }),
  }
}

function lines(reader: HTMLElement, lang: 'zh' | 'en') {
  const zh = within(reader).getByRole('region', { name: /lines$/ })
  const all = [...reader.querySelectorAll<HTMLElement>('[data-line]')]
  return all.filter((line) =>
    lang === 'zh' ? zh.contains(line) : !zh.contains(line)
  )
}

const hover = (el: HTMLElement) =>
  fireEvent.pointerEnter(el, { pointerType: 'mouse' })

describe('poem reader', () => {
  it('shows the poem in both languages with the reader controls', async () => {
    const { screen, reader } = await openPoemAt(
      'Sick and Destitute in Yangzhou'
    )
    expect(
      within(reader).getByRole('heading', {
        name: 'Reflection in a Quiet Night',
      })
    ).toBeTruthy()
    expect(within(reader).getByText('静夜思')).toBeTruthy()
    const controls = within(reader)
      .getAllByRole('button')
      .filter((b) => !b.hasAttribute('data-line'))
      .map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())
    expect(controls).toEqual([
      'Previous poem',
      'Next poem',
      'Close',
      'Play narration',
      'Translated by Ha Jin',
    ])
    expect(lines(reader, 'en').every((l) => l.tagName === 'BUTTON')).toBe(true)
    expect(within(reader).queryByText(/From stop/)).toBeNull()
    expect(within(reader).queryByText(/Poem \d+ of/)).toBeNull()
    expect(screen.getByTestId('map').closest('[data-hidden]')).toBeTruthy()
  })

  it('shows the scroll hint only for poems longer than four Chinese lines', async () => {
    const first = await openPoemAt('Learning from Monk Jun at Mount Emei')
    expect(within(first.reader).queryByText(/Scroll left/)).toBeNull()
    await first.user.click(
      within(first.reader).getByRole('button', { name: 'Close' })
    )
    await openStop(first.user, 'Stop 15:')
    await first.user.click(
      first.screen.getByRole('button', { name: /Read the poem/ })
    )
    expect(first.screen.getByText('Scroll left for 4 more lines')).toBeTruthy()
  })

  it('pairs lines across languages on hover and focus', async () => {
    const { reader } = await openPoemAt('Visiting the reclusive Meng Haoran')
    const en = lines(reader, 'en')
    const zh = lines(reader, 'zh')
    hover(en[1])
    expect(zh[1].hasAttribute('data-paired')).toBe(true)
    expect(en[1].hasAttribute('data-paired')).toBe(true)
    expect(zh[0].hasAttribute('data-dimmed')).toBe(true)
  })

  it('uses the hand-paired groups for stops 33 and 28', async () => {
    const app = await openPoemAt('Withdrawing from Politics')
    fireEvent.focus(lines(app.reader, 'en')[0])
    expect(
      lines(app.reader, 'zh')
        .slice(0, 2)
        .every((l) => l.hasAttribute('data-paired'))
    ).toBe(true)
    expect(lines(app.reader, 'zh')[2].hasAttribute('data-paired')).toBe(false)

    await app.user.click(
      within(app.reader).getByRole('button', { name: 'Close' })
    )
    await openStop(app.user, 'Stop 28:')
    await app.user.click(
      app.screen.getByRole('button', { name: /Read the poem/ })
    )
    const reader = app.screen.getByRole('region', { name: 'Poem reader' })
    hover(lines(reader, 'zh')[1])
    expect(
      lines(reader, 'en').map((l) => l.hasAttribute('data-paired'))
    ).toEqual([
      false,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ])
  })

  it('steps between poems, wrapping at both ends', async () => {
    const app = await openPoemAt('Sick and Destitute in Yangzhou')
    await app.user.click(
      within(app.reader).getByRole('button', { name: 'Next poem' })
    )
    expect(
      within(app.reader).getByRole('heading', { name: 'For Meng Haoran' })
    ).toBeTruthy()

    await app.user.click(
      within(app.reader).getByRole('button', { name: 'Close' })
    )
    await openStop(app.user, 'Stop 4:')
    await app.user.click(
      app.screen.getByRole('button', { name: /Read the poem/ })
    )
    const reader = app.screen.getByRole('region', { name: 'Poem reader' })
    await app.user.click(
      within(reader).getByRole('button', { name: 'Previous poem' })
    )
    expect(
      within(reader).getByRole('heading', { name: 'The Final Song' })
    ).toBeTruthy()
  })

  it('moves focus in on open and back to the poem card on Escape, with the map back', async () => {
    const app = renderApp()
    await openStop(app.user, 'Sick and Destitute in Yangzhou')
    const card = app.screen.getByRole('button', { name: /Read the poem/ })
    await app.user.click(card)
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      'Previous poem'
    )
    const map = app.screen.getByTestId('map')

    await app.user.keyboard('{Escape}')
    expect(app.screen.queryByRole('region', { name: 'Poem reader' })).toBeNull()
    expect(app.screen.getByTestId('map')).toBe(map)
    expect(map.closest('[data-hidden]')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(card))
  })
})

const paired = (els: HTMLElement[]) =>
  els.map((l) => l.hasAttribute('data-paired'))

async function startNarration(title: string) {
  const app = await openPoemAt(title)
  const button = within(app.reader).getByRole('button', {
    name: 'Play narration',
  })
  await app.user.click(button)
  const narrate = (line: number) => act(() => engine.callbacks?.onLine(line))
  return { ...app, button, narrate }
}

describe('poem narration', () => {
  it('swaps the audio button for a stop button and keeps focus on it', async () => {
    const { button } = await startNarration('Sick and Destitute in Yangzhou')
    expect(button.getAttribute('aria-label')).toBe('Stop narration')
    expect(button.textContent).toBe('')
    expect(document.activeElement).toBe(button)
  })

  it('gives the narrated line the hover highlight in both languages', async () => {
    const { reader, narrate } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    narrate(1)
    expect(paired(lines(reader, 'zh'))).toEqual([false, true, false, false])
    expect(paired(lines(reader, 'en'))).toEqual([false, true, false, false])
    expect(lines(reader, 'zh')[0].hasAttribute('data-dimmed')).toBe(true)
  })

  it('highlights by the hand-paired groups on stop 33', async () => {
    const { reader, narrate } = await startNarration(
      'Withdrawing from Politics'
    )
    narrate(1)
    expect(paired(lines(reader, 'zh')).slice(0, 3)).toEqual([true, true, false])
    expect(paired(lines(reader, 'en')).slice(0, 2)).toEqual([true, false])
  })

  it('lets a hover take over and gives the highlight back when it leaves', async () => {
    const { reader, narrate } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    narrate(1)
    const en = lines(reader, 'en')
    hover(en[3])
    expect(paired(en)).toEqual([false, false, false, true])
    fireEvent.pointerLeave(en[3], { pointerType: 'mouse' })
    expect(paired(en)).toEqual([false, true, false, false])
  })

  it('pins a clicked line while its menu is open, then gives narration the highlight back', async () => {
    const { reader, narrate, user, button } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    narrate(1)
    const en = lines(reader, 'en')
    await user.click(en[3])
    fireEvent.pointerLeave(en[3], { pointerType: 'mouse' })
    expect(paired(en)).toEqual([false, false, false, true])
    expect(button.getAttribute('aria-label')).toBe('Stop narration')
    await user.keyboard('{Escape}')
    expect(paired(lines(reader, 'en'))).toEqual([false, true, false, false])
  })

  it('scrolls the Chinese column sideways to a later line without moving the page', async () => {
    const { reader, narrate } = await startNarration(
      'Withdrawing from Politics'
    )
    const column = within(reader).getByRole('region', { name: /lines$/ })
    const rect = (left: number, right: number) =>
      ({ left, right, top: 0, bottom: 0, width: right - left }) as DOMRect
    vi.spyOn(column, 'getBoundingClientRect').mockReturnValue(rect(0, 260))
    vi.spyOn(lines(reader, 'zh')[6], 'getBoundingClientRect').mockReturnValue(
      rect(-200, -140)
    )
    const scrollTo = vi.fn()
    column.scrollTo = scrollTo
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView')
    narrate(6)
    expect(scrollTo).toHaveBeenCalledOnce()
    expect(scrollTo.mock.calls[0][0].left).toBe(-400)
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('clears the highlight and returns to the audio button on stop', async () => {
    const { reader, button, narrate, user } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    narrate(2)
    await user.click(button)
    expect(engine.stop).toHaveBeenCalled()
    expect(button.getAttribute('aria-label')).toBe('Play narration')
    expect(
      reader.querySelectorAll('[data-paired], [data-dimmed]')
    ).toHaveLength(0)
  })

  it('returns to the audio button and announces the end when the poem finishes', async () => {
    const { reader, button, narrate } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    narrate(3)
    act(() => engine.callbacks?.onEnd())
    expect(button.getAttribute('aria-label')).toBe('Play narration')
    expect(within(reader).getByRole('status').textContent).toBe(
      'Narration finished'
    )
    expect(reader.querySelectorAll('[data-paired]')).toHaveLength(0)
  })

  it('stops narrating when the reader moves to the next poem', async () => {
    const { reader, user } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    await user.click(within(reader).getByRole('button', { name: 'Next poem' }))
    expect(engine.stop).toHaveBeenCalled()
  })

  it('says narration is unavailable when no voice can read the poem', async () => {
    const { reader, button } = await startNarration(
      'Sick and Destitute in Yangzhou'
    )
    await act(async () => engine.callbacks?.onError(0))
    expect(button.getAttribute('aria-label')).toBe('Play narration')
    expect(within(reader).getByRole('status').textContent).toBe(
      'Narration isn’t available in this browser'
    )
  })
})

async function openStop14() {
  const app = await openPoemAt('Sick and Destitute in Yangzhou')
  return {
    ...app,
    switcher: within(app.reader).getByRole('button', {
      name: 'Translated by Ha Jin',
    }),
  }
}

describe('translations', () => {
  it('shows a switcher and count only for poems with several versions', async () => {
    const { reader, screen, user } = await openStop14()
    expect(within(reader).getByText('6 translations')).toBeTruthy()

    await user.click(within(reader).getByRole('button', { name: 'Next poem' }))
    const next = screen.getByRole('region', { name: 'Poem reader' })
    expect(
      within(next).queryByRole('button', { name: /Translated by/ })
    ).toBeNull()
    expect(within(next).queryByText(/\d+ translations?$/)).toBeNull()
    expect(
      within(next).getByText('Ha Jin').closest('p')?.textContent
    ).toContain('Translated by Ha Jin')
  })

  it('lists every version with Ha Jin checked first', async () => {
    const { switcher, user, screen } = await openStop14()
    await user.click(switcher)
    const items = screen.getAllByRole('menuitemradio', { hidden: true })
    expect(items.map((i) => i.textContent)).toEqual([
      'Ha JinThe Banished Immortal: A Life of Li Bai, 2019',
      'Xu Yuanchong“A Tranquil Night”',
      'W. J. B. Fletcher“The Moon Shines Everywhere”',
      'Shigeyoshi Obata“On a Quiet Night”',
      'Herbert A. Giles“Night Thoughts”',
      'L. Cranmer-Byng“Thoughts in a Tranquil Night”',
    ])
    expect(items[0].getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('6 translations of this poem')).toBeTruthy()
  })

  it('swaps the English to the chosen version and announces it', async () => {
    const { reader, switcher, user, screen } = await openStop14()
    await user.click(switcher)
    await user.click(
      screen.getByRole('menuitemradio', { hidden: true, name: /Xu Yuanchong/ })
    )
    expect(screen.queryByRole('menuitemradio', { hidden: true })).toBeNull()
    expect(
      within(reader).getByRole('heading', { name: 'A Tranquil Night' })
    ).toBeTruthy()
    expect(lines(reader, 'en')[0].textContent).toBe(
      'A bed, I see a silver light,'
    )
    const trigger = within(reader).getByRole('button', {
      name: 'Translated by Xu Yuanchong',
    })
    await waitFor(() => expect(document.activeElement).toBe(trigger))
    expect(within(reader).getByRole('status').textContent).toBe(
      'Now reading Xu Yuanchong'
    )
  })

  it('starts on Ha Jin again on another poem and on reopening', async () => {
    const { reader, switcher, user, screen } = await openStop14()
    await user.click(switcher)
    await user.click(
      screen.getByRole('menuitemradio', { hidden: true, name: /Xu Yuanchong/ })
    )
    await user.click(within(reader).getByRole('button', { name: 'Next poem' }))
    await user.click(
      within(reader).getByRole('button', { name: 'Previous poem' })
    )
    expect(
      within(reader).getByRole('heading', {
        name: 'Reflection in a Quiet Night',
      })
    ).toBeTruthy()
  })

  it('pairs lines and follows narration in another version', async () => {
    const { reader, switcher, user, screen } = await openStop14()
    await user.click(switcher)
    await user.click(
      screen.getByRole('menuitemradio', {
        hidden: true,
        name: /The Moon Shines Everywhere/,
      })
    )
    hover(lines(reader, 'en')[2])
    expect(paired(lines(reader, 'zh'))).toEqual([false, false, true, false])
    fireEvent.pointerLeave(lines(reader, 'en')[2], { pointerType: 'mouse' })

    await user.click(
      within(reader).getByRole('button', { name: 'Play narration' })
    )
    act(() => engine.callbacks?.onLine(1))
    expect(paired(lines(reader, 'en'))).toEqual([false, true, false, false])
  })
})

// jsdom leaves text inside a closed-looking popup out of accessible names, so
// this finds the line menu by role and checks the label it points to.
async function findLineMenu() {
  const menu = await waitFor(() => {
    const found = document.querySelector<HTMLElement>(
      '[role="menu"][data-open]'
    )
    if (!found) throw new Error('no open menu')
    return found
  })
  const label = document.getElementById(
    menu.getAttribute('aria-labelledby') ?? ''
  )
  expect(label?.textContent).toBe('Line options')
  return menu
}

describe('line menu', () => {
  it('opens from a click with Compare and Copy, and pins the line', async () => {
    const { reader, user } = await openStop14()
    await user.click(lines(reader, 'en')[1])
    const menu = await findLineMenu()
    expect(within(menu).getByText('Compare this line')).toBeTruthy()
    expect(within(menu).getByText('5 other versions')).toBeTruthy()
    expect(within(menu).getByText('Copy line')).toBeTruthy()
    expect(paired(lines(reader, 'zh'))).toEqual([false, true, false, false])
    expect(paired(lines(reader, 'en'))).toEqual([false, true, false, false])
  })

  it('opens from a right-click and returns focus to that line', async () => {
    const { reader, user, screen } = await openStop14()
    const line = lines(reader, 'en')[2]
    fireEvent.contextMenu(line)
    expect(await findLineMenu()).toBeTruthy()
    expect(paired(lines(reader, 'en'))).toEqual([false, false, true, false])
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(line))
    expect(screen.queryByRole('region', { name: 'Poem reader' })).toBeTruthy()
  })

  it('says there is nothing to compare on a poem with one translation', async () => {
    const { reader, user } = await openPoemAt(
      'Visiting the reclusive Meng Haoran'
    )
    await user.click(lines(reader, 'en')[0])
    const menu = await findLineMenu()
    expect(
      within(menu).getByText('Only one translation of this poem so far.')
    ).toBeTruthy()
    expect(within(menu).queryByText('Compare this line')).toBeNull()
  })

  // user-event installs its own clipboard at setup, so these replace it afterwards.
  it('copies the line and says so', async () => {
    const { reader, user, screen } = await openStop14()
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    await user.click(lines(reader, 'en')[0])
    await user.click(
      screen.getByRole('menuitem', { hidden: true, name: /Copy line/ })
    )
    expect(writeText).toHaveBeenCalledWith('Moonlight spreads before my bed.')
    expect(await screen.findByText('Copied')).toBeTruthy()
    expect(within(reader).getByRole('status').textContent).toBe('Line copied')
  })

  it('says when copying is refused', async () => {
    const { reader, user, screen } = await openStop14()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => Promise.reject(new Error('no'))) },
      configurable: true,
    })
    await user.click(lines(reader, 'en')[0])
    await user.click(
      screen.getByRole('menuitem', { hidden: true, name: /Copy line/ })
    )
    await waitFor(() =>
      expect(within(reader).getByRole('status').textContent).toBe(
        'Copying isn’t available here'
      )
    )
  })

  it('closes on the first Escape and closes the reader on the second', async () => {
    const { reader, user, screen } = await openStop14()
    await user.click(lines(reader, 'en')[1])
    await user.keyboard('{Escape}')
    expect(document.querySelector('[role="menu"][data-open]')).toBeNull()
    expect(screen.getByRole('region', { name: 'Poem reader' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'Poem reader' })).toBeNull()
  })
})

describe('line comparison', () => {
  async function compare(line: number) {
    const app = await openStop14()
    await app.user.click(lines(app.reader, 'en')[line])
    await app.user.click(
      app.screen.getByRole('menuitem', {
        hidden: true,
        name: /Compare this line/,
      })
    )
    return {
      ...app,
      card: within(app.reader).getByRole('region', {
        name: 'Other versions of this line',
      }),
    }
  }

  it('shows the Chinese and every other version of the line', async () => {
    const { card } = await compare(0)
    expect(within(card).getByText('床前明月光')).toBeTruthy()
    expect(within(card).getByText('Xu Yuanchong')).toBeTruthy()
    expect(within(card).getByText('A bed, I see a silver light,')).toBeTruthy()
    expect(within(card).getByText('W. J. B. Fletcher')).toBeTruthy()
    expect(within(card).getByText('Shigeyoshi Obata')).toBeTruthy()
    expect(within(card).getByText('Herbert A. Giles')).toBeTruthy()
    expect(within(card).queryByText('Ha Jin')).toBeNull()
  })

  it('lists Ha Jin and leaves out the version being read', async () => {
    const app = await openStop14()
    await app.user.click(app.switcher)
    await app.user.click(
      app.screen.getByRole('menuitemradio', {
        hidden: true,
        name: /Xu Yuanchong/,
      })
    )
    await app.user.click(lines(app.reader, 'en')[3])
    await app.user.click(
      app.screen.getByRole('menuitem', {
        hidden: true,
        name: /Compare this line/,
      })
    )
    const card = within(app.reader).getByRole('region', {
      name: 'Other versions of this line',
    })
    expect(within(card).getByText('Ha Jin')).toBeTruthy()
    expect(
      within(card).getByText('And lowering it, I think of home.')
    ).toBeTruthy()
    expect(within(card).queryByText('Xu Yuanchong')).toBeNull()
  })

  it('closes from its button, returning focus to the line', async () => {
    const { reader, card, user } = await compare(1)
    await user.click(
      within(card).getByRole('button', { name: 'Close comparison' })
    )
    expect(
      within(reader).queryByRole('region', {
        name: 'Other versions of this line',
      })
    ).toBeNull()
    expect(document.activeElement).toBe(lines(reader, 'en')[1])
  })

  it('closes on Escape before the reader does', async () => {
    const { reader, user, screen } = await compare(1)
    await waitFor(() =>
      expect(document.activeElement).toBe(lines(reader, 'en')[1])
    )
    await user.keyboard('{Escape}')
    expect(
      within(reader).queryByRole('region', {
        name: 'Other versions of this line',
      })
    ).toBeNull()
    expect(screen.getByRole('region', { name: 'Poem reader' })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'Poem reader' })).toBeNull()
  })
})
