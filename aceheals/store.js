/* ACEHEALS — tiny on-device store + speech. Nothing leaves the device (spec: offline core tools). */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.AceStore = f(); })(this, function () {
  var mem = {};
  function ls() { try { return typeof localStorage !== "undefined" ? localStorage : null; } catch (e) { return null; } }
  function get(k, d) { var s = ls(), raw = s ? s.getItem("aceheals:" + k) : mem[k]; if (raw == null) return d; try { return JSON.parse(raw); } catch (e) { return d; } }
  function set(k, v) { var raw = JSON.stringify(v), s = ls(); try { if (s) s.setItem("aceheals:" + k, raw); else mem[k] = raw; } catch (e) { mem[k] = raw; } return v; }
  function speak(text, rate) { try { if (!("speechSynthesis" in window)) return false; var u = new SpeechSynthesisUtterance(String(text)); u.rate = rate || 0.85; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); return true; } catch (e) { return false; } }
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  return { get: get, set: set, speak: speak, today: today };
});
