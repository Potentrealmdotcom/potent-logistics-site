/* NOIR Passenger Mode: the RECEIPT CHECK tile. Voluntary. Its QR is its own (separate from the Dot profile QR on the end screen) and names THIS trip only:
   the trip token is the same random value the tip survey makes for this ride, held in this tab only and cleared by FINISH SESSION. No name, phone or account is attached. */
(function () {
  "use strict";
  var tile = document.getElementById("receiptTile"); if (!tile || typeof qrcode !== "function") return;
  function rnd() { var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (x) { return (x % 36).toString(36); }).join(""); }
  var t = ""; try { t = sessionStorage.getItem("noirRide") || ""; } catch (e) { }
  if (!/^[a-z0-9]{8,32}$/.test(t)) { t = rnd(); try { sessionStorage.setItem("noirRide", t); } catch (e) { } }
  var url = location.origin + "/noir/receipt.html?t=" + t, q = qrcode(0, "M"); q.addData(url); q.make();
  tile.innerHTML = '<h2>RECEIPT CHECK</h2><p class="note"><b>See what this ride could cost with NOIR.</b></p>' +
    '<p style="text-align:center;margin:12px 0"><span id="rcQr" style="display:inline-block;background:#fff;padding:8px;width:min(70%,240px)" role="img" aria-label="QR code to upload your ride receipt">' + q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) + '</span></p>' +
    '<p class="note" style="text-align:center;font-weight:800;letter-spacing:.2em">SCAN TO UPLOAD YOUR RECEIPT</p>' +
    '<p class="note" style="text-align:center">Voluntary. Your own screenshot, from your own phone. This is not the contact code below.</p>';
  tile.hidden = false;
  window.__receiptUrl = url;
})();
