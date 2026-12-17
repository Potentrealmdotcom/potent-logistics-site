# BILLS app — build record (Dec 17, 2026)
Order (Tony via Quill): own owner-only app inside POTENT WORLD, section title "Bills — Laura's cards"; monthly recurring cards with editable amount, due day and a paid/not-paid mark; seeded with exactly six; Tony adds/edits/removes himself; big plain type, one line per card with logo.

## What was built
- Page: `world/bills.html`, `bills.js`, `bills.css` (noindex; black / #FFFF00 / white; no bill data in the page files).
- Button: BILLS in the World Room, owner branch only (`#billsBtn`, under MEMBERS).
- Function: `netlify/functions/owner-bills.js` (owner pass only; member/no pass = 403, no card names leak). GET list; POST replaces the whole list (add, edit, remove, flip paid all use it; server cleans every field).
- Logic: `netlify/functions/lib/bills.js` (seed, validation, PAID-for-this-month).
- Storage: existing live `owner_profile` row (owner_key "owner"), key `data.bills`. NO schema change, nothing applied. Until the first save the six seed cards are shown.
- Tests: `tests/owner-bills.test.js` (36 pass).

## The six (as dictated)
Children's Place around the 20th $12.93 due · Quicksilver around the 9th $150 PAID · Apple Card last day of month (31st) $203 due · Hilton Honors around the 1st $40 due · Discover Dec 24th $109 due · Bank of America: nothing due; last payment the 27th, $88 (updated 6:17 PM; shown "Last payment: 27th — $88 · nothing due").

## Decisions to know
- PAID is stored with its month, so it clears itself next month (monthly bills). Quicksilver is PAID for December.
- Tapping the mark flips PAID / NOT PAID; on the waiting card the first tap clears "waiting".
- "Still to pay this month" total shown at the top (unpaid cards with an amount).
## Logos — DONE (Dec 17, 6:2x PM)
The six real brand SVGs Tony supplied are in `world/bills-logos/`, copied byte for byte (verified with cmp), not redrawn: childrens-place.svg, quicksilver.svg (the Capital One file), apple-card.svg, hilton-honors.svg, discover.svg, bank-of-america.svg. Seed cards point at them (.svg). A card Tony adds with no logo shows initials on a black tile.
