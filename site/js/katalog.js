(function () {
  "use strict";

  var AYAR = window.SUPABASE_AYAR;
  var SAYFA_BOYUT = 24;
  var SLUG = /^[a-z0-9-]{1,120}$/;
  var GORSEL = /^assets\/img\/[A-Za-z0-9._\/-]+$/;
  var RUHSATLI = ["av-tufekleri", "av-fisekleri"];
  var SITE_AD = "Çetinkaya Avcılık";
  var SEC_URUN = "id,ad,slug,gorsel,kategori_id,markalar(id,ad,slug),kategoriler(ad,slug)";

  var agac = null;
  var istekNo = 0;
  var markaOnbellek = {};

  function olustur(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin) e.textContent = metin;
    return e;
  }

  function bosalt(e) {
    while (e.firstChild) e.removeChild(e.firstChild);
  }

  function kategoriAdresi(slug) {
    return "/urunler/" + encodeURIComponent(slug);
  }

  function yolParcasi(onek) {
    var m = window.location.pathname.match(new RegExp("^/" + onek + "/([^/]+?)(?:\\.html)?/?$"));
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return ""; }
  }

  function trSirala(a, b) {
    return a.localeCompare(b, "tr");
  }

  function getir(yol, sayim) {
    if (!AYAR || !AYAR.url || !AYAR.anahtar) {
      return Promise.reject(new Error("ayar yok"));
    }
    var basliklar = { apikey: AYAR.anahtar };
    if (sayim) basliklar.Prefer = "count=exact";
    return fetch(AYAR.url + "/rest/v1/" + yol, { headers: basliklar }).then(function (c) {
      var toplam = null;
      var aralik = c.headers.get("Content-Range");
      if (aralik && aralik.indexOf("/") > -1) {
        var t = parseInt(aralik.split("/")[1], 10);
        if (!isNaN(t)) toplam = t;
      }
      if (c.status === 416) return { veri: [], toplam: toplam || 0 };
      if (!c.ok) throw new Error("http " + c.status);
      return c.json().then(function (v) { return { veri: v, toplam: toplam }; });
    });
  }

  function kategoriAgaci() {
    if (agac) return Promise.resolve(agac);
    return getir("kategoriler?select=id,ust_id,ad,slug,sira&order=sira").then(function (s) {
      var t = { id: {}, slug: {}, cocuk: {}, kokler: [] };
      s.veri.forEach(function (k) {
        t.id[k.id] = k;
        t.slug[k.slug] = k;
      });
      s.veri.forEach(function (k) {
        if (k.ust_id != null && t.id[k.ust_id]) {
          (t.cocuk[k.ust_id] = t.cocuk[k.ust_id] || []).push(k);
        } else {
          t.kokler.push(k);
        }
      });
      function diz(a, b) { return (a.sira - b.sira) || trSirala(a.ad, b.ad); }
      t.kokler.sort(diz);
      Object.keys(t.cocuk).forEach(function (id) { t.cocuk[id].sort(diz); });
      agac = t;
      return t;
    });
  }

  function altlar(t, k) {
    var idler = [];
    var yigin = [k];
    while (yigin.length) {
      var s = yigin.pop();
      idler.push(s.id);
      (t.cocuk[s.id] || []).forEach(function (c) { yigin.push(c); });
    }
    return idler;
  }

  function yolu(t, k) {
    var yol = [];
    var s = k;
    var sinir = 6;
    while (s && sinir--) {
      yol.unshift(s);
      s = s.ust_id != null ? t.id[s.ust_id] : null;
    }
    return yol;
  }

  function gorselGecerli(yol) {
    return typeof yol === "string" && GORSEL.test(yol) && yol.split("/").indexOf("..") === -1;
  }

  function gorselKutusu(urun, boyut) {
    if (gorselGecerli(urun.gorsel)) {
      var img = document.createElement("img");
      img.setAttribute("src", "/" + urun.gorsel);
      img.setAttribute("width", boyut);
      img.setAttribute("height", boyut);
      img.setAttribute("alt", urun.ad);
      img.setAttribute("loading", "lazy");
      return img;
    }
    return olustur("span", "gorsel-yok", "Görsel yok");
  }

  function urunKart(u) {
    var yol = "/urun/" + encodeURIComponent(u.slug);
    var li = olustur("li", "urun-kart");
    li.setAttribute("data-urun", u.slug);
    if (u.kategoriler) li.setAttribute("data-kategori", u.kategoriler.slug);

    var g = olustur("a", "urun-kart__gorsel");
    g.setAttribute("href", yol);
    g.setAttribute("tabindex", "-1");
    g.setAttribute("aria-hidden", "true");
    g.appendChild(gorselKutusu(u, 540));
    li.appendChild(g);

    if (u.kategoriler) li.appendChild(olustur("span", "etiket", u.kategoriler.ad));

    var h = olustur("h3", "urun-kart__ad");
    var a = olustur("a", "", u.ad);
    a.setAttribute("href", yol);
    h.appendChild(a);
    li.appendChild(h);

    li.appendChild(olustur("p", "urun-kart__fiyat", "Fiyat için arayın"));
    var l = olustur("a", "urun-kart__link", "İncele");
    l.setAttribute("href", yol);
    l.setAttribute("aria-label", u.ad + " ürününü incele");
    li.appendChild(l);
    return li;
  }

  function iskeletler(kap, adet) {
    bosalt(kap);
    for (var i = 0; i < adet; i++) {
      var li = olustur("li", "urun-kart iskelet");
      li.setAttribute("aria-hidden", "true");
      li.appendChild(olustur("span", "iskelet__gorsel"));
      li.appendChild(olustur("span", "iskelet__satir"));
      li.appendChild(olustur("span", "iskelet__satir iskelet__satir--kisa"));
      kap.appendChild(li);
    }
  }

  function meta(baslik, aciklama) {
    document.title = baslik + " | " + SITE_AD;
    var m = document.querySelector('meta[name="description"]');
    if (m) m.setAttribute("content", aciklama);
    var og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute("content", baslik + " | " + SITE_AD);
    var ogd = document.querySelector('meta[property="og:description"]');
    if (ogd) ogd.setAttribute("content", aciklama);
  }

  function ekmekYaz(parcalar) {
    var ol = document.getElementById("ekmek");
    bosalt(ol);
    var ilk = olustur("li");
    var a0 = olustur("a", "", "Ana sayfa");
    a0.setAttribute("href", "/");
    ilk.appendChild(a0);
    ol.appendChild(ilk);
    parcalar.forEach(function (p, i) {
      var li = olustur("li");
      if (i < parcalar.length - 1) {
        var a = olustur("a", "", p.ad);
        a.setAttribute("href", p.href);
        li.appendChild(a);
      } else {
        li.textContent = p.ad;
        li.setAttribute("aria-current", "page");
      }
      ol.appendChild(li);
    });
  }

  function hataKutusu(kap, mesaj, yenidenDene) {
    bosalt(kap);
    kap.hidden = false;
    kap.appendChild(olustur("p", "", mesaj));
    if (yenidenDene) {
      var b = olustur("button", "dugme dugme--koyu", "Yeniden dene");
      b.setAttribute("type", "button");
      b.addEventListener("click", yenidenDene);
      kap.appendChild(b);
    } else {
      var a = olustur("a", "dugme dugme--koyu", "Tüm ürünlere dön");
      a.setAttribute("href", "/urunler");
      kap.appendChild(a);
    }
  }

  function aramaTemizle(s) {
    return (s || "").replace(/[*(),%_\\"]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
  }

  // ürün listesi sayfası

  function listeSayfasi() {
    var liste = document.getElementById("urun-liste");
    var durum = document.getElementById("durum");
    var sayiEl = document.getElementById("sonuc-sayi");
    var sayfalama = document.getElementById("sayfalama");
    var agacKap = document.getElementById("kategori-agac");
    var markaKutu = document.getElementById("marka-kutu");
    var markaListe = document.getElementById("marka-liste");
    var sirala = document.getElementById("sirala");
    var filtre = document.getElementById("filtre");
    var filtreAc = document.getElementById("filtre-ac");
    var baslikEl = document.getElementById("sayfa-baslik");
    var agacCizildi = false;

    function durumOku() {
      var p = new URLSearchParams(window.location.search);
      var d = { kategori: null, kategoriGecersiz: false, marka: null, ara: "", sayfa: 1, sirala: "ad" };
      var k = yolParcasi("urunler");
      if (k === null) k = p.get("kategori");
      if (k !== null) {
        if (SLUG.test(k)) d.kategori = k; else d.kategoriGecersiz = true;
      }
      var m = p.get("marka");
      if (m && SLUG.test(m)) d.marka = m;
      d.ara = aramaTemizle(p.get("ara"));
      var s = parseInt(p.get("sayfa"), 10);
      if (s > 0 && s <= 500) d.sayfa = s;
      if (p.get("sirala") === "ad-ters") d.sirala = "ad-ters";
      return d;
    }

    function adres(d) {
      var q = [];
      if (d.marka) q.push("marka=" + encodeURIComponent(d.marka));
      if (d.ara) q.push("ara=" + encodeURIComponent(d.ara));
      if (d.sirala !== "ad") q.push("sirala=" + d.sirala);
      if (d.sayfa > 1) q.push("sayfa=" + d.sayfa);
      return (d.kategori ? kategoriAdresi(d.kategori) : "/urunler") + (q.length ? "?" + q.join("&") : "");
    }

    function git(d, degistir) {
      var hedef = adres(d);
      try {
        if (degistir) history.replaceState(null, "", hedef);
        else history.pushState(null, "", hedef);
      } catch (e) {
        window.location.assign(hedef);
        return;
      }
      yukle();
    }

    function agacCiz(t) {
      bosalt(agacKap);
      var tum = olustur("a", "agac__tum", "Tüm ürünler");
      tum.setAttribute("href", "/urunler");
      tum.setAttribute("data-agac", "");
      agacKap.appendChild(tum);

      function dugumYaz(k) {
        var li = olustur("li");
        var alt = t.cocuk[k.id];
        var a = olustur("a", "", k.ad);
        a.setAttribute("href", kategoriAdresi(k.slug));
        a.setAttribute("data-agac", k.slug);
        if (alt && alt.length) {
          var det = olustur("details");
          det.setAttribute("data-id", k.id);
          var sum = olustur("summary");
          sum.appendChild(a);
          det.appendChild(sum);
          var ul = olustur("ul");
          alt.forEach(function (c) { ul.appendChild(dugumYaz(c)); });
          det.appendChild(ul);
          li.appendChild(det);
        } else {
          li.appendChild(a);
        }
        return li;
      }

      var kok = olustur("ul", "agac");
      t.kokler.forEach(function (k) { kok.appendChild(dugumYaz(k)); });
      agacKap.appendChild(kok);
      agacCizildi = true;
    }

    function agacIsaretle(t, secili) {
      var yol = secili ? yolu(t, secili) : [];
      var yolId = {};
      yol.forEach(function (k) { yolId[k.id] = true; });
      agacKap.querySelectorAll("a[data-agac]").forEach(function (a) {
        var slug = a.getAttribute("data-agac");
        var aktif = secili ? slug === secili.slug : slug === "" ;
        a.classList.toggle("secili", aktif);
        if (aktif) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      agacKap.querySelectorAll("details").forEach(function (det) {
        if (yolId[det.getAttribute("data-id")]) det.open = true;
      });
    }

    function markalariYaz(markalar, d) {
      bosalt(markaListe);
      if (!markalar.length) { markaKutu.hidden = true; return; }
      markaKutu.hidden = false;
      function oge(ad, slug) {
        var li = olustur("li");
        var a = olustur("a", "", ad);
        var yeni = { kategori: d.kategori, marka: slug, ara: d.ara, sayfa: 1, sirala: d.sirala };
        a.setAttribute("href", adres(yeni));
        a.setAttribute("data-git", "1");
        if ((d.marka || null) === slug) {
          a.classList.add("secili");
          a.setAttribute("aria-current", "true");
        }
        li.appendChild(a);
        markaListe.appendChild(li);
      }
      oge("Tüm markalar", null);
      markalar.forEach(function (m) { oge(m.ad, m.slug); });
    }

    function markalariGetir(ids) {
      var anahtar = ids ? ids.join(",") : "hepsi";
      if (markaOnbellek[anahtar]) return Promise.resolve(markaOnbellek[anahtar]);
      var yol = "urunler?select=marka_id,markalar(id,ad,slug)&aktif=eq.true&marka_id=not.is.null&limit=1000";
      if (ids) yol += "&kategori_id=in.(" + ids.join(",") + ")";
      return getir(yol).then(function (s) {
        var gorulen = {};
        var sonuc = [];
        s.veri.forEach(function (r) {
          if (r.markalar && !gorulen[r.markalar.slug]) {
            gorulen[r.markalar.slug] = true;
            sonuc.push(r.markalar);
          }
        });
        sonuc.sort(function (a, b) { return trSirala(a.ad, b.ad); });
        markaOnbellek[anahtar] = sonuc;
        return sonuc;
      });
    }

    function sayfalamaYaz(d, toplamSayfa) {
      bosalt(sayfalama);
      if (toplamSayfa < 2) return;
      var ul = olustur("ul");

      function oge(metin, sayfa, ozel, etiket) {
        var li = olustur("li");
        var hedef = { kategori: d.kategori, marka: d.marka, ara: d.ara, sayfa: sayfa, sirala: d.sirala };
        var a = olustur("a", ozel || "", metin);
        a.setAttribute("href", adres(hedef));
        a.setAttribute("data-git", "1");
        if (etiket) a.setAttribute("aria-label", etiket);
        if (sayfa === d.sayfa && !ozel) {
          a.classList.add("secili");
          a.setAttribute("aria-current", "page");
        }
        li.appendChild(a);
        ul.appendChild(li);
      }
      function bosluk() {
        var li = olustur("li", "bosluk", "\u2026");
        li.setAttribute("aria-hidden", "true");
        ul.appendChild(li);
      }

      if (d.sayfa > 1) oge("Önceki", d.sayfa - 1, "yan", "Önceki sayfa");
      var gosterilecek = [];
      for (var i = 1; i <= toplamSayfa; i++) {
        if (i === 1 || i === toplamSayfa || Math.abs(i - d.sayfa) <= 1) gosterilecek.push(i);
      }
      var onceki = 0;
      gosterilecek.forEach(function (n) {
        if (n - onceki > 1) bosluk();
        oge(String(n), n, "", n + ". sayfa");
        onceki = n;
      });
      if (d.sayfa < toplamSayfa) oge("Sonraki", d.sayfa + 1, "yan", "Sonraki sayfa");
      sayfalama.appendChild(ul);
    }

    function yukle() {
      var no = ++istekNo;
      var d = durumOku();
      sirala.value = d.sirala;
      durum.hidden = true;
      bosalt(durum);

      kategoriAgaci().then(function (t) {
        if (no !== istekNo) return;
        if (!agacCizildi) agacCiz(t);

        var secili = d.kategori ? t.slug[d.kategori] : null;
        if (d.kategoriGecersiz || (d.kategori && !secili)) {
          agacIsaretle(t, null);
          ekmekYaz([{ ad: "Ürünler", href: "/urunler" }, { ad: "Kategori bulunamadı" }]);
          baslikEl.textContent = "Kategori bulunamadı";
          meta("Kategori bulunamadı", "İstediğiniz kategori bulunamadı.");
          bosalt(liste);
          bosalt(sayfalama);
          markaKutu.hidden = true;
          sayiEl.textContent = "";
          hataKutusu(durum, "Aradığınız kategori bulunamadı. Adres yanlış yazılmış ya da kategori kaldırılmış olabilir.");
          return;
        }

        agacIsaretle(t, secili);
        var ids = secili ? altlar(t, secili) : null;

        var yol = secili ? yolu(t, secili) : [];
        var parcalar = [{ ad: "Ürünler", href: "/urunler" }];
        yol.forEach(function (k) {
          parcalar.push({ ad: k.ad, href: kategoriAdresi(k.slug) });
        });
        if (d.ara) parcalar.push({ ad: "Arama sonuçları" });
        ekmekYaz(parcalar);

        var baslik;
        if (d.ara && secili) baslik = secili.ad + " içinde \u201C" + d.ara + "\u201D";
        else if (d.ara) baslik = "\u201C" + d.ara + "\u201D için sonuçlar";
        else baslik = secili ? secili.ad : "Tüm ürünler";
        baslikEl.textContent = baslik;
        meta(baslik, secili
          ? secili.ad + " kategorisindeki ürünleri inceleyin. Bilgi ve fiyat için Çetinkaya Avcılık'a ulaşın."
          : "Çetinkaya Avcılık ürünleri: av, balık, kamp, giyim, optik ürünler ve aksesuarlar.");

        sayiEl.textContent = "Ürünler yükleniyor";
        iskeletler(liste, 8);
        bosalt(sayfalama);

        return markalariGetir(ids).then(function (markalar) {
          if (no !== istekNo) return;
          var marka = null;
          markalar.forEach(function (m) { if (m.slug === d.marka) marka = m; });
          if (d.marka && !marka) d.marka = null;
          markalariYaz(markalar, d);

          var q = ["select=" + SEC_URUN, "aktif=eq.true"];
          if (ids) q.push("kategori_id=in.(" + ids.join(",") + ")");
          if (marka) q.push("marka_id=eq." + marka.id);
          if (d.ara) q.push("ad=ilike." + encodeURIComponent("*" + d.ara + "*"));
          q.push("order=" + (d.sirala === "ad-ters" ? "ad.desc" : "ad.asc") + ",id.asc");
          q.push("limit=" + SAYFA_BOYUT, "offset=" + ((d.sayfa - 1) * SAYFA_BOYUT));

          return getir("urunler?" + q.join("&"), true).then(function (s) {
            if (no !== istekNo) return;
            var toplam = s.toplam == null ? s.veri.length : s.toplam;
            var toplamSayfa = Math.max(1, Math.ceil(toplam / SAYFA_BOYUT));
            if (d.sayfa > toplamSayfa) {
              d.sayfa = toplamSayfa;
              git(d, true);
              return;
            }
            bosalt(liste);
            if (!s.veri.length) {
              sayiEl.textContent = "0 ürün";
              hataKutusu(durum, d.ara
                ? "Aramanıza uygun ürün bulunamadı. Farklı bir sözcük deneyebilir ya da kategorilere göz atabilirsiniz."
                : "Bu kategoride şu an listelenen ürün yok.");
              return;
            }
            s.veri.forEach(function (u) { liste.appendChild(urunKart(u)); });
            sayiEl.textContent = toplam + " ürün" + (toplamSayfa > 1 ? " (" + d.sayfa + "/" + toplamSayfa + ". sayfa)" : "");
            sayfalamaYaz(d, toplamSayfa);
          });
        });
      }).catch(function () {
        if (no !== istekNo) return;
        bosalt(liste);
        bosalt(sayfalama);
        sayiEl.textContent = "";
        hataKutusu(durum, "Ürünler şu an yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.", yukle);
      });
    }

    function yeniKategori(u) {
      var m = u.pathname.match(/^\/urunler\/([^/]+)$/);
      return m && SLUG.test(m[1]) ? m[1] : null;
    }

    function tikla(e) {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest("a");
      if (!a) return;
      var d = durumOku();
      if (a.hasAttribute("data-agac")) {
        var slug = a.getAttribute("data-agac");
        d = { kategori: slug || null, marka: null, ara: d.ara, sayfa: 1, sirala: d.sirala };
        e.preventDefault();
        git(d, false);
        filtre.classList.remove("acik");
        filtreAc.setAttribute("aria-expanded", "false");
        return;
      }
      if (a.hasAttribute("data-git")) {
        e.preventDefault();
        var u = new URL(a.href, window.location.href);
        var p = u.searchParams;
        var yeni = {
          kategori: yeniKategori(u),
          marka: p.get("marka") && SLUG.test(p.get("marka")) ? p.get("marka") : null,
          ara: aramaTemizle(p.get("ara")),
          sayfa: parseInt(p.get("sayfa"), 10) || 1,
          sirala: p.get("sirala") === "ad-ters" ? "ad-ters" : "ad"
        };
        git(yeni, false);
        var ust = document.querySelector(".katalog");
        if (ust) ust.scrollIntoView({ block: "start" });
      }
    }

    filtre.addEventListener("click", tikla);
    sayfalama.addEventListener("click", tikla);

    sirala.addEventListener("change", function () {
      var d = durumOku();
      d.sirala = sirala.value === "ad-ters" ? "ad-ters" : "ad";
      d.sayfa = 1;
      git(d, false);
    });

    filtreAc.addEventListener("click", function () {
      var acik = filtre.classList.toggle("acik");
      filtreAc.setAttribute("aria-expanded", acik ? "true" : "false");
    });

    window.addEventListener("popstate", yukle);

    var arama = document.getElementById("arama-kutu");
    if (arama) {
      arama.value = durumOku().ara;
      arama.form.addEventListener("submit", function (e) {
        e.preventDefault();
        var d = durumOku();
        git({ kategori: null, marka: null, ara: aramaTemizle(arama.value), sayfa: 1, sirala: d.sirala }, false);
      });
    }

    yukle();
  }

  // ürün detay sayfası

  function detaySayfasi() {
    var durum = document.getElementById("durum");
    var kap = document.getElementById("urun-detay");
    var benzer = document.getElementById("benzer");
    var benzerListe = document.getElementById("benzer-liste");
    var slug = yolParcasi("urun");

    function bulunamadi(mesaj, yeniden) {
      kap.hidden = true;
      benzer.hidden = true;
      durum.removeAttribute("role");
      hataKutusu(durum, mesaj, yeniden);
      meta("Ürün bulunamadı", "İstediğiniz ürün bulunamadı.");
    }

    function yukle() {
      durum.hidden = false;
      durum.setAttribute("role", "status");
      durum.textContent = "Ürün yükleniyor";

      if (!slug || !SLUG.test(slug)) {
        bulunamadi("Ürün bulunamadı. Adres eksik ya da hatalı olabilir.");
        return;
      }

      Promise.all([
        kategoriAgaci(),
        getir("urunler?select=*,markalar(ad,slug),kategoriler(ad,slug,ust_id)&slug=eq." + slug + "&aktif=eq.true&limit=1")
      ]).then(function (sonuc) {
        var t = sonuc[0];
        var u = sonuc[1].veri[0];
        if (!u) {
          bulunamadi("Ürün bulunamadı. Kaldırılmış ya da adresi değişmiş olabilir.");
          return;
        }

        var kat = u.kategori_id != null ? t.id[u.kategori_id] : null;
        var yol = kat ? yolu(t, kat) : [];
        var parcalar = [{ ad: "Ürünler", href: "/urunler" }];
        yol.forEach(function (k) {
          parcalar.push({ ad: k.ad, href: kategoriAdresi(k.slug) });
        });
        parcalar.push({ ad: u.ad });
        ekmekYaz(parcalar);

        document.getElementById("detay-ad").textContent = u.ad;
        var gorselKap = document.getElementById("detay-gorsel");
        bosalt(gorselKap);
        gorselKap.appendChild(gorselKutusu(u, 540));
        var img = gorselKap.querySelector("img");
        if (img) img.setAttribute("loading", "eager");

        var markaEl = document.getElementById("detay-marka");
        if (u.markalar) {
          markaEl.textContent = u.markalar.ad;
          markaEl.hidden = false;
        }

        var katLink = document.getElementById("detay-kategori");
        if (u.kategoriler) {
          katLink.textContent = u.kategoriler.ad;
          katLink.setAttribute("href", kategoriAdresi(u.kategoriler.slug));
        } else {
          katLink.parentNode.hidden = true;
        }

        document.getElementById("detay-aciklama").textContent =
          u.aciklama && String(u.aciklama).trim() ? String(u.aciklama) : "Ürün hakkında bilgi ve fiyat için mağazamızı arayın.";

        var ruhsatli = yol.some(function (k) { return RUHSATLI.indexOf(k.slug) > -1; });
        document.getElementById("detay-ruhsat").hidden = !ruhsatli;

        var wa = document.getElementById("detay-whatsapp");
        var numara = window.BILGILER && window.BILGILER.whatsapp ? window.BILGILER.whatsapp.replace(/\D/g, "") : "";
        if (numara) {
          var metin = "Merhaba, \"" + u.ad + "\" ürünü hakkında bilgi almak istiyorum.";
          wa.setAttribute("href", "https://wa.me/" + numara + "?text=" + encodeURIComponent(metin));
          wa.setAttribute("target", "_blank");
          wa.setAttribute("rel", "noopener noreferrer");
        }

        meta(u.ad, u.ad + (u.kategoriler ? " | " + u.kategoriler.ad : "") + ". Bilgi ve fiyat için Çetinkaya Avcılık'ı arayın.");

        durum.hidden = true;
        durum.removeAttribute("role");
        kap.hidden = false;

        if (u.kategori_id != null) {
          getir("urunler?select=" + SEC_URUN + "&aktif=eq.true&kategori_id=eq." + encodeURIComponent(u.kategori_id) +
            "&id=neq." + encodeURIComponent(u.id) + "&order=ad.asc&limit=4").then(function (s) {
            if (!s.veri.length) return;
            bosalt(benzerListe);
            s.veri.forEach(function (b) { benzerListe.appendChild(urunKart(b)); });
            benzer.hidden = false;
          }).catch(function () { /* benzer ürünler olmadan da sayfa kullanılabilir */ });
        }
      }).catch(function () {
        bulunamadi("Ürün şu an yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.", yukle);
      });
    }

    yukle();
  }

  if (document.getElementById("urun-liste")) listeSayfasi();
  else if (document.getElementById("urun-detay")) detaySayfasi();
})();
