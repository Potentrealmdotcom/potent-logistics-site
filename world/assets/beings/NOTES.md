# Beings manifest notes (Tony, Dec 9, 2026)

- **Mouth ordering is SETTLED:** last is BASTIDOR (Admin), second-to-last is INÉDITA. Not a question any more.
- **Mouth files are not in hand yet.** They sit in Tony's Drive "Mouths" folder (26 files) plus "mouth pink nft.png" in his Drive root. Tony sends them; Quill matches each mouth to its Keeper by colourway and hands them over as locked reference. Nothing to build on the mouths until then.
- **Two versions exist for only two Keepers, INÉDITA and BASTIDOR:**
  - UPPER BODY = the talking version (calls, WhatsApp demos). This is `form`.
  - FULL BODY = the hologram version (projector display). This is `full`.
  - Every other Keeper is an upper-body portrait only.
- Manifest shape (`manifest.json` in this folder, absent until the art arrives):
  `{"CIFRA":{"form":"cifra.png","mouth":"cifra-mouth.png"}, "INÉDITA":{"form":"…","mouth":"…","full":"…"}, "BASTIDOR":{"form":"…","mouth":"…","full":"…"}}`

## Update, Dec 9 (later): BASTIDOR is the ADMIN Keeper; the pair format covers the whole set
- **BASTIDOR = ADMIN.** Backstage / admin is his function, last position on the curve, POTENT yellow (255,226,122). Already slotted in the Room (job loop: a checklist ticks itself off) and on Tony's list (owner key BASTIDOR). His art file arrives with the set; nothing visible waits on it.
- **Pair format is now the whole set, not just two Keepers.** Each Keeper is a pair: the talking version and the full-body + hologram version. Tony's own versions are the MASTERS (BASTIDOR: his own pair image, held by Quill as bastidor-tony-fullbody-hologram.png; SUSSURRO sent the same way). Quill's generations are SPARES, used only where Tony's own is missing.
- This replaces the earlier note that only INÉDITA and BASTIDOR had both versions.

## Update, Dec 9 (later): SUSSURRO is the DAILY INTEL Keeper
- **SUSSURRO = DAILY INTEL.** First position on the curve, ice blue (170,225,255). Already slotted in the Room (job loop: headlines scroll past a card, a ping lands now and then) and on Tony's list (owner key SUSSURRO). The intel seat, as BASTIDOR holds the admin seat at the other end.
- **Locked portrait:** Tony's own pair art (full-body + hologram), held by Quill as sussurro-tony-pair.png, handed over with the set. Tony's own is the master; Quill's generations are spares. Nothing visible waits on the file.

## Update, Dec 9 (later): HOLOGRAM MODE RULE and the saved mouths (Tony)
- **Hologram mode rule:** a Keeper's hologram (full-body) version is seen ONLY when the viewer is in hologram mode, the projector view. Every regular screen and demo shows the physical / upper-body version. Built into the Room: hologram mode is OFF by default and turns on only with `?view=hologram` or `#hologram` on the page, or `WorldWorkers.setHologram(true)`. Checked in a real browser: normal view never draws the full-body art; hologram mode draws it instead of the upper body.
- **The mouths are SAVED.** Tony's created mouths (26 files: 25 images + the Keepers PDF) are in Quill's hands, zipped. Tony's ruling: those mouths are the look every Keeper's mouth must match; he made one to match each of them. Quill's portrait redo is matching mouths against them. The files reach the build with the portrait set. Not a question for Tony any more.

## Update, Dec 9 (later): the Keeper asset stack, three layers (Tony)
1. **PORTRAITS** first: the pair (talking form + full-body hologram). Manifest keys `form`, `full`.
2. **MOUTHS** = the TALKING layer ("the mouth is the main talkers"). Tony's created mouths. Manifest key `mouth`.
3. **MINIS** = the WORKING layer, still to be created after the portraits: little animated, Sims-style versions of each Keeper that you watch WORKING in the Room together. This is the Workers View direction: NOT the pair art moving, but mini Sims-style versions of each Keeper doing their own job. Manifest key `mini`.
Order of work: portraits, then mouths as the talk layer, then minis as the working layer. Until minis exist the Room keeps its abstract job loops (headlines for SUSSURRO, candlesticks for FUNDO, the ticking checklist for BASTIDOR, and so on). The loader already accepts `mini`; the Room does not draw minis yet.

## Update, Dec 9 (night): PAIR7 set slotted, 15 Keepers (Tony approved the set)
- Each pair arrived as ONE image, side by side: LEFT = full-body physical, RIGHT = upper-body hologram. Cut at the clean dark gap between them (no art edited, only cropped and trimmed of empty black).
- Slotted: CIFRA, VÉU, GUARDA, SOMBRA, ESCUTA, ELO, FUNDO, TEMPLO, SELO, PORÃO, MEMÓRIA, CRIPTA, MOLDE, CONFIDENTE, COFRE. Still to arrive: SUSSURRO, INÉDITA, BASTIDOR (Tony's own pair art held by Quill).
- Files per Keeper (`world/assets/beings/`): `<k>-card.webp` = the top of the physical figure (head and chest), what regular screens draw (`form`); `<k>-physical.webp` = the full-body physical (`physical`, stored, not drawn yet); `<k>-hologram.webp` = the hologram (`full`), drawn ONLY in hologram mode. Full-resolution cropped halves live in `masters/`.
- Because the pair now reads LEFT physical / RIGHT hologram, the earlier "upper body = talking, full body = hologram" labels are reversed: the hologram is the upper-body half. The hologram-mode rule itself is unchanged.
- Notes kept as given: MEMÓRIA, CRIPTA, COFRE, CONFIDENTE, PORÃO carry the jester-face medallion at center (not a ₱ coin); SELO's emblem is slightly smaller on the physical side. Approved as-is.
- Checked in a real browser: normal view draws the physical card for all 15, `?view=hologram` draws the hologram for all 15, no console errors.

## Update, Dec 9 (night): BASTIDOR and SUSSURRO slotted (Tony's own pairs)
- Both are Tony's own side-by-side art (LEFT full-body physical, RIGHT upper-body hologram), cut the same way as pair7. BASTIDOR = Admin, last, POTENT yellow. SUSSURRO = Daily Intel, first, ice blue. 17 of 18 Keepers now have art.
- SUSSURRO's source is smaller (945x799), so its card/hologram are softer than the others; a larger file from Tony would sharpen it.
- Still missing: INÉDITA (its own pair is not in Quill's files yet; will follow).
