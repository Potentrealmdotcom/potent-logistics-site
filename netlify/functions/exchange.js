// POTENT EXCHANGE catalog. OWNER PASS ONLY for now (same owner-code pass as the rest of the World).
//   GET -> { ok, updated, categories, featured, apps:[{id,name,tagline,record,glyph,category,open,note}] }
// An app appears only while its THE LIST item is DONE (the standing rule). Name/tagline/record come from THE LIST itself.
const B = require("./lib/bodega");
const W = require("./world-enter");
const LIST = require("./lib/the-list.json");
const CAT = require("./lib/exchange-apps.json");
function catalog(items) {
  items = items || LIST.items; const by = {}; items.forEach(function (i) { by[i.id] = i; });
  const apps = CAT.apps.filter(function (a) { return by[a.listId] && by[a.listId].status === "DONE"; }).map(function (a) {
    const i = by[a.listId];
    return { id: a.listId, name: i.name, tagline: i.plain, record: i.source, glyph: a.glyph, category: a.category, open: a.open, note: a.note || "" };
  });
  return { categories: CAT.categories, featured: apps.some(function (a) { return a.id === CAT.featured; }) ? CAT.featured : (apps[0] && apps[0].id) || null, apps: apps };
}
exports.catalog = catalog;
exports.handler = async function (event) {
  const h = event.headers || {}, tok = String(h.authorization || h.Authorization || "").replace(/^Bearer\s+/i, "");
  const pass = tok ? W.verifyPass(tok) : null;
  if (!pass || pass.t !== "owner") return B.J(403, { ok: false });
  if (event.httpMethod !== "GET") return B.J(405, { ok: false });
  return B.J(200, Object.assign({ ok: true, updated: LIST.updated }, catalog()));
};
