/* ACEHEALS — the scanner engine. EXACT port of the AceHeals app's scanner (src/tabs/Heal.jsx): same Clean Score rules, same dye list,
   same Red Light flags, same Open Food Facts lookup. Nothing re-tuned. Every flag can carry its "why" from why.js (Hidden Knowledge facts). */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.AceEngine = f(); })(this, function () {
  var DYES = ["red 40", "yellow 5", "yellow 6", "blue 1", "blue 2", "green 3", "e102", "e110", "e129", "e133"];
  function cleanScore(ingredientsText) {
    var t = String(ingredientsText || "").toLowerCase(), score = 100, flags = [];
    if (/\b(wheat|gluten|barley|rye)\b/.test(t)) { score -= 25; flags.push("Gluten"); }
    if (/\b(milk|cream|casein|whey|lactose)\b/.test(t)) { score -= 20; flags.push("Dairy"); }
    if (DYES.some(function (d) { return t.indexOf(d) >= 0; })) { score -= 20; flags.push("Artificial Dyes"); }
    if (t.indexOf("high fructose corn syrup") >= 0 || t.indexOf("hfcs") >= 0) { score -= 15; flags.push("HFCS"); }
    var count = t.split(",").length;
    if (count > 15) { score -= 10; flags.push("Ultra-processed"); }
    if (/\b(gmo|genetically modified)\b/.test(t)) { flags.push("GMO Risk"); }
    return { score: Math.max(5, score), flags: flags };
  }
  var RED_FLAGS = [
    { re: /paraben/i, label: "Parabens" },
    { re: /phthalate/i, label: "Phthalates" },
    { re: /(triclosan|sodium lauryl sulfate|sls\b)/i, label: "Harsh surfactants" },
    { re: /(fragrance|parfum)(?!.*essential)/i, label: "Synthetic fragrance" },
    { re: /(bha|bht|propylparaben|sodium benzoate)/i, label: "Preservatives" },
    { re: /(formaldehyde|dmdm hydantoin)/i, label: "Formaldehyde releasers" },
    { re: /(oxybenzone|octinoxate)/i, label: "Chemical UV filters" },
    { re: /(glyphosate|pesticide)/i, label: "Pesticide residue risk" },
    { re: /(lead|mercury|cadmium)/i, label: "Heavy metals" }
  ];
  var ALL_LABELS = ["Gluten", "Dairy", "Artificial Dyes", "HFCS", "Ultra-processed", "GMO Risk"].concat(RED_FLAGS.map(function (r) { return r.label; }));
  function scoreColor(s) { return s >= 80 ? "#2ECC71" : s >= 55 ? "#F1C40F" : "#e74c3c"; }
  function scoreWords(s) { return s >= 80 ? "Looking good" : s >= 55 ? "Okay-ish" : "Caution"; }
  function analyze(product, code) {
    var p = product || {}, ing = p.ingredients_text || "", cs = cleanScore(ing);
    var red = RED_FLAGS.filter(function (r) { return r.re.test(ing); }).map(function (r) { return r.label; });
    return { code: code || "", name: p.product_name || "Unknown product", brand: p.brands || "", ingredients: ing, score: cs.score, flags: cs.flags, red: red, category: p.categories || "", time: new Date().toISOString() };
  }
  function verdict(r) { var pass = r.red.length === 0 && r.score >= 55; return { pass: pass, label: pass ? "GREEN LIGHT" : "RED LIGHT" }; }
  // The "why" for a flag: ONLY from why.js (Hidden Knowledge facts). Returns "" when the books have not supplied it; never invented.
  function whyFor(label, WHY) { var w = WHY && WHY[label]; return w && typeof w.fact === "string" && w.fact.trim() ? w : null; }
  async function lookupBarcode(code, fetchImpl) {
    var f = fetchImpl || (typeof fetch === "function" ? fetch : null); if (!f) throw new Error("Network hiccup");
    var res = await f("https://world.openfoodfacts.org/api/v2/product/" + encodeURIComponent(code) + ".json");
    if (!res.ok) throw new Error("Network hiccup");
    var j = await res.json(); if (j.status !== 1) throw new Error("Not found");
    return j.product;
  }
  return { DYES: DYES, RED_FLAGS: RED_FLAGS, ALL_LABELS: ALL_LABELS, cleanScore: cleanScore, scoreColor: scoreColor, scoreWords: scoreWords, analyze: analyze, verdict: verdict, whyFor: whyFor, lookupBarcode: lookupBarcode };
});
