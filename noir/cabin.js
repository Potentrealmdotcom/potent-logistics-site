/* NOIR Passenger Mode: the back-seat surface. Choices live on this screen only (nothing is sent or charged here).
   Locked rules built in: face is for new/returning recognition only, mood is chosen by tap; prices come from the server catalogue (water $2, fragrance $3, fresh-air stop $5, occasion setup $15). */
(function () {
  "use strict";
  function $(s) { return document.querySelector(s); }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var GLOW = { calm: "rgba(80,140,200,.35)", warm: "rgba(230,150,60,.38)", night: "rgba(150,70,220,.4)", focus: "rgba(240,240,240,.18)", celebrate: "rgba(255,200,60,.45)", dark: "rgba(40,20,80,.35)" };
  var st = { mood: "", talk: "notalk", scent: "", air: "", music: "", addons: {} }, cat = null;
  try { var sv = JSON.parse(sessionStorage.getItem("noirCabin") || "null"); if (sv && typeof sv === "object") st = Object.assign(st, sv); } catch (e) { }
  function save() { try { sessionStorage.setItem("noirCabin", JSON.stringify(st)); } catch (e) { } }
  function chips(el, table, key) { el.innerHTML = Object.keys(table).map(function (k) { return '<button type="button" class="chip" data-k="' + k + '" aria-pressed="' + (st[key] === k) + '">' + esc(table[k]) + "</button>"; }).join(""); }
  function draw() {
    chips($("#moods"), cat.moods, "mood"); chips($("#talk"), cat.talk, "talk"); chips($("#scents"), cat.scents, "scent"); chips($("#air"), cat.air, "air");
    $("#glow").style.setProperty("--g", GLOW[st.mood] || "transparent");
    $("#talkNote").textContent = st.talk === "notalk" ? "Quiet. Your driver speaks only if you do." : "";
    $("#addons").innerHTML = Object.keys(cat.addons).map(function (k) { var a = cat.addons[k]; return '<div class="row2"><span>' + esc(a.label) + " · $" + a.price + '</span><button type="button" class="chip" data-a="' + k + '" aria-pressed="' + !!st.addons[k] + '">' + (st.addons[k] ? "ADDED" : "ADD") + "</button></div>"; }).join("");
    var t = Object.keys(st.addons).reduce(function (s, k) { return s + (st.addons[k] && cat.addons[k] ? cat.addons[k].price : 0); }, 0); $("#addTot").textContent = t ? "Total: $" + t : "";
    $("#dnBtn").setAttribute("aria-pressed", String(st.dn === 1)); $("#dnBtn").textContent = st.dn === 1 ? "DATE NIGHT IS ON" : "TURN ON DATE NIGHT";
    $("#disc").textContent = cat.disclosure420; save();
  }
  function bind(sel, key) { $(sel).addEventListener("click", function (e) { var b = e.target.closest("[data-k]"); if (!b) return; st[key] = st[key] === b.dataset.k && key !== "talk" ? "" : b.dataset.k; st.dn = 0; draw(); }); }
  fetch("/.netlify/functions/noir-public").then(function (r) { return r.json(); }).then(function (j) {
    if (!j || !j.cabin) throw 0; cat = j.cabin; bind("#moods", "mood"); bind("#talk", "talk"); bind("#scents", "scent"); bind("#air", "air");
    $("#addons").addEventListener("click", function (e) { var b = e.target.closest("[data-a]"); if (!b) return; st.addons[b.dataset.a] = !st.addons[b.dataset.a]; draw(); });
    $("#dnBtn").addEventListener("click", function () { if (st.dn === 1) { st.dn = 0; } else { st.dn = 1; st.mood = "night"; st.music = "soft"; st.talk = "notalk"; } draw(); });
    draw();
  }).catch(function () { $("#talkNote").textContent = "Passenger Mode could not load. Ask your driver."; });
})();
