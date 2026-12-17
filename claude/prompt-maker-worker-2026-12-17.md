# The Prompt-Maker: a defined worker (Tony, Dec 17, 2026), commit 32cfe64

**Name:** ROTEIRO (working name, Keepers' Portuguese-root style; roteiro = script / shooting brief). Tony can rename it in one field. It is a worker on the roster, NOT a 19th Keeper: the 18 Keepers stay locked.

**One job:** takes a task and its locked spec and writes the exact, ready-to-paste prompt for the worker or tool that will run it.

**Inputs:** (1) THE LIST: the task, by id. (2) The LOCKED spec for it: verbatim text, each piece with its source name. (3) The worker roster: who or what runs the prompt.

**Targets:** Higgsfield, image creation (Chat), 3D (Chat), game prompts, build prompts (Claude, coding only), any one of the 18 Keepers, Griffin.

**Output (every time):** which worker/tool it is for · the ready-to-paste prompt · what done looks like · the locked sources used · the gates that apply · handed off, not run.

**House standard (visual prompts):** palette #FFFF00 / #000000 / #FFFFFF only; one idea per visual; exact to the locked references; gold eye + ['PRÄDƏKT]® only, no POTENT wordmark, no "Jarvis" on public surfaces; ƏLEVATE in caps; car platform "Elevate Aegis"; no "Potent" on NOIR.

**Never:** invents content (no locked spec = no prompt; it returns a GAP list for Quill) · spends credits or money · runs the prompt itself · reinterprets a locked word, frame or reference · touches code, the live site or the database.

**Higgsfield rule (Tony, Dec 17):** Higgsfield is now connected to Claude. The connection is not a spend go. Zero credits move until Tony verifies first; any run stays under the $3.50 cap and needs his explicit yes. Every Higgsfield prompt ROTEIRO writes carries that hold as its first gate.

**Lives in:** `netlify/functions/lib/prompt-maker.json` (the definition) and `netlify/functions/lib/prompt-maker.js` (enforces it: `make(task)` returns READY or GAP). Test: `tests/prompt-maker.test.js` (18 checks). Not wired to the Room view or any live page yet.
