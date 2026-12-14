(() => {
"use strict";
/* Arcade: un juego distinto por club. Canvas 480x320, sin librerías.
   El bucle solo corre mientras se juega y el juego está en pantalla. */
const W = 480, H = 320;
const rnd = (a, b) => a + Math.random() * (b - a), int = n => Math.floor(Math.random() * n), pick = a => a[int(a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const text = (c, t, x, y, size = 18, color = "#fff") => { c.fillStyle = color; c.font = `bold ${size}px system-ui`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, x, y); };
const box = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const dir = k => ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[k];
const toward = (x, y, px, py) => Math.abs(x - px) > Math.abs(y - py) ? [Math.sign(x - px), 0] : [0, Math.sign(y - py)];

const G = {
 "consejo-estudiantil": {
  name: "Sello Urgente", bg: "#241c45", help: "Sella las propuestas (📜) y no toques el spam (🗑️). Toca la casilla o usa las teclas 1 a 9.",
  init: s => Object.assign(s, { items: [], next: .4, left: 45 }),
  update(s, dt) {
   s.left -= dt; s.next -= dt;
   if (s.next <= 0) { const free = [...Array(9).keys()].filter(n => !s.items.some(i => i.n === n)); if (free.length) s.items.push({ n: pick(free), bad: Math.random() < .25, t: Math.max(.8, 1.8 - s.score / 400) }); s.next = Math.max(.35, .8 - s.score / 800); }
   s.items = s.items.filter(i => { i.t -= dt; if (i.t > 0) return true; if (!i.bad) s.lives--; return false; });
   if (s.left <= 0) s.over = true;
  },
  hit(s, n) { const i = s.items.findIndex(x => x.n === n); if (i < 0) return; if (s.items[i].bad) s.lives--; else s.score += 10; s.items.splice(i, 1); },
  tap(s, x, y) { const col = Math.floor((x - 90) / 100), row = Math.floor((y - 35) / 92); if (col >= 0 && col < 3 && row >= 0 && row < 3) this.hit(s, row * 3 + col); },
  key(s, k) { if (/^[1-9]$/.test(k)) this.hit(s, +k - 1); },
  draw(c, s) { for (let n = 0; n < 9; n++) { const x = 90 + n % 3 * 100, y = 35 + Math.floor(n / 3) * 92; box(c, x + 4, y + 4, 92, 84, "#43356f"); text(c, n + 1, x + 14, y + 16, 11, "#aaa"); const i = s.items.find(v => v.n === n); if (i) text(c, i.bad ? "🗑️" : "📜", x + 50, y + 48, 40); } text(c, `⏱ ${Math.ceil(s.left)}`, 440, 18); }
 },
 "equipo-computacion": {
  name: "Serpiente de Código", bg: "#04141c", help: "Recoge commits sin chocar con las paredes ni con tu cola. Flechas, o toca hacia dónde girar.",
  init(s) { Object.assign(s, { body: [[8, 8], [7, 8], [6, 8]], d: [1, 0], nd: [1, 0], wait: 0, lives: 1 }); this.food(s); },
  food(s) { do s.f = [int(24), int(14)]; while (s.body.some(p => p[0] === s.f[0] && p[1] === s.f[1])); },
  turn(s, d) { if (d[0] !== -s.d[0] || d[1] !== -s.d[1]) s.nd = d; },
  update(s, dt) {
   s.wait += dt; if (s.wait < Math.max(.07, .15 - s.score / 2500)) return; s.wait = 0; s.d = s.nd;
   const h = [s.body[0][0] + s.d[0], s.body[0][1] + s.d[1]], eat = h[0] === s.f[0] && h[1] === s.f[1];
   if (!eat) s.body.pop();
   if (h[0] < 0 || h[0] > 23 || h[1] < 0 || h[1] > 13 || s.body.some(p => p[0] === h[0] && p[1] === h[1])) { s.over = true; return; }
   s.body.unshift(h); if (eat) { s.score += 10; this.food(s); }
  },
  tap(s, x, y) { const h = s.body[0], d = toward(x, y, h[0] * 20 + 10, h[1] * 20 + 50); this.turn(s, d); },
  key(s, k) { const d = dir(k); if (d) this.turn(s, d); },
  draw(c, s) { box(c, 0, 40, W, 280, "#0a2430"); s.body.forEach((p, i) => box(c, p[0] * 20 + 1, p[1] * 20 + 41, 18, 18, i ? "#29e8b6" : "#d7fff2")); text(c, "◆", s.f[0] * 20 + 10, s.f[1] * 20 + 50, 20, "#ffd23a"); }
 },
 "equipo-arte": {
  name: "Mural en Fuga", bg: "#2b0f33", help: "Pinta el 70 % del mural esquivando los borradores. Flechas, o mantén el dedo hacia donde quieres ir.",
  init(s) { Object.assign(s, { level: 0 }); this.wall(s); },
  wall(s) { s.level++; s.cells = new Set(); s.x = 240; s.y = 180; s.v = [0, 0]; s.safe = 1.5; s.foes = Array.from({ length: Math.min(6, s.level + 1) }, (_, i) => ({ x: 40 + i * 70, y: 60, vx: pick([-1, 1]) * rnd(70, 110), vy: rnd(60, 100) })); },
  update(s, dt) {
   s.safe -= dt; s.x = clamp(s.x + s.v[0] * 150 * dt, 10, 470); s.y = clamp(s.y + s.v[1] * 150 * dt, 50, 310);
   const k = Math.floor(s.x / 40) + "," + Math.floor((s.y - 40) / 40); if (!s.cells.has(k)) { s.cells.add(k); s.score += 3; }
   for (const f of s.foes) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.x < 12 || f.x > 468) { f.vx *= -1; f.x = clamp(f.x, 12, 468); } if (f.y < 52 || f.y > 308) { f.vy *= -1; f.y = clamp(f.y, 52, 308); } if (s.safe <= 0 && Math.hypot(f.x - s.x, f.y - s.y) < 22) { s.lives--; s.safe = 1.5; } }
   if (s.cells.size >= 59) { s.score += 50; this.wall(s); }
  },
  tap(s, x, y) { s.v = toward(x, y, s.x, s.y); },
  release(s) { s.v = [0, 0]; },
  key(s, k) { const d = dir(k); if (d) s.v = d; },
  keyup(s, k) { const d = dir(k); if (d && d[0] === s.v[0] && d[1] === s.v[1]) s.v = [0, 0]; },
  draw(c, s) { for (const k of s.cells) { const [x, y] = k.split(",").map(Number); box(c, x * 40, y * 40 + 40, 40, 40, `hsl(${(x * 25 + y * 40 + s.level * 90) % 360} 70% 55%)`); } for (const f of s.foes) text(c, "🧽", f.x, f.y, 24); c.globalAlpha = s.safe > 0 ? .5 : 1; text(c, "🖌️", s.x, s.y, 28); c.globalAlpha = 1; text(c, `Mural ${s.level} · ${Math.round(s.cells.size / .84)}%`, 390, 18, 14); }
 },
 "club-ciencias": {
  name: "Defensa del Microscopio", bg: "#052a24", help: "Elimina los microbios antes de que lleguen abajo. Disparo automático: arrastra o usa las flechas.",
  init: s => Object.assign(s, { x: 240, v: 0, shots: [], germs: [], cool: 0, next: .5 }),
  update(s, dt) {
   s.x = clamp(s.x + s.v * 260 * dt, 18, 462); s.cool -= dt; s.next -= dt;
   if (s.cool <= 0) { s.shots.push({ x: s.x, y: 280 }); s.cool = .3; }
   if (s.next <= 0) { s.germs.push({ x: rnd(25, 455), y: 20, v: rnd(40, 65) + s.score / 12, hp: Math.random() < .2 ? 3 : 1 }); s.next = Math.max(.35, 1 - s.score / 700); }
   s.shots.forEach(b => b.y -= 340 * dt);
   for (const g of s.germs) { g.y += g.v * dt; for (const b of s.shots) if (!b.gone && g.hp > 0 && Math.hypot(g.x - b.x, g.y - b.y) < 18) { b.gone = true; if (!--g.hp) s.score += 8; } if (g.hp > 0 && g.y > 290) { g.hp = 0; s.lives--; } }
   s.shots = s.shots.filter(b => !b.gone && b.y > 0); s.germs = s.germs.filter(g => g.hp > 0);
  },
  tap(s, x) { s.x = clamp(x, 18, 462); }, drag(s, x) { this.tap(s, x); },
  key(s, k) { const d = dir(k); if (d) s.v = d[0]; }, keyup(s, k) { if (dir(k)?.[0] === s.v) s.v = 0; },
  draw(c, s) { for (const b of s.shots) box(c, b.x - 2, b.y, 4, 10, "#b7ffd0"); for (const g of s.germs) text(c, g.hp > 1 ? "👾" : "🦠", g.x, g.y, g.hp > 1 ? 32 : 24); text(c, "🔬", s.x, 298, 32); }
 },
 "equipo-deportes": {
  name: "Tanda de Penales", bg: "#12603a", help: "Toca (o pulsa espacio) cuando la mira esté donde quieres disparar. Esquiva al portero. Tres fallos y se acaba.",
  init: s => Object.assign(s, { t: 0, aim: 240, keep: 240, shot: 0, msg: "" }),
  update(s, dt) {
   if (s.shot > 0) { s.shot -= dt; if (s.shot <= 0) { if (Math.abs(s.aim - s.keep) < 42) { s.lives--; s.msg = "¡Atajada!"; } else { s.score += 20; s.msg = "¡GOL!"; } } return; }
   s.t += dt * (1 + s.score / 300); s.aim = 240 + Math.sin(s.t * 2.7) * 170; s.keep = 240 + Math.sin(s.t * 1.6 + 2) * 140;
  },
  tap(s) { if (s.shot <= 0) { s.shot = .45; s.msg = ""; } },
  key(s, k) { if (k === " " || k === "Enter") this.tap(s); },
  draw(c, s) { c.strokeStyle = "#fff"; c.lineWidth = 5; c.strokeRect(55, 55, 370, 120); text(c, "🧤", s.keep, 140, 52); text(c, "◎", s.aim, 100, 34, "#ffe16a"); const p = s.shot > 0 ? 1 - s.shot / .45 : 0; text(c, "⚽", 240 + (s.aim - 240) * p, 280 - 165 * p, 30 - 8 * p); text(c, s.msg, 240, 215, 24); }
 },
 "club-literatura": {
  name: "Lluvia de Letras", bg: "#2e1f14", help: "Atrapa con el libro las letras de la palabra, en orden. Arrastra o usa las flechas.",
  init(s) { Object.assign(s, { x: 240, v: 0, drops: [], next: .2 }); this.word(s); },
  word(s) { s.word = pick(["LIBRO", "POEMA", "CUENTO", "NOVELA", "VERSO", "AUTOR", "FABULA", "LEYENDA", "METAFORA", "PROSA"].filter(w => w !== s.word)); s.i = 0; },
  update(s, dt) {
   s.x = clamp(s.x + s.v * 260 * dt, 30, 450); s.next -= dt;
   if (s.next <= 0) { s.drops.push({ x: rnd(25, 455), y: 40, ch: Math.random() < .45 ? s.word[s.i] : pick([..."ABCDEFGILMNOPRSTUVY"]) }); s.next = .55; }
   s.drops = s.drops.filter(d => { d.y += (95 + s.score / 6) * dt; if (d.y > 275 && d.y < 305 && Math.abs(d.x - s.x) < 32) { if (d.ch === s.word[s.i]) { s.i++; s.score += 5; if (s.i === s.word.length) { s.score += 25; this.word(s); } } else s.lives--; return false; } return d.y < H; });
  },
  tap(s, x) { s.x = clamp(x, 30, 450); }, drag(s, x) { this.tap(s, x); },
  key(s, k) { const d = dir(k); if (d) s.v = d[0]; }, keyup(s, k) { if (dir(k)?.[0] === s.v) s.v = 0; },
  draw(c, s) { [...s.word].forEach((l, i) => text(c, l, 240 + (i - (s.word.length - 1) / 2) * 24, 45, 22, i < s.i ? "#7dffa8" : i === s.i ? "#ffd23a" : "#a89070")); for (const d of s.drops) { box(c, d.x - 14, d.y - 15, 28, 30, "#f4dfad"); text(c, d.ch, d.x, d.y, 19, "#2e1f14"); } text(c, "📖", s.x, 295, 40); }
 },
 "teatro-expresion": {
  name: "Ritmo en Escena", bg: "#2b0b24", help: "Pulsa cada máscara cuando llegue a la línea. Toca su carril o usa ← ↓ →.",
  init: s => Object.assign(s, { notes: [], next: .5, combo: 0, msg: "", lives: 5 }),
  update(s, dt) {
   s.next -= dt; if (s.next <= 0) { s.notes.push({ l: int(3), y: 30 }); s.next = Math.max(.38, .85 - s.score / 900); }
   s.notes = s.notes.filter(n => { n.y += (150 + s.score / 5) * dt; if (n.y < 305) return true; s.lives--; s.combo = 0; s.msg = "Tarde"; return false; });
  },
  hit(s, l) { const i = s.notes.findIndex(n => n.l === l && Math.abs(n.y - 265) < 34); if (i < 0) { s.combo = 0; s.msg = "¡Fuera de ritmo!"; s.lives--; return; } s.notes.splice(i, 1); s.score += 5 + Math.min(10, ++s.combo); s.msg = `¡Bravo! x${s.combo}`; },
  tap(s, x) { this.hit(s, clamp(Math.floor(x / 160), 0, 2)); },
  key(s, k) { const l = ["ArrowLeft", "ArrowDown", "ArrowRight"].indexOf(k); if (l >= 0) this.hit(s, l); },
  draw(c, s) { for (let l = 0; l < 3; l++) box(c, l * 160 + 30, 30, 100, 290, "#4d1741"); box(c, 0, 263, W, 4, "#ffd1e7"); for (const n of s.notes) text(c, ["😢", "😠", "😄"][n.l], n.l * 160 + 80, n.y, 34); text(c, s.msg, 240, 18, 15); }
 }
};

/* Motor común. Devuelve una función que lo apaga por completo. */
function start(slug, canvas, onEnd) {
  const game = G[slug], c = canvas.getContext("2d", { alpha: false });
  let s, state = "ready", raf = 0, last = 0, visible = true;
  const draw = () => {
    box(c, 0, 0, W, H, game.bg); game.draw(c, s);
    text(c, `${s.score} pts`, 50, 18, 16); if (s.lives > 0 && s.lives < 9) text(c, "❤".repeat(s.lives), 140, 18, 14, "#ff7d95");
    if (state !== "play") { c.globalAlpha = .8; box(c, 0, 0, W, H, "#000"); c.globalAlpha = 1; text(c, state === "over" ? "Fin de la partida" : state === "pause" ? "Pausa" : game.name, W / 2, 135, 28); text(c, state === "over" ? `${s.score} puntos · toca para repetir` : "Toca para jugar", W / 2, 180, 16); }
  };
  const stopLoop = () => { cancelAnimationFrame(raf); raf = 0; };
  const frame = ts => {
    if (!canvas.isConnected) return destroy();
    const dt = Math.min(.04, (ts - (last || ts)) / 1000); last = ts;
    game.update(s, dt); if (s.lives <= 0) s.over = true;
    if (s.over) { state = "over"; raf = 0; draw(); onEnd(s.score); return; }
    draw(); raf = requestAnimationFrame(frame);
  };
  const reset = () => { s = { score: 0, lives: 3, over: false }; game.init(s); };
  const play = () => { if (state === "over") reset(); state = "play"; last = 0; stopLoop(); raf = requestAnimationFrame(frame); };
  const pause = () => { if (state === "play") { state = "pause"; stopLoop(); game.release?.(s); if ("v" in s && typeof s.v === "number") s.v = 0; draw(); } };
  const point = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  canvas.onpointerdown = e => { e.preventDefault(); canvas.focus({ preventScroll: true }); if (state !== "play") return play(); canvas.setPointerCapture(e.pointerId); game.tap?.(s, ...point(e)); };
  canvas.onpointermove = e => { if (state === "play" && e.buttons) (game.drag || (game.release && game.tap))?.call(game, s, ...point(e)); };
  canvas.onpointerup = canvas.onpointercancel = () => game.release?.(s);
  /* Las teclas solo se capturan con el juego enfocado: así no bloquean el chat. */
  canvas.onkeydown = e => { if (!/^(Arrow|Enter| |[1-9])/.test(e.key)) return; e.preventDefault(); if (e.repeat) return; if (state !== "play") { if (e.key === " " || e.key === "Enter") play(); return; } game.key?.(s, e.key); };
  canvas.onkeyup = e => game.keyup?.(s, e.key);
  canvas.onblur = pause;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) pause(); }); io.observe(canvas);
  const hidden = () => { if (document.hidden) pause(); };
  document.addEventListener("visibilitychange", hidden);
  function destroy() { stopLoop(); io.disconnect(); document.removeEventListener("visibilitychange", hidden); state = "ready"; }
  reset(); draw();
  return destroy;
}
window.FNAFHSArcade = { games: G, start };
})();
