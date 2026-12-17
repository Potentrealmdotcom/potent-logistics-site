// Rebuilds bodega/models/index.json from the .glb files placed in bodega/models/ (file name = product handle).
// The shop (HEAD check) and the Room (this index) both switch a product to TRUE 3D the moment its <handle>.glb is there.
const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "..", "bodega", "models");
const cat = JSON.parse(fs.readFileSync(path.join(dir, "..", "catalog.json"), "utf8")).map(p => p.handle);
const files = fs.readdirSync(dir).filter(f => /\.glb$/i.test(f)).map(f => f.replace(/\.glb$/i, ""));
const unknown = files.filter(h => !cat.includes(h)), handles = files.filter(h => cat.includes(h)).sort();
fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify({ handles }) + "\n");
console.log(handles.length + " models indexed" + (unknown.length ? "; NOT in catalog (name must equal the product handle): " + unknown.join(", ") : ""));
console.log("catalog pieces without a model: " + (cat.length - handles.length));
process.exit(unknown.length ? 1 : 0);
