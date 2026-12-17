(() => {
"use strict";

const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch { return ""; } };

const TYPES = { proposal: "Propuesta", project: "Proyecto", workshop: "Taller", contest: "Concurso", announcement: "Comunicado", website_update: "Actualización web", science_project: "Investigación", experiment: "Experimento", sports_event: "Evento deportivo", match_result: "Resultado", literary_work: "Historia", book_review: "Reseña", poem: "Poema", theater_play: "Obra", audition: "Audición", exhibition: "Exposición", resource: "Recurso", tutorial: "Tutorial" };
const STATUS = { published: "Publicado", pending: "En revisión", approved: "Aprobado", rejected: "Rechazado", changes_requested: "Cambios solicitados" };
const ELECTION = { pending: "En preparación", open: "Votación abierta", closed: "Cerrada" };
const ROLES = { president: "Presidencia", vice_president: "Vicepresidencia", council_member: "Consejero/a", programmer: "Programador/a", designer: "Diseñador/a", qa_tester: "Probador/a (QA)", technician: "Técnico/a", member: "Integrante", art_coordinator: "Coordinación de arte", artist: "Artista", editorial_reviewer: "Revisión editorial", secretary: "Secretaría", treasurer: "Tesorería", coordinator: "Coordinación", participant: "Participante", coach: "Entrenador/a", captain: "Capitán/a" };
const LEADERS = ["president", "vice_president", "art_coordinator", "coach", "captain", "coordinator", "secretary", "treasurer"];
const MANAGERS = ["president", "vice_president"];
const REVIEWERS = ["president", "vice_president", "art_coordinator", "editorial_reviewer"];

/* slug, vista (data-view), nombre, icono, diseño, restringido, frase, áreas, pestañas, votaciones, rol especial */
const DEPTS = [
 { slug: "consejo-estudiantil", view: "consejo", name: "Consejo Estudiantil", icon: "🏛️", layout: "podium", restricted: true, election: true,
   tagline: "Propuestas, comunicados, actividades y representación del alumnado.",
   areas: ["Representar a los estudiantes", "Presentar propuestas de mejora", "Organizar eventos y convivencia"],
   membersTitle: "Mesa directiva y consejeros", membersTab: "Integrantes",
   tabs: [{ id: "propuestas", label: "Propuestas", types: ["proposal"] }, { id: "comunicados", label: "Comunicados", types: ["announcement"] }, { id: "actividades", label: "Actividades", types: ["project"] }] },
 { slug: "equipo-computacion", view: "computacion", name: "Equipo de Computación", icon: "💻", layout: "terminal", restricted: true, election: false,
   tagline: "Programación, diseño, pruebas y desarrollo tecnológico del colegio.",
   areas: ["Programación y desarrollo web", "Diseño digital y pruebas (QA)", "Soporte y proyectos tecnológicos"],
   membersTitle: "Equipo de desarrollo", membersTab: "Equipo",
   tabs: [{ id: "proyectos", label: "Proyectos", types: ["project", "website_update"] }, { id: "talleres", label: "Talleres", types: ["workshop"] }, { id: "recursos", label: "Tutoriales y recursos", types: ["tutorial", "resource"] }] },
 { slug: "equipo-arte", view: "arte", name: "Equipo de Arte", icon: "🎨", layout: "gallery", restricted: false, election: false, editorial: true,
   tagline: "Creación artística, concursos, exposiciones y revisión editorial.",
   areas: ["Ilustración, pintura y diseño gráfico", "Murales, carteles y exposiciones", "Revisión editorial del periódico escolar"],
   membersTitle: "Artistas del equipo", membersTab: "Artistas",
   tabs: [{ id: "galeria", label: "Galería", types: ["project", "exhibition"] }, { id: "concursos", label: "Concursos", types: ["contest"] }, { id: "talleres", label: "Talleres", types: ["workshop"] }] },
 { slug: "club-ciencias", view: "ciencias", name: "Club de Ciencias", icon: "🔬", layout: "lab", restricted: false, election: true,
   tagline: "Investigación, experimentos, proyectos y ferias científicas.",
   areas: ["Experimentos y demostraciones", "Investigación y divulgación", "Ferias científicas"],
   membersTitle: "Científicos del club", membersTab: "Integrantes",
   tabs: [{ id: "investigaciones", label: "Investigaciones", types: ["science_project"] }, { id: "experimentos", label: "Experimentos", types: ["experiment"] }, { id: "proyectos", label: "Proyectos", types: ["project"] }] },
 { slug: "equipo-deportes", view: "deportes", name: "Equipo de Deportes", icon: "🏅", layout: "scoreboard", restricted: false, election: true,
   tagline: "Disciplinas, equipos, torneos, calendario y resultados.",
   areas: ["Entrenamientos y torneos", "Trabajo en equipo", "Encuentros deportivos"],
   membersTitle: "Plantel", membersTab: "Plantel", roleNames: { participant: "Deportista" },
   tabs: [{ id: "calendario", label: "Calendario", types: ["sports_event"] }, { id: "resultados", label: "Resultados", types: ["match_result"] }, { id: "avisos", label: "Comunicados", types: ["announcement"] }] },
 { slug: "club-literatura", view: "literatura", name: "Club de Literatura", icon: "📚", layout: "book", restricted: false, election: true,
   tagline: "Lectura, escritura, poesía y reseñas.",
   areas: ["Círculos de lectura", "Escritura creativa", "Debates y recomendaciones"],
   membersTitle: "Lectores y escritores", membersTab: "Lectores",
   tabs: [{ id: "historias", label: "Historias", types: ["literary_work"] }, { id: "poesia", label: "Poesía", types: ["poem"] }, { id: "resenas", label: "Reseñas", types: ["book_review"] }, { id: "concursos", label: "Concursos", types: ["contest"] }] },
 { slug: "teatro-expresion", view: "teatro", name: "Teatro y Expresión", icon: "🎭", layout: "stage", restricted: false, election: true,
   tagline: "Obras, audiciones, guiones y presentaciones.",
   areas: ["Montaje de obras", "Audiciones y ensayos", "Presentaciones y galas"],
   membersTitle: "Reparto y equipo", membersTab: "Reparto", roleNames: { participant: "Actor / Actriz" },
   tabs: [{ id: "obras", label: "Obras", types: ["theater_play"] }, { id: "audiciones", label: "Audiciones", types: ["audition"] }, { id: "eventos", label: "Eventos", types: ["exhibition", "announcement"] }] }
];
DEPTS.forEach(d => { d.types = [...new Set(d.tabs.flatMap(t => t.types))]; });

let client, session, profile;
const access = {};
const isAdmin = () => profile?.role === "admin";
const getDept = slug => DEPTS.find(d => d.slug === slug);
const roleName = (d, r) => d.roleNames?.[r] || ROLES[r] || r;
const pName = p => (p && (p.character_name || p.username)) || "Estudiante";
const call = async (name, args) => { const { data, error } = await client.rpc(name, args); if (error) throw error; return data; };

function toast(msg, kind = "") {
  let box = $("#deptToasts");
  if (!box) { box = document.createElement("div"); box.id = "deptToasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const t = document.createElement("div"); t.className = "dept-toast " + kind; t.textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}
const setStatus = (node, text, kind = "") => { if (node) { node.textContent = text; node.dataset.type = kind; } };


/* ---------- control de acceso (falla cerrado: oculto hasta verificar) ---------- */
function setAccess(d, ok) {
  access[d.slug] = ok;
  const section = $(`[data-view="${d.view}"]`); if (section) section.dataset.access = ok ? "open" : "locked";
  if (!d.restricted) return;
  document.querySelectorAll(`a[href="#${d.view}"]`).forEach(a => {
    a.classList.toggle("is-locked", !ok);
    if (a.classList.contains("department-open-link")) a.firstChild.textContent = ok ? "Explorar departamento " : "Acceso restringido ";
  });
  const badge = $(`.department-open-link[href="#${d.view}"]`)?.closest(".department-card")?.querySelector(".department-lock");
  if (badge) badge.textContent = ok ? "✓ Eres integrante" : "🔒 Solo integrantes designados";
  guard();
}
function guard() {
  const d = DEPTS.find(x => x.restricted && "#" + x.view === location.hash);
  if (d && access[d.slug] === false) { toast("Ese departamento es solo para integrantes designados por la administración.", "error"); location.hash = "#inicio"; }
}

/* ---------- estructura ---------- */
function panelMarkup(d) {
  const tabs = d.tabs.map(t => `<button type="button" class="dept-live-tab" data-tab="${t.id}">${esc(t.label)}</button>`).join("")
    + (d.election ? `<button type="button" class="dept-live-tab" data-tab="votaciones">🗳️ Votaciones</button>` : "")
    + `<button type="button" class="dept-live-tab" data-tab="juegos">🎮 Arcade y juegos</button>`
    + `<button type="button" class="dept-live-tab" data-tab="chat">💬 Chat del club</button>`
    + `<button type="button" class="dept-live-tab" data-tab="integrantes">👥 ${esc(d.membersTab)}</button>`
    + (d.editorial ? `<button type="button" class="dept-live-tab" data-tab="revision" hidden>📰 Revisión editorial</button>` : "");
  return `<div class="dept-live-panel" data-dept-panel="${d.slug}" data-layout="${d.layout}">
  <div class="dept-stats">
    <div class="dept-stat"><b data-stat-members>–</b><span>Integrantes</span></div>
    <div class="dept-stat"><b data-stat-posts>–</b><span>Publicaciones</span></div>
    <div class="dept-stat dept-stat-access"><b>${d.restricted ? "🔒" : "🌐"}</b><span>${d.restricted ? "Solo integrantes" : "Abierto"}</span></div>
  </div>
  <div class="dept-gate" data-gate hidden></div>
  <div class="dept-body" data-body>
    <div class="dept-about"><h3>Sobre este espacio</h3><p>${esc(d.tagline)}</p><ul>${d.areas.map(a => `<li>${esc(a)}</li>`).join("")}</ul><h3>Roles del club</h3><ul>${(window.FNAFHSGames?.roles(d.slug) || []).map(r => `<li>${r.icon} <b>${esc(r.name)}</b> · tiene su propio juego en la pestaña Juegos</li>`).join("")}</ul></div>
    <div class="dept-live-join" data-join-area></div>
    <nav class="dept-live-tabs" role="tablist">${tabs}</nav>
    <section class="dept-pane" data-pane="contenido"><div class="dept-live-form-wrap" data-create-area></div><div class="dept-live-list" data-content-list><p class="status-message">Cargando publicaciones…</p></div></section>
    <section class="dept-pane" data-pane="votaciones" hidden><div class="dept-election" data-election-area></div></section>
    <section class="dept-pane" data-pane="juegos" hidden><div class="dept-games" data-games-area></div></section>
    <section class="dept-pane" data-pane="chat" hidden><div class="dept-chat" data-chat-area><p class="dept-muted">Abre esta pestaña para cargar el chat.</p></div></section>
    <section class="dept-pane" data-pane="integrantes" hidden><div data-members-area></div></section>
    <section class="dept-pane" data-pane="revision" hidden><div class="dept-editorial" data-editorial-area></div></section>
  </div></div>`;
}

function inject() {
  DEPTS.forEach(d => {
    const section = $(`[data-view="${d.view}"]`);
    if (!section || $(`[data-dept-panel="${d.slug}"]`, section)) return;
    section.classList.add("dept-enhanced");
    section.dataset.dept = d.slug;
    ($(".department-page-inner", section) || section).insertAdjacentHTML("beforeend", panelMarkup(d));
    const hero = $(".department-page-hero p:last-child", section);
    if (hero) hero.textContent = d.tagline;
    const first = $(".dept-live-tab", section);
    if (first) activateTab($(`[data-dept-panel="${d.slug}"]`, section), first.dataset.tab);
    if (d.restricted) {
      const link = $(`.department-open-link[href="#${d.view}"]`);
      const card = link?.closest(".department-card");
      if (card && !$(".department-lock", card)) card.insertAdjacentHTML("beforeend", `<span class="department-lock">🔒 Solo integrantes designados</span>`);
    }
  });
}

function activateTab(root, id) {
  if (!root) return;
  const d = getDept(root.dataset.deptPanel);
  root.dataset.activeTab = id;
  root.querySelectorAll(".dept-live-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === id));
  const pane = ["votaciones", "integrantes", "revision", "juegos", "chat"].includes(id) ? id : "contenido";
  root.querySelectorAll(".dept-pane").forEach(p => { p.hidden = p.dataset.pane !== pane; });
  if (pane === "contenido") renderList(root, d, id);
  if (pane === "juegos") window.FNAFHSGames?.mount(d.slug, $("[data-games-area]", root), pName(profile));
  if (pane === "chat") loadClubChat(root, d);
}

/* ---------- chat independiente por club/departamento ---------- */
const chatBusy = new WeakSet();
const chatSubs = new Map();
function liveChat(root, d) {
  chatSubs.forEach((ch, el) => { if (!el.isConnected) { client.removeChannel(ch); chatSubs.delete(el); } });
  const box = $("[data-chat-area]", root); if (!box || chatSubs.has(box)) return;
  let t;
  chatSubs.set(box, client.channel(`chat-${root._departmentId}-${Date.now()}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "department_chat_messages", filter: `department_id=eq.${root._departmentId}` },
      () => { clearTimeout(t); t = setTimeout(function run() { if (!box.isConnected) return; if (chatBusy.has(box)) t = setTimeout(run, 400); else loadClubChat(root, d, true); }, 300); })
    .subscribe());
}
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing || !e.target.matches?.(".dept-chat-form textarea") || !matchMedia("(pointer:fine)").matches) return;
  e.preventDefault(); if (!e.repeat) e.target.form.requestSubmit();
});
async function loadClubChat(root, d, silent) {
  const box = $("[data-chat-area]", root); if (!box || chatBusy.has(box)) return;
  const mine = root._myMembership;
  if (!session || (!mine && !root._isAdmin)) {
    box.innerHTML = `<div class="empty-state">🔒 El chat es exclusivo para integrantes activos de ${esc(d.name)}. Inicia sesión y solicita ingresar al club.</div>`;
    return;
  }
  if (!root._departmentId) { box.textContent = "No se pudo identificar este club. Vuelve a intentarlo."; return; }
  chatBusy.add(box); if (!silent) box.innerHTML = `<p class="dept-muted">Cargando conversación…</p>`;
  try {
    const { data, error } = await client.from("department_chat_messages")
      .select("id,user_id,message,created_at")
      .eq("department_id", root._departmentId).order("created_at", { ascending: false }).limit(40);
    if (error) throw error;
    const rows = (data || []).reverse();
    liveChat(root, d);
    const ids = [...new Set(rows.map(x => x.user_id))]; const names = {};
    if (ids.length) { const { data: ps, error: pe } = await client.from("profiles").select("id,username,character_name").in("id", ids); if (pe) throw pe; (ps || []).forEach(x => names[x.id] = x); }
    const old = silent && $("textarea", box), draft = old ? old.value : "", focused = old && old === document.activeElement;
    box.innerHTML = `<div class="dept-chat-head"><div><h3 class="dept-section-title">💬 ${esc(d.name)} · Sala privada</h3><p>Conversación visible solo para integrantes activos y administración. Se muestran los últimos 40 mensajes.</p></div><button type="button" class="dept-chat-refresh" data-chat-refresh>↻ Actualizar</button></div>
      <div class="dept-chat-messages" role="log" aria-live="polite">${rows.length ? rows.map(x => `<article class="dept-chat-message${x.user_id === session.user.id ? " mine" : ""}"><b>${esc(pName(names[x.user_id]))}</b><p>${esc(x.message)}</p><time>${new Date(x.created_at).toLocaleString("es-PE", { dateStyle:"short", timeStyle:"short" })}</time></article>`).join("") : `<div class="empty-state">Todavía no hay mensajes. ¡Inicia la conversación!</div>`}</div>
      <form class="dept-chat-form" data-club-chat="${esc(d.slug)}"><label for="chat-${esc(d.slug)}">Tu mensaje</label><textarea id="chat-${esc(d.slug)}" name="message" rows="2" maxlength="1000" required placeholder="Escribe algo para tu equipo…"></textarea><div><small>Máximo 1000 caracteres.</small><button class="button button-primary">Enviar mensaje</button></div><p role="status"></p></form>`;
    const input = $("textarea", box); if (input && draft) input.value = draft; if (input && focused) input.focus();
    const log = $(".dept-chat-messages", box); if (log) log.scrollTop = log.scrollHeight;
  } catch (err) { box.innerHTML = `<div class="empty-state">No se pudo cargar el chat. Comprueba que ejecutaste la migración SQL. <small>${esc(err.message)}</small></div><button type="button" class="dept-chat-refresh" data-chat-refresh>Reintentar</button>`; }
  finally { chatBusy.delete(box); }
}

/* ---------- publicaciones ---------- */
function mediaHtml(url) {
  const u = safeUrl(url); if (!u) return "";
  if (/\.(mp4|webm)(\?|$)/i.test(u)) return `<video controls preload="none" src="${esc(u)}"></video>`;
  if (/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(u)) return `<img class="dept-card-img" loading="lazy" src="${esc(u)}" alt="">`;
  return `<a class="dept-card-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Ver material adjunto ↗</a>`;
}
function card(c, authorName, canReview) {
  const review = canReview && c.status !== "published"
    ? `<div class="dept-review-actions"><input class="dept-note-input" maxlength="300" placeholder="Nota para el autor (opcional)"><button type="button" data-review-content="${c.id}" data-decision="published">✔ Aprobar y publicar</button><button type="button" data-review-content="${c.id}" data-decision="rejected">✖ Rechazar</button></div>` : "";
  return `<article class="dept-content-card" data-content-type="${esc(c.content_type)}">
    ${mediaHtml(c.media_url)}
    <div class="dept-content-meta"><span class="dept-chip">${esc(TYPES[c.content_type] || "Publicación")}</span><span>${new Date(c.created_at).toLocaleDateString("es-PE")}</span>${c.status !== "published" ? `<span class="dept-chip dept-chip-warn">${esc(STATUS[c.status] || c.status)}</span>` : ""}</div>
    <h4>${esc(c.title)}</h4><p>${esc(c.body)}</p><small>Por ${esc(authorName || "Estudiante")}</small>${review}</article>`;
}
function renderList(root, d, tabId) {
  const list = $("[data-content-list]", root); if (!list || !root._items) return;
  const tab = d.tabs.find(t => t.id === tabId) || d.tabs[0];
  const rows = root._items.filter(x => tab.types.includes(x.content_type));
  list.innerHTML = rows.length
    ? rows.map(x => card(x, pName(root._names[x.author_id]), root._canReview)).join("")
    : `<div class="empty-state">Todavía no hay nada en «${esc(tab.label)}».</div>`;
}

/* ---------- integrantes ---------- */
function memberCard(d, m, p) {
  const photo = safeUrl(p?.avatar_url);
  const avatar = photo ? `<img src="${esc(photo)}" alt="" loading="lazy">` : `<span>${esc(pName(p).charAt(0).toUpperCase())}</span>`;
  return `<a class="dept-member${LEADERS.includes(m.role) ? " is-leader" : ""}" href="?perfil=${esc(m.user_id)}" title="Ver perfil">
    <span class="dept-avatar">${avatar}</span>
    <span class="dept-member-info"><b>${esc(pName(p))}</b><small>${p?.username ? "@" + esc(p.username) : ""}</small><em>${esc(roleName(d, m.role))}</em></span></a>`;
}
function renderMembers(root, d, roster, names) {
  const box = $("[data-members-area]", root);
  if (!roster.length) { box.innerHTML = `<div class="empty-state">Aún no hay integrantes en este departamento.</div>`; return; }
  const order = Object.keys(ROLES);
  const sorted = [...roster].sort((a, b) => (LEADERS.includes(b.role) - LEADERS.includes(a.role)) || (order.indexOf(a.role) - order.indexOf(b.role)));
  const leaders = sorted.filter(m => LEADERS.includes(m.role)), rest = sorted.filter(m => !LEADERS.includes(m.role));
  box.innerHTML = `<h3 class="dept-section-title">${esc(d.membersTitle)}</h3>
    ${leaders.length ? `<div class="dept-leaders">${leaders.map(m => memberCard(d, m, names[m.user_id])).join("")}</div>` : ""}
    ${rest.length ? `<div class="dept-roster">${rest.map(m => memberCard(d, m, names[m.user_id])).join("")}</div>` : ""}`;
}

/* ---------- votaciones ---------- */
async function loadElection(root, d, deptId, mine, names) {
  const box = $("[data-election-area]", root); if (!box) return;
  const manager = isAdmin() || MANAGERS.includes(mine?.role);
  const newForm = (cls) => `<form data-new-election="${d.slug}"><label>Nueva elección<input name="title" maxlength="120" value="Elección de presidencia" required></label><button class="button ${cls}">Crear elección</button><p role="status"></p></form>`;
  try {
    const { data: elections, error } = await client.from("department_elections").select("id,title,status,started_at,ends_at,winner_id").eq("department_id", deptId).order("created_at", { ascending: false }).limit(1);
    if (error) throw error;
    const e = elections?.[0];
    if (!e) { box.innerHTML = `<h3 class="dept-section-title">🗳️ Votaciones</h3><p class="dept-muted">No hay votaciones activas por ahora.</p>${manager ? newForm("button-primary") : ""}`; return; }
    const { data: cands } = await client.from("department_candidates").select("id,candidate_id,statement").eq("election_id", e.id);
    const { data: votes } = session ? await client.from("department_votes").select("candidate_id").eq("election_id", e.id) : { data: [] };
    const counts = {}; (votes || []).forEach(v => counts[v.candidate_id] = (counts[v.candidate_id] || 0) + 1);
    const candidates = cands || [];
    const missing = candidates.map(c => c.candidate_id).concat(e.winner_id || []).filter(id => id && !names[id]);
    if (missing.length) { const { data: ps } = await client.from("profiles").select("id,username,character_name,avatar_url").in("id", missing); (ps || []).forEach(p => names[p.id] = p); }
    const who = id => id === session?.user?.id ? "Tú" : pName(names[id]);
    const ended = e.ends_at && Date.now() >= new Date(e.ends_at).getTime();
    box.innerHTML = `<h3 class="dept-section-title">🗳️ ${esc(e.title)}</h3>
      <p class="dept-muted">Estado: <b>${esc(ELECTION[e.status] || e.status)}</b>${e.ends_at ? ` · Finaliza ${new Date(e.ends_at).toLocaleString("es-PE")}` : ""}</p>
      ${e.status === "open" && mine ? `<form data-vote-form="${e.id}"><label>Tu voto<select name="candidate_id" required><option value="">Elige un candidato</option>${candidates.map(c => `<option value="${c.candidate_id}">${esc(who(c.candidate_id))}</option>`).join("")}</select></label><button class="button button-primary">Votar</button><p role="status"></p></form>` : ""}
      <ol class="dept-candidates">${candidates.length ? candidates.map(c => `<li><b>${esc(who(c.candidate_id))}</b> · ${counts[c.candidate_id] || 0} voto(s)${c.statement ? `<br><small>${esc(c.statement)}</small>` : ""}</li>`).join("") : `<li class="dept-muted">Todavía no hay candidaturas.</li>`}</ol>
      ${mine && e.status === "pending" ? `<form data-candidate-form="${e.id}"><label>Postularme a presidencia<input name="statement" maxlength="500" placeholder="Mi propuesta (opcional)"></label><button class="button button-quiet">Presentar candidatura</button><p role="status"></p></form>` : ""}
      ${e.status === "closed" && e.winner_id ? `<p class="dept-winner">🏆 Presidencia electa: <b>${esc(who(e.winner_id))}</b></p>` : ""}
      ${manager && e.status === "open" && ended ? `<button type="button" data-close-election="${e.id}" class="button button-primary">Cerrar votación y calcular resultado</button>` : ""}
      ${manager && e.status === "pending" ? `<button type="button" data-open-election="${e.id}" class="button button-primary">Abrir votación (24 horas)</button>` : ""}
      ${manager ? newForm("button-quiet") : ""}`;
  } catch (x) { box.textContent = `No se pudieron cargar las votaciones: ${x.message}`; }
}

async function loadEditorial(root) {
  const box = $("[data-editorial-area]", root); if (!box) return;
  const { data, error } = await client.from("articles").select("id,title,subtitle,created_at,author_id").eq("status", "pending").order("created_at", { ascending: true }).limit(20);
  if (error) { box.textContent = `No se pudo cargar la revisión del periódico: ${error.message}`; return; }
  box.innerHTML = `<h3 class="dept-section-title">📰 Revisión del periódico escolar</h3>${(data || []).length ? data.map(a => `<article class="dept-content-card"><h4>${esc(a.title)}</h4><p>${esc(a.subtitle || "Sin subtítulo")}</p><div class="dept-review-actions"><input class="dept-note-input" maxlength="300" placeholder="Observación editorial (opcional)"><button type="button" data-review-article="${a.id}" data-decision="approved">Aprobar</button><button type="button" data-review-article="${a.id}" data-decision="rejected">Rechazar</button><button type="button" data-review-article="${a.id}" data-decision="changes_requested">Pedir cambios</button></div></article>`).join("") : `<div class="empty-state">No hay artículos pendientes de revisión.</div>`}`;
}

/* ---------- carga principal ---------- */
function showGate(root, section, html) {
  section.dataset.access = "locked";
  $("[data-gate]", root).innerHTML = html; $("[data-gate]", root).hidden = false; $("[data-body]", root).hidden = true;
  $("[data-stat-members]", root).textContent = "–"; $("[data-stat-posts]", root).textContent = "–";
}
async function loadDept(d) {
  const section = $(`[data-view="${d.view}"]`), root = $(`[data-dept-panel="${d.slug}"]`);
  if (!root || !section) return;
  const list = $("[data-content-list]", root), join = $("[data-join-area]", root), create = $("[data-create-area]", root);
  try {
    const { data: dept, error: de } = await client.from("departments").select("id,join_mode").eq("slug", d.slug).single();
    if (de) throw de;
    let own = null;
    if (session) { const r = await client.from("department_members").select("id,status,role").eq("department_id", dept.id).eq("user_id", session.user.id).maybeSingle(); own = r.data; }
    const mine = own?.status === "active" ? own : null;
    const allowed = !d.restricted || isAdmin() || Boolean(mine);
    setAccess(d, allowed);

    if (!allowed) {
      showGate(root, section, !session
        ? `<div class="dept-gate-icon">🔒</div><h3>Acceso restringido</h3><p>Inicia sesión para comprobar si formas parte de este departamento.</p>`
        : `<div class="dept-gate-icon">🔒</div><h3>Acceso restringido</h3><p>El espacio de <b>${esc(d.name)}</b> es solo para integrantes designados por la administración. Si crees que deberías estar aquí, habla con un administrador.</p>`);
      return;
    }
    section.dataset.access = "open"; $("[data-gate]", root).hidden = true; $("[data-body]", root).hidden = false;

    const { data: rosterData, error: re } = await client.from("department_members").select("id,user_id,role,status").eq("department_id", dept.id).eq("status", "active");
    if (re) throw re;
    const roster = rosterData || [];
    root._departmentId = dept.id; root._myMembership = mine; root._isAdmin = isAdmin();
    const manager = isAdmin() || MANAGERS.includes(mine?.role);

    let pending = [];
    if (manager && dept.join_mode === "request") { const r = await client.from("department_members").select("id,user_id").eq("department_id", dept.id).eq("status", "pending").limit(30); pending = r.data || []; }

    const { data: items, error: ce } = await client.from("department_content").select("id,author_id,content_type,title,body,media_url,status,created_at").eq("department_id", dept.id).in("status", ["published", "pending", "approved", "rejected"]).order("created_at", { ascending: false }).limit(60);
    if (ce) throw ce;
    const visible = (items || []).filter(x => x.status === "published" || x.author_id === session?.user?.id || isAdmin() || mine);

    const ids = [...new Set([...roster.map(m => m.user_id), ...visible.map(x => x.author_id), ...pending.map(p => p.user_id)])];
    const names = {};
    if (ids.length) { const { data: ps } = await client.from("profiles").select("id,username,character_name,avatar_url").in("id", ids); (ps || []).forEach(p => names[p.id] = p); }

    $("[data-stat-members]", root).textContent = roster.length;
    $("[data-stat-posts]", root).textContent = visible.filter(x => x.status === "published").length;

    // Solicitudes / estado de ingreso
    if (!session) join.innerHTML = `<p class="dept-member-state">Inicia sesión para participar en este departamento.</p>`;
    else if (mine) join.innerHTML = `<p class="dept-member-state">✓ Formas parte de este departamento como <b>${esc(roleName(d, mine.role))}</b>.</p>`;
    else if (isAdmin()) join.innerHTML = `<p class="dept-member-state">👑 Estás viendo este departamento como administrador.</p>`;
    else if (dept.join_mode === "admin_only") join.innerHTML = `<p class="dept-locked">🔒 El ingreso es por designación del administrador. No se aceptan solicitudes.</p>`;
    else if (own?.status === "pending") join.innerHTML = `<p class="dept-member-state">⏳ Tu solicitud está pendiente de revisión.</p>`;
    else join.innerHTML = `<button class="button button-primary" type="button" data-request-dept="${d.slug}">Solicitar ingreso</button>`;
    if (pending.length) join.insertAdjacentHTML("beforeend", `<div class="dept-pending-requests"><h4>Solicitudes pendientes (${pending.length})</h4>${pending.map(p => `<div class="dept-request-row"><span>${esc(pName(names[p.user_id]))}</span><span><button type="button" data-review-member="${p.id}" data-approve="true">Aceptar</button> <button type="button" data-review-member="${p.id}" data-approve="false">Rechazar</button></span></div>`).join("")}</div>`);

    // Publicar
    const canPost = Boolean(mine || isAdmin());
    create.innerHTML = canPost
      ? `<details class="dept-create"><summary>＋ Crear publicación</summary><form data-dept-form="${d.slug}"><label>Tipo<select name="content_type">${d.types.map(t => `<option value="${t}">${esc(TYPES[t] || t)}</option>`).join("")}</select></label><label>Título<input name="title" maxlength="120" required></label><label>Descripción<textarea name="body" maxlength="5000" rows="4"></textarea></label><label>Enlace de imagen, vídeo o recurso (opcional)<input name="media_url" type="url" maxlength="500" placeholder="https://…"></label><button class="button button-primary">Enviar a revisión</button><p role="status"></p></form></details>`
      : `<p class="dept-readonly">Las publicaciones las crean los integrantes autorizados.</p>`;

    root._items = visible; root._names = names;
    root._canReview = Boolean(isAdmin() || REVIEWERS.includes(mine?.role));
    renderList(root, d, root.dataset.activeTab);
    renderMembers(root, d, roster, names);
    if (d.election) await loadElection(root, d, dept.id, mine, names);
    if (d.editorial) {
      const can = isAdmin() || ["art_coordinator", "editorial_reviewer"].includes(mine?.role);
      const tab = $('[data-tab="revision"]', root); if (tab) tab.hidden = !can;
      if (can) await loadEditorial(root);
    }
  } catch (e) { loaded.delete(d.slug); if (d.restricted) setAccess(d, false); setStatus(list, `No se pudo cargar: ${e.message}`, "error"); }
}
/* Solo se consultan los departamentos restringidos (para el candado) y el que está abierto. */
const loaded = new Set();
const isOpen = d => "#" + d.view === location.hash;
function load(d) { if (loaded.has(d.slug)) return; loaded.add(d.slug); return loadDept(d); }
async function refresh() { if (!client) return; loaded.clear(); await Promise.all(DEPTS.filter(d => d.restricted || isOpen(d)).map(load)); }

/* ---------- eventos ---------- */
function bind() {
  window.addEventListener("hashchange", () => { guard(); const d = DEPTS.find(isOpen); if (d) load(d); });
  document.addEventListener("click", async e => {
    const locked = e.target.closest("a.is-locked");
    if (locked) { e.preventDefault(); toast("Ese departamento es solo para integrantes designados por la administración.", "error"); return; }
    const refreshChat = e.target.closest("[data-chat-refresh]");
    if (refreshChat) { const root = refreshChat.closest("[data-dept-panel]"); if (root) loadClubChat(root, getDept(root.dataset.deptPanel)); return; }
    const tab = e.target.closest(".dept-live-tab[data-tab]");
    if (tab) { activateTab(tab.closest("[data-dept-panel]"), tab.dataset.tab); return; }
    const run = async (btn, fn, okMsg) => { try { btn.disabled = true; await fn(); if (okMsg) toast(okMsg, "success"); await refresh(); } catch (x) { toast(x.message, "error"); btn.disabled = false; } };
    const noteOf = btn => btn.closest(".dept-review-actions")?.querySelector(".dept-note-input")?.value || "";
    let b;
    if ((b = e.target.closest("[data-request-dept]"))) return run(b, () => call("fnafhs_request_department_membership", { p_department_slug: b.dataset.requestDept }), "Solicitud enviada.");
    if ((b = e.target.closest("[data-review-member]"))) return run(b, () => call("fnafhs_review_department_member", { p_member_id: b.dataset.reviewMember, p_approve: b.dataset.approve === "true" }), "Solicitud actualizada.");
    if ((b = e.target.closest("[data-review-article]"))) return run(b, () => call("fnafhs_review_article_editorial", { p_article_id: b.dataset.reviewArticle, p_decision: b.dataset.decision, p_note: noteOf(b) }), "Revisión guardada.");
    if ((b = e.target.closest("[data-review-content]"))) return run(b, () => call("fnafhs_review_department_content", { p_content_id: b.dataset.reviewContent, p_decision: b.dataset.decision, p_note: noteOf(b) }), "Publicación actualizada.");
    if ((b = e.target.closest("[data-close-election]"))) return run(b, async () => { const w = await call("fnafhs_close_department_election", { p_election_id: b.dataset.closeElection }); toast(w ? "Elección cerrada. Ya hay ganador." : "Elección cerrada sin votos.", "success"); });
    if ((b = e.target.closest("[data-open-election]"))) return run(b, () => { const now = new Date(); return call("fnafhs_open_department_election", { p_election_id: b.dataset.openElection, p_starts_at: now.toISOString(), p_ends_at: new Date(now.getTime() + 864e5).toISOString() }); }, "Votación abierta por 24 horas.");
  });

  document.addEventListener("submit", async e => {
    const form = e.target, msg = $("p[role=status]", form), fd = form.matches("form") ? new FormData(form) : null;
    const handle = async (fn, ok) => { e.preventDefault(); try { await fn(); setStatus(msg, ok, "success"); toast(ok, "success"); await refresh(); } catch (x) { setStatus(msg, x.message, "error"); } };
    if (form.matches("[data-club-chat]")) {
      e.preventDefault(); const root = form.closest("[data-dept-panel]"); const box = $("[data-chat-area]", root); const send = $("button[type=submit],button:not([type])", form);
      if (!session?.user?.id) { setStatus(msg, "Inicia sesión para enviar mensajes.", "error"); return; }
      const message = String(fd.get("message") || "").trim(); if (!message || message.length > 1000) { setStatus(msg, "Escribe un mensaje de hasta 1000 caracteres.", "error"); return; }
      if (send) send.disabled = true;
      try { const { error } = await client.from("department_chat_messages").insert({ department_id: root._departmentId, user_id: session.user.id, message }); if (error) throw error; await loadClubChat(root, getDept(root.dataset.deptPanel)); }
      catch (err) { setStatus(msg, err.message, "error"); if (send) send.disabled = false; }
      return;
    }
    if (form.matches("[data-dept-form]")) {
      const d = getDept(form.dataset.deptForm);
      return handle(async () => {
        const { data: dep } = await client.from("departments").select("id").eq("slug", d.slug).single();
        const { error } = await client.from("department_content").insert({ department_id: dep.id, author_id: session.user.id, content_type: fd.get("content_type"), title: fd.get("title"), body: fd.get("body") || "", media_url: fd.get("media_url") || null, status: "pending" });
        if (error) throw error; form.reset();
      }, "Enviado. Quedó pendiente de revisión.");
    }
    if (form.matches("[data-new-election]")) return handle(async () => {
      const { data: dep, error: de } = await client.from("departments").select("id").eq("slug", form.dataset.newElection).single(); if (de) throw de;
      const { error } = await client.from("department_elections").insert({ department_id: dep.id, title: fd.get("title"), created_by: session.user.id, status: "pending" }); if (error) throw error;
    }, "Elección creada. Agrega candidaturas y luego ábrela por 24 horas.");
    if (form.matches("[data-candidate-form]")) return handle(async () => {
      const { error } = await client.from("department_candidates").insert({ election_id: form.dataset.candidateForm, candidate_id: session.user.id, statement: fd.get("statement") || "" }); if (error) throw error;
    }, "Candidatura registrada.");
    if (form.matches("[data-vote-form]")) return handle(async () => {
      const id = form.dataset.voteForm;
      const { data: el } = await client.from("department_elections").select("department_id").eq("id", id).single();
      const { error } = await client.from("department_votes").insert({ election_id: id, department_id: el.department_id, voter_id: session.user.id, candidate_id: fd.get("candidate_id") }); if (error) throw error;
    }, "Voto registrado. Solo se permite un voto por elección.");
  });
}

async function getProfile() {
  if (!session) return null;
  const { data } = await client.from("profiles").select("id,role,username,character_name").eq("id", session.user.id).maybeSingle();
  return data;
}
async function start() {
  if (!window.supabase?.createClient || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return;
  // Reutiliza el cliente principal de app.js: evita duplicar Auth, conexiones
  // Realtime y pools WebSocket dentro de la misma pestaña.
  client = window.FNAF?.state?.client || window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  inject(); bind();
  const { data: { session: s } } = await client.auth.getSession(); session = s; profile = await getProfile();
  window.FNAFHSGames?.setSupabase(client, session?.user?.id);
  await refresh();
  client.auth.onAuthStateChange((_ev, s2) => {
    const same = s2?.user?.id === session?.user?.id; session = s2;
    if (same) return; // renovar el token no obliga a recargar todo
    setTimeout(async () => { profile = await getProfile(); window.FNAFHSGames?.setSupabase(client, session?.user?.id); await refresh(); }, 0);
  });
}
document.addEventListener("DOMContentLoaded", () => { setTimeout(() => start().catch(e => console.error("Departamentos:", e)), 0); });
})();
