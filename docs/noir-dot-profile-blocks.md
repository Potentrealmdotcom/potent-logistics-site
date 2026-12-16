# NOIR networking: the Dot profile (dot.cards/potentrealm), new block order

Why this is a sheet and not a change: the Dot profile lives in Tony's Dot account. Claude does not log in to it. Tony (or Quill, with Tony's say) pastes these blocks in. Everything the blocks point to is already built and pushed. Base address: `https://potentoperations.netlify.app` (swap in the live NOIR address if different).

**Guardrail.** Capture only on Tony's own surfaces: the Dot tap, the car QR, his own pages. Nothing here touches the Uber app or Uber's data.

## Order (top to bottom)
| # | Dot block label | Sub-line | Link to |
|---|---|---|---|
| 1 | **Book your driver direct** | Locked price. Same driver. Book ahead. | `/noir/?e=dot` |
| 2 | **Save Tony** | Tony · NOIR by ['PRÄDƏKT]® · your driver | Dot's own contact-save block (native exchange). Fallback: `/noir/tony.vcf` |
| 3 | **Join the NOIR list** | Type your own name and phone or email. Tony reaches out himself. | `/noir/connect.html?e=dot&s=rider#join` |
| 4 | **Refer & Earn** (keep the existing block, move it high) | Book direct, bring one more. | the existing Refer & Earn link |
| 5 | **Your regulars, delivered by a driver they know** | NOIR for restaurants. ƏLEVATE for the phones. | `/noir/connect.html?e=dot&s=restaurant#restaurants` |
| 6 | NOIR "text RIDE" block | (existing) | existing |
| 7 | Cash Rides $2.50/mi | (existing) | existing |
| 8 | POTENT OS · Playbook · CCML · Bodega | (existing, drop BELOW networking for 5 to 6 months) | existing |

Colors: electric yellow `#FFFF00`, black, white. Lockup: NOIR, with "by ['PRÄDƏKT]®" under it.

## The `e=` tag is what makes the scoreboard work
`e=dot` on links from the Dot profile, `e=qr` from the car, `e=link` from anything else Tony shares. Each landing is counted in NOIR admin (no personal data). People who join are listed with who they are (rider / restaurant / referral), how they got there, and the date.

## In the car
- Passenger Mode, after the tip survey: "Book Tony direct next time", the QR to the Dot profile, and Refer & Earn.
- Print `/noir/qr.html` for the headrest or tablet frame. The QR encodes `https://dot.cards/potentrealm` and was decode-checked. Riders scan with their own phone.

## Still owed by Tony
- The Refer & Earn terms (what the reward is). The connect page's Refer & Earn block only shares a link; it states no reward.
- The phone number on the saved contact. It currently carries the text-RIDE line, (912) 914-2166. Change it if Tony wants another number on the card.
- "Apply it" for `noir-network-schema.sql`. Until then landings are not counted and joins are refused with a plain "nothing was saved".
- Dot's own tap count stays in Dot's dashboard; NOIR admin counts the people who actually reach the NOIR pages.
