---
title: Poem Translation Versions - Plan
type: feat
date: 2026-11-28
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Poem Translation Versions - Plan

## Goal Capsule

- **Objective:** A reader of a poem that has more than one English translation can switch between them in the poem reader, compare any line across every version, and copy a line. Ha Jin's translation stays the default.
- **Means:** Alternate translations live in a new data file beside the stops data and load through a small itinerary module (KTD1, KTD2). The switcher and line menu are ui-sdk `Menu`s (KTD3, KTD4). The comparison card is plain markup in the reader (KTD5).
- **Authority:** The Requirements below win on behavior. KTDs win on mechanism. The design canvas (Sources) is the visual reference: `Desktop-Reader.dc.html` for the static states and `Main.dc.html` for the working prototype.
- **Execution profile:** One PR from a feature branch off `master`, units in order U1 → U5.
- **Stop conditions:**
  - Stop if ui-sdk's `Menu` cannot open from both a left click and a right click on the same English line without a second menu instance.
  - Do not invent sources, books or years for the three alternate translations.
- **Who finishes:** `ce-work` implements. The calling `lfg` run reviews, ships and watches the PR.

---

## Product Contract

### Summary

The poem reader gains a translation switcher below the English column: "Translated by Ha Jin ▾" with a small "4 translations" tag. Picking another version swaps the English title and lines with a short fade. Clicking or right-clicking an English line pins its pairing and opens a line menu with "Compare this line" and "Copy line". Compare opens an inline card under the line with the Chinese source and the same line from every other version. Poems tab rows mention the count for poems with more than one translation. 静夜思 (stop 14) is the only poem with alternates for now.

### Problem Frame

Classical Chinese poems carry more than any one English version can hold. Ha Jin's translations come from the book, but readers who want to sense the original benefit from seeing how other translators handled the same line: a rhymed version, a literal one, an older one. Today the reader shows only one version, so a reader has no way to see what a line's choices cost.

### Requirements

**Choosing a translation**

- R1. Below the English lines, a poem with more than one translation shows a button reading "Translated by" plus the current translator's name and a chevron, and beside it a tag reading "N translations". A poem with one translation shows the same text as plain, non-interactive text with a "1 translation" tag.
- R2. The button opens a menu headed "N translations of this poem". It lists every version, Ha Jin first, each with the translator's name and a second line (its source when known, otherwise its English title). The current version is checked.
- R3. Picking a version closes the menu, returns focus to the button, and swaps the English heading and lines to that version with a short fade (none under reduced motion). A polite status announces "Now reading <translator>".
- R4. Ha Jin is the default. Moving to another poem, or closing and reopening the reader, starts on Ha Jin again.
- R5. Chinese lines, hover and focus pairing, tap pairing and narration work the same in every version, pairing by line group.

**Line menu and comparison**

- R6. Clicking, pressing Enter on, or right-clicking an English line opens a line menu anchored under it and pins that line's pairing highlight while the menu or its comparison is open.
- R7. The line menu offers "Compare this line" with a count ("1 other version" / "N other versions") and "Copy line". With only one translation it shows "Only one translation of this poem so far." in place of Compare.
- R8. Compare opens a card under the line: the Chinese source line(s) in orange, a close button, and each other version's matching line(s) labelled with its translator. Lines from one version that share a group join with " / ". Two versions by the same translator also show their English title in the label.
- R9. "Copy line" copies the English line text and announces "Line copied", or "Copying isn't available here" when the clipboard refuses.
- R10. Escape closes the open menu first, then the comparison, then the reader. Clicking elsewhere closes menus.

**Poems tab**

- R11. A Poems tab row for a poem with more than one translation appends ", N translations" to its info line.

### Key Decisions

- **Ha Jin is always the default and the choice does not persist.** (session-settled: user-directed — chosen over remembering the last chosen translator: the design spec says each poem and each reopening starts on Ha Jin.) Governs R4.
- **The test data is the user's three translations of 静夜思, attributed as given.** (session-settled: user-directed — chosen over the design's placeholder and Giles sample texts: the user supplied this set.) Each alternate carries its own English title, which replaces the heading when selected. Governs R2, R3.

### Scope Boundaries

- Alternates for any poem other than 静夜思.
- Mobile-specific presentation of the menus (sheets). The menus render as popovers at every width; see Assumptions.
- Narrating an English translation. Narration stays Chinese only.
- Considered and not built: persisting the chosen translator in the URL or storage. R4 forbids it.

### Open Questions

- Deferred: "On a Quiet Night" ("I saw the moonlight before my couch…") is usually credited to Witter Bynner (*The Jade Mountain*, 1929), not Shigeyoshi Obata. The plan keeps the user's attribution. The owner should confirm before this reaches readers.
- Deferred: the About tab says "The English translations of the poems on this map are Ha Jin's, from the book." With alternates this is no longer strictly true. The copy change is the owner's call.
- Deferred: sources (book, year) for the three alternates. The switcher shows each English title until they are added.

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Alternates live in `src/data/translations.json`, keyed by the Chinese title.** Keeping them out of `libai-stop.json` leaves the hand-collected GeoJSON and its README spec about the book unchanged. The Chinese title (`poem-notable-title-zh-cn`) is stable where a stop number would shift if a stop were inserted. Each entry is a list of `{ id, translator, title, lines, source? }`. Alternates pair one to one with the Chinese lines; a `groups` field like `LINE_GROUPS` is left out until an alternate needs it.
- KTD2. **A `Translation` model in `src/itinerary/translations.ts` folds Ha Jin in as the first entry.** `translationsOf(stop)` returns Ha Jin built from the stop's existing `poem-trans-*` fields (with its `LINE_GROUPS.en` row as `groups`) followed by the alternates. English-side grouping moves to a translation-aware helper; `groupOf(stop, 'zh', …)` stays as is for the Chinese side and narration. Ha Jin's source string is "The Banished Immortal: A Life of Li Bai, 2019".
- KTD3. **The switcher is a ui-sdk `Menu` with a `MenuRadioGroup`, closing on select.** Radio items carry `menuitemradio` and `aria-checked` semantics and keyboard handling for free. Radio items stay open by default, so the items set `closeOnSelect`. (session-settled: user-directed — chosen over hand-rolled menus: the user asked for ui-sdk.) Governs R2, R3.
- KTD4. **One line menu per reader, shared by every English line through `createMenuController`.** Each English line renders as a `MenuTrigger` with its line index as `payload`, so click, tap and Enter open it and focus returns to the line. Right-click uses the line's own `onContextMenu`: prevent the browser menu, focus the line, then call the controller's `open({ payload, anchor })` with that line, so the menu anchors under the line and focus returns there on close. A `MenuContextTrigger` is not used: it always sends its own static payload and anchors at the pointer, which breaks R6. The content reads the payload to label the Compare count. Governs R6, R7.
- KTD5. **The comparison card is plain markup under its line, not a popup.** It pushes later lines down, as the design shows, and stays open while the reader scrolls. It is a `region` labelled "Other versions of this line". Governs R8.
- KTD6. **Reader state for translations lives in `PoemBody`.** `PoemBody` is already keyed by stop title, so the chosen translation, open comparison and pinned line reset with each poem, and closing unmounts the reader (R4). No reducer change is needed.
- KTD7. **Escape layering checks ui-sdk first.** The reader's `onKeyDown` closes the reader only when the event was not already handled by an open menu (`defaultPrevented`) and no comparison is open. The implementer verifies how ui-sdk's menu marks a handled Escape in jsdom and in the browser. Governs R10.

### Assumptions

- Menus render as anchored popovers on phones too. ui-sdk's `presentation="auto"` sheet is not used because the design shows no sheet.
- The switcher's second line shows `source` when present, otherwise the English title in quotes.
- The Poems tab count reads ", 4 translations" after the existing info text, without the design's "age N" segment, which the app does not show today.
- Hover on an English line in a non-Ha-Jin version still scrolls the Chinese column to the paired line, as it does today.

### High-Level Technical Design

```mermaid
flowchart TB
  JSON[src/data/translations.json] --> TR[translationsOf stop]
  STOP[libai-stop.json Ha Jin fields + LINE_GROUPS] --> TR
  TR --> BODY[PoemBody state: translationId, pinnedLine, compareLine]
  BODY --> EN[English column: title + lines]
  BODY --> SW[Switcher Menu, radio group]
  BODY --> LM[Line Menu, shared controller]
  LM -->|Compare| CARD[Compare card under line]
  LM -->|Copy| CLIP[navigator.clipboard + status]
  TR --> TAB[PoemsTab info: N translations]
```

---

## Implementation Units

### U1. Translation data and model

- **Goal:** Load alternates and expose an ordered list of translations per stop with English line grouping.
- **Requirements:** R2, R4, R5, R8, R11
- **Dependencies:** none
- **Files:** `src/data/translations.json` (new), `src/itinerary/translations.ts` (new), `src/itinerary/poems.ts`, `src/itinerary/translations.test.ts` (new), `src/itinerary/poems.test.ts`, `src/data/README.md`
- **Approach:**
  1. Write `translations.json` with the three 静夜思 entries exactly as the user gave them (KTD1), using typographic apostrophes and quotes as given.
  2. Add `Translation` and `translationsOf(stop)` per KTD2, plus helpers to get a line's group in a translation and the lines of a translation in a group.
  3. Keep `groupOf`/`linesOf` working for existing callers; the Ha Jin translation's English grouping comes from `LINE_GROUPS[...].en`, and alternates group one to one.
  4. Document `translations.json` in `src/data/README.md`: what it holds, the key, the fields, and that alternates are not from the book.
- **Patterns to follow:** `src/itinerary/poems.ts` (`LINE_GROUPS`, `stopNumber`), JSON import style in `src/itinerary/index.ts`.
- **Test scenarios:**
  - Stop 14 returns four translations: Ha Jin, Xu Yuanchong, W. J. B. Fletcher ("The Moon Shines Everywhere"), Shigeyoshi Obata ("On a Quiet Night"), in that order, each with four lines.
  - Stop 15 (赠孟浩然) returns only Ha Jin, with its title, lines and the Ha Jin source string.
  - Ha Jin's English grouping on stop 33 matches the existing `LINE_GROUPS` row; an alternate on stop 14 pairs English line 3 with Chinese line 3.
  - Every entry in `translations.json` is keyed by a Chinese title that exists in `libai-stop.json`, and every alternate has exactly as many English lines as its poem has Chinese lines.
- **Verification:** `translationsOf` drives both the reader and the Poems tab; existing `poems.test.ts` still passes.

### U2. Translation switcher and version swap

- **Goal:** Let the reader switch versions from a ui-sdk menu below the English column.
- **Requirements:** R1, R2, R3, R4, R5
- **Dependencies:** U1
- **Files:** `src/components/PoemReader/PoemReader.tsx`, `src/components/PoemReader/TranslationSwitcher.tsx` (new), `src/components/PoemReader/PoemReader.module.css`, `src/components/Icon/CheckIcon.tsx` (new), `src/components/PoemReader/PoemReader.test.tsx`
- **Approach:**
  1. `PoemBody` holds the chosen translation id (KTD6) and renders the chosen translation's title and lines; pairing uses the translation-aware group helper for English lines (R5).
  2. `TranslationSwitcher` renders the KTD3 menu when there is more than one translation, else the plain text and "1 translation" tag (R1).
  3. A key on the English lines block that changes with the version replays a fade-in (0.24s ease-out, `translateY(4px)` to none), disabled under reduced motion.
  4. Announce "Now reading <translator>" through the existing `role="status"` element, extending its notice source beyond narration.
  5. Styling follows the design: trigger 44px tall, secondary text with the name in `--text` at 500 weight; tag 11px/16px on `--card`; menu 340px wide on `--card` with a `#3a3c40` border, 10px radius and the design's shadow; rows at least 52px; the checked row on `--hairline` with an orange check.
- **Patterns to follow:** ui-sdk usage in `src/components/JourneyTab/StopView.tsx` and `src/components/AboutTab/AboutTab.tsx`; CSS-module styling of `data-*` state as in `PoemReader.module.css`; icons as small components in `src/components/Icon/`.
- **Test scenarios:**
  - Stop 14 shows "Translated by Ha Jin" as a button and a "4 translations" tag; stop 15 shows non-button text and "1 translation".
  - Opening the menu lists four radio items in order, Ha Jin checked, with the heading "4 translations of this poem".
  - Choosing Xu Yuanchong closes the menu, shows the heading "A Tranquil Night" and the line "A bed, I see a silver light,", focuses the switcher button, and the status reads "Now reading Xu Yuanchong".
  - After choosing a version, Next then Previous returns to stop 14 on Ha Jin; closing and reopening also shows Ha Jin.
  - In the Obata version, hovering English line 2 pairs Chinese line 2, and narration of line 1 highlights English line 1.
- **Verification:** The reader's button inventory test is updated to the new set; all other existing reader and narration tests pass.

### U3. Line menu with pinned pairing and copy

- **Goal:** Give each English line a menu opened by click, Enter or right-click, with Compare and Copy.
- **Requirements:** R6, R7, R9, R10
- **Dependencies:** U2
- **Files:** `src/components/PoemReader/LineMenu.tsx` (new), `src/components/PoemReader/PoemReader.tsx`, `src/components/PoemReader/PoemReader.module.css`, `src/components/Icon/CopyIcon.tsx` (new), `src/components/Icon/CompareIcon.tsx` (new), `src/components/PoemReader/PoemReader.test.tsx`
- **Approach:**
  1. Build the shared menu per KTD4; English lines become trigger buttons that keep the current line styles, hover and focus pairing, and `data-line`. On touch, a tap on an English line opens the menu and pins it, which replaces the tap-to-toggle pairing for English lines. Chinese lines keep tap-to-toggle.
  2. While the menu is open or a comparison is open, the pinned line's group is shown after hover and before narration and tap. Focus on the pinned line does not count as a separate pairing.
  3. Copy writes the line text with `navigator.clipboard.writeText`. Success and failure use the status messages in R9. As the design does, the Copy item keeps the menu open, its label reads "Copied" for about 900ms, then the menu closes.
  4. Escape handling follows KTD7.
  5. Menu styling follows the design: 300px wide, 44px rows with an 18px icon, the count right-aligned in `--secondary` at 13px.
- **Execution note:** Start by proving the KTD4 wiring (click on one line and right-click on another open one menu with the right payload, and focus returns to the right line) in a test before styling.
- **Test scenarios:**
  - Clicking English line 2 opens the menu labelled "Line options" with "Compare this line" and "3 other versions", and line 2's group is `data-paired` in both languages.
  - Right-clicking English line 3 opens the same menu for line 3, and closing it returns focus to line 3.
  - A touch tap on English line 2 opens the menu and pins line 2.
  - Copy shows "Copied" on the item before the menu closes.
  - On stop 15, the menu shows "Only one translation of this poem so far." and Copy, with no Compare item.
  - Copy calls the clipboard with the line text and the status reads "Line copied"; a rejected clipboard gives "Copying isn't available here".
  - Escape with the menu open closes the menu and leaves the reader open; a second Escape closes the reader.
  - Clicking a line during narration opens the menu, pins that line while the menu is open, and does not stop narration; once the menu closes, the narrated line's highlight returns. This replaces the existing test "does not let a mouse click pin the highlight during narration" in `PoemReader.test.tsx`.
- **Verification:** Keyboard-only use works: Tab to a line, Enter opens the menu, arrows move, Escape returns focus to the line.

### U4. Comparison card

- **Goal:** Show the selected line across every other version inline.
- **Requirements:** R8, R10
- **Dependencies:** U3
- **Files:** `src/components/PoemReader/LineComparison.tsx` (new), `src/components/PoemReader/PoemReader.tsx`, `src/components/PoemReader/PoemReader.module.css`, `src/components/PoemReader/PoemReader.test.tsx`
- **Approach:**
  1. "Compare this line" sets the compared line in `PoemBody`; the card renders directly after that line inside the English lines block (KTD5).
  2. Content per R8, using the U1 helpers to find the Chinese lines and each version's lines in the group.
  3. A 36px close button labelled "Close comparison" closes it. Escape closes it when no menu is open (KTD7). Switching translation closes it. Closing by button or Escape moves focus back to the compared English line, so a later Escape still reaches the reader.
  4. Styling follows the design: `--panel` background, hairline border, 10px radius, 14px/16px padding, Chinese at 18px Noto Serif SC in `--accent`, labels 12px/500 in `--secondary`, version text 18px Newsreader. It fades in with the 0.14s pop animation, off under reduced motion.
- **Test scenarios:**
  - Comparing Ha Jin's line 1 on stop 14 shows "床前明月光" and three labelled versions, including "A bed, I see a silver light," under "Xu Yuanchong".
  - Both Obata versions show their English titles in their labels.
  - Comparing while reading Xu Yuanchong lists Ha Jin and the two Obata versions, not Xu.
  - Close comparison removes the card, clears the pinned highlight and focuses the compared line; Escape does the same, and a second Escape closes the reader.
- **Verification:** The card does not move the Chinese column or scroll the reader.

### U5. Poems tab translation count

- **Goal:** Tell readers in the Poems list which poems have several versions.
- **Requirements:** R11
- **Dependencies:** U1
- **Files:** `src/components/PoemsTab/PoemsTab.tsx`, `src/components/PoemsTab/PoemsTab.test.tsx`
- **Approach:** Append ", N translations" to the info text when `translationsOf(stop).length > 1`.
- **Test scenarios:**
  - The 静夜思 row reads "726 in Yangzhou, stop 14, 4 translations".
  - The 赠孟浩然 row has no translation count.
- **Verification:** Other rows are unchanged.

---

## Verification Contract

| Gate | Command | Applies to |
| --- | --- | --- |
| Unit and component tests | `npm test` | U1–U5 |
| Types and production build | `npm run build` | all units |
| Lint | `npm run lint` | all units |
| Browser check | `npm run dev`, open stop 14's poem; switch versions, compare a line, copy a line, at desktop and phone widths | U2–U4 |

## Definition of Done

- R1–R11 hold in the running app on stop 14 and stop 15.
- All gates in the Verification Contract pass.
- `src/data/README.md` documents `translations.json`.
- No placeholder translator names, sources or sample texts from the design remain in the code.
- Abandoned experiments and unused helpers are removed from the diff.

---

## Sources

- Design canvas: https://claude.ai/code/artifact/4f0e6a70-0b5f-4845-b6af-05c490099cc3 (boards `Desktop-Reader.dc.html` and `Main.dc.html`, spec note "Poem reader, as built").
- ui-sdk docs: `node_modules/@ui-sdk/react/docs/components/menu.md` (Radio Group, Context Menu, Triggers Outside the Menu, Keeping the Menu Open), `node_modules/@ui-sdk/react/docs/popups.md` (focus return).
- Existing patterns: `src/components/PoemReader/PoemReader.tsx` (pairing, focus, narration precedence), `src/itinerary/poems.ts` (`LINE_GROUPS`).
