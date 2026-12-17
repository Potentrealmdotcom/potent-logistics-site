# NOIR plan car — 2018 Alfa Romeo Stelvio Quadrifoglio (Dec 17, 2026)
Order (Tony via Quill): this Carvana car (vehicle 4672274) is the NOIR plan car; add it wherever NOIR shows the planned fleet car; change the black car shown for the plan to this car, using the listing's actual car as the reference.

## Done (code)
- The Stelvio Quadrifoglio fleet record (`lib/noir.js`) is now the 2018 car: year 2018; blurb carries "505 HP, 2.9L twin-turbo V6, Q4 all-wheel drive"; new `SPECS` (hp / engine / drive) and `LISTINGS` (Carvana, vehicle 4672274, listing link) records.
- Public fleet answer (`noir-public`) now returns `specs` and the year, so the rider page (which already lists the fleet) shows "2018" and the specs line. Admin fleet list reads the same record.
- `noir-schema.sql` seed row updated to 2018 + the new blurb (file only; nothing applied).
- Tests: `noir-api` (45), `noir-engine` (39), `noir-owner-mail` (11) pass, including a new check for the specs and that no VIN/price/mileage is public.
- Kept private on purpose: price, mileage. The listing page does not state a colour or VIN, so none is recorded.

## NOT done — needs an answer / Chat
- "Change the black": the only black car in NOIR is the Buick Envista (the standard working car, not a plan car), and the Stelvio's current picture is the approved WHITE showroom hero. I did not touch the Envista and did not guess a colour. Needs from Quill/Tony: which black car is meant, and the listing's exterior colour.
- New picture of this exact car: image creation is Chat's lane, and this workspace cannot download the listing's photos. Reference for Chat: Carvana hero https://vexgateway.fastly.carvana.io/executions/385031365/SPIN_VIDEO_BLURRED/hero_1920x1080.jpg (31 photos on the listing). When Chat's image lands I swap `noir/img/stelvio-white-hero.webp` and the colour label.

## Update (Dec 17, 6:3x PM) — colour corrected, real photos in
Facts from the Carvana listing (via Quill): exterior ALFA ROSSO (red), interior red/black. Mileage and price stay private (not in any public field; test checks it).
- Colour is now "Alfa Rosso" (was "White", wrong). Seed row in `noir-schema.sql` matches (file only, not applied).
- Specs also carry exterior "Alfa Rosso (red)" and interior "Red and black".
- Two real photos of this exact car (engine bay, rear seat) added: `noir/img/stelvio-4672274-engine.webp` / `-interior.webp` (+ `-sm`). They are in the public record as `photos`; the engine-bay shot is the listing hero (it shows the red paint and V6 badge).
- The white showroom hero is retired from the record (file left on disk, unreferenced). The README white note is marked superseded.
- Still no EXTERIOR photo of the car: a proper exterior hero is still wanted from the listing photos.
- "Change the black": NOT acted on. Nothing was swapped; the Buick Envista (black) is untouched. Waiting on Quill/Tony to say which black car.
- Tests: noir-api 46, noir-engine 39, noir-owner-mail 11 pass.
