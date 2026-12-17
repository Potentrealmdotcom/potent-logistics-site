/* ONE WORLD: every room opens inside the World and always has a way back. This adds one small "WORLD" pill to the
   bottom-left of a room page. It goes to "/" (the World); a code entered this session is remembered, so the World
   reopens the Room instead of asking again. No styling is shared with the page, so it cannot break a room. */
(function () {
  try { if (window.top !== window.self || document.getElementById("worldBack")) return; } catch (e) { return; }
  var a = document.createElement("a");
  a.id = "worldBack"; a.href = "/"; a.setAttribute("aria-label", "Back to the World"); a.textContent = "← WORLD";
  a.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:2147483000;padding:7px 11px;font:700 11px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.18em;color:#FFFF00;background:rgba(0,0,0,.78);border:1px solid rgba(255,255,0,.7);border-radius:3px;text-decoration:none;box-shadow:0 0 14px rgba(255,255,0,.25)";
  document.body.appendChild(a);
})();
