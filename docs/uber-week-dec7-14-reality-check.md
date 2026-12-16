# Uber week Dec 7 to Dec 14: the math from Tony's own screens, and what NOIR takes from it (Dec 16, 2026)

Source: Tony's screen recordings of his own Uber driver app (his earnings screens only). Nothing here comes from rider data.

## The week, tied out to the cent
| Line (Uber's wording) | Amount | Share |
|---|---|---|
| Total customer fare | $1,645.81 | 100% |
| Government taxes, third-party fees, regulatory charges | −$52.57 | 3% |
| Estimated commercial auto insurance and operational expenses | −$356.92 | 22% |
| Customer promotions | −$193.70 | 12% |
| Amount Uber kept | −$192.20 | 12% |
| **Earnings from fares (Tony)** | **$850.42** | **51%** |
| Tips (always 100% the driver's) | +$71.98 | |
| **Total** | **$922.40** | |

Check: 1,645.81 − 52.57 − 356.92 − 193.70 − 192.20 = 850.42, and 850.42 + 71.98 = 922.40. It ties exactly. Tony kept 51.7% of what riders paid. Uber's own "kept" line is 11.7%; the other ~37% sits in lines Uber calls "Other".
- Tips were $71.98 for the week, 8.5% of fare earnings. The $13 figure was a single day.
- Uber's insurance popup says the insurance/operations amount "does not reflect insurance expenses incurred on individual trips but goes toward overall insurance and operational expenses." So the $356.92 line is an estimate, not what any trip cost.
- Uber's Help reply, in writing: the service fee "varies from trip to trip and is the difference between the rider's total fare and your earnings, excluding tolls, tips, and other fees."
- Not shown on these screens: whether "customer promotions" reduce what Tony is paid or only what the rider pays. Ask Uber that exact question; I won't guess.

## Other facts from the screens
- Wallet balance −$11.10, "negative because of your recent cash trips." Even Tony found it confusing.
- Weekly history: Nov 30 to Dec 7 = $166.54; Nov 23 to Nov 30 = $387.27; Nov 2 to Nov 9 = $210.14. This week is the best of those shown.

## What goes into the NOIR driver side (built, `noir-driver.js` / account page)
| What the recordings showed | NOIR answer | Status |
|---|---|---|
| Offers with hidden math ($19.53 for 30.2 miles; $6.39 with a 4.8-mile unpaid pickup for a 3.1-mile ride) | Pay statement BEFORE accept: rider price, NOIR's flat %, your pay, paid miles + pickup miles, the unpaid pickup share, $/mile all-in, $/hour. Six plain lines. | Built now. Shows "not set" until Tony sets the % and the price. |
| Uber's breakdown makes "Other" 37% | The driver's earnings page shows where every dollar went with the tie-out: riders paid − NOIR kept = your pay, tips 100%, real $/hour and $/mile once ride times and miles are recorded. | Built now. |
| Schedule planner locked behind Uber Pro | Full day planner for every driver, no tier. | Already built, ungated. |
| −$11.10 cash offset nobody could explain | NOIR has no cash rides today. Every line on the wallet will carry a plain-words reason when the wallet is built; the earnings page already does it for fares and tips. | Wallet not built (payment waits on Tony's numbers). |
| Cruise Zone "$23+ per online hour" marketing | The driver sees real pay per hour, from recorded rides. | Built; fills in once rides carry clock minutes (column added to the unapplied driver schema). |
| Reserve rides with a 30-minute-early rule | Advance and recurring booking with a locked price. | Already built. |
| DoorDash zone trend charts (demand by hour) | Needs a demand data source. NOIR has only its own bookings, too few for a chart. | NOT built: needs Tony's zones and a data source (his DoorDash numbers, or another feed). Not invented. |

## Still missing from Tony (not invented)
The 65% week's dollar breakdown, the $42 repayment screen, and per-trip details.

## Still open for NOIR itself
NOIR's flat percentage; ride prices; a path that records ride completion (clock minutes, miles, tips) so earnings and $/hour fill in; the driver schema "apply it".
