(() => {
"use strict";
/* Extras de rol: misiones, horario y asistencia, ficha de personaje, ranking y periódico.
   Cada bloque hace UNA consulta pequeña y se cachea para cuidar la base de datos. */
const $ = s => document.querySelector(s);
const el = (t, txt, c) => { const n = document.createElement(t); if (txt) n.textContent = txt; if (c) n.className = c; return n; };
const db = () => window.FNAF?.state?.client;
const lima = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
const cache = {};
const cached = async (key, ms, fn) => { const c = cache[key]; if (c && Date.now() - c.at < ms) return c.v; const v = await fn(); cache[key] = { v, at: Date.now() }; return v; };
const user = async () => (await db()?.auth.getSession())?.data.session?.user;

/* Horario según la hora de Lima */
const BLOCKS = [[7, 10, "primeras", "Primeras clases", "aula"], [10, 11, "recreo", "Recreo", "patio"], [11, 13, "clases", "Clases", "biblioteca"], [13, 14, "almuerzo", "Almuerzo", "cafeteria"], [14, 17, "clubes", "Clubes y talleres", "auditorio"]];
const block = () => { const h = +new Date().toLocaleString("en-GB", { timeZone: "America/Lima", hour: "2-digit", hour12: false }); return BLOCKS.find(b => h >= b[0] && h < b[1]); };

async function schedule(u) {
  const box = $("#rolSchedule"), b = block(); box.replaceChildren();
  if (!u) return;
  if (!b) return box.append(el("p", "🌙 El colegio está cerrado. Vuelve en horario de clases (7:00 a 17:00, hora de Lima)."));
  const done = await cached("att" + lima() + u.id, 60000, async () => (await db().from("rol_attendance").select("block").eq("day", lima())).data?.map(r => r.block) || []);
  box.append(el("p", `🔔 Ahora: ${b[3]}.`));
  const go = el("button", "Ir a este lugar"); go.type = "button"; go.onclick = () => window.ROL?.go(b[4]);
  const att = el("button", done.includes(b[2]) ? "✅ Ya pasaste lista" : "✋ Pasar lista"); att.type = "button"; att.disabled = done.includes(b[2]);
  att.onclick = async () => { att.disabled = true; const { error } = await db().from("rol_attendance").insert({ block: b[2] }); if (error && error.code !== "23505") { att.disabled = false; return alert(error.message); } delete cache["att" + lima() + u.id]; schedule(u); };
  box.append(go, att);
}

/* Misión semanal */
async function mission() {
  const box = $("#rolMission"), { data } = await cached("mis", 120000, async () => await db().rpc("rol_misiones")) || {};
  box.replaceChildren(); box.hidden = !data?.length; if (!data?.length) return;
  for (const m of data) {
    const d = el("div", "", "rol-mission" + (m.active ? "" : " done"));
    d.append(el("b", (m.active ? "🔎 Misión: " : "📜 Terminó: ") + m.title), el("p", m.body));
    if (m.active) d.append(el("small", "Termina el " + new Date(m.ends_at).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) + ". Investiga en los lugares del colegio."));
    if (m.reveal) d.append(el("p", "🗝 Desenlace: " + m.reveal, "rol-reveal"));
    box.append(d);
  }
}

/* Ficha de personaje: es la MISMA ficha del perfil (tabla fnsn_student_details).
   El formulario lo dibuja fnsn-campus.js dentro de #rolSheetForm; aquí solo se muestra la ficha de otros. */
const FIELDS = [["grade", "Curso / año"], ["department", "Departamento"], ["personality", "Personalidad"], ["fav_subject", "Materia favorita"], ["locker", "Casillero"], ["interests", "Intereses"], ["favorite_character", "Personaje favorito"], ["about", "Sobre mi personaje"]];
document.addEventListener("fnsn:ficha-saved", e => { delete cache["sh" + e.detail?.id]; });
async function sheet(id, name) {
  let dlg = $("#rolDialog"); if (!dlg) { dlg = el("dialog", "", "rol-dialog"); dlg.id = "rolDialog"; document.body.append(dlg); dlg.onclick = e => { if (e.target === dlg) dlg.close(); }; }
  const { data } = await cached("sh" + id, 300000, async () => await db().from("fnsn_student_public_details").select("age,grade,department,personality,fav_subject,locker,interests,favorite_character,about").eq("user_id", id).maybeSingle());
  dlg.replaceChildren(el("h3", "🪪 " + name));
  const rows = data ? [...(data.age ? [["age", "Edad"]] : []), ...FIELDS].filter(([k]) => data[k]) : [];
  if (!rows.length) dlg.append(el("p", "Este personaje aún no tiene ficha."));
  else for (const [k, label] of rows) { const p = el("p"); p.append(el("b", label + ": "), document.createTextNode(data[k])); dlg.append(p); }
  const x = el("button", "Cerrar"); x.type = "button"; x.onclick = () => dlg.close(); dlg.append(x); dlg.showModal();
}

/* Ranking de equipos */
async function ranking() {
  const { data } = await cached("rank", 300000, async () => await db().rpc("rol_ranking")) || {};
  for (const box of [$("#rolRank"), $("#homeRank")]) {
    if (!box) continue; box.replaceChildren(); box.hidden = !data?.length; if (!data?.length) continue;
    box.append(el("h3", "🏆 Equipos de la semana"));
    const ol = el("ol"); data.slice(0, 5).forEach(r => ol.append(el("li", `${r.team.charAt(0).toUpperCase() + r.team.slice(1)} · ${r.points} pts`))); box.append(ol);
  }
}

/* Periódico: lleva tu escena al formulario de colaboración */
function news(text) {
  const f = $("#articleForm"); if (!f) return;
  f.elements.title.value = "Lo que se vio en el colegio"; f.elements.content.value = "[Hecho ficticio del rol]\n\n" + text;
  location.hash = "#colabora";
}

/* Admin: crear misión */
async function admin(u) {
  const box = $("#rolAdmin"); if (!u) return (box.hidden = true);
  box.hidden = window.FNAF?.state?.profile?.role !== "admin"; if (box.hidden) return;
  $("#rolMissionForm").onsubmit = async e => { e.preventDefault(); const f = e.target, m = $("#rolMissionMsg");
    const { error } = await db().from("rol_missions").insert({ title: f.title.value.trim(), body: f.body.value.trim(), reveal: f.reveal.value.trim() || null, ends_at: new Date(f.ends.value).toISOString() });
    m.textContent = error ? error.message : "Misión publicada ✔"; if (!error) { f.reset(); delete cache.mis; mission(); } };
}

let ran = 0;
async function refresh() {
  if (!db()) return; const my = ++ran;
  if (location.hash === "#rol") { const u = await user(); if (my !== ran) return; await Promise.all([schedule(u), admin(u), u ? mission() : 0, u ? ranking() : 0]); }
  else if (["", "#inicio", "#portada", "#colegio"].includes(location.hash) && (await user())) ranking();
}
window.ROL_X = { sheet, news };
addEventListener("hashchange", refresh); setTimeout(refresh, 1200);
})();
