/* FNAFHS · Portada navideña propia para cada sección del Feed */
(function () {
  var sec = document.getElementById("hemeroteca"), sel = document.getElementById("categoryFilter");
  if (!sec || !sel) return;
  // clave: [título, frase, adornos]
  var T = {
    todas: ["Navidad en los casilleros", "Todas las historias del colegio, envueltas para regalo.", "🎄🎒🎁"],
    noticia: ["¡Extra navideño!", "Lo que pasa en FNAFHS, recién salido de la imprenta.", "📰❄️🔔"],
    rumor: ["Susurros bajo la nieve", "Dicen en los pasillos… (y nadie sabe quién empezó).", "🤫👀🌙"],
    entrevista: ["Charlas con chocolate caliente", "El micrófono está encendido junto a la chimenea.", "🎙️☕✨"],
    evento: ["Gala de invierno", "Bailes, ferias y fiestas que no te puedes perder.", "🎉🎟️🌟"],
    aviso: ["La pizarra de diciembre", "Léelo antes de que suene el timbre.", "📌🔔🍎"],
    carta: ["Buzón del Polo Norte", "Cartas de estudiantes, selladas con nieve.", "💌🎅📮"],
    batalla: ["Duelo de villancicos", "Dos voces, un escenario. ¿A quién apoyas?", "🎤⚡🎶"],
    ship: ["Bajo el muérdago", "Parejas, indirectas y corazones de HS.", "💘🌿💞"]
  };
  var head = document.createElement("header");
  head.className = "sec-hero";
  sec.insertBefore(head, sec.firstChild);
  var last;
  function paint() {
    var k = T[sel.value] ? sel.value : "todas";
    if (k === last) return;
    last = k; sec.dataset.sec = k;
    var t = T[k], icons = Array.from(new Intl.Segmenter().segment(t[2]), function (s) { return s.segment; });
    head.innerHTML = '<h2>' + t[0] + '</h2><p>' + t[1] + '</p><div aria-hidden="true">' +
      icons.map(function (i) { return "<i>" + i + "</i>"; }).join("") + "</div>";
    sec.style.setProperty("--icon", '"' + icons[0] + '"');
    // Dibujo propio opcional: banners/seccion-ship.webp, seccion-rumor.webp, etc.
    var img = new Image();
    img.onload = function () { if (last === k) { img.alt = ""; head.appendChild(img); head.classList.add("has-art"); } };
    head.classList.remove("has-art");
    img.src = "banners/seccion-" + k + ".webp";
  }
  function later() { setTimeout(paint, 0); }
  addEventListener("hashchange", later);
  sel.addEventListener("change", later);
  document.addEventListener("click", later);
  paint();
})();
