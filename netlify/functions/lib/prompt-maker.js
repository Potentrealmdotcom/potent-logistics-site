"use strict";
// THE PROMPT-MAKER (ROTEIRO): a defined worker. One job: take a task + its locked spec and write the exact,
// ready-to-paste prompt for the worker/tool that will run it. It never invents, never spends, never runs.
// Definition lives in prompt-maker.json; this file enforces it.
const DEF = require("./prompt-maker.json");
const LIST = require("./the-list.json");

const KEEPERS = ["SUSSURRO", "CIFRA", "VÉU", "GUARDA", "SOMBRA", "ESCUTA", "ELO", "FUNDO", "TEMPLO", "SELO", "PORÃO", "MEMÓRIA", "CRIPTA", "COFRE", "MOLDE", "CONFIDENTE", "INÉDITA", "BASTIDOR"];
const clip = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, n || 4000);

// target: "higgsfield" | "image" | "3d" | "game" | "build" | "griffin" | "keeper:<NAME>"
function resolveTarget(t) {
  t = String(t || "").trim();
  if (/^keeper:/i.test(t)) {
    const k = t.slice(7).trim().toUpperCase();
    return KEEPERS.indexOf(k) < 0 ? null : { key: "keeper", keeper: k, def: DEF.targets.keeper };
  }
  const d = DEF.targets[t.toLowerCase()];
  return d && t.toLowerCase() !== "keeper" ? { key: t.toLowerCase(), def: d } : null;
}

// task: { listId?, target, ask, spec:[{source,text}], refs?:[names], extra? }
function make(task) {
  task = task || {};
  const gaps = [];
  const tgt = resolveTarget(task.target);
  if (!tgt) gaps.push("target: pick one of " + Object.keys(DEF.targets).filter(k => k !== "keeper").join(", ") + ", or keeper:<NAME> (one of the 18 Keepers)");
  const ask = clip(task.ask, 600);
  if (!ask) gaps.push("ask: say in one line what the prompt must produce");
  let item = null;
  if (task.listId) { item = LIST.items.find(i => i.id === task.listId); if (!item) gaps.push("listId " + task.listId + " is not on THE LIST"); }
  const spec = (Array.isArray(task.spec) ? task.spec : []).map(s => ({ source: clip(s && s.source, 200), text: clip(s && s.text, 6000) })).filter(s => s.source && s.text);
  if (!spec.length) gaps.push("locked spec: at least one piece of locked text, with its source name (nothing is invented; a missing spec goes back to Quill)");
  const refs = (Array.isArray(task.refs) ? task.refs : []).map(r => clip(r, 200)).filter(Boolean);
  if (tgt && tgt.def.visual && !refs.length) gaps.push("refs: a visual prompt needs the locked reference frame(s) by name");
  if (gaps.length) return { ok: false, status: "GAP", gaps, note: "No prompt written. Nothing was invented. Send these gaps to Quill.", ranBy: null };

  const visual = !!tgt.def.visual;
  const L = [];
  L.push("TASK: " + ask + (item ? "  [THE LIST " + item.id + ": " + item.name + "]" : ""));
  L.push("FOR: " + tgt.def.label + (tgt.keeper ? " — " + tgt.keeper : ""));
  L.push("");
  L.push("LOCKED SPEC (use exactly; do not change a word, do not add to it):");
  spec.forEach(s => { L.push("— " + s.source + ":"); L.push(s.text); });
  if (refs.length) { L.push(""); L.push("LOCKED REFERENCES (match exactly): " + refs.join("; ")); }
  L.push("");
  L.push("HOUSE STANDARD:");
  (visual ? DEF.houseStandard.visual : []).concat(DEF.houseStandard.all).forEach(x => L.push("- " + x));
  if (tgt.def.mustHave.length) { L.push(""); L.push("THIS PROMPT MUST NAME: " + tgt.def.mustHave.join("; ") + "."); }
  if (task.extra) { L.push(""); L.push("NOTE (from the task, not from the spec): " + clip(task.extra, 600)); }
  L.push("");
  L.push("DONE LOOKS LIKE: " + tgt.def.done);
  L.push("If anything above is missing or unclear, stop and say what is missing. Do not guess.");

  const gates = ["Quill verifies the result before it is reported done."];
  if (tgt.def.gate) gates.unshift(tgt.def.gate);
  return {
    ok: true, status: "READY", worker: DEF.name,
    forWorker: tgt.def.label + (tgt.keeper ? " — " + tgt.keeper : ""),
    prompt: L.join("\n"), doneLooks: tgt.def.done,
    sources: spec.map(s => s.source), gates,
    handoff: "HANDED to the worker above. " + DEF.name + " does not run it.", ranBy: null, creditsSpent: 0
  };
}

module.exports = { make, DEF, KEEPERS, resolveTarget };
