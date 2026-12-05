/* Carnet holográfico: inclina la tarjeta y mueve el brillo según el puntero (o el movimiento del móvil).
   Funciona con cualquier .id-card: la del perfil y la de la página del QR. */
(function () {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const vars = ["--mx", "--my", "--rx", "--ry", "--ang"];
  let raf = 0;
  let active = null;
  let lastPointer = 0;

  const clamp = (n) => Math.min(1, Math.max(0, n));

  function apply(card, px, py) {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      card.classList.add("is-hot");
      card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      card.style.setProperty("--rx", ((0.5 - py) * 12).toFixed(2) + "deg");
      card.style.setProperty("--ry", ((px - 0.5) * 14).toFixed(2) + "deg");
      card.style.setProperty("--ang", (px * 360).toFixed(0) + "deg");
    });
  }

  function rest() {
    cancelAnimationFrame(raf);
    if (!active) return;
    active.classList.remove("is-hot");
    vars.forEach((v) => active.style.removeProperty(v));
    active = null;
  }

  document.addEventListener("pointermove", (e) => {
    if (calm.matches) return;
    const card = e.target instanceof Element ? e.target.closest(".id-card") : null;
    if (!card) { rest(); return; }
    if (active && active !== card) rest();
    active = card;
    lastPointer = Date.now();
    const r = card.getBoundingClientRect();
    apply(card, clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
  }, { passive: true });

  // Al soltar el dedo (táctil) o cancelar, la tarjeta vuelve a su sitio.
  const release = (e) => { if (e.pointerType !== "mouse") rest(); };
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("pointerleave", rest);

  // Móvil (Android y navegadores sin permiso explícito): el brillo sigue la inclinación del teléfono.
  const canTilt = "DeviceOrientationEvent" in window &&
    typeof window.DeviceOrientationEvent.requestPermission !== "function";
  if (canTilt) {
    window.addEventListener("deviceorientation", (e) => {
      if (calm.matches || e.gamma == null || e.beta == null) return;
      if (Date.now() - lastPointer < 1500) return;
      const card = document.querySelector(".carnet-solo .id-card");
      if (!card) return;
      active = card;
      apply(card, clamp((e.gamma + 30) / 60), clamp((e.beta - 20) / 50));
    }, { passive: true });
  }
})();
