// Bodega try-on engine — mocked Gemini + image host. Run: node tests/bodega-tryon.test.js
process.env.GEMINI_API_KEY = "test-key";
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log("FAIL:", m); } }
function eq(a, b, m) { ok(a === b, m + " (got " + a + ", want " + b + ")"); }
const CAT = require("../netlify/functions/lib/bodega-catalog");
const T = require("../netlify/functions/bodega-tryon");
const handle = CAT.HANDLES[0];
const jpg = "data:image/jpeg;base64," + Buffer.alloc(5000, 7).toString("base64");
let calls = [];
function mockFetch(gemStatus, gemBody) {
  return async function (url, opts) {
    calls.push(String(url));
    if (String(url).indexOf(".jpg") > -1) return { ok: true, status: 200, headers: { get: function () { return "image/jpeg"; } }, arrayBuffer: async function () { return Buffer.alloc(3000, 1).buffer; } };
    return { ok: gemStatus === 200, status: gemStatus, json: async function () { return gemBody; } };
  };
}
const good = { candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: "QUJD" } }] } }] };
const ev = function (b, m, h) { return { httpMethod: m || "POST", headers: h || { "x-nf-client-connection-ip": "1.1.1." + Math.floor(Math.random() * 250) }, body: JSON.stringify(b) }; };
(async function () {
  eq((await T.handler(ev({}, "GET"), {}, {})).statusCode, 405, "GET refused");
  eq((await T.handler(ev({ handle: "nope", photo: jpg }), {}, { fetchImpl: mockFetch(200, good) })).statusCode, 404, "unknown handle");
  eq((await T.handler(ev({ handle: handle, imageIndex: 99, photo: jpg }), {}, { fetchImpl: mockFetch(200, good) })).statusCode, 400, "bad image index");
  eq((await T.handler(ev({ handle: handle }), {}, {})).statusCode, 400, "no photo");
  const m = await T.handler(ev({ handle: handle, model: { body: "athletic", height: "tall" } }), {}, {});
  eq(m.statusCode, 409, "model pick closed until Tony approves"); ok(JSON.parse(m.body).error === "model_not_ready", "model_not_ready code");
  eq((await T.handler(ev({ handle: handle, photo: "data:text/html;base64,AAAA" }), {}, {})).statusCode, 400, "non-image refused");
  eq((await T.handler(ev({ handle: handle, photo: "data:image/jpeg;base64," + Buffer.alloc(4.5 * 1024 * 1024, 1).toString("base64") }), {}, {})).statusCode, 413, "oversize photo");
  calls = [];
  const g = await T.handler(ev({ handle: handle, photo: jpg }), {}, { fetchImpl: mockFetch(200, good) });
  eq(g.statusCode, 200, "happy path"); ok(JSON.parse(g.body).image === "data:image/png;base64,QUJD", "returns image");
  ok(calls[0].indexOf("https://voice.potentworld.online/static/bodega/img/" + handle + "/0.jpg") === 0, "product image from Bodega host");
  ok(calls[1].indexOf("generateContent") > -1, "calls Gemini");
  eq((await T.handler(ev({ handle: handle, photo: jpg }), {}, { fetchImpl: mockFetch(404, {}) })).statusCode, 503, "model unavailable -> 503");
  eq((await T.handler(ev({ handle: handle, photo: jpg }), {}, { fetchImpl: mockFetch(200, { candidates: [{ content: { parts: [{ text: "no" }] } }] }) })).statusCode, 422, "refusal -> 422");
  eq((await T.handler(ev({ handle: handle, photo: jpg }), {}, { fetchImpl: mockFetch(500, {}) })).statusCode, 502, "gemini error -> 502");
  const h = { "x-nf-client-connection-ip": "9.9.9.9" }; let last;
  for (let i = 0; i < 9; i++) last = await T.handler(ev({ handle: handle, photo: jpg }, "POST", h), {}, { fetchImpl: mockFetch(200, good) });
  eq(last.statusCode, 429, "daily limit");
  delete process.env.GEMINI_API_KEY;
  eq((await T.handler(ev({ handle: handle, photo: jpg }), {}, {})).statusCode, 503, "no key -> 503");
  console.log(fail ? "FAILED " + fail : "bodega-tryon: all " + pass + " passed"); process.exit(fail ? 1 : 0);
})();
