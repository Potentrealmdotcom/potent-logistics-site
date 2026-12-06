// POST { handle, imageIndex?, photo: "data:image/jpeg;base64,...", pose? } — POTENT Bodega "Try it on" engine.
// Puts one Bodega piece on the buyer. The buyer's photo is used for this one request ONLY: it is never stored, never logged,
// and never written to Supabase. The product image comes from the Bodega image host; the handle is checked against the server catalog.
// Model-pick (body type + height) is NOT live yet: those images are held for Tony's sign-off, so a model pick without a photo returns 409.
// Runs on GEMINI_API_KEY like every other POTENT AI call. If Gemini refuses or the image model is unavailable we return a clear 503/422
// and the Bodega itself keeps working (this function is a layer on top, nothing else depends on it).
const B = require("./lib/bodega");
const CAT = require("./lib/bodega-catalog");

const IMG_BASE = "https://voice.potentworld.online/static/bodega/";
const MODEL = process.env.TRYON_MODEL || "gemini-2.5-flash-image";
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;   // decoded size cap (Netlify request bodies stop near 6 MB)
const MAX_PRODUCT_BYTES = 5 * 1024 * 1024;
const DAILY_LIMIT = 8;                      // per visitor per day (best effort, in memory)
const OK_TYPES = { "image/jpeg": 1, "image/png": 1, "image/webp": 1 };
const hits = {};

function parsePhoto(s) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+\/=\s]+)$/.exec(String(s || ""));
  if (!m || !OK_TYPES[m[1]]) return null;
  const b64 = m[2].replace(/\s+/g, "");
  const bytes = Math.floor(b64.length * 3 / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
  if (bytes < 1000 || bytes > MAX_PHOTO_BYTES) return { tooBig: bytes > MAX_PHOTO_BYTES };
  return { mime: m[1], b64: b64 };
}

function prompt() {
  return "Image 1 is a photo of a real person. Image 2 is a clothing product. Edit image 1 so the person is wearing the clothing from image 2 " +
    "exactly as shown: same cut, colour, print, logo and details, fitted naturally to their body and pose. Keep the person's face, skin tone, hair, body " +
    "shape, pose and the background unchanged. Replace only the matching garment. Output one photorealistic image of the person wearing it.";
}

exports.handler = async function (event, ctx, deps) {
  deps = deps || {};
  const f = deps.fetchImpl || fetch;
  if (event.httpMethod !== "POST") return B.J(405, { error: "POST only" });
  if (!process.env.GEMINI_API_KEY) return B.J(503, { error: "Try-on is not switched on yet" });
  if (!CAT.isLoaded()) return B.J(500, { error: "Catalog not loaded" });
  let body; try { body = JSON.parse(event.body || "{}"); } catch (e) { return B.J(400, { error: "Bad request" }); }

  const handle = String(body.handle || "");
  if (!Object.prototype.hasOwnProperty.call(CAT.CATALOG, handle)) return B.J(404, { error: "Unknown piece" });
  const idx = body.imageIndex === undefined ? 0 : Number(body.imageIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx > 9) return B.J(400, { error: "Bad image" });

  if (!body.photo) {
    // Body-type + height model pick: images are held for Tony's approval, so this path is closed for now.
    return B.J(body.model ? 409 : 400, { error: body.model ? "model_not_ready" : "Add a photo to try this on" });
  }
  const photo = parsePhoto(body.photo);
  if (!photo) return B.J(400, { error: "Use a JPG, PNG or WebP photo" });
  if (photo.tooBig) return B.J(413, { error: "Photo is too large (4 MB max)" });

  const ip = String(((event.headers || {})["x-nf-client-connection-ip"] || (event.headers || {})["x-forwarded-for"] || "anon")).split(",")[0].trim();
  const key = ip + ":" + new Date().toISOString().slice(0, 10);
  hits[key] = (hits[key] || 0) + 1;
  if (hits[key] > DAILY_LIMIT) return B.J(429, { error: "You've used today's try-ons. Come back tomorrow." });

  // product image (our own host, URL built server-side from a catalog-checked handle)
  let prod;
  try {
    const pr = await f(IMG_BASE + "img/" + handle + "/" + idx + ".jpg", { signal: AbortSignal.timeout(6000) });
    if (!pr.ok) return B.J(502, { error: "Couldn't load the piece image" });
    const buf = Buffer.from(await pr.arrayBuffer());
    if (buf.length > MAX_PRODUCT_BYTES) return B.J(502, { error: "Piece image too large" });
    prod = { mime: (pr.headers && pr.headers.get && pr.headers.get("content-type") || "image/jpeg").split(";")[0], b64: buf.toString("base64") };
    if (!OK_TYPES[prod.mime]) prod.mime = "image/jpeg";
  } catch (e) { return B.J(502, { error: "Couldn't load the piece image" }); }

  let r;
  try {
    r = await f("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt() }, { inline_data: { mime_type: photo.mime, data: photo.b64 } }, { inline_data: { mime_type: prod.mime, data: prod.b64 } }] }], generationConfig: { responseModalities: ["IMAGE"] } }),
      signal: AbortSignal.timeout(deps.timeoutMs || 24000)
    });
  } catch (e) { return B.J(504, { error: "Try-on took too long. Try again." }); }

  if (r.status === 404 || r.status === 403) return B.J(503, { error: "try-on_model_unavailable", detail: "Image model not available on this key" });
  if (r.status === 429) return B.J(503, { error: "Try-on is busy. Try again in a minute." });
  if (!r.ok) return B.J(502, { error: "Try-on failed. Try again." });
  let data; try { data = await r.json(); } catch (e) { return B.J(502, { error: "Try-on failed. Try again." }); }
  const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const img = parts.find(function (p) { return (p.inlineData || p.inline_data); });
  if (!img) return B.J(422, { error: "Couldn't fit that one. Try a clearer photo with your full body visible." });
  const d = img.inlineData || img.inline_data;
  return B.J(200, { ok: true, image: "data:" + (d.mimeType || d.mime_type || "image/png") + ";base64," + d.data, handle: handle });
};
exports._hits = hits;
