# NOIR Receipt Check: direct arrivals + rider actions (Dec 18, 2026)
Order (Tony via Quill, urgent, first ride): the canonical page https://potentoperations.netlify.app/noir/receipt.html must work with NO trip token; add LEAVE A REVIEW, JOIN NOIR and LAUNCHING JANUARY 1ST; do NOT apply the receipt tables or publish the privacy notice; test as a phone passenger.

## What changed
1. **No token needed.** `noir/receipt.js`: a rider arriving direct (no `?t=`, or a malformed one) is no longer shown "This link is not valid". The page gives that visit its own private random token (starts with "d", kept in the tab's session storage) so upload, confirm and delete work exactly like a trip upload. A valid `?t=` token is used untouched.
2. **Rider actions.** `noir/receipt.html/.css`: header stays NOIR / by ['PRÄDƏKT]® / "Receipt Check · powered by ƏLEVATE"; LAUNCHING JANUARY 1ST under it and again by the buttons; the locked why-join lines ("Good rides shouldn't be random. Same driver. Locked-in price. Your schedule." from the connect page) plus the existing no-made-up-price line (no savings figure was invented); LEAVE A REVIEW (1-5 stars, comment, optional name/contact) and JOIN NOIR (button to `/noir/#join`, the existing join flow).
3. **Reviews.** New `review` action in `noir-public.js` + `noirReview` in `lib/booking-mail.js`: rating 1-5 required, low ratings need a few words, honeypot + rate limit, comment clipped. It is EMAILED to Tony (like the waitlist). No table: nothing was applied. Reviews are therefore in his inbox, not stored in a database.
4. **Closed state is no longer a dead end.** While Receipt Check is closed the page shows "Receipt upload opens soon. Nothing is saved yet." and everything else (why-join copy, review, JOIN NOIR, launch line) still works.
5. Tests: `tests/noir-receipt-direct.test.js` (11), `noir-receipt` (50), `noir-api` (46), `noir-owner-mail` (11) pass. Phone walk-through below.

## Phone test (iPhone 13 viewport, headless browser, API mocked), 34 checks pass
Three runs: direct + closed (today's real state), direct + open (what happens the moment Tony says go), and a `?t=` trip link. Screenshots: `docs/verify/noir-receipt-direct/`.
- Rider arrives from the Dot profile with no token -> sees NOIR, by ['PRÄDƏKT]®, powered by ƏLEVATE, LAUNCHING JANUARY 1ST, the why-join copy, LEAVE A REVIEW and JOIN NOIR. No "invalid link".
- Closed (today): notice "Receipt upload opens soon, nothing is saved yet". Review works: tap LEAVE A REVIEW, send with no stars -> "Pick 1 to 5 stars"; 5 stars + comment -> "Thank you. Tony reads every review himself."
- Open (after Tony's go): upload screenshot -> preview -> UPLOAD -> check fare/tip/total -> CONFIRM -> sees what they paid and a year at that pace (their own numbers; no invented NOIR price) -> optional list sign-up. The upload carried a private "d..." token. With `?t=trip1234abcd` the upload carried exactly that token.
- JOIN NOIR points to `/noir/#join`.
Not tested live: this workspace cannot reach the live site or database; the API was simulated. Quill/Tony/ChatGPT need to do one live pass after deploy.

## Still waits on Tony (untouched on purpose)
- Receipt database tables + the `noir-receipts` storage bucket ("apply it"). Until then the page is CLOSED: a direct rider can read, review and join, but cannot upload.
- Publishing the receipt privacy notice (the page opens only when the tables exist AND the notice is published; it shows Tony's text, never a made-up one).
- Open: reviews are email-only; a stored/viewable review list needs a table (his call). The DM the "Dot profile" link should point exactly at /noir/receipt.html (canonical, no token).
