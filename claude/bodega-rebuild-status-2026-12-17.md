# Bodega rebuild after Tony's rejection — status, Dec 17 2026

Locked frames used for LOOK: 13-bodega (Nike virtual store wall rail), 14-bodega-tryon (HANZIFE editorial layout, per Gap 6), 15-clothing-brand (floating garment). The attachments sent with the rebuild order arrived mislabeled (Nike/Instagram stills), so the frames were recovered from the Dec 10 locked-visuals zip.

## Audit (before)
- Room drew each piece as a hard-edged photo rectangle on a flat grey wall: "flat cards". Locked frame has garments hanging free on hangers, soft shadows, dotted wall, pill bar.
- Shop was a black + yellow vault theme: nothing like the locked light studio.

## Changed, file by file
- bodega/room.js: rewritten. Photos feathered + multiplied so the white dissolves into the wall; hanger/peg; soft floor shadows; metal rail; motion ghost kept; five bottom tabs Store/Clothing/Caps/Bags/Shoes + i; Clothing sub-chips (Tees...Tanks & tops); category walls in the same room: rail, pegboard (caps), display cubes (bags), shelf (shoes); tap pulls the piece forward with name under it; product card with view picker ("3 of 10 · drag or pick a view to turn", real photos only), size buttons XS–XXL (clothing only), Add to Cart -> green "Added to cart" + View cart, writes the shop's own bag (potent-bodega-bag).
- bodega/room.html, room.css: new structure/styles for the above (copy kept; "THE FIRST FASHION LINE WITH ROYALTIES" is in the i panel).
- bodega/room-data.js: Bags & more split into Bags and Shoes; TABS added; sold flag.
- bodega/studio.css (new) + index.html link: shop restyled to the locked light studio (dotted wall, white/black pills, pieces hang free, bag drawer and detail light). No copy or behaviour changed.
- bodega/bodega.js: ?bag=1 opens the bag (Room's View cart link).
- tests/bodega-room-walls.test.js (new).

## Open / flagged
- No colorway data in the catalog, so no colorway line (never invented).
- Size is saved in the bag but the existing checkout/server does not carry size to the order yet: needs Tony's yes (server change).
- Shoes wall holds 1 piece (only sandals in catalog); Bags 5.
- Verified here with stand-in test images only; real photos load from voice.potentworld.online which this session cannot reach. Quill/Tony verify live.
