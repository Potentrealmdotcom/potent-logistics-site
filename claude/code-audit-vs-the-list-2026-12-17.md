# Code audit vs THE LIST + Bucket B + the 134 — Dec 17, 2026 (repo at commit after 878573c)

Method: every claim below was checked in the repo (file/test), not from memory. This session cannot reach the live site, so "live" is Quill's. Full test suite run: 115 pass / 4 fail (see Baseline).

## Baseline (full suite, `tests/*.test.js`)
- 119 files: 115 pass, 4 fail.
  - `pricingsnapshot`: environmental — needs `../../your_files/pricing/...` which is not in this checkout.
  - `elevate-billing` (step "subscriber can now sign in"): environmental — the test reaches accounts.google.com, blocked in this session.
  - `voice-owner-report`: first failure was STALE — it asserted the old "Unfinished call saved" email, but the Nov 7 fix-round-2 rule (voice-tools.js:76) deliberately sends ONE full-design report only. Test updated to the rule. A SECOND assertion in that file ("hero is the hosted coin-editions banner URL") still fails — banner asset URL drifted; for Quill.
  - `voice-owner-fixes`: one prompt assertion ("one-time pop-up event, a junk removal" cross-sell phrase) no longer matches the prompt text — the prompt evolved; needs Tony/Quill to say whether that cross-sell line should exist.
- REAL BUG FOUND AND FIXED: Step 132 made the name ƏLEVATE (all caps); the spoken-line respeller only matched lowercase "levate", so an all-caps greeting would have been read to the voice engine as "ƏLEVATE". `spoken()` in lib/voice/prompt.js now matches any case. New test `tests/voice-spoken-name.test.js`.

## Elevate Part 3 queue (Bucket B item 17) — against the repo
| Item | State | Evidence |
|---|---|---|
| C26 DNC check | BUILT | tools.js `suppressed()` gates callbacks (l.510, 1082), SMS (l.1108), do-not-contact ending (l.1027); console "Outbound & consent" tab; voice-api suppress_add/remove |
| C26 transfer switch | BUILT | cfg `human_available`, `transfer_number`; warm transfer — tests/voice-warmxfer |
| C26 answering for herself / deflection | BUILT | prompt.js l.44 "ANSWER FIRST — NEVER DEFLECT"; l.52 "WHAT YOU RUN ON" private-but-warm line |
| C25 consent tab | BUILT | voice/index.html tabs "Outbound & consent", "Handoffs & callbacks"; voice_consent_records; voice-api consent_add |
| C25 follow-up engine ("callbacks that happen") | PARTLY | callbacks are SAVED (voice_callbacks) and campaigns can be drafted/approved/dry-run-checked (kinds callback/missed_call/quote_followup/reminder) — but NOTHING executes a campaign: `blockReason()` (lib/voice/outbound.js) is called only by `campaign_check`. No dialing runner exists. |
| C6 outbound campaign runner | NOT STARTED (gates built, executor absent) | same as above |
| C22 owner recognition on business line | PARTLY | known-caller recognition by number exists (prompt.js "KNOWN CALLER"); owner-specific recognition on the business line not found |
| C23 talk layer | BUILT per Dec 14 burndown | Master Sales Book / Closers Playbook in prompt.js + playbook.js (lib/voice/playbook.js) |
| C1 briefing panel | NOT STARTED | Elevate app tabs today: Home, Chat, Tasks, Notes, Memory, Settings |
| C3 email + calendar | NOT STARTED in Elevate (lib/google.js exists for sign-in only) | |
| C27 email log | NOT STARTED | (flagged in THE LIST §5: console shows no email log) |
| C28 recordings playback | NOT FOUND | no playback surface found in voice/index.html |
| C7 Calendly | NOT STARTED | |
| C9 call logging into leads | NOT FOUND | leads-api.js exists; no call→lead hook found |
| C21 receipts/invoices screen | NOT STARTED | |
| C21 low-minute reminders | BUILT (commit 59db248) | lib/elevate-billing.js lowMinutes(), banner in elevate/index.html; tests/elevate-low-cost.test.js |
| C21 per-person cost report | BUILT (commit 59db248) | owner action o_cost_report; cost shown only from a real configured rate |
| C21 approval flow + task progress | NOT STARTED | |
| C21 real map layers | PARTLY | elevate/map.js exists |
| C5, C12, C13, C15, C16, C20, C29–C55 | not individually verified; no matching code found in a first pass — treated NOT STARTED until Quill sends specifics | |

## Elevate checklist code-side steps (Bucket B item 18)
- Step 41 simulator: BUILT (voice console "Test simulator" tab). Step 48 metering: BUILT (lib/voice/billing.js, tests/voicebilling). Step 73 payout code: BUILT (beat-api.js l.260–265). Step 75 bank numbers out of app.js: no routing/account numbers found in app.js — looks CLOSED (Quill confirm). Step 77 spending alarms: NOT FOUND in code (OpenAI limit / Twilio low-balance / Stripe failed-payment emails). Steps 79–88 Google sign-in: lib/google.js + sign-in on os.html, beatman, music, legit, elevate (tests/google.test.js). Steps 89–103: elevate-api.js, elevate-phone.js, server-kit/elevate-pin.js (tests elevate, elevate-phone, elevate-owner). Steps 104–110: lib/vetting.js (tests/vetting.test.js). Steps 119–127: lib/elevate-billing.js (tests/elevate-billing.test.js).
- Config/sign-in/test-call steps (1–40 config, 51–70 calls, 111–118, 128–134) are Tony/Quill/live — not code.

## Open Part 5 question answered from code
- Mailjet vs Resend: code sends through RESEND (netlify/functions/lib/mail.js: "switched from Mailjet Oct 20, 2026 — Mailjet sending suspended"). SETUP-VOICE.md / SETUP-MUSIC.md still mention Mailjet — stale docs. The Mailjet word in aemnireach-inbound-email.js is the inbound handler only.

## Next code builds (no one needed)
1. C21 receipts & invoices screen. 2. Approval flow + real task progress. 3. C6/C25 runner — built DISABLED by default behind every existing gate (outbound is off; "never cold AI calls" rule). 4. Step 77 alarms as code (failed-payment email, low-balance checks) where code can do it. (C21 low-minute reminders + cost report: done in 59db248.)
