(() => {
"use strict";
/* ======================================================================
   JUEGOS DE ROL POR DEPARTAMENTO · FNAFHS School News
   Cada departamento tiene su ficha de rol (rol, XP y rango) y su propio
   minijuego. El progreso se conserva localmente y se sincroniza con Supabase al iniciar sesión.
   Se monta desde la pestaña «🎮 Juegos de rol» de departments.js.
   ====================================================================== */
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const KEY = s => "fnafhs_rol_" + s;
const load = s => { try { return JSON.parse(localStorage.getItem(KEY(s))) || {}; } catch { return {}; } };
const save = (s, v) => { try { localStorage.setItem(KEY(s), JSON.stringify(v)); } catch {} };
const XP_STEPS = [0, 30, 80, 150, 250];
const bar = (label, v, cls = "") => `<div class="rol-meter ${cls}"><span>${esc(label)}</span><i><b style="width:${Math.max(0, Math.min(100, v))}%"></b></i><em>${Math.round(v)}</em></div>`;
const btn = (a, label, extra = "") => `<button type="button" class="rol-btn" data-a="${a}" ${extra}>${label}</button>`;

const GAMES = {};

/* ---------- 1 · CONSEJO: Sesión del Consejo ---------- */
GAMES["consejo-estudiantil"] = {
  title: "Sesión del Consejo", icon: "🏛️", ranks: ["Oyente", "Delegado/a", "Consejero/a", "Vicepresidente/a", "Presidente/a"],
  intro: "Cada decisión tiene precio. Mantén contento al alumnado, cuida el presupuesto y protege el prestigio del Consejo durante 8 propuestas.",
  roles: [{ id: "pres", name: "Presidencia", icon: "👑", k: 2, perk: "+2 de Prestigio en cada decisión que lo suba" }, { id: "tes", name: "Tesorería", icon: "💰", k: 1, perk: "+2 de Presupuesto en cada decisión que lo suba" }, { id: "sec", name: "Secretaría", icon: "📝", k: 0, perk: "+2 de Alumnado en cada decisión que lo suba" }],
  cards: [
    ["Piden 10 minutos más de recreo", ["Aprobarlo", [8, -3, 0]], ["Rechazarlo", [-6, 0, 3]]],
    ["Una banda quiere el auditorio los viernes", ["Ceder el auditorio", [7, -4, 2]], ["Proponer horarios compartidos", [3, 0, 4]]],
    ["Feria de comida para recaudar fondos", ["Organizarla", [4, 10, -2]], ["Posponerla", [-3, -2, 2]]],
    ["Alguien propone cambiar el uniforme", ["Hacer una encuesta", [5, -3, 4]], ["Ignorarlo", [-7, 0, -3]]],
    ["El periódico escolar publica un rumor sobre el Consejo", ["Responder con un comunicado", [2, 0, 6]], ["Dejarlo pasar", [-3, 0, -4]]],
    ["Falta presupuesto para el baile", ["Recortar la decoración", [-4, 6, 0]], ["Pedir donaciones", [3, 4, -2]]],
    ["Piden un huerto escolar", ["Aprobar un piloto", [6, -5, 5]], ["Rechazar por costo", [-4, 3, -2]]],
    ["Dos clubes pelean por un salón", ["Mediar con horarios", [3, 0, 7]], ["Decidir sin consultar", [-5, 0, -5]]]
  ],
  init: () => ({ s: [50, 50, 50], i: 0, deck: shuffle(GAMES["consejo-estudiantil"].cards), last: "" }),
  view(c) {
    const g = c.g, L = ["Alumnado", "Presupuesto", "Prestigio"];
    if (g.done) { const ok = g.s.filter(v => v >= 55).length; return `<div class="rol-card"><h4>Fin del mandato</h4><p>${ok === 3 ? "Mandato histórico: todos te recordarán." : ok >= 1 ? "Mandato digno, con luces y sombras." : "Mandato difícil… el próximo año será mejor."}</p></div>${g.s.map((v, i) => bar(L[i], v)).join("")}`; }
    const q = g.deck[g.i];
    return g.s.map((v, i) => bar(L[i], v)).join("") + `<div class="rol-card"><small>Propuesta ${g.i + 1} de 8</small><h4>${esc(q[0])}</h4>${g.last ? `<p class="rol-note">${esc(g.last)}</p>` : ""}<div class="rol-choices">${btn("c0", esc(q[1][0]))}${btn("c1", esc(q[2][0]))}</div></div>`;
  },
  on(c, a) {
    const g = c.g, o = g.deck[g.i][a === "c0" ? 1 : 2], k = c.role.k;
    o[1].forEach((d, i) => { g.s[i] = Math.max(0, Math.min(100, g.s[i] + d + (i === k && d > 0 ? 2 : 0))); });
    g.i++; g.last = "";
    if (g.i >= 8) { g.done = true; c.xp(5 + g.s.filter(v => v >= 55).length * 6); }
  }
};

/* ---------- 2 · COMPUTACIÓN: Caza de bugs ---------- */
GAMES["equipo-computacion"] = {
  title: "Caza de bugs", icon: "💻", ranks: ["Novato/a", "Aprendiz de código", "Dev junior", "Dev senior", "Arquitecto/a"],
  intro: "Llegan tickets de soporte con código roto. Toca la línea que tiene el error. Tres fallos y se cierra el turno.",
  roles: [{ id: "dev", name: "Programador/a", icon: "⌨️", k: "vida", perk: "Empiezas con 1 vida extra" }, { id: "qa", name: "QA (pruebas)", icon: "🧪", k: "pista", perk: "2 pistas por turno" }, { id: "dis", name: "Diseñador/a", icon: "🎨", k: "pista", perk: "2 pistas por turno" }],
  bugs: [
    [["let total = 0;", "for (let i = 0; i <= items.length; i++) {", "  total += items[i];", "}"], 1, "«<=» recorre una posición de más. Debe ser «<»."],
    [["function esPar(n) {", "  return n % 2 = 0;", "}"], 1, "«=» asigna; para comparar se usa «===»."],
    [["while (vidas > 0) {", "  jugar();", "}"], 1, "Nunca se resta una vida: bucle infinito."],
    [["<button onclick=\"saludar()\">", "  Saludar", "</buton>"], 2, "La etiqueta de cierre está mal escrita: «</button>»."],
    [["const lista = [1, 2, 3];", "lista.push(4);", "console.log(lista.lenght);"], 2, "Se escribe «length», no «lenght»."],
    [[".boton {", "  colour: red;", "  padding: 8px;", "}"], 1, "En CSS la propiedad es «color»."]
  ],
  init: c => ({ order: shuffle(GAMES["equipo-computacion"].bugs), i: 0, lives: c.role.k === "vida" ? 4 : 3, hints: c.role.k === "pista" ? 2 : 0, ok: 0, fb: "", hint: -1 }),
  view(c) {
    const g = c.g;
    if (g.done) return `<div class="rol-card"><h4>Turno cerrado</h4><p>Tickets resueltos: <b>${g.ok}</b> de ${g.order.length}.</p></div>`;
    const b = g.order[g.i];
    return `<div class="rol-meters">❤️ ${g.lives} vidas · ✅ ${g.ok} resueltos · Ticket ${g.i + 1}/${g.order.length}</div>
    <div class="rol-term">${b[0].map((l, n) => `<button type="button" class="rol-line${g.hint === n ? " is-cleared" : ""}" data-a="line" data-n="${n}"><span>${n + 1}</span><code>${esc(l)}</code></button>`).join("")}</div>
    ${g.fb ? `<p class="rol-note">${esc(g.fb)}</p>` : ""}${g.hints ? btn("hint", `💡 Pista (${g.hints})`) : ""}`;
  },
  on(c, a, d) {
    const g = c.g, b = g.order[g.i];
    if (a === "hint") { const wrong = b[0].map((_, n) => n).filter(n => n !== b[1]); g.hint = pick(wrong); g.hints--; g.fb = `Pista: la línea ${g.hint + 1} está bien.`; return; }
    if (+d.n === b[1]) { g.ok++; g.i++; g.fb = "¡Bug aplastado! " + b[2]; g.hint = -1; }
    else { g.lives--; g.fb = "Esa línea está bien. Revisa de nuevo."; }
    if (g.lives <= 0 || g.i >= g.order.length) { g.done = true; c.xp(g.ok * 5); }
  }
};

/* ---------- 3 · ARTE: Encargos artísticos ---------- */
GAMES["equipo-arte"] = {
  title: "Encargos del taller", icon: "🎨", ranks: ["Aficionado/a", "Aprendiz", "Artista", "Maestro/a", "Genio del taller"],
  intro: "Cada cliente pide un ambiente. Elige la paleta y la técnica que mejor encajen con el encargo.",
  roles: [{ id: "pin", name: "Pintor/a al óleo", icon: "🖌️", k: "óleo", perk: "+1 punto si usas óleo" }, { id: "ilu", name: "Ilustrador/a digital", icon: "🖥️", k: "digital", perk: "+1 punto si usas técnica digital" }, { id: "acu", name: "Acuarelista", icon: "💧", k: "acuarela", perk: "+1 punto si usas acuarela" }],
  pal: [["Atardecer", "cálido", ["#ff7a45", "#ffb347", "#c2185b"]], ["Glaciar", "frío", ["#a8e6ff", "#4aa3df", "#1d3f72"]], ["Neón", "vibrante", ["#ff2bd6", "#00e5ff", "#fff200"]], ["Bosque", "sereno", ["#7fb77e", "#d8e2b8", "#4b6f52"]]],
  tec: ["óleo", "digital", "collage", "acuarela"],
  jobs: [["Cartel del baile de invierno", "frío", "digital"], ["Mural de la biblioteca", "sereno", "óleo"], ["Portada del festival de música", "vibrante", "collage"], ["Tarjeta de cumpleaños de la directora", "cálido", "acuarela"], ["Afiche de la feria de ciencias", "vibrante", "digital"]],
  init: () => ({ i: 0, pal: null, tec: null, pts: 0, fb: "" }),
  view(c) {
    const g = c.g, G = GAMES["equipo-arte"];
    if (g.done) return `<div class="rol-card"><h4>Exposición cerrada</h4><p>Puntuación total: <b>${g.pts}</b> de ${G.jobs.length * 5}.</p></div>`;
    const j = G.jobs[g.i];
    return `<div class="rol-card"><small>Encargo ${g.i + 1} de ${G.jobs.length}</small><h4>${esc(j[0])}</h4><p>El cliente quiere un ambiente <b>${esc(j[1])}</b>.</p>${g.fb ? `<p class="rol-note">${esc(g.fb)}</p>` : ""}</div>
    <p class="rol-label">Paleta</p><div class="rol-grid">${G.pal.map((p, n) => `<button type="button" class="rol-pal${g.pal === n ? " on" : ""}" data-a="pal" data-n="${n}"><span>${p[2].map(x => `<i style="background:${x}"></i>`).join("")}</span>${esc(p[0])}</button>`).join("")}</div>
    <p class="rol-label">Técnica</p><div class="rol-choices">${G.tec.map(t => `<button type="button" class="rol-btn${g.tec === t ? " on" : ""}" data-a="tec" data-n="${t}">${esc(t)}</button>`).join("")}</div>
    ${g.pal !== null && g.tec ? btn("go", "Entregar encargo ✔") : ""}`;
  },
  on(c, a, d) {
    const g = c.g, G = GAMES["equipo-arte"];
    if (a === "pal") { g.pal = +d.n; return; }
    if (a === "tec") { g.tec = d.n; return; }
    const j = G.jobs[g.i], pts = (G.pal[g.pal][1] === j[1] ? 2 : 0) + (g.tec === j[2] ? 2 : 0) + (g.tec === c.role.k ? 1 : 0);
    g.pts += pts; g.i++; g.pal = null; g.tec = null;
    g.fb = pts >= 4 ? "¡El cliente quedó encantado!" : pts >= 2 ? "Buen trabajo, aunque algo no encajó del todo." : "El cliente pide rehacerlo la próxima vez.";
    if (g.i >= G.jobs.length) { g.done = true; c.xp(g.pts); }
  }
};

/* ---------- 4 · CIENCIAS: Laboratorio ---------- */
GAMES["club-ciencias"] = {
  title: "Laboratorio de cocina", icon: "🔬", ranks: ["Curioso/a", "Ayudante", "Investigador/a", "Científico/a", "Premio de la feria"],
  intro: "Mezcla dos sustancias seguras de cocina. Primero haz tu hipótesis, luego observa. ¡Completa el cuaderno de 10 descubrimientos!",
  roles: [{ id: "qui", name: "Química", icon: "⚗️", k: 2, perk: "+2 XP por hipótesis acertada" }, { id: "bio", name: "Biología", icon: "🧬", k: 1, perk: "+1 XP por hipótesis acertada" }, { id: "fis", name: "Física", icon: "🧲", k: 3, perk: "+3 XP por hipótesis acertada" }],
  sub: ["Vinagre", "Bicarbonato", "Jugo de repollo", "Sal", "Aceite"],
  res: {
    "0-1": ["burbujea", "¡Espuma! Se libera dióxido de carbono (CO₂)."], "0-2": ["color", "El jugo de repollo se vuelve rosa: el vinagre es un ácido."],
    "1-2": ["color", "El jugo se vuelve azul verdoso: el bicarbonato es una base."], "0-4": ["separa", "No se mezclan: el aceite es menos denso y flota."],
    "0-3": ["nada", "La sal se disuelve sin cambios visibles."], "1-3": ["nada", "Se disuelve; no hay reacción."], "2-3": ["nada", "El color no cambia: la sal es neutra."],
    "1-4": ["separa", "El bicarbonato cae al fondo del aceite."], "2-4": ["separa", "Gotas de aceite flotan sobre el jugo."], "3-4": ["separa", "Los granos de sal atraviesan el aceite y se hunden."]
  },
  init: c => ({ sel: [], pred: "", found: c.st.found || [], fb: "" }),
  view(c) {
    const g = c.g, G = GAMES["club-ciencias"];
    return `<div class="rol-meters">📓 Cuaderno: ${g.found.length}/10 descubrimientos</div>
    <p class="rol-label">1 · Elige dos sustancias</p><div class="rol-choices">${G.sub.map((s, n) => `<button type="button" class="rol-btn${g.sel.includes(n) ? " on" : ""}" data-a="sub" data-n="${n}">${esc(s)}</button>`).join("")}</div>
    <p class="rol-label">2 · Tu hipótesis</p><div class="rol-choices">${[["burbujea", "Burbujea"], ["color", "Cambia de color"], ["separa", "Se separan"], ["nada", "Nada visible"]].map(p => `<button type="button" class="rol-btn${g.pred === p[0] ? " on" : ""}" data-a="pred" data-n="${p[0]}">${p[1]}</button>`).join("")}</div>
    ${g.sel.length === 2 && g.pred ? btn("mix", "🧪 Mezclar") : ""}${g.fb ? `<p class="rol-note">${esc(g.fb)}</p>` : ""}
    ${g.found.length ? `<ul class="rol-log">${g.found.map(k => { const [a, b] = k.split("-"); return `<li><b>${esc(G.sub[a])} + ${esc(G.sub[b])}:</b> ${esc(G.res[k][1])}</li>`; }).join("")}</ul>` : ""}`;
  },
  on(c, a, d) {
    const g = c.g, G = GAMES["club-ciencias"];
    if (a === "sub") { const n = +d.n; g.sel = g.sel.includes(n) ? g.sel.filter(x => x !== n) : [...g.sel, n].slice(-2); return; }
    if (a === "pred") { g.pred = d.n; return; }
    const k = [...g.sel].sort().join("-"), r = G.res[k];
    if (g.found.includes(k)) { g.fb = "Ya tenías este resultado en tu cuaderno."; g.sel = []; g.pred = ""; return; }
    const hit = r[0] === g.pred;
    g.found.push(k); c.st.found = g.found;
    g.sel = []; g.pred = "";
    g.fb = (hit ? "¡Hipótesis acertada! " : "Tu hipótesis falló, ¡así se aprende! ") + r[1];
    c.xp(3 + (hit ? c.role.k : 0));
    if (g.found.length === 10) g.fb += " 🏆 ¡Cuaderno completo!";
  }
};

/* ---------- 5 · DEPORTES: Torneo ---------- */
GAMES["equipo-deportes"] = {
  title: "Partido del torneo", icon: "🏅", ranks: ["Suplente", "Titular", "Estrella", "Capitán/a", "Leyenda del colegio"],
  intro: "Cinco jugadas contra el equipo rival. Ataque rompe Defensa, Defensa frena Contraataque y Contraataque sorprende al Ataque.",
  roles: [{ id: "cap", name: "Capitán/a", icon: "🧢", k: "cap", perk: "Ves la táctica favorita del rival" }, { id: "del", name: "Delantero/a", icon: "⚡", k: "del", perk: "Tus goles de Ataque valen doble" }, { id: "por", name: "Portero/a", icon: "🧤", k: "por", perk: "Atajas el primer gol del rival" }],
  T: ["Ataque", "Defensa", "Contraataque"],
  init: () => ({ i: 0, me: 0, rv: 0, fav: Math.floor(Math.random() * 3), saved: false, fb: "" }),
  view(c) {
    const g = c.g, G = GAMES["equipo-deportes"];
    const board = `<div class="rol-score"><span>Tu equipo<b>${g.me}</b></span><em>VS</em><span>Rival<b>${g.rv}</b></span></div>`;
    if (g.done) return board + `<div class="rol-card"><h4>${g.me > g.rv ? "¡Victoria!" : g.me === g.rv ? "Empate" : "Derrota"}</h4><p>${g.me > g.rv ? "El colegio entero celebra." : g.me === g.rv ? "Todo se decide en la revancha." : "A entrenar más fuerte."}</p></div>`;
    return board + `<p class="rol-meters">Jugada ${g.i + 1} de 5${c.role.k === "cap" ? ` · El rival suele elegir <b>${G.T[g.fav]}</b>` : ""}</p>
    <div class="rol-choices">${G.T.map((t, n) => btn("t", t, `data-n="${n}"`)).join("")}</div>${g.fb ? `<p class="rol-note">${esc(g.fb)}</p>` : ""}`;
  },
  on(c, a, d) {
    const g = c.g, G = GAMES["equipo-deportes"], me = +d.n, rv = Math.random() < 0.45 ? g.fav : Math.floor(Math.random() * 3);
    /* Ataque(0)>Defensa(1)>Contraataque(2)>Ataque(0) */
    const beats = (x, y) => (x === 0 && y === 1) || (x === 1 && y === 2) || (x === 2 && y === 0);
    if (me === rv) g.fb = `Ambos eligieron ${G.T[me]}: jugada trabada.`;
    else if (beats(me, rv)) { const gl = me === 0 && c.role.k === "del" ? 2 : 1; g.me += gl; g.fb = `¡Tu ${G.T[me]} supera su ${G.T[rv]}! ${gl > 1 ? "¡Doble gol!" : "¡Gol!"}`; }
    else if (c.role.k === "por" && !g.saved) { g.saved = true; g.fb = "¡Atajadón! Tu portero evita el gol."; }
    else { g.rv++; g.fb = `Su ${G.T[rv]} supera tu ${G.T[me]}. Gol del rival.`; }
    g.i++;
    if (g.i >= 5) { g.done = true; c.xp((g.me > g.rv ? 15 : g.me === g.rv ? 8 : 4) + g.me); }
  }
};

/* ---------- 6 · LITERATURA: Tejedor de historias ---------- */
GAMES["club-literatura"] = {
  title: "Tejedor de historias", icon: "📚", ranks: ["Lector/a", "Aprendiz de pluma", "Escritor/a", "Narrador/a", "Autor/a del año"],
  intro: "Se sortean un personaje, un lugar y un conflicto. Escribe un capítulo con ellos. Con 5 capítulos tendrás un relato completo.",
  roles: [{ id: "poe", name: "Poeta", icon: "🪶", k: "luna", perk: "Palabra del día: «luna» (+3 XP si la usas)" }, { id: "nov", name: "Novelista", icon: "📖", k: "umbral", perk: "Palabra del día: «umbral» (+3 XP si la usas)" }, { id: "cro", name: "Cronista", icon: "🗞️", k: "testigo", perk: "Palabra del día: «testigo» (+3 XP si la usas)" }],
  P: ["una bibliotecaria que nunca duerme", "un gato que habla", "la delegada del curso", "un fantasma estudioso", "un viajero con mapa incompleto"],
  L: ["el sótano de la biblioteca", "el escenario vacío", "la azotea del colegio", "un tren que nunca para", "el laboratorio a medianoche"],
  C: ["una carta sin remitente", "un secreto a punto de revelarse", "una promesa imposible", "un reloj que se detuvo", "una puerta que no estaba ayer"],
  deal: () => { const G = GAMES["club-literatura"]; return [pick(G.P), pick(G.L), pick(G.C)]; },
  init: () => ({ ch: [], cards: GAMES["club-literatura"].deal(), fb: "" }),
  view(c) {
    const g = c.g, G = GAMES["club-literatura"];
    if (g.done) return `<div class="rol-card"><h4>Relato completo</h4><p class="rol-story">${g.ch.map(esc).join("\n\n")}</p><div class="rol-choices">${btn("copy", "📋 Copiar relato")}</div></div>`;
    return `<div class="rol-meters">Capítulo ${g.ch.length + 1} de 5 · Palabra del día: <b>${esc(c.role.k)}</b></div>
    <div class="rol-cards3"><div><small>Personaje</small>${esc(g.cards[0])}</div><div><small>Lugar</small>${esc(g.cards[1])}</div><div><small>Conflicto</small>${esc(g.cards[2])}</div></div>
    <textarea class="rol-text" rows="4" maxlength="600" placeholder="Escribe tu capítulo…" data-write>${esc(g.draft || "")}</textarea>
    <div class="rol-choices">${btn("add", "Añadir capítulo ✎")}${btn("redeal", "🎲 Sortear de nuevo")}</div>${g.fb ? `<p class="rol-note">${esc(g.fb)}</p>` : ""}`;
  },
  on(c, a, d, box) {
    const g = c.g, G = GAMES["club-literatura"], ta = box.querySelector("[data-write]");
    if (a === "copy") { navigator.clipboard?.writeText(g.ch.join("\n\n")); g.fb = "Copiado."; return; }
    if (ta) g.draft = ta.value;
    if (a === "redeal") { g.cards = G.deal(); return; }
    const t = (g.draft || "").trim();
    if (t.length < 20) { g.fb = "Escribe al menos 20 caracteres para añadir el capítulo."; return; }
    g.ch.push(t); g.draft = ""; g.fb = ""; g.cards = G.deal();
    c.xp(3 + (t.length >= 120 ? 3 : 0) + (t.toLowerCase().includes(c.role.k) ? 3 : 0));
    if (g.ch.length >= 5) g.done = true;
  }
};

/* ---------- 7 · TEATRO: Función en escena ---------- */
GAMES["teatro-expresion"] = {
  title: "Función en escena", icon: "🎭", ranks: ["Espectador/a", "Extra", "Actor/Actriz", "Protagonista", "Estrella del teatro"],
  intro: "Elige una obra y recita cada frase con la emoción que pide el momento. ¡Mantén al público aplaudiendo!",
  roles: [{ id: "dra", name: "Actor dramático", icon: "😢", k: "triste", perk: "+6 de aplausos si eliges emociones tristes" }, { id: "com", name: "Actor cómico", icon: "😄", k: "alegre", perk: "+6 de aplausos si eliges emociones alegres" }, { id: "vil", name: "Villano/a", icon: "😈", k: "ira", perk: "+6 de aplausos si eliges emociones de ira" }],
  plays: {
    "El último telón": [["«Nadie vendrá a verme actuar esta noche.»", "triste"], ["«¡Cómo te atreves a cerrar mi teatro!»", "ira"], ["«Ha llegado una carta… ¡me han invitado a Broadway!»", "alegre"], ["«Gracias por creer en mí, siempre.»", "triste"]],
    "La cena imposible": [["«¡Sorpresa! ¡Hoy cocino yo!»", "alegre"], ["«¿Quién se comió mi postre? Hablen ahora.»", "ira"], ["«Prometo que no volverá a pasar…»", "triste"], ["«¡Brindemos por esta familia disparatada!»", "alegre"]]
  },
  E: [["triste", "Con voz quebrada"], ["ira", "Con furia contenida"], ["alegre", "Con una sonrisa enorme"]],
  init: () => ({ play: null, i: 0, ap: 40, fb: "" }),
  view(c) {
    const g = c.g, G = GAMES["teatro-expresion"];
    if (!g.play) return `<p class="rol-label">Elige la obra</p><div class="rol-choices">${Object.keys(G.plays).map(p => btn("play", esc(p), `data-n="${esc(p)}"`)).join("")}</div>`;
    const bt = G.plays[g.play];
    if (g.done) return bar("Aplausos del público", g.ap) + `<div class="rol-card"><h4>${g.ap >= 85 ? "¡Ovación de pie!" : g.ap >= 60 ? "Gran función" : "El público quedó tibio"}</h4><p>Obra: ${esc(g.play)}</p></div>`;
    return bar("Aplausos del público", g.ap) + `<div class="rol-card"><small>${esc(g.play)} · escena ${g.i + 1} de ${bt.length}</small><h4>${esc(bt[g.i][0])}</h4>${g.fb ? `<p class="rol-note">${esc(g.fb)}</p>` : ""}<div class="rol-choices">${G.E.map(e => btn("emo", e[1], `data-n="${e[0]}"`)).join("")}</div></div>`;
  },
  on(c, a, d) {
    const g = c.g, G = GAMES["teatro-expresion"];
    if (a === "play") { g.play = d.n; return; }
    const b = G.plays[g.play][g.i], good = d.n === b[1];
    g.ap = Math.min(100, g.ap + (good ? 20 : 4) + (d.n === c.role.k ? 6 : 0));
    g.fb = good ? "El público contiene el aliento…" : "Se oye alguna tos entre las butacas.";
    g.i++;
    if (g.i >= G.plays[g.play].length) { g.done = true; c.xp(Math.round(g.ap / 5)); }
  }
};

/* ---------- Arcade (los juegos viven en department-arcade.js) ---------- */
function stopArcade(box) { box._arcade?.destroy(); box._arcade = null; }
function mountArcade(slug, box) {
  const canvas = box.querySelector(".rol-arcade-canvas");
  if (!canvas || !window.FNAFHSArcade) return;
  stopArcade(box);
  box._arcade = { canvas, destroy: window.FNAFHSArcade.start(slug, canvas, score => saveArcadeResult(slug, score, box)) };
}
function saveArcadeResult(slug, score, box) {
  const m = box._m;
  if (!m) return;

  score = Math.max(0, Math.floor(Number(score) || 0));
  const xpEarned = Math.max(1, Math.min(50, Math.floor(score / 10)));
  m.st.xp = (Number(m.st.xp) || 0) + xpEarned;
  save(slug, m.st);
  awardRemoteXp(slug, xpEarned, m.st).catch(error => console.warn("XP arcade pendiente de sincronizar:", error));

  const key = 'fnafhs_arcade2_best_' + slug;
  let best = 0;
  try {
    best = Number(localStorage.getItem(key) || 0);
    if (score > best) localStorage.setItem(key, String(score));
  } catch (error) {
    console.warn('No se pudo guardar el récord local:', error);
  }
  if(gameClient&&gameUserId) gameClient.rpc("save_department_game_best_score",{p_game_slug:slug,p_score:score}).then(({error})=>{if(error)console.warn("No se pudo sincronizar el récord:",error);});

  m.lastArcadeScore = score;
  m.lastArcadeXP = xpEarned;

  const result = box.querySelector('[data-arcade-result]');
  if (result) {
    result.hidden = false;
    result.textContent = `¡Partida terminada! ${score} puntos · +${xpEarned} XP`;
  }

  submitScore(slug, score, score >= 100)
    .then(() => {
      scoreCache.delete(slug);
      renderScoreboards(slug, box);
    })
    .catch(error => console.warn('No se pudo guardar la puntuación oficial; el XP local sí quedó guardado:', error));
}

/* ---------- Misiones de rol por cada área de club/departamento ---------- */
const ROLEPLAY_AREAS = {
 "consejo-estudiantil": [
  ["Representar al alumnado","Dos cursos presentan propuestas opuestas para el recreo. ¿Cómo las llevas al Consejo?",["Organizo una votación abierta",10,"La decisión representa a más estudiantes."],["Escucho a ambos cursos y negocio",8,"Buen acuerdo: ambas partes participan."],["Decido sin consultar",2,"Faltó escuchar a quienes representas."]],
  ["Presentar propuestas de mejora","La biblioteca necesita renovarse, pero el presupuesto es limitado.",["Presento un plan por etapas",10,"Una propuesta realista y bien organizada."],["Pido donaciones y voluntariado",8,"Buena iniciativa comunitaria."],["Solicito todo el presupuesto",3,"La propuesta necesita prioridades."]],
  ["Organizar eventos y convivencia","Un evento escolar coincide con una actividad de otro club.",["Coordino un calendario compartido",10,"Excelente colaboración entre equipos."],["Cambio el horario y aviso",8,"Solución práctica."],["Mantengo el evento sin avisar",1,"La coordinación evita conflictos."]]
 ],
 "equipo-computacion": [
  ["Programación y desarrollo web","El portal escolar recibe muchas visitas y empieza a ir lento.",["Optimizo consultas y cargo por partes",10,"Priorizaste rendimiento y escalabilidad."],["Reduzco imágenes y recursos",8,"Buena mejora inicial."],["Añado más animaciones",1,"Primero hay que resolver el rendimiento."]],
  ["Diseño digital y pruebas (QA)","Un botón importante falla en móviles antes del lanzamiento.",["Reproduzco el error y documento pasos",10,"Pruebas reproducibles: gran trabajo."],["Pruebo en varios dispositivos",8,"Buena cobertura de pruebas."],["Publico esperando que se arregle",0,"Nunca publiques sin verificar el fallo."]],
  ["Soporte y proyectos tecnológicos","Un estudiante no puede acceder a su cuenta.",["Verifico el error sin pedir su contraseña",10,"Soporte seguro y respetuoso."],["Le guío por recuperación de cuenta",9,"Buena atención."],["Le pido que comparta su contraseña",0,"Nunca se deben pedir contraseñas."]]
 ],
 "equipo-arte": [
  ["Ilustración, pintura y diseño gráfico","Te encargan una ilustración para una campaña escolar.",["Creo bocetos y pido opinión",10,"Proceso creativo colaborativo."],["Preparo una paleta coherente",8,"Buena dirección visual."],["Copio una obra ajena",0,"La creación debe respetar la autoría."]],
  ["Murales, carteles y exposiciones","Un mural necesita representar a varios clubes.",["Diseño una composición inclusiva",10,"Una obra que integra a la comunidad."],["Propongo secciones por club",8,"Buena organización visual."],["Solo incluyo mi grupo",2,"La exposición debe representar a todos."]],
  ["Revisión editorial del periódico escolar","Una ilustración enviada contiene información personal.",["Solicito una versión sin datos privados",10,"Protegiste la privacidad."],["Consulto al autor antes de publicar",8,"Buena revisión editorial."],["La publico tal cual",0,"La privacidad debe protegerse."]]
 ],
 "club-ciencias": [
  ["Experimentos y demostraciones","Un experimento no produce el resultado esperado.",["Registro datos y repito con control",10,"Así trabaja la ciencia."],["Reviso el procedimiento",8,"Buena comprobación."],["Cambio los resultados para que encajen",0,"Los datos nunca se falsifican."]],
  ["Investigación y divulgación","Debes explicar un tema complejo a estudiantes nuevos.",["Uso fuentes fiables y ejemplos claros",10,"Divulgación accesible y rigurosa."],["Preparo un glosario",8,"Buena ayuda para comprender."],["Copio un texto sin citar",0,"Siempre reconoce las fuentes."]],
  ["Ferias científicas","Tu equipo tiene poco tiempo para preparar un stand.",["Reparto tareas y pruebo el montaje",10,"Planificación y trabajo en equipo."],["Simplifico la demostración",8,"Una presentación clara funciona."],["Improviso sin comprobar seguridad",0,"La seguridad es prioritaria."]]
 ],
 "equipo-deportes": [
  ["Entrenamientos y torneos","Un compañero se lesiona durante el entrenamiento.",["Detengo la actividad y aviso al responsable",10,"La salud va primero."],["Adapto el entrenamiento",8,"Buena prevención."],["Le pido que siga jugando",0,"Nunca se debe ignorar una lesión."]],
  ["Trabajo en equipo","Dos jugadores discuten por una decisión del partido.",["Escucho a ambos y busco acuerdo",10,"El respeto fortalece al equipo."],["Propongo hablar después del partido",8,"Buena gestión del conflicto."],["Me burlo de uno",0,"El compañerismo es esencial."]],
  ["Encuentros deportivos","El rival no tiene suficientes participantes.",["Acordamos un formato justo",10,"Competición con deportividad."],["Ajustamos equipos por sorteo",8,"Una solución equilibrada."],["Aprovecho para ganar sin competir",1,"El juego limpio importa."]]
 ],
 "club-literatura": [
  ["Círculos de lectura","El grupo no coincide en la interpretación de un libro.",["Abrimos un debate con evidencias del texto",10,"Lectura crítica y diálogo."],["Cada persona comparte su escena favorita",8,"Buena conversación."],["Digo que solo mi interpretación vale",1,"La literatura admite perspectivas."]],
  ["Escritura creativa","Tu relato tiene un bloqueo en el segundo capítulo.",["Cambio el punto de vista del narrador",10,"Un recurso creativo eficaz."],["Hago un esquema de escenas",8,"Buena planificación."],["Abandono el relato",2,"Un borrador puede evolucionar."]],
  ["Debates y recomendaciones","Un lector pide una recomendación según sus gustos.",["Pregunto qué temas disfruta",10,"Recomendación personalizada."],["Le doy varias opciones",8,"Variedad útil."],["Le impongo mi libro favorito",2,"Primero escucha al lector."]]
 ],
 "teatro-expresion": [
  ["Montaje de obras","Falta un elemento importante de la escenografía.",["Creo una alternativa con materiales disponibles",10,"Creatividad y resolución de problemas."],["Adapto la escena",8,"Buena flexibilidad."],["Cancelo sin avisar",1,"El equipo necesita coordinación."]],
  ["Audiciones y ensayos","Un actor nuevo está nervioso antes de su audición.",["Le doy tiempo y un ambiente amable",10,"Un espacio seguro mejora la actuación."],["Le explico cómo será la prueba",8,"Buena orientación."],["Me burlo de sus nervios",0,"El respeto es fundamental."]],
  ["Presentaciones y galas","El sonido falla justo antes de comenzar.",["Pauso y coordino una prueba técnica",10,"La calma evita más errores."],["Uso una versión acústica",8,"Buena adaptación."],["Ignoro el problema",2,"La preparación técnica importa."]]
 ]
};
function roleplayMarkup(slug, m) {
 const areas=ROLEPLAY_AREAS[slug]||[];
 if(m.rpSelected===null||m.rpSelected===undefined) return `<section class="rol-card"><h4>🎭 Misiones de rol por área</h4><p>Elige una actividad basada en el trabajo real de este equipo.</p><div class="rol-roles">${areas.map((x,i)=>`<button class="rol-role" type="button" data-a="rp-open" data-n="${i}"><b>${esc(x[0])}</b><small>${esc(x[1])}</small></button>`).join('')}</div><div class="rol-choices">${btn('rp-close','Volver a los juegos')}</div></section>`;
 const a=areas[m.rpSelected];
 if(m.rpDone) return `<section class="rol-card"><h4>${m.rpPoints>=8?'¡Excelente trabajo!':'Misión completada'}</h4><p>${esc(m.rpFeedback||'Misión registrada.')}</p><p>Puntuación: <b>${m.rpPoints}/10</b></p>${Number.isInteger(m.rpAttemptsRemaining)?`<p>Intentos restantes: <b>${m.rpAttemptsRemaining}</b></p>`:''}<div class="rol-choices">${btn('rp-again','Elegir otra misión')}${btn('rp-close','Volver a los juegos')}</div></section>`;
 return `<section class="rol-card"><small>${esc(a[0])}</small><h4>${esc(a[1])}</h4><p>Esta misión tiene un máximo de dos intentos. El servidor registra cada respuesta.</p><div class="rol-choices">${a.slice(2).map((o,i)=>btn('rp-answer',esc(o[0]),`data-n="${i}"`)).join('')}</div><div class="rol-choices">${btn('rp-close','Cancelar')}</div></section>`;
}

/* ---------- Límite diario de la aventura (el arcade no tiene límite) ---------- */
const DAILY_LIMIT = 2;
const limaDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
async function claimDailyPlay(slug) {
  if (!gameClient || !gameUserId) throw new Error("Inicia sesión para jugar la aventura.");
  const { data, error } = await gameClient.rpc("claim_department_game_play", { p_game_slug: slug });
  if (!error) return data;
  if (error.code !== "PGRST202") throw error;
  // La migración SQL aún no está instalada: contador provisional en este navegador.
  const key = `fnafhs_daily_${gameUserId}_${slug}`, day = limaDay();
  let used = 0;
  try { const v = JSON.parse(localStorage.getItem(key)); if (v?.day === day) used = v.used; } catch {}
  if (used >= DAILY_LIMIT) return { allowed: false, remaining: 0 };
  localStorage.setItem(key, JSON.stringify({ day, used: used + 1 }));
  return { allowed: true, remaining: DAILY_LIMIT - used - 1 };
}

/* ---------- Juego del rol ---------- */
const roleScene = id => {
  return (window.FNAFHSRoleGames?.[id] || []).map(line => {
    const [q, ...o] = line.split("|");
    return { q, options: o.map((text, i) => ({ text, ok: i === 0 })).sort(() => Math.random() - .5) };
  });
};
function roleGameMarkup(m, role) {
  const g = m.rg, s = g.scenes[g.i];
  const back = `<button type="button" class="rol-btn" data-a="rg-close">← Menú del club</button>`;
  if (!s) return `<section class="rol-play"><h4>${role.icon} Turno terminado</h4><p>Acertaste ${g.ok} de ${g.scenes.length} y ganaste ${g.ok * 10} XP.</p><div class="rol-choices">${back}</div></section>`;
  return `<section class="rol-play"><h4>${role.icon} ${esc(role.name)} · situación ${g.i + 1} de ${g.scenes.length}</h4><p>${esc(s.q)}</p><div class="rol-choices">${s.options.map((o, i) => `<button type="button" class="rol-btn" data-a="rg-answer" data-n="${i}">${esc(o.text)}</button>`).join("")}</div><div class="rol-choices">${back}</div></section>`;
}
const roleChips = (G, current) => `<p class="rol-label">Roles del club (toca uno para cambiar)</p><div class="rol-roles">${G.roles.map(r => `<button type="button" class="rol-role" data-a="role" data-n="${r.id}"${r.id === current ? ' disabled aria-pressed="true" style="outline:3px solid #ffd23a"' : ""}><b>${r.icon} ${esc(r.name)}${r.id === current ? " ✓" : ""}</b><small>${esc(r.perk)}</small></button>`).join("")}</div>`;

/* ---------- motor común ---------- */
function paint(slug, box) {
  const G = GAMES[slug], m = box._m, st = m.st, xp = st.xp || 0;
  const lv = XP_STEPS.reduce((n, s, i) => xp >= s ? i : n, 0), next = XP_STEPS[lv + 1];
  const role = G.roles.find(r => r.id === st.role);
  let html = `<div class="rol-head"><span class="rol-icon">${G.icon}</span><div><h3>${esc(G.title)}</h3><p>${esc(G.intro)}</p></div></div>`;
  if (!role) {
    html += `<p class="rol-label">Elige tu rol en este departamento</p><div class="rol-roles">${G.roles.map(r => `<button type="button" class="rol-role" data-a="role" data-n="${r.id}"><b>${r.icon} ${esc(r.name)}</b><small>${esc(r.perk)}</small></button>`).join("")}</div>`;
  } else {
    html += `<div class="rol-sheet"><div><small>Ficha de rol</small><b>${esc(m.name)}</b><span>${role.icon} ${esc(role.name)} · ${esc(G.ranks[lv])}</span></div>${bar(next ? `XP → ${G.ranks[lv + 1]}` : "XP · rango máximo", next ? (xp - XP_STEPS[lv]) / (next - XP_STEPS[lv]) * 100 : 100)}<small>${xp} XP · ${esc(role.perk)}</small></div>`;
    if (!m.arcade && !m.rg && (!m.g || m.g.done)) html += roleChips(G, role.id);
    if (m.rg) {
      html += roleGameMarkup(m, role);
    } else if (m.roleplay) {
      html += roleplayMarkup(slug, m);
    } else if (m.arcade) {
      const a = window.FNAFHSArcade?.games[slug];
      html += `<section class="rol-arcade"><div class="rol-arcade-head"><div><h4>🎮 ${esc(a?.name || "Arcade")}</h4><p>${esc(a?.help || "No se pudo cargar el arcade. Recarga la página.")}</p></div><button type="button" class="rol-btn" data-a="arcade-exit">Volver</button></div><canvas class="rol-arcade-canvas" width="480" height="320" tabindex="0" aria-label="${esc(a?.name || "Arcade")}"></canvas><p class="rol-note" data-arcade-result aria-live="polite" hidden></p></section>`;
    } else {
      if (!m.g) html += `<p class="rol-note">⏳ Aventura y juego de tu rol: 2 turnos al día en total por club. El arcade no tiene límite.</p><div class="rol-choices">${btn("start", st.xp ? "▶ Jugar" : "▶ Empezar aventura")}${btn("arcade", "🎮 Abrir juego arcade")}${btn("rolegame", "🎭 Juego de mi rol")}</div>`;
      else { html += `<div class="rol-play">${G.view(ctx(slug, box, role))}</div>`; if (!m.g.done) html += `<div class="rol-choices">${btn("menu", "← Menú del club")}</div>`; if (m.g.done || (slug === "club-ciencias" || slug === "club-literatura")) html += `<div class="rol-choices">${btn("start", m.g.done ? "↻ Jugar de nuevo" : "↻ Reiniciar")}${btn("arcade", "🎮 Abrir juego arcade")}${btn("rolegame", "🎭 Juego de mi rol")}</div>`; }
    }
  }
  stopArcade(box);
  box.innerHTML = `<div class="rol-wrap">${html}</div>`;
  if (m.arcade) mountArcade(slug, box);
  renderScoreboards(slug, box);
}
const ctx = (slug, box, role) => ({ g: box._m.g, st: box._m.st, role, xp(n) { const st = box._m.st; const amount=Math.max(0,Math.min(50,Math.floor(Number(n)||0))); if(!amount)return; st.xp = (st.xp || 0) + amount; save(slug, st); box._m.g.gained = (box._m.g.gained || 0) + amount; awardRemoteXp(slug,amount,st).catch(error=>console.warn("XP pendiente de sincronizar:",error)); } });

function bind(slug, box) {
  box.addEventListener("input", e => { if (e.target.matches("[data-write]") && box._m.g) box._m.g.draft = e.target.value; });
  box.addEventListener("click", async e => {
    const b = e.target.closest("[data-a]"); if (!b || !box.contains(b)) return;
    const m = box._m, G = GAMES[slug], a = b.dataset.a;
    const role = G.roles.find(r => r.id === m.st.role);
    if (a === "role" || a === "rerole") {
      const nextRole = a === "role" ? b.dataset.n : null;
      b.disabled = true;
      try {
        await saveRemoteRole(slug, nextRole);
        m.st.role = nextRole;
        save(slug, m.st);
        m.g = null; m.paused = null; m.rg = null; m.arcade = false;
      } catch (error) {
        console.warn("No se pudo guardar el rol en Supabase:", error);
        alert(error?.message || "No se pudo guardar el rol. Comprueba tu sesión e inténtalo de nuevo.");
        b.disabled = false;
        return;
      }
    }
    else if (a === "start") {
      m.arcade = false; m.roleplay = false;
      const p = m.paused;
      if (!m.g && p && p.user === gameUserId && p.role === role.id) { m.g = p.g; m.paused = null; } // continuar no gasta intento
      else {
        if (m.busy) return;
        m.busy = true; b.disabled = true;
        try {
          const turn = await claimDailyPlay(slug);
          if (!turn?.allowed) { alert("Ya jugaste esta aventura 2 veces hoy. Vuelve mañana o prueba el arcade."); b.disabled = false; return; }
          m.paused = null; m.g = G.init(ctx(slug, box, role));
        } catch (error) {
          console.warn("No se pudo comprobar el límite diario:", error);
          alert(error?.message || "No se pudo comprobar tus intentos de hoy. Inténtalo de nuevo.");
          b.disabled = false; return;
        } finally { m.busy = false; }
      }
    }
    else if (a === "rolegame") {
      if (m.busy) return;
      m.busy = true; b.disabled = true;
      try {
        const turn = await claimDailyPlay(slug);
        if (!turn?.allowed) { alert("Ya usaste tus 2 turnos de hoy en este club. El arcade sigue disponible."); b.disabled = false; return; }
        m.arcade = false; m.roleplay = false; m.g = null; m.paused = null;
        m.rg = { scenes: roleScene(role.id), i: 0, ok: 0 };
      } catch (error) {
        alert(error?.message || "No se pudo iniciar el juego. Inténtalo de nuevo."); b.disabled = false; return;
      } finally { m.busy = false; }
    }
    else if (a === "rg-answer" && m.rg) {
      const g = m.rg;
      if (g.scenes[g.i]?.options[+b.dataset.n]?.ok) g.ok++;
      g.i++;
      if (g.i === g.scenes.length && g.ok) {
        m.st.xp = (m.st.xp || 0) + g.ok * 10; save(slug, m.st);
        awardRemoteXp(slug, g.ok * 10, m.st).catch(error => console.warn("XP de rol pendiente:", error));
      }
    }
    else if (a === "rg-close") { m.rg = null; }
    else if (a === "arcade") { m.roleplay = false; m.arcade = true; }
    else if (a === "roleplay") { m.arcade = false; m.roleplay = true; m.rpSelected = null; m.rpDone = false; }
    else if (a === "rp-open") { m.rpSelected = +b.dataset.n; m.rpDone = false; }
    else if (a === "rp-answer") {
      if (!gameClient || !gameUserId) {
        alert("Inicia sesión para registrar esta misión y recibir XP oficial.");
        return;
      }
      const missionIndex = Number(m.rpSelected);
      const optionIndex = Number(b.dataset.n);
      const opt = ROLEPLAY_AREAS[slug]?.[missionIndex]?.[2 + optionIndex];
      if (!opt || !Number.isInteger(missionIndex) || !Number.isInteger(optionIndex)) return;
      b.disabled = true;
      try {
        const { data, error } = await gameClient.rpc("record_department_roleplay_result", {
          p_game_slug: slug,
          p_mission_index: missionIndex,
          p_option_index: optionIndex
        });
        if (error) throw error;
        if (!data?.allowed) {
          m.rpPoints = 0;
          m.rpFeedback = "Ya utilizaste los dos intentos disponibles para esta misión.";
          m.rpAttemptsRemaining = 0;
          m.rpDone = true;
        } else {
          m.rpPoints = Number(data.score) || 0;
          m.rpFeedback = opt[2];
          m.rpAttemptsRemaining = Number(data.attempts_remaining);
          m.rpDone = true;
          // El total oficial lo devuelve PostgreSQL. No se suma XP desde el navegador.
          m.st.xp = Number(data.xp) || 0;
          save(slug, m.st);
        }
        scoreCache.delete(slug);
        await renderScoreboards(slug, box);
      } catch (error) {
        console.warn("No se pudo registrar la misión en Supabase:", error);
        alert(error?.message || "No se pudo registrar tu respuesta. No se modificó tu XP local.");
        b.disabled = false;
        return;
      }
    }
    else if (a === "rp-again") { m.rpSelected=null; m.rpDone=false; }
    else if (a === "rp-close") { m.roleplay=false; m.rpSelected=null; }
    else if (a === "menu") { if (m.g && !m.g.done) m.paused = { g: m.g, user: gameUserId, role: role.id }; m.g = null; }
    else if (a === "arcade-exit") { m.arcade = false; }
    else if (m.g && (!m.g.done || a === "copy")) {
      G.on(ctx(slug, box, role), a, b.dataset, box);
      if (m.g.done && !m.g.scoreSubmitted) {
        m.g.scoreSubmitted = true;
        const result = Number(m.g.gained || 0);
        const didWin = slug === "equipo-deportes" ? m.g.me > m.g.rv : true;
        submitScore(slug, result, didWin).then(() => { scoreCache.delete(slug); renderScoreboards(slug, box); }).catch(err => console.warn("No se pudo guardar la puntuación oficial:", err));
      }
    }
    paint(slug, box);
    const t = box.querySelector(".rol-note"); if (t && m.g?.gained) { t.dataset.xp = "+" + m.g.gained + " XP"; }
  });
}

let gameClient = null, gameUserId = null;
let progressSyncPromise = null;
const PROGRESS_SLUGS = ["consejo-estudiantil","equipo-computacion","equipo-arte","club-ciencias","equipo-deportes","club-literatura","teatro-expresion"];
const PENDING_XP_KEY = "fnafhs_department_xp_pending_v1";
const PROGRESS_OWNER_KEY = "fnafhs_department_progress_owner_v1";
function clearLegacyProgress(){for(const slug of PROGRESS_SLUGS){try{localStorage.removeItem(KEY(slug));localStorage.removeItem("fnafhs_arcade2_best_"+slug);}catch{}}}
function makeEventId(){
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16);});
}
function readPendingAwards(){try{return JSON.parse(localStorage.getItem(PENDING_XP_KEY)||"[]").filter(x=>x&&x.event_key&&x.user_id&&PROGRESS_SLUGS.includes(x.game_slug));}catch{return [];}}
function writePendingAwards(items){try{localStorage.setItem(PENDING_XP_KEY,JSON.stringify(items.slice(-100)));}catch{}}
async function flushPendingAwards(){
  if(!gameClient||!gameUserId)return;
  const pending=readPendingAwards(); if(!pending.length)return;
  const keep=[];
  for(const item of pending){
    if(item.user_id!==gameUserId){keep.push(item);continue;}
    try{const {error}=await gameClient.rpc("award_department_game_xp",{p_game_slug:item.game_slug,p_amount:item.amount,p_event_key:item.event_key});if(error)throw error;}
    catch(error){keep.push(item);console.warn("No se pudo sincronizar un XP pendiente:",error);}
  }
  writePendingAwards(keep);
}
async function awardRemoteXp(slug,amount,localState){
  const item={game_slug:slug,amount:Math.max(1,Math.min(50,Math.floor(Number(amount)||1))),event_key:makeEventId(),user_id:gameUserId||null};
  if(!gameClient||!gameUserId){
    let owner=null;try{owner=localStorage.getItem(PROGRESS_OWNER_KEY);}catch{}
    if(owner){item.user_id=owner;const pending=readPendingAwards();pending.push(item);writePendingAwards(pending);}
    return {local:true};
  }
  try{
    const {data,error}=await gameClient.rpc("award_department_game_xp",{p_game_slug:item.game_slug,p_amount:item.amount,p_event_key:item.event_key});
    if(error)throw error;
    if(localState){localState.xp=Math.max(Number(localState.xp)||0,Number(data)||0);save(slug,localState);}
    return {xp:Number(data)||0};
  }catch(error){const pending=readPendingAwards();pending.push(item);writePendingAwards(pending);throw error;}
}
async function saveRemoteRole(slug,roleId){
  if(!gameClient||!gameUserId) throw new Error("Debes iniciar sesión para guardar tu rol.");
  const game = GAMES[slug];
  if (!game) throw new Error("Departamento no válido.");
  if (roleId && !game.roles.some(role => role.id === roleId)) {
    throw new Error("El rol seleccionado no pertenece a este departamento.");
  }
  const {error}=await gameClient.rpc("set_department_game_role",{p_game_slug:slug,p_role_id:roleId||null});
  if(error) throw error;
  return true;
}
async function syncProgressFromCloud(){
  if(!gameClient||!gameUserId)return;
  if(progressSyncPromise)return progressSyncPromise;
  const client=gameClient, userId=gameUserId;
  progressSyncPromise=(async()=>{
    let owner=null;try{owner=localStorage.getItem(PROGRESS_OWNER_KEY);}catch{}
    // La caché local es por cuenta: nunca se mezcla el progreso de dos usuarios.
    if(owner && owner!==userId) clearLegacyProgress();
    try{localStorage.setItem(PROGRESS_OWNER_KEY,userId);}catch{}

    const {data,error}=await client.from("department_game_progress")
      .select("game_slug,role_id,xp,best_score")
      .eq("user_id",userId);
    if(error)throw error;
    const rows=new Map((data||[]).map(row=>[row.game_slug,row]));

    for(const slug of PROGRESS_SLUGS){
      const st=load(slug);
      const row=rows.get(slug);
      const legacyRole=st.role||null;
      const legacyXp=Math.max(0,Number(st.xp)||0);
      const validLocalRole=GAMES[slug]?.roles.some(role=>role.id===legacyRole);
      // Conserva una copia histórica local, pero nunca la presenta como XP oficial.
      st.legacyXp=Math.max(Number(st.legacyXp)||0,legacyXp);
      if(row){
        // Supabase manda: no se usa Math.max con XP local ni se importa XP del navegador.
        st.xp=Math.max(0,Number(row.xp)||0);
        if(row.role_id){
          st.role=row.role_id;
        }else if(validLocalRole){
          await saveRemoteRole(slug,legacyRole);
          st.role=legacyRole;
        }else{
          st.role=null;
        }
        try{localStorage.setItem("fnafhs_arcade2_best_"+slug,String(Math.max(0,Number(row.best_score)||0)));}catch{}
      }else{
        st.xp=0;
        st.role=null;
        // Solo se recupera un rol legado válido; XP y récords antiguos no se elevan a oficiales.
        if(validLocalRole){
          await saveRemoteRole(slug,legacyRole);
          st.role=legacyRole;
        }
      }
      save(slug,st);
    }

    document.querySelectorAll("[data-department-game]").forEach(box=>{
      const slug=box.dataset.departmentGame;
      if(box._m&&PROGRESS_SLUGS.includes(slug)){box._m.st=load(slug);paint(slug,box);}
    });
  })().catch(error=>{console.warn("No se pudo sincronizar el progreso con Supabase:",error);}).finally(()=>{progressSyncPromise=null;});
  return progressSyncPromise;
}
// Un solo registro por integrante: se queda con su mejor puntuación y se muestran los 5 primeros.
function bestPerPlayer(rows){
  const seen=new Set(), out=[];
  for(const r of rows){
    const key=String(r.user_id??r.player_id??r.profile_id??r.username??'').trim().toLowerCase();
    if(key&&seen.has(key))continue;
    if(key)seen.add(key);
    out.push(r);
    if(out.length===5)break;
  }
  return out;
}
const SCORE_CACHE_TTL = 30000;
const scoreCache = new Map();
const scoreRequests = new Map();
async function renderScoreboards(slug, box) {
  const personal=document.querySelector('#clasificacion [data-game-ranking]');
  const global=document.querySelector('#clasificacion [data-faction-ranking]');
  if(!personal||!global)return;
  const selector=document.querySelector('#fnsnRankingGame');
  if(selector && selector.value!==slug) selector.value=slug;
  const bestKey='fnafhs_arcade2_best_'+slug; let localBest=0;try{localBest=+(localStorage.getItem(bestKey)||0);}catch{}
  personal.innerHTML=`<p>Tu mejor marca local: <b>${localBest}</b></p><p class="rol-ranking-loading">Las puntuaciones oficiales aparecen al iniciar sesión y aplicar la migración SQL.</p>`;
  if(!gameClient)return;
  try {
    let cached=scoreCache.get(slug);
    if(!cached || Date.now()-cached.at>SCORE_CACHE_TTL){
      let pending=scoreRequests.get(slug);
      if(!pending){
        pending=Promise.all([
          gameClient.from('game_scores').select('*').eq('game_slug',slug).order('score',{ascending:false}).limit(200),
          gameClient.from('game_faction_ranking').select('faction_name,faction_type,points,wins').order('points',{ascending:false}).limit(10)
        ]).then(([scores,factions])=>{
          if(scores.error) throw scores.error;
          if(factions.error) throw factions.error;
          const value={rows:bestPerPlayer(scores.data||[]),factions:factions.data||[],at:Date.now()};
          scoreCache.set(slug,value);
          return value;
        }).finally(()=>scoreRequests.delete(slug));
        scoreRequests.set(slug,pending);
      }
      cached=await pending;
    }
    if(cached.rows) personal.innerHTML='<h5>Mejores jugadores · '+esc(GAMES[slug].title)+'</h5>'+(cached.rows.length?'<ol>'+cached.rows.map(r=>`<li><span>${esc(r.username||'Estudiante')}</span><b>${Number(r.score)||0}</b></li>`).join('')+'</ol>':'<p>Aún no hay puntuaciones oficiales.</p>');
    if(cached.factions) global.innerHTML='<h5>Ranking global · clubes y departamentos</h5>'+(cached.factions.length?'<ol>'+cached.factions.map((r,i)=>`<li><span>${i+1}. ${esc(r.faction_name)} <small>Club / Departamento</small></span><b>${Number(r.points)||0} pts</b></li>`).join('')+'</ol>':'<p>El ranking comenzará cuando se registren victorias.</p>');
  } catch(err){console.warn('Ranking de juegos:',err);}
}
window.FNAFHSRefreshRanking = (slug) => renderScoreboards(slug, document);
async function submitScore(slug, score, won=false) {
  if(!gameClient||!gameUserId)return {local:true};
  const {data,error}=await gameClient.rpc('submit_game_score',{p_game_slug:slug,p_score:Math.max(0,Math.floor(score)),p_won:!!won});
  if(error)throw error;scoreCache.delete(slug);return data;
}
window.FNAFHSGames = {
  roles: slug => GAMES[slug]?.roles || [],
  has: slug => Boolean(GAMES[slug]),
  setSupabase(client,userId){
    const nextClient=client||null, nextUser=userId||null;
    if(gameClient!==nextClient || gameUserId!==nextUser){scoreCache.clear();scoreRequests.clear();progressSyncPromise=null;}
    gameClient=nextClient;gameUserId=nextUser;
    if(gameClient&&gameUserId)syncProgressFromCloud();
  },
  submitScore,
  mount(slug, box, name) {
    if (!GAMES[slug] || !box) return;
    box.dataset.departmentGame = slug;
    if (!box._m) { box._m = { st: load(slug), g: null, arcade: false, roleplay: false, rpSelected: null, rpDone: false, name: name || "Estudiante" }; bind(slug, box); }
    box._m.name = name || box._m.name;
    if (box._m.arcade && box._arcade?.canvas.isConnected) return;
    paint(slug, box);
  }
};
})();
