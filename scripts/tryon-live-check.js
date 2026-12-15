#!/usr/bin/env node
// Live try-on check (B5). Run by Quill or Tony, against the LIVE site, with a real photo of a person and a real product handle.
//   node scripts/tryon-live-check.js <site-url> <person-photo.jpg> <product-handle> [out.png]
// It posts the photo once to the live bodega-tryon endpoint (the endpoint never stores it), saves the returned image, and prints the saved path.
// Pass = HTTP 200 and an image file is written. Open the image and confirm it is the SAME piece (cut, colour, print) on the person.
const fs = require("fs"), path = require("path");
const [site, photo, handle, out] = process.argv.slice(2);
if (!site || !photo || !handle) { console.error("usage: node scripts/tryon-live-check.js <site-url> <person-photo.jpg> <product-handle> [out.png]"); process.exit(2); }
(async () => {
  const mime = /\.png$/i.test(photo) ? "image/png" : "image/jpeg", data = "data:" + mime + ";base64," + fs.readFileSync(photo).toString("base64");
  const r = await fetch(site.replace(/\/$/, "") + "/.netlify/functions/bodega-tryon", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: handle, photo: data }) });
  const j = await r.json().catch(() => ({})); console.log("HTTP", r.status, Object.keys(j).join(","));
  const img = j.image || j.result || j.imageDataUrl; const m = img && /^data:image\/(\w+);base64,(.+)$/.exec(img);
  if (r.status !== 200 || !m) { console.error("FAIL:", j.error || "no image returned"); process.exit(1); }
  const file = path.resolve(out || "tryon-result." + m[1]); fs.writeFileSync(file, Buffer.from(m[2], "base64")); console.log("PASS: result image saved at", file);
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
