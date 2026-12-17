/* POTENT WORLD — the door and the Room. Plain JS, no build step.
   Codes are checked on the server (/.netlify/functions/world-enter); nothing secret lives in this file. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var ENTER = "/.netlify/functions/world-enter";
  var PASS_KEY = "pw_pass";

  /* ---- the eight doors. Every one opens a room INSIDE the World (no door leaves for another site). ---- */
  var DOORS = [
    { n: "POTENT OS", u: "/os.html" },
    { n: "BODEGA", u: "/bodega/" },
    { n: "START YOUR OWN CLOTHING BRAND", u: "/playbook/" },
    { n: "ACEHEALS", u: "/aceheals/" },
    { n: "MUSIC", u: "/music/" },
    { n: "LEGIT", u: "/legit/" },
    { n: "WALLET", u: "/os.html#wallet" },
    { n: "CREDIT CHANGED MY LIFE", u: "/ccml/" }
  ];
  /* ---- the eighteen Keepers: name + the one job each keeps (Tony's list, Portuguese roots) ---- */
  var KEEPERS = [
    ["SUSSURRO", "Daily Intel"], ["CIFRA", "Content + Comms"], ["VÉU", "Research / OSINT"], ["GUARDA", "Security"],
    ["SOMBRA", "Strategy"], ["ESCUTA", "Business Intel"], ["ELO", "Workflows"], ["FUNDO", "Markets"], ["TEMPLO", "Fitness"],
    ["SELO", "Legal"], ["PORÃO", "Offline Backup"], ["MEMÓRIA", "Meetings"], ["CRIPTA", "Data"], ["COFRE", "Finance"],
    ["MOLDE", "Design"], ["CONFIDENTE", "Client Success"], ["INÉDITA", "Music"], ["BASTIDOR", "Admin"]
  ];

  /* ================= THE DOOR ================= */
  var door = $("#door"), key = $("#key"), keyWrap = $("#keyWrap"), form = $("#codeForm"), codeIn = $("#codeIn"),
      glyphs = $("#glyphs"), reticle = $("#reticle");
  var seated = false, busy = false;

  function seat() {
    if (seated) return; seated = true;
    var kh = key.getBoundingClientRect().height;
    key.classList.remove("drag"); key.classList.add("in");
    key.style.transform = "translateY(" + (-(40 + kh - 14)) + "px)";
    door.classList.add("seated");
    setTimeout(function () { keyWrap.hidden = true; form.hidden = false; codeIn.focus(); reticle.classList.add("on"); }, 950);
  }
  (function dragKey() {
    var y0 = null, dy = 0;
    key.addEventListener("pointerdown", function (e) { if (seated) return; y0 = e.clientY; dy = 0; key.classList.add("drag"); try { key.setPointerCapture(e.pointerId); } catch (x) { } });
    key.addEventListener("pointermove", function (e) { if (y0 == null) return; dy = Math.min(0, e.clientY - y0); key.style.transform = "translateY(" + dy + "px)"; });
    function end() { if (y0 == null) return; var moved = dy; y0 = null; key.classList.remove("drag"); if (moved < -50 || moved === 0) seat(); else key.style.transform = ""; }
    key.addEventListener("pointerup", end); key.addEventListener("pointercancel", function () { y0 = null; key.classList.remove("drag"); key.style.transform = ""; });
    key.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp") { e.preventDefault(); seat(); } });
  })();

  function paint() {
    var v = codeIn.value.toUpperCase(); glyphs.innerHTML = "";
    for (var i = 0; i < v.length; i++) { var s = document.createElement("span"); s.textContent = v[i]; if (i === v.length - 1) { } else s.style.animation = "none"; glyphs.appendChild(s); }
  }
  codeIn.addEventListener("input", function () { codeIn.value = codeIn.value.replace(/[^A-Za-z0-9\-_ ]/g, ""); paint(); });
  reticle.addEventListener("click", function () { codeIn.focus(); });
  function deny() {
    reticle.classList.remove("on"); reticle.classList.add("deny");           // the glow dies, a subtle shake, the field clears — no words
    setTimeout(function () { codeIn.value = ""; paint(); reticle.classList.remove("deny"); reticle.classList.add("on"); busy = false; codeIn.focus(); }, 520);
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault(); if (busy) return; var code = codeIn.value.trim(); if (code.length < 4) return deny(); busy = true;
    fetch(ENTER, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.ok) { codeIn.value = ""; paint(); try { sessionStorage.setItem(PASS_KEY, JSON.stringify({ tier: j.tier, key: j.key, pass: j.pass, at: Date.now() })); } catch (x) { } openRoom({ tier: j.tier, key: j.key, pass: j.pass }); } else deny(); })
      .catch(deny);
  });

  /* ================= THE ROOM =================
     Built to Tony's locked frames (Dec 9): world/room3d.js draws the star-dusted space, the particle ring, the Keepers orbiting ƏLEVATE
     with their cards on thin lines, and her turning rings. Each Keeper's own working scene (Workers View) is the being you see. */
  var built = false, stage = null, r3 = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function build() {
    if (built) return; built = true;
    var W = window.WorldWorkers, hosts = document.createElement("div"), cvs = [];
    hosts.setAttribute("aria-hidden", "true"); hosts.style.cssText = "position:fixed;left:-9999px;top:0;width:120px;height:120px;overflow:hidden;pointer-events:none";
    document.body.appendChild(hosts);
    KEEPERS.forEach(function (K, idx) { var h = document.createElement("div"); hosts.appendChild(h); if (W) W.mount(idx, K[0], h); cvs.push(h); });   // the Workers View keeps running behind the scene
    stage = document.createElement("canvas"); stage.id = "stage"; stage.setAttribute("role", "img"); stage.setAttribute("aria-label", "The Room: the Keepers orbiting ƏLEVATE");
    $("#scene").appendChild(stage);
    r3 = window.Room3D && window.Room3D.init({
      canvas: stage, keepers: KEEPERS, doors: DOORS,
      sprite: function (i) { var c = cvs[i] && cvs[i].querySelector("canvas"); return c; },
      onDoor: function (u) { goInside(u); }, onElevate: function () { goInside("/elevate/"); }
    });
    requestAnimationFrame(function () { if (r3) r3.refit(); });
  }
  (function drive() {
    $("#turnL").addEventListener("click", function () { if (r3) r3.turn(-.35); });
    $("#turnR").addEventListener("click", function () { if (r3) r3.turn(.35); });
  })();

  /* ================= GODMODE WALL (owner pass only) ================= */
  var wall = { shown: 0, goal: 0, hours: new Array(24).fill(0), timer: null, tok: null };
  function fmt$(c) { return "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function wallPoll() {
    fetch("/.netlify/functions/world-money", { headers: { Authorization: "Bearer " + wall.tok } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (window.Nexus) window.Nexus.feed("money", j && j.ok ? j : null); var n = $("#wallNum"); if (j && j.ok) { wall.goal = j.cents; wall.hours = j.hours; n.classList.remove("empty"); } else { wall.goal = null; n.classList.add("empty"); n.textContent = "$ —"; } })
      .catch(function () { wall.goal = null; $("#wallNum").classList.add("empty"); $("#wallNum").textContent = "$ —"; });
  }
  function wallFrame(t) {
    if (!$("#wall").hidden) {
      var n = $("#wallNum"); if (wall.goal != null) { wall.shown += (wall.goal - wall.shown) * .08; if (Math.abs(wall.goal - wall.shown) < 1) wall.shown = wall.goal; n.textContent = fmt$(Math.round(wall.shown)); }
      var c = $("#wallBars"), g = c.getContext("2d"), W2 = c.width, H = c.height, max = Math.max.apply(null, wall.hours.concat([1]));
      g.clearRect(0, 0, W2, H);
      for (var i = 0; i < 24; i++) { var bh = 4 + (wall.hours[i] / max) * (H - 10) * (wall.goal == null ? 0 : 1), pulse = 1 + .12 * Math.sin(t / 420 + i * .7);
        g.fillStyle = wall.goal == null ? "rgba(255,255,0,.25)" : "rgba(255,255,0," + (.45 + .5 * wall.hours[i] / max) + ")"; g.fillRect(i * 15 + 2, H - bh * pulse, 11, bh * pulse); }
    }
    requestAnimationFrame(wallFrame);
  }
  /* ---- Tony's list (owner only): three plain buckets, NEXT always on screen ---- */
  function listLoad(tok) {
    fetch("/.netlify/functions/world-list", { headers: { Authorization: "Bearer " + tok } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (window.Nexus) window.Nexus.feed("list", j && j.ok ? j : null);
        if (!j || !j.ok) return;
        $("#tlistNext").textContent = j.next ? j.next.plain : "Nothing needs you right now.";
        var b = $("#tlistBody"), h = "<h4>NEXT (ONE THING)</h4><p>" + esc(j.next ? j.next.plain : "-") + "</p><h4>WORKERS ON IT</h4>";
        j.working.forEach(function (x) { h += "<p><b>" + esc(x.keeper) + "</b> " + esc(x.plain) + "</p>"; });
        h += "<h4>WAITING ON TONY</h4>";
        j.waiting.forEach(function (x) { h += "<p>" + esc(x.plain) + "<i>" + esc(x.ask || "") + "</i></p>"; });
        b.innerHTML = h; $("#tlist").hidden = false;
        if (window.WorldWorkers) window.WorldWorkers.setLoad(j.keeper_load);
      }).catch(function () { });
  }
  $("#tlistHead").addEventListener("click", function () { var b = $("#tlistBody"); b.hidden = !b.hidden; });
  function nexusButton() {
    if ($("#nexusBtn") || !window.Nexus) return; var b = document.createElement("button"); b.id = "nexusBtn"; b.type = "button"; b.setAttribute("aria-label", "Open NEXUS"); b.innerHTML = "<i></i>NEXUS";
    b.addEventListener("click", function () { window.Nexus.open(); }); $("#room").appendChild(b);
  }
  function listButton() {
    if ($("#listBtn")) return; var b = document.createElement("button"); b.id = "listBtn"; b.type = "button"; b.setAttribute("aria-label", "Open THE LIST"); b.textContent = "THE LIST";
    b.addEventListener("click", function () { goInside("/world/list.html"); }); $("#room").appendChild(b);
  }
  function exchangeButton() {
    if ($("#exBtn")) return; var b = document.createElement("button"); b.id = "exBtn"; b.type = "button"; b.setAttribute("aria-label", "Open the Exchange"); b.innerHTML = '<img src="/exchange/img/jester-head-64.png" alt="" width="18" height="18" style="vertical-align:-4px;margin-right:7px;border-radius:5px">EXCHANGE';
    b.addEventListener("click", function () { goInside("/exchange/"); }); $("#room").appendChild(b);
  }
  function billsButton() {
    if ($("#billsBtn")) return; var b = document.createElement("button"); b.id = "billsBtn"; b.type = "button"; b.setAttribute("aria-label", "Open BILLS"); b.textContent = "BILLS";
    b.addEventListener("click", function () { goInside("/world/bills.html"); }); $("#room").appendChild(b);
  }
  function membersButton(owner) {
    if ($("#memBtn")) return; var b = document.createElement("button"); b.id = "memBtn"; b.type = "button"; b.setAttribute("aria-label", "Open the members"); b.textContent = "MEMBERS";
    if (owner) b.style.top = "calc(max(14px,env(safe-area-inset-top)) + 124px)";
    b.addEventListener("click", function () { goInside("/world/members.html"); }); $("#room").appendChild(b);
  }
  function startWall(s) {
    if (s.tier !== "owner" || !s.pass) return;
    listButton(); exchangeButton(); billsButton(); nexusButton(); wall.tok = s.pass; listLoad(s.pass); $("#wall").hidden = false; wallPoll(); wall.timer = setInterval(wallPoll, 60000); requestAnimationFrame(wallFrame);
  }

  function openRoom(s) {
    startWall(s); membersButton(s.tier === "owner");
    $("#keyCard").textContent = s.tier === "owner" ? "PLATINUM KEY" : (s.tier === "preview" ? "AEGIS KEY " + (s.key || "000/333") + " · PREVIEW" : "AEGIS KEY" + (s.key ? " " + s.key : ""));
    door.classList.add("flare");
    setTimeout(function () { door.classList.add("open"); $("#room").hidden = false; build(); }, 450);
    setTimeout(function () { door.hidden = true; }, 1700);
  }

  /* ================= A ROOM INSIDE ================= */
  function goInside(url) {
    var ins = $("#inside"), fr = $("#insideFrame"); fr.src = url; ins.hidden = false; ins.classList.remove("glitch"); void ins.offsetWidth; ins.classList.add("glitch");
  }
  $("#leave").addEventListener("click", function () { $("#inside").hidden = true; $("#insideFrame").src = "about:blank"; });
  window.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("#inside").hidden) $("#leave").click(); });

  /* a tab that already has a valid pass this session goes straight back into the Room */
  try {
    var saved = JSON.parse(sessionStorage.getItem(PASS_KEY) || "null");
    if (saved && saved.pass && Date.now() - saved.at < 12 * 3600 * 1000) { door.hidden = true; openRoom(saved); }
  } catch (e) { }
})();
