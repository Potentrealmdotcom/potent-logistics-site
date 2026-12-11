const fs=require("fs"),path=require("path"),assert=require("assert");
const R=p=>path.join(__dirname,"..",p);
const E=require(R("aceheals/engine.js")),D=require(R("aceheals/disclaimer.js")),W=require(R("aceheals/why.js"));
let ok=0;const t=(n,f)=>{try{f();ok++;console.log("PASS",n)}catch(e){console.log("FAIL",n,e.message);process.exitCode=1}};
t("disclaimer verbatim",()=>assert.strictEqual(D.DISCLAIMER,"AceHeals shares one family's personal experience and general wellness information. It is not medical advice, and is not intended to diagnose, treat, cure, or prevent autism or any condition. Always consult your child's doctor, therapist, or care team before making changes to diet, supplements, or therapy. Individual results vary."));
t("footer line exact",()=>assert.strictEqual(D.FOOTER_LINE,"Built by a parent, for parents. Doctor-first, never medical claims."));
t("engine scores a clean product",()=>{const r=E.analyze({product_name:"Apple",brands:"X",ingredients_text:"apples"},"1");assert.strictEqual(r.score,100);assert.ok(E.verdict(r).pass)});
t("engine penalizes gluten/dairy/dye/hfcs",()=>{const r=E.analyze({product_name:"Bad",brands:"X",ingredients_text:"wheat flour, milk, red 40, high fructose corn syrup"},"2");assert.ok(r.score<=20);assert.ok(!E.verdict(r).pass)});
t("whyFor returns nothing for empty facts",()=>{Object.keys(W).forEach(k=>assert.strictEqual(E.whyFor(k,W),null))});
t("no stale/external addresses in room, door, links",()=>{
 const files=fs.readdirSync(R("aceheals")).map(f=>"aceheals/"+f).concat(["world/world.js"]);
 files.forEach(f=>{const s=fs.readFileSync(R(f),"utf8");assert.ok(!/mannyandmaverick\.netlify|aceheals\.netlify/.test(s),f)});
 const app=fs.readFileSync(R("app.js"),"utf8");assert.ok(!/aceheals\.netlify\.app/.test(app));
 const w=fs.readFileSync(R("world/world.js"),"utf8");assert.ok(/n: "ACEHEALS", u: "\/aceheals\/"/.test(w));
 const h=fs.readFileSync(R("aceheals/index.html"),"utf8");assert.ok(!/href="https?:/.test(h))});
t("room shows canon",()=>{const h=fs.readFileSync(R("aceheals/index.html"),"utf8");["kids with autism","AUTISM","PARASITES","POTENT"].forEach(x=>assert.ok(h.includes(x),x))});
const empty=Object.keys(W).filter(k=>!W[k]);if(empty.length)console.log("WARN flags still without a Hidden Knowledge why:",empty.length,"of",Object.keys(W).length);
console.log(ok,"passed");
