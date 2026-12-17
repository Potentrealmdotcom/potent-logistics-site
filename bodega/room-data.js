/* Bodega Room: which catalog items hang on which rail. Pure data, no DOM, so a test can prove every item is placed exactly once.
   Jars (the smoke line) live ONLY in the member-gated vending layer and mystery boxes have their own section, so neither hangs on a public rail. */
(function (root) {
  "use strict";
  var RAILS = [
    { key: "tees", label: "Tees", fam: ["tee"] }, { key: "hoodies", label: "Hoodies", fam: ["hoodie"] }, { key: "crewnecks", label: "Crewnecks", fam: ["crewneck"] },
    { key: "jackets", label: "Jackets", fam: ["jacket"] }, { key: "jeans", label: "Jeans", fam: ["jeans"] }, { key: "pants", label: "Pants", fam: ["pants"] },
    { key: "shorts", label: "Shorts", fam: ["shorts"] }, { key: "jerseys", label: "Jerseys", fam: ["jersey"] }, { key: "shirts", label: "Shirts", fam: ["shirt"] },
    { key: "tops", label: "Tanks & tops", fam: ["tank", "sportsbra", "bodysuit"] }, { key: "hats", label: "Hats", fam: ["hat"] },
    { key: "bags", label: "Bags & more", fam: ["bag", "accessory", "jewelry"] }, { key: "shoes", label: "Shoes", fam: ["sandals"] }
  ];
  // The bottom tabs of the locked store (Store / Clothing / Caps / Bags / Shoes). Each tab is a wall in the same room; the wall style is how pieces are shown there.
  var TABS = [
    { key: "store", label: "Store", wall: "rail", rails: null },
    { key: "clothing", label: "Clothing", wall: "rail", rails: ["tees", "hoodies", "crewnecks", "jackets", "jeans", "pants", "shorts", "jerseys", "shirts", "tops"] },
    { key: "caps", label: "Caps", wall: "pegs", rails: ["hats"] },
    { key: "bags", label: "Bags", wall: "cubes", rails: ["bags"] },
    { key: "shoes", label: "Shoes", wall: "shelf", rails: ["shoes"] }
  ];
  var NOT_ON_RAILS = ["jar", "mysterybox"];
  var CUT_ORDER = ["regular", "boxy", "oversized", "cropped", "long sleeve", "pullover", "zip", "standard", "wide/loose", "straight", "sport", "jorts/denim", "sweat/track", "cargo", "other", "polo", "woven", "cap", "bucket", "knit"];
  function build(catalog, families) {
    var by = {}; RAILS.forEach(function (r) { by[r.key] = []; });
    var out = { rails: [], placed: 0, notOnRails: [], unplaced: [] };
    catalog.forEach(function (p) {
      var f = families[p.handle]; if (!f) { out.unplaced.push(p.handle); return; }
      if (NOT_ON_RAILS.indexOf(f.family) >= 0) { out.notOnRails.push(p.handle); return; }
      var rail = RAILS.filter(function (r) { return r.fam.indexOf(f.family) >= 0; })[0];
      if (!rail) { out.unplaced.push(p.handle); return; }
      by[rail.key].push({ handle: p.handle, title: p.title, price: p.price, img: (p.images || [])[0] || null, photos: (p.images || []).length, cut: f.cut, family: f.family, flags: f.flags, sold: Number(p.totalInventory) === 0 && Number(p.variantInventory) <= 0 });
    });
    RAILS.forEach(function (r) {
      by[r.key].sort(function (a, b) { return (CUT_ORDER.indexOf(a.cut) - CUT_ORDER.indexOf(b.cut)) || a.title.localeCompare(b.title); });
      out.rails.push({ key: r.key, label: r.label, items: by[r.key] }); out.placed += by[r.key].length;
    });
    return out;
  }
  var api = { RAILS: RAILS, TABS: TABS, NOT_ON_RAILS: NOT_ON_RAILS, build: build };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.BodegaRoomData = api;
})(typeof window !== "undefined" ? window : this);
