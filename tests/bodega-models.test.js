const fs = require("fs"), assert = require("assert"), d = __dirname + "/../bodega/";
const idx = JSON.parse(fs.readFileSync(d + "models/index.json", "utf8")), cat = JSON.parse(fs.readFileSync(d + "catalog.json", "utf8")).map(p => p.handle);
assert(Array.isArray(idx.handles) && idx.handles.every(h => cat.includes(h) && fs.existsSync(d + "models/" + h + ".glb")), "every indexed model is a real product handle with its .glb present");
fs.readdirSync(d + "models").filter(f => /\.glb$/.test(f)).forEach(f => assert(idx.handles.includes(f.replace(/\.glb$/, "")), "model file not in index (run scripts/bodega-models-index.js): " + f));
const room = fs.readFileSync(d + "room.js", "utf8"), shop = fs.readFileSync(d + "bodega.js", "utf8");
assert(/models\/index\.json/.test(room) && /<model-viewer|"model-viewer"/.test(room) && /skip: has3\(/.test(room), "room swaps the photo card for the model per slot, photo stays when no model");
assert(/models\/" \+ encodeURIComponent\(handle\) \+ "\.glb/.test(shop), "shop TRUE 3D mode keys on models/<handle>.glb");
console.log("bodega-models: PASS");
