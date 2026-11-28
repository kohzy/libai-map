# Concepts

> Shared domain vocabulary for this project — entities, named processes, and status concepts with project-specific meaning. Seeded with core domain vocabulary, then accretes as ce-compound captures and refreshes learnings; direct edits are fine. Glossary only, not a spec or catch-all.

## Stop

A place Li Bai stayed on his journey as Ha Jin's book tells it, in journey order, with its historic and modern names, the year, and the people with him there.

Stops are numbered by their position in the journey, so a number shifts if a stop is inserted; anything that must stay attached to a poem is keyed by the poem's Chinese title instead.

## Poem

The one notable poem attached to a stop, if it has one: its Chinese title and lines, read in the original vertical layout, plus one or more translations.

## Translation

One English rendering of a poem by a named translator, with its own English title and lines. Ha Jin's translation, from the book, is always first and is what every poem opens on; other translations are not from the book.

*Avoid: version* (the interface says "version" for a translation, but they are the same thing)

## Line group

The unit that pairs Chinese lines with English lines in a translation. Usually one line maps to one line, but where a translator splits or merges lines, a group holds several lines on one side.

Hovering, focusing, tapping, narrating or comparing a line highlights its whole group in both languages. A translation that is not hand-paired follows the Chinese line by line.
