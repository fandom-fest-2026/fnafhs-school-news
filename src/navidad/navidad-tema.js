/* FNAFHS · Tema navideño de temporada.
   Solo se activa del 1 al 24 de diciembre (igual que el logo navideño de logos.js).
   Antes y después de esas fechas la página es exactamente la normal: ni siquiera se descargan los estilos navideños.
   Para probarlo en cualquier fecha:  ?tema=navidad   ·   Para ver la página normal:  ?tema=normal            */
(function () {
  // ─── AJUSTES ───────────────────────────────────────────────
  var BANNER_IMG  = "banners/navidad-banner.webp"; // tu banner (recomendado 1600 × 500 px). Si no existe, se muestra uno festivo.
  var BANNER_LINK = "";                            // opcional: enlace al hacer clic en el banner (ej. "#navidad2026")
  var BANNER_ALT  = "Banner navideño de FNAFHS";
  var CSS = ["src/navidad/navidad-colores.css?v=1", "src/navidad/navidad-tema.css?v=1"];
  // ───────────────────────────────────────────────────────────

  function active() {
    try {
      var q = new URLSearchParams(location.search).get("tema");
      if (q === "navidad") return true;
      if (q === "normal") return false;
    } catch (_) {}
    var d = new Date();
    return d.getMonth() === 11 && d.getDate() <= 24;
  }
  if (!active()) return;

  var root = document.documentElement;
  root.classList.add("xmas-season");
  function mkLink(href, blocking) {
    var l = document.createElement("link");
    l.rel = "stylesheet"; l.href = href; l.setAttribute("data-xmas", "1");
    if (blocking) l.setAttribute("blocking", "render"); // evita el parpadeo del tema normal
    return l;
  }
  CSS.forEach(function (href) { document.head.appendChild(mkLink(href, true)); });

  // Algunas hojas del sitio (p. ej. rol-escolar.css?v=6 al final del <body>) llegan DESPUÉS de las mías.
  // Para que el tema siga ganando, se vuelven a colocar al final (la nueva copia se carga antes de quitar la vieja: sin parpadeo).
  var lateObs = new MutationObserver(function (muts) {
    var late = null;
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType === 1 && n.tagName === "LINK" && n.rel === "stylesheet" && !n.hasAttribute("data-xmas")) late = n;
      });
    });
    if (!late) return;
    var old = document.head.querySelectorAll("link[data-xmas]"), anchor = late;
    CSS.forEach(function (href, i) {
      var l = mkLink(href, false), prev = old[i];
      l.onload = function () { if (prev && prev.parentNode) prev.remove(); };
      anchor.insertAdjacentElement("afterend", l); anchor = l;
    });
  });
  lateObs.observe(document.documentElement, { childList: true, subtree: true });
  addEventListener("load", function () { setTimeout(function () { lateObs.disconnect(); }, 1500); });

  function daysToXmas() {
    var n = new Date(), t = new Date(n.getFullYear(), 11, 25);
    return Math.max(0, Math.ceil((t - n) / 864e5));
  }

  function build() {
    var header = document.querySelector(".site-header");
    var main = document.querySelector("main");
    if (!header || !main) return;

    // Franja superior
    var tl = document.querySelectorAll(".topline span");
    var small = innerWidth <= 720;
    if (tl[0]) tl[0].textContent = small ? "🎄 FNAFHS · FELICES FIESTAS" : "🎄 FNAFHS HIGH SCHOOL · FELICES FIESTAS 🎄";
    if (tl[1]) tl[1].textContent = small ? "❄ FELIZ NAVIDAD ❄" : "❄ UN COLEGIO, MUCHAS VOCES · FELIZ NAVIDAD ❄";

    // Luces colgando del encabezado
    var lights = document.createElement("div");
    lights.className = "xmas-lights"; lights.setAttribute("aria-hidden", "true");
    var cols = ["#ff4d62", "#ffd23a", "#4fe39a", "#6cc8ff", "#ffffff"];
    var n = Math.max(12, Math.round(innerWidth / 46)), h = "";
    for (var i = 0; i < n; i++) {
      var x = (i + .5) / n * 100, sag = Math.sin(i / n * Math.PI * 6) * 4;
      h += '<i style="left:' + x.toFixed(2) + '%;top:' + (6 + sag).toFixed(1) + 'px;--c:' + cols[i % cols.length] + ';--d:-' + ((i * .37) % 1.6).toFixed(2) + 's"></i>';
    }
    lights.innerHTML = h;
    header.insertAdjacentElement("afterend", lights);

    // Banner (solo en el inicio, igual que la portada)
    var days = daysToXmas();
    var cd = days > 0 ? "🎁 Faltan " + days + (days === 1 ? " día" : " días") + " para Navidad" : "🎁 ¡Hoy es Nochebuena!";
    var b = document.createElement("section");
    b.className = "xmas-banner"; b.setAttribute("data-view", "inicio"); b.setAttribute("aria-label", "Banner navideño");
    b.innerHTML =
      '<div class="xmas-banner-frame">' +
        '<div class="xmas-banner-fallback"><small>✦ Especial de fin de año ✦</small><b>Felices Fiestas</b><em>Del equipo de FNAFHS School News para toda la comunidad</em><span class="xmas-count">' + cd + '</span></div>' +
        '<img class="xmas-banner-img" alt="' + BANNER_ALT + '" decoding="async">' +
        (BANNER_LINK ? '<a class="xmas-banner-link" href="' + BANNER_LINK + '" aria-label="' + BANNER_ALT + '"></a>' : "") +
      '</div>';
    main.insertBefore(b, main.firstChild);
    if ((document.body.dataset.apartado || "inicio") !== "inicio") b.classList.add("is-off");
    var img = b.querySelector("img");
    img.onload = function () { b.classList.add("has-img"); };
    img.onerror = function () { img.remove(); };
    img.src = BANNER_IMG;

    // Adornos de la portada: copos y estrellas en vez de ♪ ✎ ♥
    var glyphs = ["❄", "★", "❅", "✦", "❆", "♥"], k = 0;
    document.querySelectorAll(".doodle").forEach(function (d) { d.textContent = glyphs[k++ % glyphs.length]; });

    snow();
  }

  // Nieve ligera: canvas fijo, se pausa con la pestaña oculta y respeta "reducir movimiento"
  function snow() {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    var c = document.createElement("canvas"); c.className = "xmas-snow"; c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);
    var g = c.getContext("2d"), W, H, fl = [], N = innerWidth < 720 ? 38 : 80, raf;
    function size() { var r = Math.min(devicePixelRatio || 1, 2); W = c.width = innerWidth * r; H = c.height = innerHeight * r; c.dataset.r = r; }
    function mk(top) { var r = +c.dataset.r || 1; return { x: Math.random() * W, y: top ? -10 : Math.random() * H, s: (Math.random() * 2.6 + 1) * r, v: (Math.random() * .8 + .35) * r, p: Math.random() * 6.28, w: Math.random() * .02 + .005 }; }
    size(); for (var i = 0; i < N; i++) fl.push(mk(false));
    addEventListener("resize", size);
    function tick() {
      g.clearRect(0, 0, W, H); g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath();
      for (var i = 0; i < fl.length; i++) {
        var f = fl[i]; f.p += f.w; f.y += f.v; f.x += Math.sin(f.p) * .5;
        if (f.y > H + 10) fl[i] = mk(true); else { g.moveTo(f.x + f.s, f.y); g.arc(f.x, f.y, f.s, 0, 6.283); }
      }
      g.fill(); raf = requestAnimationFrame(tick);
    }
    tick();
    document.addEventListener("visibilitychange", function () { if (document.hidden) cancelAnimationFrame(raf); else tick(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
