/* Elige el logo del encabezado según el visitante:
   · Teléfono (pantalla ≤ 720 px) ........ logo reducido
   · 1 al 24 de diciembre ................. logo navideño
   · 25 al 31 de diciembre ................ logo de año nuevo
   · resto del año, de día ................ logo principal
   · resto del año, de 6 pm a 6 am ........ logo de noche
   Para probar uno: añade ?logo=principal|noche|navidad|anonuevo|reducido a la dirección. */
(function () {
  var BASE = "logos/";
  // Logos en Cloudinary (se recortan los bordes transparentes y se reduce el tamaño al vuelo).
  // Si Cloudinary no responde, se usa automáticamente la copia local de la carpeta logos/.
  var CDN = "https://res.cloudinary.com/ddyzo0urs/image/upload/e_trim/";
  var REMOTE = {
    principal: "v1796866156/logo_principal.png",
    noche: "v1796866156/logo_noche.png",
    navidad: "v1796866156/logo_navide%C3%B1o.png",
    anonuevo: "v1796866159/logo_a%C3%B1onuevo.png",
    reducido: "v1796866156/logo_reducido.png"
  };
  function remote(key) {
    var w = key === "reducido" ? 300 : 520;
    return CDN + "w_" + w + ",f_auto,q_auto/" + REMOTE[key];
  }
  var FILES = {
    principal: "logo-principal.webp",
    noche: "logo-noche.webp",
    navidad: "logo-navidad.webp",
    anonuevo: "logo-anonuevo.webp",
    reducido: "logo-reducido.webp"
  };
  var NIGHT_FROM = 18, NIGHT_TO = 6; // de 18:00 a 05:59
  var phone = window.matchMedia("(max-width:720px)");

  function pick(now) {
    if (phone.matches) return "reducido";
    var month = now.getMonth(), day = now.getDate(), hour = now.getHours();
    if (month === 11) return day <= 24 ? "navidad" : "anonuevo";
    return (hour >= NIGHT_FROM || hour < NIGHT_TO) ? "noche" : "principal";
  }

  function forced() {
    try {
      var q = new URLSearchParams(location.search).get("logo");
      return FILES[q] ? q : null;
    } catch (_) { return null; }
  }

  function apply() {
    var key = forced() || pick(new Date());
    var imgs = document.querySelectorAll("img[data-brand-logo]");
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img.getAttribute("data-logo") === key) continue; // ya está puesto: no se vuelve a descargar
      img.setAttribute("data-logo", key);
      img.onerror = function () { // Cloudinary falló: copia local
        var k = this.getAttribute("data-logo");
        this.onerror = null;
        this.src = BASE + FILES[k];
      };
      img.src = remote(key);
    }
  }

  apply();
  if (phone.addEventListener) phone.addEventListener("change", apply);
  else if (phone.addListener) phone.addListener(apply);
  setInterval(apply, 60000); // cambia solo al llegar la noche o el cambio de día
})();
