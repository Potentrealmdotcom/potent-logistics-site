const P = require("../netlify/functions/lib/prompt-maker"), L = require("../netlify/functions/lib/owner-list"), fs = require("fs"), path = require("path");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };
const D = P.DEF;
ok(D.name && D.oneJob && D.inputs.length === 3 && D.never.length >= 5 && Object.keys(D.output).length >= 5, "defined: name, one job, 3 inputs, output format, never-list");
ok(P.KEEPERS.length === 18 && P.KEEPERS.join() === L.KEEPERS.join(), "the 18 Keepers untouched; ROTEIRO is not a 19th");
ok(P.KEEPERS.indexOf(D.name) < 0, "name does not collide with a Keeper");
const spec = [{ source: "elevate-134-visual-map.md", text: "Frame 7: the gold eye on black, centered." }];
// gaps: never invents
let r = P.make({ target: "image", ask: "x", spec: [] }); ok(!r.ok && r.status === "GAP" && !r.prompt && r.ranBy === null, "no spec -> gap, no prompt");
r = P.make({ target: "image", ask: "x", spec }); ok(!r.ok && r.gaps.some(g => /refs/.test(g)), "visual with no reference -> gap");
r = P.make({ target: "nope", ask: "x", spec }); ok(!r.ok, "unknown target -> gap");
r = P.make({ target: "build", ask: "x", spec, listId: "ZZ99" }); ok(!r.ok && r.gaps.some(g => /ZZ99/.test(g)), "listId not on THE LIST -> gap");
r = P.make({ target: "keeper:NOBODY", ask: "x", spec }); ok(!r.ok, "not a Keeper -> gap");
// visual prompt
r = P.make({ target: "image", ask: "Hero frame", spec, refs: ["Frame 7"], listId: "A1" });
ok(r.ok && r.status === "READY" && r.worker === D.name, "visual prompt ready");
ok(r.prompt.includes("Frame 7: the gold eye on black, centered."), "spec quoted verbatim");
ok(/#FFFF00/.test(r.prompt) && /#000000/.test(r.prompt) && /#FFFFFF/.test(r.prompt) && /One idea per visual/.test(r.prompt), "palette + one idea per visual");
ok(/A1: POTENT WORLD/.test(r.prompt) && r.sources[0] === "elevate-134-visual-map.md" && r.doneLooks && r.forWorker, "list item, sources, done-looks, for-worker");
ok(r.ranBy === null && r.creditsSpent === 0 && /does not run it/.test(r.handoff), "never runs, never spends: hands off");
// build prompt has no palette
r = P.make({ target: "build", ask: "Wire X", spec }); ok(r.ok && !/#FFFF00/.test(r.prompt), "build prompt has no visual palette");
// Higgsfield gate
r = P.make({ target: "higgsfield", ask: "Animate frame", spec, refs: ["Frame 7"] });
ok(r.ok && /CREDITS HELD/.test(r.gates[0]) && /Zero credits/.test(r.gates[0]) && /3\.50/.test(r.gates[0]) && r.creditsSpent === 0, "Higgsfield: credits held, Tony verifies first");
r = P.make({ target: "keeper:SOMBRA", ask: "Plan it", spec }); ok(r.ok && /SOMBRA/.test(r.forWorker), "Keeper target");
// no banned words in anything it can emit
const all = JSON.stringify(D).replace(/No "Jarvis" anywhere public/g, "").replace(/\\"Jarvis\\" anywhere public/g, "");
ok(!/blessed/i.test(all), "no banned word");
// never writes, never calls out
const src = fs.readFileSync(path.join(__dirname, "..", "netlify/functions/lib/prompt-maker.js"), "utf8");
ok(!/require\((["'])(https?|child_process|fs|net)\1\)|fetch\(|process\.env/.test(src), "module has no network, file, shell or env access");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
