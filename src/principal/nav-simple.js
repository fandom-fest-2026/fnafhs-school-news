/* FNAFHS · Menú simplificado
   · Resalta "Feed" y "Equipos HS" cuando estás en esas páginas.
   · Botón "＋ Publicar": abre el formulario con la sección actual ya elegida.
   · Filtros de la página de equipos (Todos · Los clásicos · Grupos especiales). */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var FEED_VIEWS = ["ediciones", "noticias", "rumores", "entrevistas", "eventos", "avisos", "cartas", "batallas", "ships"];

  function markActive() {
    var v = document.body.dataset.apartado || "";
    var feed = $('#mainNav [data-nav="feed"]'), teams = $('#mainNav [data-nav="teams"]');
    if (feed) feed.classList.toggle("on", FEED_VIEWS.indexOf(v) > -1);
    if (teams) teams.classList.toggle("on", v === "equipos" || v.indexOf("equipo-") === 0);
  }
  // app.js marca el menú en su propio "hashchange"; el nuestro corre justo después
  addEventListener("hashchange", function () { setTimeout(markActive, 0); });
  addEventListener("load", function () { setTimeout(markActive, 0); });
  markActive();

  // ＋ Publicar: llega al formulario con la sección en la que estabas
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-publish]"); if (!b) return;
    var cat = ($("#categoryFilter") || {}).value || "";
    var sel = $('#articleForm select[name="category"]');
    if (cat && sel && sel.querySelector('option[value="' + cat + '"]')) sel.value = cat;
  });

  // Filtros de equipos
  function applyFilter(kind) {
    var cards = document.querySelectorAll("#teamsGrid .team-card"), shown = 0;
    cards.forEach(function (c) {
      var ok = kind === "all" || c.dataset.group === kind;
      c.hidden = !ok; if (ok) shown++;
    });
    var empty = $("#teamsEmpty"); if (empty) empty.hidden = shown > 0 || !cards.length;
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("#teamsFilter [data-tf]"); if (!b) return;
    document.querySelectorAll("#teamsFilter [data-tf]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
    applyFilter(b.dataset.tf);
  });
})();
