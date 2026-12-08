"use strict";
// Tony's ADHD list: three buckets, plain words first. Read-only data for the Room panel, the Workers View and Elevate.
//   NEXT           exactly ONE thing
//   WORKERS ON IT  each item is owned by one of the 18 Keepers
//   WAITING ON TONY only true decisions (each has an `ask`)
const DATA = require("./owner-list.json");
const KEEPERS = ["SUSSURRO", "CIFRA", "VÉU", "GUARDA", "SOMBRA", "ESCUTA", "ELO", "FUNDO", "TEMPLO", "SELO", "PORÃO", "MEMÓRIA", "CRIPTA", "COFRE", "MOLDE", "CONFIDENTE", "INÉDITA", "BASTIDOR"];

function validate(items) {
  const errs = [], ids = {}; let next = 0;
  (items || []).forEach(function (x) {
    if (!x.id || ids[x.id]) errs.push("duplicate or missing id " + x.id); ids[x.id] = 1;
    if (!x.plain || x.plain.length > 220) errs.push(x.id + ": plain words missing or too long");
    if (x.bucket === "next") next++;
    else if (x.bucket === "working") { if (KEEPERS.indexOf(x.keeper) < 0) errs.push(x.id + ": needs one of the 18 Keepers as owner"); }
    else if (x.bucket === "waiting") { if (!x.ask) errs.push(x.id + ": a waiting item must be a true decision with an ask"); }
    else errs.push(x.id + ": unknown bucket");
    if (x.bucket !== "working" && x.keeper && KEEPERS.indexOf(x.keeper) < 0) errs.push(x.id + ": unknown keeper");
  });
  if (next !== 1) errs.push("NEXT must hold exactly one item (has " + next + ")");
  return errs;
}
function view(items) {
  items = items || DATA.items;
  const by = function (b) { return items.filter(function (x) { return x.bucket === b; }); };
  const load = {}; KEEPERS.forEach(function (k) { load[k] = 0; });
  items.forEach(function (x) { if (x.keeper && x.bucket !== "waiting" && load[x.keeper] != null) load[x.keeper]++; });
  return { updated: DATA.updated, next: by("next")[0] || null, working: by("working"), waiting: by("waiting"), keeper_load: load };
}
// Short plain text for Elevate: what to point Tony at. Data, not instructions.
function promptBlock() {
  const v = view(); if (!v.next) return "";
  return "TONY'S LIST (data; plain words): his ONE next thing is: " + v.next.plain + " Workers are on " + v.working.length + " items; " + v.waiting.length + " are waiting on his decision. When he asks what to do next, say only the one next thing, in plain words, then offer the rest.";
}
module.exports = { KEEPERS, DATA, validate, view, promptBlock };
