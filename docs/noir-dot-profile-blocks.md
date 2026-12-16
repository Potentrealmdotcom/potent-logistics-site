# NOIR networking kit: Dot profile blocks, car and restaurant materials (updated Dec 16 with ChatGPT's design and copy)

The Dot profile lives in Tony's Dot account. Claude does not log in to it. Tony (or Quill, with Tony's say) pastes these blocks in. Everything they point to is built and pushed. Base address used below: `https://potentoperations.netlify.app` (swap in the live NOIR address if different).

Campaign lines: YOUR DRIVER. YOUR SCHEDULE. YOUR NOIR. · Good rides shouldn't be random. · THE PRIVATE DRIVER NETWORK · POWERED BY ƏLEVATE.
Design: #FFFF00 on black, white text, bold tight headlines, yellow buttons with black lettering, mobile-first.

**Guardrails.** Capture only on Tony's own surfaces. Nothing is imported, scraped or copied from Uber; no active Uber trip is redirected; no follow-ups from anything obtained through Uber. Consent is voluntary, recorded and revocable (a "Remove me" form is on the join page). Paid direct bookings open only after NOIR's licensing and insurance are in place; until then BOOK WITH TONY leads to early access. Referral amounts and launch dates are Tony's to set and appear nowhere.

## Dot order (top to bottom)
| # | Dot block | Copy | Link |
|---|---|---|---|
| 1 | **Book your driver direct** (hero, yellow) | Same driver. Locked-in price. Your schedule. Button: BOOK WITH TONY | `/noir/connect.html?e=DOT_NFC#join` (early access now; flips to the booking calendar at legal launch) |
| 2 | **Save Tony** | Tony · NOIR by ['PRÄDƏKT]® · your driver | Dot's own contact-save block. Fallback: `/noir/tony.vcf` |
| 3 | **Join the NOIR list** | Voluntary. Name and mobile or email. | `/noir/connect.html?e=DOT_NFC&s=passenger#join` |
| 4 | **Refer & Earn** (existing block, kept high) | Book direct, bring one more. | the existing Refer & Earn link (a unique link follows once Tony approves terms) |
| 5 | **FOR RESTAURANT OWNERS: Your regulars, delivered by a driver they know** | Restaurant onboarding + ƏLEVATE demo request (one form: tick "ƏLEVATE demo") | `/noir/connect.html?e=DOT_NFC&s=restaurant#join` |
| 6+ | NOIR "text RIDE" · Cash Rides $2.50/mi · POTENT OS · Playbook · CCML · Bodega | (existing) | existing. Products go last. |

## Source tags (`?e=`)
`DOT_NFC` (Dot tap / Dot links) · `PASSENGER_QR` (the car tablet's own early-access form) · `RESTAURANT_CARD` (printed restaurant card) · `DIRECT_REFERRAL` (the share link) · `ORGANIC` (no tag). Admin separates **Passengers / Restaurants / Referral partners** and counts landings and joins by tag, by day, next to the tip audit.

Limit to know: the car QR points at the Dot profile itself (Tony's call), so a scan of it arrives through the Dot links and is tagged DOT_NFC. Only people who use the tablet's own early-access form are tagged PASSENGER_QR. To tell car scans apart from taps, the QR would have to point at a NOIR address (Tony's choice).

## In the car (Passenger Mode, after the survey, tipped or not)
"Good rides shouldn't be random. Enjoyed your ride with Tony? Keep your driver's contact for next time." SAVE CONTACT → "Ride with me again. Your driver. Your schedule." GET EARLY ACCESS (a short form on the tablet) → QR to dot.cards/potentrealm, "SCAN. SAVE. RIDE." → "Thank you for riding with me. — Tony" → FINISH SESSION.
- ƏLEVATE speaks the one optional farewell once, when FINISH SESSION is tapped ("Finish silently" skips it). It uses the tablet browser's built-in voice; ƏLEVATE's own voice is not wired here.
- FINISH SESSION clears everything entered on the tablet (cabin choices, survey state, typed details) and starts a fresh screen.
- Print `/noir/qr.html` for the headrest or tablet frame.

## Printed materials
- Headrest sheet `/noir/qr.html`: SCAN. SAVE. RIDE. plus the prelaunch line: "I'm launching my own private ride service. Save my contact. Same driver, locked-in pricing, and you'll be first to know when bookings open."
- Restaurant card `/noir/restaurant-card.html`: the restaurant pitch and a QR to the restaurant join form tagged RESTAURANT_CARD (decode-checked).
- Rider pitch line, held back: "...more of your money stays with the driver you already trust." NOIR's cut is not set yet, so that claim cannot be backed. The rest of the line is on the page in other words.

## Still owed by Tony
- "Apply it" for `noir-network-schema.sql` (until then nothing is counted and a join says "nothing was saved").
- Refer & Earn terms and any unique referral link; the launch date; the licensing/insurance go-ahead (flip `LAUNCHED` in `noir/connect.js`).
- The phone on the saved contact (placeholder: the text-RIDE line, (912) 914-2166).
- Confirm the live address for the restaurant QR; his Dot handle contains "potent" inside the link.
