# POTENT WORLD members + NEXUS: status (Tony's two notes, Dec 17, 2026)

## Members (Tony's ruling: every member shown with purchases, trades, start date, family tree, rank, all visible)
Built (commit 290fb6b): roster + member page at `/world/members.html` (MEMBERS button in the Room, every tier). Function `netlify/functions/world-members.js` (any valid World pass reads; owner pass writes). Test `tests/world-members.test.js` (22 checks, fake database).
- Purchases: from the Bodega's own ownership records. Trades: Bodega resale sales (BOUGHT / SOLD). Start date, family tree, rank: from a new member registry.
- Never shown: emails, prices (the Bodega's V1 privacy rule). Say if Tony wants prices visible.
- The registry table did not exist (the World only knew code tiers; no member records). `world-members-schema.sql` is written and HELD, not applied. Until Tony says "apply it" the page says the registry is not set up and shows nobody.

Needs from Tony (flag, nothing invented):
1. Who is each member (number 1-333, name, start date) and which Bodega email is theirs, so purchases and trades attach.
2. FAMILY TREE: built as "who brought them in" (invited_by). Confirm that is what "family" means, or give the rule (invite chain, resale lineage, other).
3. RANK: stored as a value Tony sets. No rule is invented. Give the rank names, or the rule that earns them (spend tier?).
4. Visibility: this makes members' purchases, trades and invite lines visible to every member. Members should agree to that in the terms Quill holds.
5. Flat page: held from Tony under the 3D gate until the engine exists, unless he waives it.

## NEXUS
Rebuilt to Chat's spec and target (Tony marked GOOD Dec 17), commit 2479092. See claude/nexus-a2-build-2026-12-17.md. THE LIST A2 stays BEING BUILT until Quill verifies.
