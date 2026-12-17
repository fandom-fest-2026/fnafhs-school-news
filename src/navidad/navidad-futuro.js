/* Sorpresa navideña futurista: árbol de cristal, carga por tandas y reproductor propio. */
(() => {
  const box = document.querySelector('#christmas2026Content'); if (!box) return;
  const shape = "M30 0H70Q76 50 100 88Q89 85 84 99Q75 89 67 97Q58 89 50 100Q42 89 33 97Q25 89 16 99Q11 85 0 88Q24 50 30 0Z";
  const rama = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><linearGradient id='g' x2='0' y2='1'><stop stop-color='#0f766e'/><stop offset='.6' stop-color='#064e4a'/><stop offset='1' stop-color='#312e81'/></linearGradient><path d='${shape}' fill='url(#g)' stroke='#7df9ff' stroke-width='2.5' vector-effect='non-scaling-stroke'/><path d='M27 22Q52 46 76 30M14 62Q50 92 87 66' fill='none' stroke='#ff6bd6' stroke-width='3' vector-effect='non-scaling-stroke'/><path d='M22 42Q48 66 80 48' fill='none' stroke='#ffd166' stroke-width='3' stroke-dasharray='1 12' stroke-linecap='round' vector-effect='non-scaling-stroke'/></svg>`);
  const G = '#christmas2026Content #christmasPhotoGrid';
  document.head.insertAdjacentHTML('beforeend', `<style>
#navidad2026{position:relative;isolation:isolate;overflow:clip;color:#eef9ff;background:radial-gradient(60% 500px at 15% 0,#14b8a644,transparent),radial-gradient(60% 600px at 90% 20%,#a21caf44,transparent),linear-gradient(#070b2a,#0b1440 50%,#05061a)!important}
#navidad2026::before{content:""!important;display:block!important;position:absolute!important;inset:0!important;width:auto!important;height:auto!important;z-index:-1;pointer-events:none;opacity:.45;background:radial-gradient(#fff 1px,transparent 2px) 0 0/90px 110px,radial-gradient(#7df9ff 1.5px,transparent 3px) 40px 60px/170px 150px!important}
#navidad2026::after{display:none!important}
#navidad2026 :is(.xforest,.xmas-pine,.xtree-scene,.xtree-pines,.xtree-trunk,.xtree-mound,.xtree-hill,.xtree-gifts,.xtier-bulbs),#navidad2026 .xtier::before,#navidad2026 .xtier::after,#navidad2026 .xtree-photo::before{display:none!important}
#christmas2026Content{background:none!important}
#christmas2026Content .christmas-section-heading :is(h3,p){color:#eef9ff!important}
#christmas2026Content .christmas-filter-group{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
#christmas2026Content .christmas-filter-group button{min-height:44px;padding:8px 16px;border-radius:99px;border:1px solid #7df9ff88;background:#0e1a4dcc;color:#eef9ff;cursor:pointer}
#christmas2026Content .christmas-filter-group button.active{background:linear-gradient(90deg,#e11d48,#a21caf);border-color:#ffd166}
${G}{background:none!important;width:min(1000px,100%);margin:auto;padding:0!important;overflow:visible}
${G}::after{content:"";display:block;width:min(420px,70%);height:18px;margin:-6px auto 40px;border-radius:50%;background:radial-gradient(#7df9ffaa,#a21caf55 45%,transparent 70%)}
${G} .xtree-star{display:block;width:110px;margin:0 auto -14px;position:relative;z-index:3;filter:drop-shadow(0 0 18px #ffd166)}
${G} .xtier{width:var(--w)!important;margin:-28px auto 0!important;padding:56px 11% 74px!important;background:url("data:image/svg+xml,${rama}") 0 0/100% 100% no-repeat!important;filter:drop-shadow(0 8px 18px #0ff4)!important;animation:none!important}
${G} .xtier-row{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}
${G} .xtree-photo{position:relative;display:block;width:clamp(68px,9vw,104px)!important;transform:none;animation:none!important}
${G} .xtree-photo:is(:hover,:focus-visible){transform:scale(1.12)!important}
${G} .xtree-photo:nth-child(3n){border-color:#ffd166!important}${G} .xtree-photo:nth-child(3n+1){border-color:#ff6bd6!important}
${G} .fut-oculto{display:none!important}
.fut-mas{display:block;margin:14px auto;min-height:44px;padding:8px 20px;border:1px solid #ffd166;border-radius:99px;background:#7f1d3f;color:#fff;cursor:pointer}
@media(max-width:700px){${G} .xtier{width:var(--wm)!important;padding:44px 9% 60px!important}}
.ver{width:min(960px,96vw);max-height:94dvh;padding:12px;border:1px solid #7df9ff;border-radius:20px;background:#070b24;color:#fff;box-shadow:0 0 40px #a21caf}.ver::backdrop{background:#02030cee}
.ver-m{height:min(68dvh,640px);display:grid;grid-template:100%/100%;place-items:center}.ver-m>*{width:100%;height:100%;min-height:0;object-fit:contain}
.ver-b{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:10px}.ver-b p{margin:0;text-align:center}.ver button{min-width:48px;min-height:44px;border:0;border-radius:99px;background:#1e2a6b;color:#fff;cursor:pointer}</style>`);
  const v = document.createElement('dialog'); v.className = 'ver'; v.setAttribute('aria-label', 'Visor de recuerdos');
  v.innerHTML = '<div class="ver-m"></div><div class="ver-b"><button type="button" data-d="-1" aria-label="Anterior">‹</button><p role="status"></p><button type="button" data-d="1" aria-label="Siguiente">›</button><button type="button" data-d="0" aria-label="Cerrar">✕</button></div>';
  document.body.append(v);
  const m = v.querySelector('.ver-m'); let list = [], i = 0;
  const clear = () => { const old = m.querySelector('video'); if (old) { old.pause(); old.removeAttribute('src'); old.load(); } m.replaceChildren(); };
  function show(n) {
    clear(); i = (n + list.length) % list.length;
    const a = list[i], video = a.dataset.kind === 'video', el = document.createElement(video ? 'video' : 'img');
    if (video) { Object.assign(el, { controls: true, playsInline: true, autoplay: true, preload: 'metadata', poster: a.querySelector('img')?.src || '' }); el.onended = () => show(i + 1); }
    else el.alt = a.querySelector('img')?.alt || 'Fotografía';
    el.onerror = () => { v.querySelector('p').textContent = 'No se pudo cargar este archivo.'; };
    el.src = a.dataset.christmasPhoto; m.append(el);
    v.querySelector('p').textContent = `${(a.dataset.photoName || '').replace(/\.[^.]+$/, '').replace(/_/g, ' ')} · ${i + 1}/${list.length}`;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest?.('#christmasPhotoGrid a[data-christmas-photo]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    list = [...a.closest('.xtier').querySelectorAll('a[data-christmas-photo]')];
    v.showModal(); show(list.indexOf(a));
  }, true);
  v.onclick = e => { const d = e.target.dataset.d; if (e.target === v || d === '0') v.close(); else if (d) show(i + Number(d)); };
  v.addEventListener('keydown', e => { if (e.target.tagName !== 'VIDEO' && /Arrow(Left|Right)/.test(e.key)) show(i + (e.key === 'ArrowLeft' ? -1 : 1)); });
  v.addEventListener('close', clear);
  addEventListener('hashchange', () => v.open && v.close());
  /* automático: cualquier rama con muchos archivos se muestra por tandas de 8 */
  function tandas() {
    box.querySelectorAll('.xtier-row:not([data-t])').forEach(row => {
      row.dataset.t = 1;
      row.querySelectorAll('img').forEach(im => { im.loading = 'lazy'; im.decoding = 'async'; });
      const rest = [...row.children].slice(8); if (!rest.length) return;
      rest.forEach(a => a.classList.add('fut-oculto'));
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fut-mas';
      const label = () => { b.textContent = `✨ Ver más (${rest.length})`; };
      b.onclick = () => { rest.splice(0, 8).forEach(a => a.classList.remove('fut-oculto')); if (rest.length) label(); else b.remove(); };
      label(); row.after(b);
    });
  }
  new MutationObserver(tandas).observe(box, { childList: true, subtree: true }); tandas();
})();

/* Composición: un solo árbol grande sobre la nieve y la cabaña a su lado. */
(() => {
  const box = document.querySelector('#christmas2026Content'); if (!box) return;
  const G = '#christmas2026Content #christmasPhotoGrid';
  document.head.insertAdjacentHTML('beforeend', `<style>
#christmas2026Content{width:100%!important;max-width:1400px!important;margin:auto!important}
.fut-escena{display:grid;grid-template-columns:minmax(0,1fr) clamp(240px,26%,340px);gap:12px;align-items:end;width:100%;background:radial-gradient(70% 90px at 50% 100%,#eef6ff 97%,transparent)}
.fut-escena .xtree-stage{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:none!important}
.fut-escena .cab{position:sticky;bottom:12px;width:100%!important;aspect-ratio:3/4;margin:0 0 30px!important}
${G}{width:100%!important;max-width:none!important;display:block!important}
${G} .xtier{width:100%!important;max-width:none!important;margin:-1px 0 0!important;padding:34px calc((100% - var(--a,100%))/2 + 3%) 46px!important;background-size:100% 100%!important;background-repeat:no-repeat!important;filter:none!important;transform:none!important}
${G}::after{content:""!important;display:block;width:100%;height:120px;margin:-2px 0 0!important;border-radius:0!important;background:radial-gradient(46% 52px at 50% 100%,#fff 97%,transparent),linear-gradient(90deg,#4a2818,#8b5a36,#4a2818) 50% 0/clamp(60px,14%,120px) 100% no-repeat!important}
@media(max-width:800px){.fut-escena{grid-template-columns:1fr}.fut-escena .cab{position:relative;bottom:0;aspect-ratio:8/5;max-width:460px;margin:0 auto 30px!important}}</style>`);
  let grid;
  function pintar() {
    const tiers = [...grid.querySelectorAll('.xtier')], n = tiers.length, min = innerWidth > 800 ? 46 : 84;
    tiers.forEach((t, i) => {
      const a = min + (94 - min) * i / n, b = Math.min(100, min + (94 - min) * (i + 1) / n + 6), l = x => 50 - x / 2, r = x => 50 + x / 2;
      t.style.setProperty('--a', a + '%');
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='M${l(a)} 0H${r(a)}Q${r(a)} 60 ${r(b)} 100Q${r(b) - 8} 94 ${r(a) - 4} 100H${l(a) + 4}Q${l(b) + 8} 94 ${l(b)} 100Q${l(a)} 60 ${l(a)} 0Z' fill='${i % 2 ? '#0b5d57' : '#0f6e64'}'/><path d='M${r(a)} 0Q${r(a)} 60 ${r(b)} 100M${l(a)} 0Q${l(a)} 60 ${l(b)} 100' fill='none' stroke='#7df9ff' stroke-width='2.5' vector-effect='non-scaling-stroke'/><path d='M${l(a) + 2} 20Q50 45 ${r(a) - 1} 8' fill='none' stroke='#ff6bd6' stroke-width='3' vector-effect='non-scaling-stroke'/></svg>`;
      t.style.setProperty('background-image', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, 'important');
    });
  }
  function armar() {
    const stage = box.querySelector('.xtree-stage'), cab = box.querySelector('.cab'); grid = box.querySelector('#christmasPhotoGrid');
    if (!stage || !cab || !grid?.querySelector('.xtier') || stage.closest('.fut-escena')) return;
    const escena = document.createElement('div'); escena.className = 'fut-escena';
    stage.before(escena); escena.append(stage, cab); pintar();
  }
  new MutationObserver(armar).observe(box, { childList: true, subtree: true }); armar();
  let ancho = innerWidth;
  addEventListener('resize', () => { if (grid && innerWidth !== ancho) { ancho = innerWidth; pintar(); } });
})();

/* Base del árbol: regalos · tronco · cabaña, fijos sobre la nieve. */
(() => {
  const box = document.querySelector('#christmas2026Content'); if (!box) return;
  const caja = (x, s, c, l) => `<g transform="translate(${x} 200) scale(${s})"><rect x="-40" y="-64" width="80" height="64" rx="5" fill="${c}"/><rect x="-46" y="-78" width="92" height="18" rx="4" fill="${c}" stroke="#0003" stroke-width="3"/><path d="M-8-78h16v78H-8ZM0-78C-40-112-48-76 0-78C48-76 40-112 0-78Z" fill="${l}"/></g>`;
  const regalos = `<svg class="fut-regalos" viewBox="0 0 360 210" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${caja(70, 1, '#7c3aed', '#ffd166')}${caja(160, 1.4, '#e11d48', '#fff')}${caja(260, .9, '#0891b2', '#ff6bd6')}${caja(320, .65, '#f59e0b', '#b91c1c')}</svg>`;
  document.head.insertAdjacentHTML('beforeend', `<style>
#christmas2026Content .fut-escena{display:block!important;background:none!important}
#christmas2026Content #christmasPhotoGrid::after{display:none!important}
.fut-base{display:grid;grid-template-columns:minmax(0,1fr) clamp(44px,9vw,110px) minmax(0,1fr);align-items:end;margin-top:-2px;padding-bottom:40px;background:radial-gradient(60% 55px at 50% 100%,#fff 97%,transparent)}
.fut-regalos{width:100%;max-height:200px;margin-bottom:-6px}
.fut-tronco{align-self:stretch;min-height:130px;background:linear-gradient(90deg,#4a2818,#8b5a36 45%,#4a2818)}
#christmas2026Content .fut-base .cab{position:relative!important;bottom:0!important;justify-self:start;width:100%!important;max-width:360px!important;aspect-ratio:1!important;margin:30px 0 -6px!important;border-radius:50% 50% 12px 12px}
.fut-base .cab b{font-size:clamp(.65rem,2vw,1rem);padding:6px 10px}</style>`);
  function base() {
    const escena = box.querySelector('.fut-escena'), cab = escena?.querySelector('.cab');
    if (!cab || escena.querySelector('.fut-base')) return;
    const b = document.createElement('div'); b.className = 'fut-base';
    b.innerHTML = regalos + '<div class="fut-tronco" aria-hidden="true"></div>';
    b.append(cab); escena.append(b);
  }
  new MutationObserver(base).observe(box, { childList: true, subtree: true }); base();
})();
