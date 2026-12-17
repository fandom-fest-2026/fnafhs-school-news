/* Árbol de luz + cabaña con agradecimientos. Solo aparece cuando el servidor entrega la sorpresa. */
(() => {
  const box = document.querySelector('#christmas2026Content'); if (!box) return;
  const P = [ /* [nombre, imagen, posición x%, mensaje] */
    ['Bloomy','bloomy',5,'Gracias por crear Fandom Fest y organizarlo con tanto cariño. Gracias a ti existe un espacio donde toda la comunidad se reúne, se divierte y se siente en casa.'],
    ['Khrys','khrys',23,'Gracias por crear y organizar Fandom Fest junto al equipo. Tu creatividad y tu esfuerzo hicieron posible cada encuentro y cada recuerdo de este año.'],
    ['Timo','timo',41,'Gracias por ser el apoyo moral del equipo. Por animarnos cuando el trabajo pesaba, por creer en este proyecto y por estar siempre cerca. Sin tu ánimo, este año no habría sido igual.'],
    ['Rojo','rojo',59,'Rojo, muchísimas gracias por el apoyo económico: gracias a ti esta página web sigue encendida.'],
    ['Zen Zone','zen_zone',77,'¡Hola! Soy Zen Zone. Gracias por acompañarnos en esta Navidad 2027, por cada visita, foto y video. Me despido con un abrazo: cuídense mucho y nos vemos pronto. ¡Felices fiestas!']];
  const R = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const svg = (vb, body) => `<svg viewBox="${vb}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
  const snow = (n, w, h) => R(n, i => `<circle class="nv" cx="${i * 97 % w}" cy="${i * 53 % h}" r="${1 + i % 3}" fill="#fff" style="animation-delay:-${i % 9}s"/>`);
  const luces = (y, w) => `<path d="M0 ${y}${R(8, i => `q${w / 16} 38 ${w / 8} 0`)}" fill="none" stroke="#14532d" stroke-width="9"/>` +
    R(32, i => `<circle class="lz" cx="${(i + .5) * w / 32}" cy="${y + 8 + [8, 17, 17, 8][i % 4]}" r="6" fill="${['#ffd166','#ff5d8f','#5eead4','#a78bfa'][i % 4]}" style="animation-delay:-${i % 5 * .4}s"/>`);
  /* árbol de luz en espiral */
  const arbol = (x, y, h) => `<g transform="translate(${x} ${y}) scale(${h / 300})" fill="none" stroke-linecap="round">` +
    R(9, i => { const w = 18 + i * 12, t = 30 + i * 30; return ['#ff5ee0','#67e8f9'].map((c, k) => `<path class="lz" d="M${-w} ${t + k * 5}C${-w / 2} ${t + 34},${w / 2} ${t + 30},${w} ${t - 4}" stroke="${c}" stroke-width="${k ? 2 : 6}" style="filter:drop-shadow(0 0 6px ${c});animation-delay:-${i * .25}s"/>`).join(''); }) +
    `<path d="M0-22L7-4L26-3L11 9L16 28L0 17L-16 28L-11 9L-26-3L-7-4Z" fill="#fff7c2" style="filter:drop-shadow(0 0 12px #fde047)"/></g>`;
  const pino = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-110L34-55H18L48-5H28L60 45H-60L-28-5H-48L-18-55H-34Z" fill="#0f3b46"/>`;
  const fuera = svg('0 0 800 500', `<defs><linearGradient id="cie" x2="0" y2="1"><stop stop-color="#0b1038"/><stop offset="1" stop-color="#5b3a8e"/></linearGradient><radialGradient id="luz"><stop stop-color="#ffcf6b" stop-opacity=".8"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient></defs>
    <rect width="800" height="500" fill="url(#cie)"/><circle cx="670" cy="80" r="42" fill="#fff4cf"/><path d="M0 330L190 170L330 310L520 150L800 330V500H0Z" fill="#2c2a68"/>
    ${pino(80,370,1.4)}${pino(170,390,.9)}${pino(690,375,1.5)}${pino(610,395,.8)}<path d="M0 420Q200 370 420 415T800 400V500H0Z" fill="#e8f1ff"/>
    <rect x="260" y="250" width="280" height="180" fill="#7a4326"/>${R(8, i => `<path d="M260 ${270 + i * 21}h280" stroke="#4e2816" stroke-width="5"/>`)}
    <rect x="470" y="130" width="34" height="90" fill="#8f3b35"/><path d="M225 270L400 130L575 270Z" fill="#4a1f3d"/><path d="M215 272L400 120L585 272L555 270L400 148L245 270Z" fill="#fff"/>
    <circle cx="400" cy="390" r="140" fill="url(#luz)"/>${[285, 465].map(x => `<rect x="${x}" y="300" width="50" height="56" rx="8" fill="#ffd978" stroke="#3b1d0f" stroke-width="6"/><path d="M${x + 25} 300v56M${x} 328h50" stroke="#3b1d0f" stroke-width="4"/>`).join('')}
    <path d="M360 430V335a40 40 0 0 1 80 0V430Z" fill="#ffdf8a"/><g class="hoja"><path d="M360 430V335a40 40 0 0 1 80 0V430Z" fill="#9f1d35" stroke="#3b1d0f" stroke-width="5"/><circle cx="400" cy="345" r="20" fill="none" stroke="#2f855a" stroke-width="10"/><circle cx="425" cy="385" r="5" fill="#ffd166"/></g>${snow(60, 800, 480)}`);
  const dentro = svg('0 0 1000 600', `<rect width="1000" height="600" fill="#3a1f2b"/>${R(14, i => `<path d="M${i * 76} 0V430" stroke="#2b1520" stroke-width="5"/>`)}
    <rect y="430" width="1000" height="170" fill="#7b4a2d"/>${R(6, i => `<path d="M0 ${455 + i * 28}H1000" stroke="#63391f" stroke-width="3"/>`)}
    <rect x="690" y="100" width="250" height="230" rx="120" fill="#17245c"/>${R(9, i => `<rect x="${705 + i * 25}" y="${250 - i * 37 % 70}" width="20" height="${70 + i * 37 % 70}" fill="#0b1236"/><rect class="lz" x="${711 + i * 25}" y="${265 - i * 37 % 60}" width="6" height="8" fill="#ffd166"/>`)}
    <rect x="690" y="100" width="250" height="230" rx="120" fill="none" stroke="#c08552" stroke-width="14"/><path d="M815 100V330M690 225H940" stroke="#c08552" stroke-width="8"/>
    <path d="M360 430V190H640V430Z" fill="#8d4038"/>${R(30, i => `<rect x="${366 + i % 5 * 55}" y="${198 + (i / 5 | 0) * 38}" width="48" height="31" rx="5" fill="#a14c40"/>`)}
    <rect x="340" y="180" width="320" height="26" rx="6" fill="#d9a066"/><path d="M420 430V330a80 70 0 0 1 160 0V430Z" fill="#180b0b"/>
    ${[['#ff9f1c', 1], ['#ffe066', .55]].map(([c, s]) => `<path class="fg" d="M500 ${425 - 100 * s}C${500 + 70 * s} ${400 - 20 * s},${500 + 45 * s} 425,500 425S${500 - 70 * s} ${410 - 20 * s},500 ${425 - 100 * s}Z" fill="${c}"/>`).join('')}
    ${[390, 610].map((x, i) => `<path d="M${x - 14} 208h28v44q0 18-20 18h-24q-8-20 16-24Z" fill="${i ? '#2f855a' : '#d62246'}"/><rect x="${x - 17}" y="205" width="34" height="12" fill="#fff"/>`).join('')}
    <ellipse cx="500" cy="530" rx="390" ry="65" fill="#9f1d35"/><ellipse cx="500" cy="530" rx="340" ry="50" fill="none" stroke="#ffd166" stroke-width="5"/>
    ${arbol(165, 120, 350)}${[[55, '#5eead4'], [235, '#ff5d8f'], [890, '#a78bfa']].map(([x, c]) => `<rect x="${x}" y="435" width="64" height="52" rx="6" fill="${c}"/><path d="M${x + 32} 435v52M${x} 450h64" stroke="#fff" stroke-width="8"/>`).join('')}${luces(8, 1000)}`);
  document.head.insertAdjacentHTML('beforeend', `<style>
.cab,.room-sc{position:relative}.cab{display:block;width:min(820px,100%);aspect-ratio:8/5;margin:32px auto;padding:0;border:0;border-radius:28px;overflow:hidden;cursor:pointer;box-shadow:0 20px 60px #0008}
.cab svg,.room svg{display:block;width:100%;height:100%}.cab b{position:absolute;bottom:4%;left:50%;translate:-50%;white-space:nowrap;background:#9f1d35;color:#fff;padding:10px 20px;border-radius:99px;font:700 1rem system-ui}
.hoja{transform-origin:360px 0;transition:transform .5s}.cab:is(:hover,:focus-visible,.open) .hoja{transform:scaleX(.25)}
.room{width:min(1000px,96vw);max-height:94vh;padding:0;border:2px solid #d9a066;border-radius:24px;overflow:auto;background:#24111c;color:#fff}.room::backdrop{background:#02030ce8}
.room-sc{aspect-ratio:5/3;min-height:360px}.room-ps{position:absolute;left:2%;right:2%;bottom:2%;display:flex;justify-content:space-around;align-items:flex-end}
.room-p{width:18%;padding:0;border:0;background:none;color:#fff;cursor:pointer;font:700 clamp(.7rem,2vw,1rem) system-ui;text-shadow:0 2px 4px #000}
.room-p img{width:100%;height:clamp(90px,24vh,180px);object-fit:contain;transition:.2s;filter:drop-shadow(0 6px 5px #000a)}.room-p:is(:hover,:focus-visible,[aria-pressed=true]) img{translate:0 -10px;filter:drop-shadow(0 0 12px #ffd166)}
.room-msg{margin:0;padding:18px 24px;min-height:96px;background:#fff8ea;color:#3b1d2a;font:1.05rem/1.5 system-ui}.room-msg strong{display:block;color:#9f1d35}
.room-x{position:absolute;right:14px;top:56px;z-index:2;padding:10px 16px;border-radius:99px;border:0;cursor:pointer}
.nv{animation:cae 9s linear infinite}.lz{animation:bri 2s ease-in-out infinite alternate}.fg{transform-origin:500px 425px;animation:fue .5s ease-in-out infinite alternate}
@keyframes cae{to{transform:translateY(90px);opacity:0}}@keyframes bri{to{opacity:.4}}@keyframes fue{to{transform:scale(.9,1.12)}}@media(prefers-reduced-motion:reduce){.nv,.lz,.fg{animation:none}}</style>`);
  const room = document.createElement('dialog'); room.className = 'room'; room.setAttribute('aria-label', 'Interior de la cabaña');
  room.innerHTML = `<div class="room-sc">${dentro}<div class="room-ps">` + P.map((p, i) => `<button type="button" class="room-p" data-i="${i}" aria-pressed="false"><img src="equipo/${p[1]}.webp" alt="">${p[0]}</button>`).join('') +
    `</div></div><p class="room-msg" role="status">Toca a cada uno para leer su mensaje ✨</p><button type="button" class="room-x">Salir ✕</button>`;
  document.body.append(room);
  room.onclick = e => {
    if (e.target.closest('.room-x')) return room.close();
    const b = e.target.closest('.room-p'); if (!b) return;
    room.querySelectorAll('.room-p').forEach(x => x.setAttribute('aria-pressed', x === b));
    const p = P[b.dataset.i], t = document.createElement('strong'); t.textContent = p[0];
    room.querySelector('.room-msg').replaceChildren(t, p[3]);
  };
  addEventListener('hashchange', () => room.open && room.close());
  function mount() {
    if (!box.childElementCount || box.querySelector('.cab')) return;
    const c = document.createElement('button'); c.type = 'button'; c.className = 'cab'; c.setAttribute('aria-label', 'Abrir la puerta de la cabaña');
    c.innerHTML = fuera + '<b>Toca la puerta 🔔</b>';
    c.onclick = () => { c.classList.add('open'); setTimeout(() => { room.showModal(); c.classList.remove('open'); }, 500); };
    const music = box.querySelector('#christmasMusicPanel'); if (music) music.before(c); else box.append(c);
  }
  new MutationObserver(mount).observe(box, { childList: true }); mount();
})();
