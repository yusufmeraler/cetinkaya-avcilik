(function () {
  "use strict";

  var ANAHTAR = "cerez-onay";
  var kutu = null;
  var tetikleyen = null;

  function oku() {
    try {
      return window.localStorage.getItem(ANAHTAR);
    } catch (e) {
      return null;
    }
  }

  function yaz() {
    try {
      window.localStorage.setItem(ANAHTAR, new Date().toISOString());
    } catch (e) {
      // depolama kapalıysa bildirim sonraki sayfada yeniden çıkar
    }
  }

  function sil() {
    try {
      window.localStorage.removeItem(ANAHTAR);
    } catch (e) {
      // yoksay
    }
  }

  function yukseklikYaz() {
    var h = kutu && !kutu.hidden ? kutu.offsetHeight : 0;
    document.documentElement.style.setProperty("--cerez-yukseklik", h + "px");
  }

  function kur() {
    kutu = document.createElement("div");
    kutu.className = "cerez-bildirim";
    kutu.setAttribute("role", "dialog");
    kutu.setAttribute("aria-label", "Çerez ve gizlilik bildirimi");
    kutu.hidden = true;

    var yazi = document.createElement("p");
    yazi.appendChild(document.createTextNode("Bu sitede yalnızca zorunlu teknik depolama kullanılır; izleme veya reklam çerezi yoktur. Ayrıntılar için "));
    var a1 = document.createElement("a");
    a1.setAttribute("href", "cerez-politikasi.html");
    a1.textContent = "Çerez Politikası";
    yazi.appendChild(a1);
    yazi.appendChild(document.createTextNode(" ve "));
    var a2 = document.createElement("a");
    a2.setAttribute("href", "kvkk.html");
    a2.textContent = "KVKK Aydınlatma Metni";
    yazi.appendChild(a2);
    yazi.appendChild(document.createTextNode("."));

    var dugme = document.createElement("button");
    dugme.setAttribute("type", "button");
    dugme.className = "dugme dugme--vurgu cerez-bildirim__dugme";
    dugme.textContent = "Anladım, kabul ediyorum";
    dugme.addEventListener("click", kapat);

    kutu.appendChild(yazi);
    kutu.appendChild(dugme);
    document.body.appendChild(kutu);

    if ("ResizeObserver" in window) {
      new ResizeObserver(yukseklikYaz).observe(kutu);
    } else {
      window.addEventListener("resize", yukseklikYaz);
    }
  }

  function goster(odakla) {
    if (!kutu) kur();
    kutu.hidden = false;
    document.body.classList.add("cerez-acik");
    yukseklikYaz();
    if (odakla) kutu.querySelector("button").focus();
  }

  function kapat() {
    yaz();
    kutu.hidden = true;
    document.body.classList.remove("cerez-acik");
    yukseklikYaz();
    if (tetikleyen) {
      tetikleyen.focus();
      tetikleyen = null;
    }
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-cerez-ac]");
    if (!t) return;
    sil();
    tetikleyen = t;
    goster(true);
  });

  if (!oku()) goster(false);
})();
