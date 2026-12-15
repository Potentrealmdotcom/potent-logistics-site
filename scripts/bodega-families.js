// Sorts every Bodega catalog item into a garment family + silhouette (cut), by its real title. Writes bodega/families.json.
// Run: node scripts/bodega-families.js   (the test re-derives and compares, so the file can never drift from the catalog)
// Dec 15 fix: "short sleeve" is not "shorts"; a denim T-shirt is a tee, not jeans; a ring is not a tee; a "tank top jersey" is a tank.
const fs = require("fs"), path = require("path");
const OVERRIDE = {   // by exact title, after reading each one
  "Unisex Vintage Wash Boxy Raw Hem Denim T-Shirt": "tee",
  "Sorona Quick-Dry Cooling Tank Top Jersey": "tank",
  "Contrast Edge Ribbed Crewneck T-Shirt": "tee",
  "Women's Mineral Wash Crewneck Bodysuit": "bodysuit",
  "Boxy T - 1 of 1- not a CROP TOP": "tee",
  "Crop Top Boxy T": "tee",
  "Hustlers Ring-Engravable Square Signet Ring — Stainless Steel Personal": "jewelry",
  "Spaghetti Strap Yoga Sports Bra": "sportsbra",
  "667": "tee"          // its own description: "a versatile boxy T-shirt"
};
function family(p) {
  if (OVERRIDE[p.title]) return OVERRIDE[p.title];
  if (/signet ring|ring-engravable/i.test(p.title)) return "jewelry";
  let t = (p.title + " " + (p.productType || "")).toLowerCase().replace(/short[ -]?sleeve/g, "shortsleeve").replace(/long[ -]?sleeve/g, "longsleeve");
  const R = [["mysterybox", /mystery box/], ["jar", /slush|cheesc?ake|gumbo/], ["sandals", /sandal|slides/], ["bag", /\bbags?\b|pouch|suitcase/], ["accessory", /gaiter|playing cards|scarf/],
    ["hat", /\bhat\b|\bcap\b|beanie|trucker|bucket/], ["jersey", /jersey/], ["jacket", /jacket/], ["jeans", /\bjeans?\b|denim(?! short)/], ["shorts", /\bshorts?\b|jorts/],
    ["pants", /\bpants?\b|cargo|trouser|jogger|sweatpan|legging/], ["hoodie", /hoodie|hooded|zip-?up/], ["crewneck", /crew ?neck|sweatshirt/], ["tank", /\btank|sleeveless|spaghetti|crop top/],
    ["shirt", /button|flannel|polo|henley|(?<!t-)(?<!t )(?<!tee )\bshirt\b/], ["tee", /\bt\b|tee|t-?shirt|longsleeve|shortsleeve|embroidery|oversized|boxy|vintage|heavyweight/]];
  for (const [k, rx] of R) if (rx.test(t)) return k;
  return "unknown";
}
function cut(f, title) {
  const t = title.toLowerCase().replace(/long[ -]?sleeve/g, "longsleeve");
  if (f === "tee") return /longsleeve/.test(t) ? "long sleeve" : /crop/.test(t) ? "cropped" : /boxy/.test(t) ? "boxy" : /oversized|drop shoulder|batwing/.test(t) ? "oversized" : "regular";
  if (f === "jeans") return /wide|baggy|loose|barrel|curved/.test(t) ? "wide/loose" : "straight";
  if (f === "shorts") return /jort|denim/.test(t) ? "jorts/denim" : "sport";
  if (f === "pants") return /cargo/.test(t) ? "cargo" : /sweat|jogger|track/.test(t) ? "sweat/track" : "other";
  if (f === "hat") return /bucket/.test(t) ? "bucket" : /knit/.test(t) ? "knit" : "cap";
  if (f === "shirt") return /polo/.test(t) ? "polo" : "woven";
  if (f === "hoodie") return /zip/.test(t) ? "zip" : "pullover";
  return "standard";
}
const FLAGS = [["mesh", /mesh|see-through|net t/], ["jacquard", /jacquard/], ["snow wash", /snow ?wash/], ["distressed", /distress|frayed|raw edge|ripped/], ["grommet", /grommet|eyelet/], ["rhinestone", /rhinestone|sparkle/],
  ["leopard", /leopard/], ["camo", /camo/], ["embroidery", /embroider/], ["denim", /denim|jean/], ["washed", /wash/], ["plaid/stripe", /plaid|stripe/], ["seamless", /seamless/], ["thermal/waffle", /thermal|waffle/], ["layered", /layered|double layer/]];
function build(catalog) {
  const out = {}; catalog.forEach(p => { const f = family(p); out[p.handle] = { family: f, cut: cut(f, p.title), flags: FLAGS.filter(x => x[1].test(p.title.toLowerCase())).map(x => x[0]), photos: (p.images || []).length }; });
  return out;
}
module.exports = { family, cut, build, OVERRIDE };
if (require.main === module) {
  const cat = JSON.parse(fs.readFileSync(path.join(__dirname, "../bodega/catalog.json"), "utf8")), out = build(cat);
  fs.writeFileSync(path.join(__dirname, "../bodega/families.json"), JSON.stringify(out));
  const n = {}; Object.values(out).forEach(v => n[v.family] = (n[v.family] || 0) + 1); console.log(n);
}
