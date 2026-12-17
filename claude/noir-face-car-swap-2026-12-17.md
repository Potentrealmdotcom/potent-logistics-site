# NOIR face car: red Stelvio replaces the black Envista (Dec 17, 2026)
Order (Tony via Quill, after confirming "the black" = the Buick Envista): the red 2018 Alfa Romeo Stelvio Quadrifoglio (Alfa Rosso, Carvana 4672274) is NOIR's car, shown across rider page, fleet answer and admin in place of the black Envista.

## What changed
- `lib/noir.js`: new `faced()` overlay + `FACE_ID` / `NOT_FACE` / `DISPLAY`. The Stelvio is sort 1, "face car", year 2018, colour Alfa Rosso, blurb with the specs. The Envista is sort 2, no longer the face car.
- IMPORTANT finding: the live `noir_vehicles` table already has both rows (with old display text: no year/colour). The public/admin answers read that table, so editing the code seed alone would not have shown. The overlay lays the code-owned display fields over the live rows by id. NO database change, nothing applied.
- `noir-public.js`: fleet answer is the face car only (Envista no longer shown); rider page fleet list therefore shows only the red Stelvio with its photos/hero. `noir-admin.js` + `noir/admin.html`: Stelvio first, tagged FACE CAR; Envista last with "No longer the face car (Tony, Dec 17)".
- Seed in code and `noir-schema.sql` header updated to match.
- Tests: noir-api 46, noir-engine 41 (new stale-database-row check), plus owner-mail, drivers, offer, packages, receipt, rider, account, cabin, survey, network all pass.

## Not changed on purpose (decisions for Tony/Quill)
- The Envista is still on the roster with its gates; it is not dispatchable (insured / verified / approved are off), so no standard ride can be dispatched either way. Standard-class bookings are still held against it behind the scenes. If Tony wants standard rides gone too, or the Envista deleted from the table, that is his call (a data change to the live table = "apply it").
- The Stelvio is still COMING SOON (not purchased/insured/verified/approved; arrives Feb 1 2027 per Tony's Dec 9 order). I did not mark it active.
- Still no exterior photo of the car (engine bay + rear seat only).
