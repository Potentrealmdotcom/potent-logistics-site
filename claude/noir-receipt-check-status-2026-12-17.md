# NOIR Passenger Mode: Receipt Check (built Dec 17 2026, from Chat's structure + Quill's spec)

Passenger flow: tablet tile QR (its own, separate from the Dot profile QR; names ONE trip, same random token the tip survey uses) -> noir/receipt.html upload (original bytes, never re-encoded) -> passenger types/confirms fare, tip, total, and optionally their weekly ride spend -> comparison built from their own actuals -> optional join NOIR list (entry tag RECEIPT_QR) -> can delete own upload. Receipt Check is a FREE rider tool.
Admin (noir/admin.html, "Receipt & Tip Reconciliation"): rider receipt vs the driver statement Tony types (fare/tip/total), tip difference, fare-to-earnings difference, unresolved amounts after payment adjustments, survey linked by trip token, side-by-side screenshots (rider original, driver statement, redacted copy), consent badges, purpose-ended marker, delete.

## Tony's rulings, Dec 17 (wired in commit afe6835)
1. Comparison source = the riders themselves: their uploaded receipt and weekly spend are the basis. No NOIR fare table. A NOIR-side figure appears only if one is supplied from the same trip's actuals; today none is, so none is shown. The passenger sees fare, tip, total, weekly spend and "a year at that pace" (weekly x 52, their own number).
2. Retention = no fixed period. Held while needed (open dispute / active comparison); owner marks "purpose ended" (reversible) and can delete that trip or all ended trips; the passenger can delete their own upload any time. Nothing is deleted on a timer. The passenger page states this in one plain line.
3. Privacy notice = Quill's draft is with Tony for his mark. Gate unchanged: Receipt Check stays closed until the tables exist AND the notice text is published (receipt_privacy answer).

Safeguards in code: voluntary; no rider-app access; no invented figures (differences appear only when both sides were entered); original untouched with sha256; dispute and marketing consent are separate timestamps; only a consented + redacted copy counts as shareable.

NOT APPLIED: noir-receipt-schema.sql (3 tables + private bucket noir-receipts; now includes rider_weekly and purpose_ended_at). Waits for Tony's "apply it".
Still Tony's: the notice text (receipt_privacy), the "apply it". The pricing-source and retention decision fields in the owner screen can be answered with his rulings above.
Not built / needs Tony: automatic reading of the screenshot (no reader approved; "detected" stays empty); automatic redaction (admin uploads a redacted copy by hand); paid bookings still gated by licensing/insurance.
Third-party code: noir/vendor/qrcode.js = qrcode-generator 2.0.4, MIT, unmodified.
