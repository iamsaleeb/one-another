# Seasons follow the Coptic calendar

A Category's Season is a period of the Coptic year, worked out by
`lib/coptic-calendar.ts`, instead of two fixed month-days. In code it is a
function: given a day, it returns the period that day is in, or the next one.
The Church's services use the same calendar.

## Why

- The app is only for Coptic Orthodox churches. Passion Week moves with Easter,
  by up to five weeks, so no fixed dates can describe it.
- Fixed dates were wrong for Christmas too: Christmas Carols closed on
  26 December, 12 days before Nativity.

## Choosing opens early

A Season says when members see the Category's filter. The Category may be chosen
from 4 weeks before, or nobody could set up an Event for the Season's first
days.

## Dates

- Easter is the Julian calendar's plus 13 days, which is right until 2099.
- Fixed feasts are converted from their Coptic date with arithmetic, not
  `Intl`, so every device agrees. A test checks the two against each other.
- Nativity is always 7 January, though 29 Kiahk is the 8th in years such as 2028. This is our understanding of the Church's practice.

## Considered Options

- **Editing fixed dates in code each year**: no calendar to write, but wrong
  whenever someone forgets.
- **Seasons that admins set in the app**: ADR 0002 keeps Categories in code,
  and nobody should have to look the dates up.
