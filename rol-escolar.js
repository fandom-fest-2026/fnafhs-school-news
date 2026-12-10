(() => {
"use strict";
/* Vida escolar: lugares del colegio donde la comunidad hace rol. */
const PLACES = {
  aula: ["🏫", "Aula", ["El profesor anuncia un examen sorpresa.", "Llega alguien nuevo a la clase.", "Una nota anónima pasa de mesa en mesa."]],
  patio: ["🌳", "Patio", ["Aparece una mochila sin dueño.", "Dos grupos quieren la misma banca.", "Empieza a llover de golpe."]],
  cafeteria: ["🍕", "Cafetería", ["Solo queda una porción de pizza.", "Alguien derrama su bandeja.", "Anuncian un menú misterioso."]],
  biblioteca: ["📚", "Biblioteca", ["Un libro cae solo del estante.", "Encuentras un mapa entre dos páginas.", "Se va la luz."]],
  gimnasio: ["🏀", "Gimnasio", ["Falta una persona para el partido.", "El marcador cambia solo.", "Se anuncia un torneo relámpago."]],
  auditorio: ["🎤", "Auditorio", ["El micrófono se enciende solo.", "Se abren las audiciones.", "Falta el protagonista a una hora del estreno."]],
  conciertos: ["🎸", "Conciertos", ["Se rompe una cuerda a media canción.", "El público pide un bis.", "Dos bandas quieren el mismo horario de ensayo."]],
  "club-consejo": ["🏛️", "Consejo", ["Llega una propuesta polémica.", "Hay empate en la votación.", "Se filtra el acta de la reunión."]],
  "club-computacion": ["💻", "Computación", ["Un bug borra la tarea de todos.", "La red del colegio cae.", "Alguien encuentra una pantalla misteriosa."]],
  "club-arte": ["🎨", "Arte", ["El mural amanece con un dibujo nuevo.", "Se acaba la pintura azul.", "Llega un crítico de arte."]],
  "club-ciencias": ["🔬", "Ciencias", ["El experimento cambia de color.", "Suena la alarma del laboratorio.", "Aparece un resultado imposible."]],
  "club-deportes": ["🏅", "Deportes", ["Llega el equipo rival antes de tiempo.", "Se pierde el balón oficial.", "El árbitro no aparece."]],
  "club-literatura": ["📖", "Literatura", ["Falta la última página del manuscrito.", "Un autor anónimo deja un poema.", "Se abre el concurso de relatos."]],
  "club-teatro": ["🎭", "Teatro", ["Cambian el guion a último minuto.", "Falta el vestuario principal.", "Se apagan las luces en pleno estreno."]]
};
const $ = s => document.querySelector(s);
const el = (tag, txt, cls) => { const n = document.createElement(tag); if (txt) n.textContent = txt; if (cls) n.className = cls; return n; };
const pick = a => a[Math.floor(Math.random() * a.length)];
let place = "aula", turn = 0, replying = null, editing = null, me = null;
const db = () => window.FNAF?.state?.client;
window.ROL = { go: id => $(`[data-place="${id}"]`)?.click() };
const say = t => { $("#rolStatus").textContent = t; };
const nameOf = p => p.profiles?.character_name || p.profiles?.username || "Estudiante";
const button = (label, fn) => { const b = el("button", label); b.type = "button"; b.onclick = fn; return b; };

/* Barra «Respondiendo a… / Editando» */
function context(reply, edit) {
  const input = $("#rolText");
  if (editing && !edit) input.value = "";
  replying = reply; editing = edit;
  $("#rolContext").hidden = !reply && !edit;
  $("#rolContext span").textContent = edit ? "✏️ Editando tu mensaje" : reply ? `↩ ${nameOf(reply)}: ${reply.message.slice(0, 80)}` : "";
  $("#rolEvent").disabled = $("#rolDice").disabled = Boolean(edit);
  if (edit) input.value = edit.message;
  if (reply || edit) input.focus();
}
function avatar(p) {
  const initial = () => el("span", nameOf(p).charAt(0).toUpperCase(), "rol-avatar");
  const url = p.profiles?.avatar_url;
  if (!url || !/^https?:/i.test(url)) return initial();
  const img = el("img", "", "rol-avatar"); img.src = url; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
  img.onerror = () => img.replaceWith(initial());
  return img;
}
function outcome(n) { return n === 20 ? ["¡Éxito crítico!", "win"] : n >= 10 ? ["Lo logras", "win"] : n > 1 ? ["No te sale", "fail"] : ["¡Fallo desastroso!", "fail"]; }
function bubble(p, quoted) {
  const own = p.user_id === me, li = el("li", "", `rol-msg ${own ? "own " : ""}${p.kind}`); li.id = "rol-" + p.id;
  const card = el("div", "", "rol-bubble");
  const who = el("a", nameOf(p), "rol-who"); who.href = "?perfil=" + p.user_id;
  card.append(who);
  if (p.profiles?.username) card.append(el("small", " @" + p.profiles.username));
  if (p.reply_to) {
    const q = quoted[p.reply_to];
    card.append(button(q ? `${nameOf(q)}: ${q.message.slice(0, 90)}` : "Mensaje eliminado", () => {
      const t = $("#rol-" + p.reply_to); if (!t) return say("Ese mensaje es más antiguo.");
      t.scrollIntoView({ block: "nearest" }); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 1200);
    }));
    card.lastChild.className = "rol-quote";
  }
  if (p.kind === "evento") card.append(el("strong", "⚡ Evento en el colegio", "rol-tag"));
  card.append(el("p", p.message));
  if (p.kind === "dado" && p.roll) {
    const [label, cls] = outcome(p.roll), d = el("div", "", "rol-roll " + cls);
    d.append(el("b", String(p.roll)), el("span", label)); card.append(d);
  }
  card.append(el("small", (p.edited_at ? "editado · " : "") + new Date(p.created_at).toLocaleString("es", { dateStyle: "short", timeStyle: "short" }), "rol-time"));
  const actions = el("div", "", "rol-actions");
  actions.append(button("🪪 Ficha", () => window.ROL_X?.sheet(p.user_id, nameOf(p))));
  if (own && p.kind === "msg") actions.append(button("📰 Al periódico", () => window.ROL_X?.news(p.message)));
  actions.append(button("↩ Responder", () => context(p, null)));
  if (own && p.kind === "msg") actions.append(button("✏️ Editar", () => context(null, p)));
  if (own || window.FNAF.state.profile?.role === "admin") actions.append(button("🗑 Borrar", async e => {
    const b = e.currentTarget;
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "¿Seguro?"; return; }
    const r = await db().from("rol_posts").delete().eq("id", p.id); r.error ? say(r.error.message) : load();
  }));
  card.append(actions); li.append(avatar(p), card);
  return li;
}

/* Horario según la hora del visitante */
function period() {
  const d = new Date(), h = d.getHours();
  if (d.getDay() % 6 === 0) return "Fin de semana: actividades de clubes";
  return h < 7 ? "El colegio está cerrado" : h < 10 ? "Primeras clases" : h < 11 ? "Recreo" : h < 13 ? "Clases" : h < 14 ? "Almuerzo" : h < 17 ? "Clubes y talleres" : "Después de clases";
}
async function load() {
  const mine = ++turn, list = $("#rolFeed"), client = db();
  $("#rolClock").textContent = "Ahora: " + period();
  document.querySelectorAll("[data-place]").forEach(b => b.setAttribute("aria-pressed", b.dataset.place === place));
  list.replaceChildren();
  const user = client && (await client.auth.getSession()).data.session?.user;
  if (mine !== turn) return;
  $("#rolForm").hidden = !user;
  if (!user) return say("Inicia sesión para entrar al rol.");
  me = user.id;
  say("Cargando escena…");
  const cols = "id,user_id,message,created_at,kind,roll,reply_to,edited_at,profiles(username,character_name,avatar_url)";
  const { data, error } = await client.from("rol_posts").select(cols).eq("place", place).order("created_at", { ascending: false }).limit(30);
  if (mine !== turn) return;
  if (error) return say("No se pudo cargar la escena: " + error.message);
  const quoted = Object.fromEntries(data.map(p => [p.id, p]));
  const older = data.map(p => p.reply_to).filter(id => id && !quoted[id]);
  if (older.length) { const r = await client.from("rol_posts").select(cols).in("id", older); (r.data || []).forEach(p => quoted[p.id] = p); }
  if (mine !== turn) return;
  say(data.length ? "" : "Nadie ha empezado una escena aquí. ¡Abre tú la primera!");
  list.replaceChildren(...data.reverse().map(p => bubble(p, quoted)));
  list.scrollTop = list.scrollHeight;
}
function init() {
  const nav = $("#rolPlaces"); if (!nav) return;
  for (const [id, [icon, name]] of Object.entries(PLACES)) {
    const b = el("button", `${icon} ${name}`); b.type = "button"; b.dataset.place = id;
    b.onclick = () => { place = id; context(null, null); load(); };
    nav.append(b);
  }
  const input = $("#rolText");
  let busy = false;
  async function send(kind, message) {
    if (busy) return;
    busy = true;
    const table = db().from("rol_posts");
    const { error } = editing
      ? await table.update({ message }).eq("id", editing.id)
      : await table.insert({ place, message, kind, reply_to: replying?.id ?? null });
    busy = false;
    if (error) return say(error.message);
    if (!editing && kind === "msg") {
      window.FNAFHSWeeklyMissions?.track("rol_message");
  }
    if (kind !== "evento") input.value = "";
    editing = null; context(null, null); load();
  }
  $("#rolEvent").onclick = () => send("evento", pick(PLACES[place][2]));
  $("#rolDice").onclick = () => { const t = input.value.trim(); t ? send("dado", t) : say("Primero escribe qué intenta hacer tu personaje."); };
  $("#rolReload").onclick = load;
  $("#rolContext button").onclick = () => context(null, null);
  $("#rolForm").onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (t) send("msg", t); };
  /* Mapa de la portada: abre el rol en el lugar elegido */
  document.addEventListener("click", e => { const a = e.target.closest("[data-go]"); if (a) nav.querySelector(`[data-place="${a.dataset.go}"]`)?.click(); });
  $("#rolPlaces").addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const bs = [...nav.children], i = bs.indexOf(document.activeElement); bs[(i + (e.key === "ArrowRight" ? 1 : bs.length - 1)) % bs.length]?.focus(); } });
  const check = () => { if (location.hash === "#rol") load(); };
  addEventListener("hashchange", check);
  setTimeout(check, 800);
}
init();
})();
