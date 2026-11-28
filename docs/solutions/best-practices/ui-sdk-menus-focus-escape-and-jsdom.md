---
title: Wiring ui-sdk menus into the reader (focus return, Escape, right-click, jsdom tests)
module: src/components/PoemReader
date: 2026-11-28
problem_type: best_practice
component: frontend
severity: medium
applies_when:
  - Adding a ui-sdk Menu (or another ui-sdk popup) inside a panel that has its own Escape handler
  - Opening one shared menu from many triggers with createMenuController and a payload
  - Opening a menu on right-click anchored to an element rather than the pointer
  - Writing Testing Library tests against an open ui-sdk popup in jsdom
related_components:
  - testing_framework
tags:
  - ui-sdk
  - menu
  - focus-management
  - escape-key
  - jsdom
  - testing-library
retire_when: "A ui-sdk release makes MenuTrigger take focus on pointer-down (check the pointerdown handler in node_modules/@ui-sdk/core/dist/components/menu/menu-parts.js) or stops skipping defaultPrevented Escape events (check escapeTop in node_modules/@ui-sdk/core/dist/foundation/platform/layers.js)."
---

# Wiring ui-sdk menus into the reader

## Context

The translation switcher and the per-line "Compare / Copy" menu in the poem reader were the first ui-sdk `Menu`s in this app (`@ui-sdk/react` 0.1.0-beta.17). Getting them to behave took several wrong turns. Each turn came from ui-sdk behavior that its docs don't make obvious. None of it shows in the final code unless you already know why the code looks the way it does.

## Guidance

**1. Focus the trigger yourself on pointer-down, or focus won't come back to it.** A `MenuTrigger` does not take focus on pointer-down. In this session, closing the menu after a pointer pick sent focus back to the element that had focus when the menu opened: the "Previous poem" button, not the line the reader clicked (the return logic is in `node_modules/@ui-sdk/core/dist/foundation/popups/popup.js`, `returnFocus`). Focus the trigger in `onPointerDown`, as `src/components/PoemReader/PoemReader.tsx:415-419` does for each English line. The switcher takes a different approach and refocuses its trigger in `onOpenChangeComplete` after a pick (`src/components/PoemReader/TranslationSwitcher.tsx:48-52`).

**2. Don't `preventDefault` Escape in an ancestor while a menu is open.** ui-sdk closes menus from a document-level Escape listener that skips events already `defaultPrevented` (`escapeTop` in `node_modules/@ui-sdk/core/dist/foundation/platform/layers.js`). An ancestor React `onKeyDown` that calls `event.preventDefault()` on Escape therefore keeps the menu open. To stop an outer handler (here, the one that closes the reader) from also acting, leave the event alone and check whether a menu is open, using `menuOpenIn()` at `src/components/PoemReader/PoemReader.tsx:36`. It looks for `[data-slot="menu-content"][data-open]` and is called at `:72` and `:315`. The first attempt used `preventDefault` and left the menu stuck open. The test "closes on the first Escape and closes the reader on the second" catches a regression.

**3. For a right-click menu anchored to an element, use `onContextMenu` plus `controller.open`, not `MenuContextTrigger`.** `MenuContextTrigger` always sends its own static `payload` prop (`node_modules/@ui-sdk/core/dist/components/menu/menu-parts.js`, its `contextmenu` handler) and, for a mouse, anchors at the pointer. One wrapper around many lines can't tell which line was clicked, and the menu can't sit under the line. Instead, prevent the native menu, focus the element, then call `controller.open({ payload, anchor: element })` (`PoemReader.tsx:228-236`). Focusing first makes focus return to that element when the menu closes.

**4. In jsdom, an open ui-sdk popup counts as hidden.** The test setup stubs `showPopover` (`src/test/setup.ts:10`), so the `popover="manual"` content never reaches `:popover-open`. Testing Library then treats it as hidden:
- Role queries need `{ hidden: true }`.
- An accessible name taken from `aria-labelledby` text inside the popup comes back empty. In this session the menu came out labelled by its trigger even with an `aria-label` set, so the reader's line menu points `aria-labelledby` at a visually hidden "Line options" label. Tests find it by `[role="menu"][data-open]` and check the label element (`findLineMenu`, `src/components/PoemReader/PoemReader.test.tsx:420`).

**5. Mock the clipboard after `userEvent.setup()`.** `setup()` installs its own `navigator.clipboard`, which replaces a mock defined earlier (`PoemReader.test.tsx:470`).

## Why This Matters

Each of these fails quietly. A menu that won't close on Escape, or focus landing on an unrelated button, still passes most tests and only shows up for a keyboard or screen-reader user. The jsdom points cost the most time: a correct menu looks broken in tests, which pushes toward "fixes" that make the product worse.

## When to Apply

Use this whenever a new ui-sdk popup goes inside the reader, the panel, or any other container that handles Escape or manages focus itself. It also applies to any test that queries an open ui-sdk popup.

## Examples

Escape guard in an outer container, letting ui-sdk close the menu first:

```tsx
const onKeyDown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  if (menuOpenIn(event.currentTarget)) return // the menu closes itself
  onClose()
}
```

Right-click on one of many items, anchored under that item:

```tsx
onContextMenu={(event) => {
  event.preventDefault()
  event.currentTarget.focus()
  controller.open({ payload: index, anchor: event.currentTarget })
}}
```

Not yet covered by a test: Escape pressed from the reader bar while a comparison card is open (a review finding on the branch that added these menus).
