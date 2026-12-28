document.documentElement.classList.add("js");

(function () {
  "use strict";

  // adres çubuğunda .html görünmesin
  try {
    var yol = window.location.pathname;
    if (/\.html$/.test(yol)) {
      var temiz = yol.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
      history.replaceState(null, "", (temiz || "/") + window.location.search + window.location.hash);
    }
  } catch (e) { /* adres değişmezse sayfa yine çalışır */ }

  var azHareket = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ana sayfadayken logo ve "Ana Sayfa" bağlantıları adres değiştirmeden en üste çıkarır
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var bag = e.target.closest ? e.target.closest("a") : null;
    if (!bag || bag.getAttribute("href") !== "/" || window.location.pathname !== "/") return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: azHareket ? "auto" : "smooth" });
    try { history.replaceState(null, "", "/"); } catch (x) { /* önemsiz */ }
  });

  function bilgileriYaz() {
    var tel = BILGILER.telefon.replace(/[^\d+]/g, "");

    document.querySelectorAll("[data-bilgi]").forEach(function (el) {
      var anahtar = el.getAttribute("data-bilgi");

      if (anahtar === "telefon-link") {
        if (tel) el.setAttribute("href", "tel:" + tel);
        return;
      }
      if (anahtar === "harita-link") {
        if (BILGILER.adres) {
          el.setAttribute("href", "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(BILGILER.adres));
          el.setAttribute("target", "_blank");
          el.setAttribute("rel", "noopener noreferrer");
        }
        return;
      }
      if (anahtar === "whatsapp-link") {
        if (BILGILER.whatsapp) {
          el.setAttribute("href", "https://wa.me/" + BILGILER.whatsapp.replace(/\D/g, ""));
          el.setAttribute("target", "_blank");
          el.setAttribute("rel", "noopener noreferrer");
        }
        return;
      }

      var deger = BILGILER[anahtar];
      if (!deger) return;
      if (anahtar === "instagram" || anahtar === "facebook" || anahtar === "youtube") {
        el.setAttribute("href", deger);
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
        return;
      }
      el.textContent = deger;
      if (anahtar === "telefon" && tel) el.setAttribute("href", "tel:" + tel);
      if (anahtar === "eposta") el.setAttribute("href", "mailto:" + deger);
    });
  }

  function menu() {
    var dugme = document.querySelector(".menu-dugme");
    var liste = document.getElementById("ana-menu");
    if (!dugme || !liste) return;

    function kapat() {
      liste.classList.remove("acik");
      dugme.setAttribute("aria-expanded", "false");
    }

    dugme.addEventListener("click", function () {
      var acik = liste.classList.toggle("acik");
      dugme.setAttribute("aria-expanded", acik ? "true" : "false");
    });
    liste.addEventListener("click", function (e) {
      if (e.target.closest("a")) kapat();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && liste.classList.contains("acik")) {
        kapat();
        dugme.focus();
      }
    });
  }

  function slider() {
    var kok = document.querySelector(".hero");
    if (!kok) return;
    var slaytlar = kok.querySelectorAll(".slayt");
    var noktalar = kok.querySelectorAll(".hero__noktalar button");
    var durdurBtn = kok.querySelector(".hero__durdur");
    var simdi = 0;
    var zamanlayici = null;
    var kullaniciDurdurdu = azHareket;

    function goster(n) {
      simdi = (n + slaytlar.length) % slaytlar.length;
      slaytlar.forEach(function (s, i) {
        var aktif = i === simdi;
        s.classList.toggle("aktif", aktif);
        s.setAttribute("aria-hidden", aktif ? "false" : "true");
        // görünmeyen slayttaki bağlantılara klavyeyle girilmesin
        s.querySelectorAll("a").forEach(function (a) {
          a.tabIndex = aktif ? 0 : -1;
        });
      });
      noktalar.forEach(function (b, i) {
        b.classList.toggle("aktif", i === simdi);
        if (i === simdi) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      });
    }

    function baslat() {
      if (kullaniciDurdurdu || zamanlayici) return;
      zamanlayici = setInterval(function () { goster(simdi + 1); }, 6500);
    }
    function dur() {
      clearInterval(zamanlayici);
      zamanlayici = null;
    }

    kok.querySelector(".hero__onceki").addEventListener("click", function () { goster(simdi - 1); });
    kok.querySelector(".hero__sonraki").addEventListener("click", function () { goster(simdi + 1); });
    noktalar.forEach(function (b, i) {
      b.addEventListener("click", function () { goster(i); });
    });

    function durdurDurumu() {
      durdurBtn.setAttribute("aria-pressed", kullaniciDurdurdu ? "true" : "false");
      durdurBtn.setAttribute("aria-label", kullaniciDurdurdu ? "Otomatik geçişi başlat" : "Otomatik geçişi durdur");
      durdurBtn.textContent = kullaniciDurdurdu ? "\u25B6" : "II";
    }
    durdurBtn.addEventListener("click", function () {
      kullaniciDurdurdu = !kullaniciDurdurdu;
      durdurDurumu();
      if (kullaniciDurdurdu) dur(); else baslat();
    });

    kok.addEventListener("mouseenter", dur);
    kok.addEventListener("mouseleave", baslat);
    kok.addEventListener("focusin", dur);
    kok.addEventListener("focusout", baslat);

    goster(0);
    durdurDurumu();
    baslat();
  }

  function belirme() {
    var ogeler = document.querySelectorAll(".belirsin");
    if (azHareket || !("IntersectionObserver" in window)) {
      ogeler.forEach(function (el) { el.classList.add("goruldu"); });
      return;
    }
    var gozlemci = new IntersectionObserver(function (kayitlar) {
      kayitlar.forEach(function (k) {
        if (k.isIntersecting) {
          k.target.classList.add("goruldu");
          gozlemci.unobserve(k.target);
        }
      });
    }, { threshold: 0.12 });
    ogeler.forEach(function (el) { gozlemci.observe(el); });
  }

  function yukariDugme() {
    var dugme = document.querySelector(".yukari");
    if (!dugme) return;
    function kontrol() { dugme.hidden = window.scrollY < 600; }
    window.addEventListener("scroll", kontrol, { passive: true });
    dugme.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: azHareket ? "auto" : "smooth" });
    });
    kontrol();
  }

  var yil = document.getElementById("yil");
  if (yil) yil.textContent = new Date().getFullYear();

  bilgileriYaz();
  menu();
  slider();
  belirme();
  yukariDugme();
})();
