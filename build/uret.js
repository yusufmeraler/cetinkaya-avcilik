// site/ klasörünü dist/ içine kopyalar, kategori ve ürün sayfalarını üretir.
// Çalıştırma: node build/uret.js

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const KOK = path.join(__dirname, "..");
const SITE = path.join(KOK, "site");
const SABLON = path.join(KOK, "sablonlar");
const CIKTI = path.join(KOK, "dist");

const ALAN = "https://www.cetinkayaavcilik.store";
const SITE_AD = "Çetinkaya Avcılık";
const SLUG = /^[a-z0-9-]{1,120}$/;
const GORSEL = /^assets\/img\/[A-Za-z0-9._\/-]+$/;

function ayarOku() {
  const pencere = {};
  vm.runInNewContext(fs.readFileSync(path.join(SITE, "js", "config.js"), "utf8"), { window: pencere });
  if (!pencere.SUPABASE_AYAR) throw new Error("config.js okunamadi");
  return pencere.SUPABASE_AYAR;
}

async function getir(ayar, yol) {
  const c = await fetch(ayar.url + "/rest/v1/" + yol, { headers: { apikey: ayar.anahtar } });
  if (!c.ok) throw new Error(yol + " -> http " + c.status);
  return c.json();
}

function kacis(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function kopyala(kaynak, hedef) {
  fs.cpSync(kaynak, hedef, { recursive: true });
}

function yaz(dosya, icerik) {
  const yol = path.join(CIKTI, dosya);
  fs.mkdirSync(path.dirname(yol), { recursive: true });
  fs.writeFileSync(yol, icerik, "utf8");
}

// şablondaki baslik, aciklama ve adres alanlarını sayfaya göre değiştirir
function sayfaUret(sablon, ayrinti) {
  const baslik = ayrinti.baslik ? ayrinti.baslik + " | " + SITE_AD : null;
  let t = sablon;
  const degistir = (desen, yeni) => {
    if (!desen.test(t)) throw new Error("sablonda alan yok: " + desen);
    t = t.replace(desen, (tam, bas, son) => (typeof bas === "string" ? bas + yeni + son : yeni));
  };
  if (baslik) {
    degistir(/<title>[^<]*<\/title>/, "<title>" + kacis(baslik) + "</title>");
    degistir(/(<meta property="og:title" content=")[^"]*(")/, kacis(baslik));
  }
  if (ayrinti.aciklama) {
    degistir(/(<meta name="description" content=")[^"]*(")/, kacis(ayrinti.aciklama));
    degistir(/(<meta property="og:description" content=")[^"]*(")/, kacis(ayrinti.aciklama));
  }
  degistir(/(<link rel="canonical" href=")[^"]*(")/, ALAN + ayrinti.yol);
  degistir(/(<meta property="og:url" content=")[^"]*(")/, ALAN + ayrinti.yol);
  if (ayrinti.gorsel) {
    t = t.replace(/(<meta property="og:url"[^>]*>)/, "$1\n  <meta property=\"og:image\" content=\"" + ALAN + "/" + kacis(ayrinti.gorsel) + "\">");
  }
  return t;
}

function bulunamadiSayfasi(sablon) {
  let t = sablon.replace(/<main[\s\S]*<\/main>/, () => `<main id="icerik" class="sayfa-icerik">
    <div class="kap">
      <h1>Sayfa bulunamadı</h1>
      <p>Aradığınız sayfa kaldırılmış ya da adresi değişmiş olabilir.</p>
      <p><a class="dugme dugme--koyu" href="/urunler">Tüm ürünlere dön</a></p>
    </div>
  </main>`);
  t = t.replace(/<title>[^<]*<\/title>/, "<title>Sayfa bulunamadı | " + SITE_AD + "</title>");
  t = t.replace(/(<meta name="description" content=")[^"]*(")/, "$1Aradığınız sayfa bulunamadı.$2");
  t = t.replace(/<link rel="canonical"[^>]*>\n?\s*/, "");
  t = t.replace(/<meta property="og:url"[^>]*>\n?\s*/, "");
  t = t.replace(/(<meta name="viewport"[^>]*>)/, '$1\n  <meta name="robots" content="noindex">');
  return t.replace(/<script src="\/js\/katalog\.js"[^>]*><\/script>\s*/, "");
}

async function main() {
  const ayar = ayarOku();
  const kategoriler = await getir(ayar, "kategoriler?select=slug,ad&order=sira");
  const urunler = await getir(ayar, "urunler?select=slug,ad,gorsel,kategoriler(ad)&aktif=eq.true&order=id&limit=2000");
  if (!kategoriler.length || !urunler.length) throw new Error("veri bos geldi, yayin durduruldu");

  fs.rmSync(CIKTI, { recursive: true, force: true });
  kopyala(SITE, CIKTI);

  const listeSablon = fs.readFileSync(path.join(SABLON, "urunler.html"), "utf8");
  const detaySablon = fs.readFileSync(path.join(SABLON, "urun.html"), "utf8");

  yaz("urunler.html", sayfaUret(listeSablon, { yol: "/urunler" }));

  let kategoriSayisi = 0;
  for (const k of kategoriler) {
    if (!SLUG.test(k.slug)) continue;
    yaz("urunler/" + k.slug + ".html", sayfaUret(listeSablon, {
      yol: "/urunler/" + k.slug,
      baslik: k.ad,
      aciklama: k.ad + " kategorisindeki ürünleri inceleyin. Bilgi ve fiyat için " + SITE_AD + "'a ulaşın."
    }));
    kategoriSayisi++;
  }

  let urunSayisi = 0;
  for (const u of urunler) {
    if (!SLUG.test(u.slug)) continue;
    const gorsel = GORSEL.test(u.gorsel || "") && !u.gorsel.split("/").includes("..") ? u.gorsel : null;
    yaz("urun/" + u.slug + ".html", sayfaUret(detaySablon, {
      yol: "/urun/" + u.slug,
      baslik: u.ad,
      aciklama: u.ad + (u.kategoriler ? " | " + u.kategoriler.ad : "") + ". Bilgi ve fiyat için " + SITE_AD + "'ı arayın.",
      gorsel
    }));
    urunSayisi++;
  }

  yaz("404.html", bulunamadiSayfasi(listeSablon));

  const bugun = new Date().toISOString().slice(0, 10);
  const adresler = ["/", "/urunler", "/kvkk", "/cerez-politikasi", "/gizlilik-politikasi"]
    .concat(kategoriler.filter((k) => SLUG.test(k.slug)).map((k) => "/urunler/" + k.slug))
    .concat(urunler.filter((u) => SLUG.test(u.slug)).map((u) => "/urun/" + u.slug));
  yaz("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    adresler.map((a) => "  <url><loc>" + ALAN + a + "</loc><lastmod>" + bugun + "</lastmod></url>").join("\n") + "\n</urlset>\n");
  yaz("robots.txt", "User-agent: *\nAllow: /\n\nSitemap: " + ALAN + "/sitemap.xml\n");

  console.log("kategori: " + kategoriSayisi + ", urun: " + urunSayisi + ", toplam adres: " + adresler.length);
}

main().catch((h) => {
  console.error("Uretim basarisiz: " + h.message);
  process.exit(1);
});
