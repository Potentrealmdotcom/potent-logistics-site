# Writes a QR code as SVG (no external service). usage: make-qr.py <url> <out.svg>
import sys
from reportlab.graphics.barcode import qrencoder
url, out = sys.argv[1], sys.argv[2]
q = qrencoder.QRCode(None, qrencoder.QRErrorCorrectLevel.M); q.addData(url); q.make()
n = q.getModuleCount(); m = [[1 if q.isDark(r, c) else 0 for c in range(n)] for r in range(n)]
b = 4; s = n + 2 * b
d = "".join("M%d %dh1v1h-1z" % (c + b, r + b) for r in range(n) for c in range(n) if m[r][c])
open(out, "w").write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" shape-rendering="crispEdges"><rect width="%d" height="%d" fill="#fff"/><path d="%s" fill="#000"/></svg>' % (s, s, s, s, d))
