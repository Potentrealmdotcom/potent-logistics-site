// Receipt Check direct arrivals + rider review (Dec 18 2026). The page works with no ?t= token; the ?t= path is unchanged; reviews go to Tony's email only.
const fs = require("fs"), path = require("path"), P = require("../netlify/functions/noir-public");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } }; const rd = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const html = rd("noir/receipt.html"), js = rd("noir/receipt.js"), css = rd("noir/receipt.css");
ok(!/This link is not valid|Scan the code on the tablet again/.test(js), "no 'link not valid' dead end for direct arrivals");
ok(/direct = !TRIP\.test\(trip\)/.test(js) && /out = "d"/.test(js) && /sessionStorage/.test(js), "direct arrivals get their own random private token");
ok(/get\("t"\)/.test(js) && /trip: trip/.test(js), "the ?t= trip token path is kept");
ok(/LAUNCHING JANUARY 1ST/.test(html) && /LEAVE A REVIEW/.test(html) && /JOIN NOIR/.test(html) && /href="\/noir\/#join"/.test(html), "launch line, LEAVE A REVIEW, JOIN NOIR -> /noir join");
ok(/by \['PRÄDƏKT\]®/.test(html) && /powered by ƏLEVATE/.test(html) && !/potent/i.test(html + js + css), "header: NOIR by ['PRÄDƏKT]® powered by ƏLEVATE; no POTENT wordmark");
const hex = new Set((css.toLowerCase().match(/#[0-9a-f]{3,6}\b/g) || [])); ok([...hex].every(h => ["#000", "#fff"].includes(h)), "receipt.css adds no colours beyond black/white (yellow comes from the NOIR variables): " + [...hex]);
// review action
const sent = []; const deps = { noLimit: true, sb: async () => ({ ok: false, data: null }), send: async (to, subject, text) => { sent.push({ to, subject, text }); return { ok: true }; } };
const call = b => P.handler({ httpMethod: "POST", headers: {}, body: JSON.stringify(b) }, {}, deps);
(async () => {
  let r = await call({ action: "review", rating: "5", comment: "Smooth ride.", name: "Sam" }); ok(r.statusCode === 200 && JSON.parse(r.body).ok && sent.length === 1 && /5 of 5/.test(sent[0].subject) && /Smooth ride/.test(sent[0].text || ""), "a 5-star review is emailed to Tony");
  r = await call({ action: "review", rating: "0" }); ok(r.statusCode === 422, "rating must be 1 to 5");
  r = await call({ action: "review", rating: "2", comment: "" }); ok(r.statusCode === 422, "a low rating needs a few words");
  r = await call({ action: "review", rating: "5", website: "spam" }); ok(r.statusCode === 200 && sent.length === 1, "honeypot sends nothing");
  r = await call({ action: "review", rating: "4", comment: "x".repeat(2000) }); ok(r.statusCode === 200 && sent.length === 2 && (sent[1].text || "").length < 1500, "long comments are clipped");
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
