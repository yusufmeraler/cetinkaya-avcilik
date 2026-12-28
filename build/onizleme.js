// dist/ klasörünü GitHub Pages gibi sunar. Kullanım: node build/onizleme.js
const http = require("http");
const fs = require("fs");
const path = require("path");

const KOK = path.join(__dirname, "..", "dist");
const TURLER = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain"
};

function dosyaBul(yol) {
  const adaylar = [yol, yol + ".html", path.join(yol, "index.html")];
  for (const a of adaylar) {
    if (a.startsWith(KOK) && fs.existsSync(a) && fs.statSync(a).isFile()) return a;
  }
  return null;
}

http.createServer((istek, yanit) => {
  let yol;
  try { yol = decodeURIComponent(istek.url.split("?")[0]); } catch (e) { yol = "/"; }
  const bulunan = dosyaBul(path.join(KOK, path.normalize(yol)));
  const durum = bulunan ? 200 : 404;
  const dosya = bulunan || path.join(KOK, "404.html");
  yanit.writeHead(durum, { "Content-Type": TURLER[path.extname(dosya)] || "application/octet-stream" });
  fs.createReadStream(dosya).pipe(yanit);
}).listen(8080, () => console.log("http://localhost:8080"));
