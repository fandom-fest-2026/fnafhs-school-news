(() => {
  "use strict";
  const F = window.FNAF;
  if (!F) return;
  const { state, $, escapeHTML, safeProfileUrl, showError, setAuthMode, showModal, hideModal, setMessage, MAX_IMAGE_SIZE } = F;

  // ROLES MUSICALES
  // Para agregar un rol nuevo, añade una fila [clave, emoji, nombre] en su grupo.
  // La clave es lo que se guarda en la base de datos: no la cambies después.
  const ROLE_GROUPS = [
    { group: "Voces", items: [
      ["vocalista", "🎤", "Vocalista principal"], ["coros", "🎶", "Segunda voz / coros"],
      ["rapero", "🎙️", "Rapero / MC"], ["beatboxer", "🗣️", "Beatboxer"]
    ]},
    { group: "Cuerdas", items: [
      ["guitarra_electrica", "🎸", "Guitarrista eléctrico"], ["guitarra_acustica", "🎸", "Guitarrista acústico"],
      ["guitarra_ritmica", "🎸", "Guitarra rítmica"], ["bajista", "🎸", "Bajista"],
      ["ukelele", "🪕", "Ukelele"], ["banjo", "🪕", "Banjo"], ["mandolina", "🪕", "Mandolina"],
      ["charango", "🪕", "Charango"], ["violin", "🎻", "Violinista"], ["viola", "🎻", "Violista"],
      ["violonchelo", "🎻", "Violonchelista"], ["contrabajo", "🎻", "Contrabajista"], ["arpa", "🎼", "Arpista"]
    ]},
    { group: "Teclas", items: [
      ["piano", "🎹", "Pianista"], ["teclado", "🎹", "Tecladista / sintetizador"], ["organo", "🎹", "Organista"],
      ["acordeon", "🪗", "Acordeonista"], ["melodica", "🎹", "Melódica"]
    ]},
    { group: "Vientos", items: [
      ["saxofon", "🎷", "Saxofonista"], ["trompeta", "🎺", "Trompetista"], ["trombon", "🎺", "Trombonista"],
      ["tuba", "🎺", "Tubista"], ["corno", "📯", "Corno francés"], ["flauta", "🪈", "Flautista (traversa)"],
      ["flauta_dulce", "🪈", "Flauta dulce"], ["zampona", "🪈", "Zampoña / quena"], ["ocarina", "🪈", "Ocarina"],
      ["clarinete", "🎶", "Clarinetista"], ["oboe", "🎶", "Oboísta"], ["fagot", "🎶", "Fagotista"],
      ["armonica", "🎶", "Armonicista"], ["gaita", "🎶", "Gaitero"]
    ]},
    { group: "Percusión", items: [
      ["bateria", "🥁", "Baterista"], ["percusion", "🥁", "Percusionista"], ["cajon", "🥁", "Cajonero"],
      ["bongos", "🥁", "Bongosero"], ["congas", "🥁", "Conguero"], ["timbales", "🥁", "Timbalero"],
      ["pandereta", "🪘", "Panderetero"], ["maracas", "🪇", "Maraquero"], ["xilofono", "🎼", "Xilófono / marimba"],
      ["vibrafono", "🎼", "Vibráfono / glockenspiel"], ["campanas", "🔔", "Campanas / cencerro"],
      ["platillos", "🥁", "Platillos"], ["castanuelas", "🪘", "Castañuelas"], ["triangulo", "🔺", "Triangulista"]
    ]},
    { group: "Electrónica y creación", items: [
      ["dj", "🎧", "DJ"], ["productor", "🎛️", "Productor musical"], ["sampler", "🎛️", "Sampler / pads"],
      ["compositor", "✍️", "Compositor / letrista"], ["arreglista", "🎼", "Arreglista"]
    ]},
    { group: "Escena y equipo", items: [
      ["manager", "📋", "Director / mánager"], ["coreografo", "💃", "Coreógrafo / bailarín"],
      ["presentador", "🎩", "Presentador / showman"], ["mascota", "🐻", "Mascota / animatrónico del show"],
      ["sonido", "🔊", "Técnico de sonido"], ["luces", "💡", "Luces y escenario"],
      ["vestuario", "🧵", "Vestuario y estilismo"], ["video", "📸", "Fotografía y video"],
      ["promocion", "📣", "Redes y promoción"]
    ]}
  ];
  const ROLES = {};
  ROLE_GROUPS.forEach(g => g.items.forEach(([key, icon, label]) => { ROLES[key] = { icon, label }; }));

  function roleLabel(key) {
    const r = ROLES[key];
    return r ? `${r.icon} ${r.label}` : escapeHTML(key || "");
  }

  function roleOptions(selected, placeholder) {
    return `<option value="">${escapeHTML(placeholder)}</option>` + ROLE_GROUPS.map(g =>
      `<optgroup label="${escapeHTML(g.group)}">` +
      g.items.map(([k, i, l]) => `<option value="${k}"${k === selected ? " selected" : ""}>${i} ${escapeHTML(l)}</option>`).join("") +
      `</optgroup>`
    ).join("");
  }

  // ESTADO
  const B = { bands: [], members: [], profiles: {}, requests: [], error: "", loaded: false, tok: 0, uid: null, openId: null, logoFile: null, formSnapshot: null, filters: { q: "", role: "", open: false } };

  const uidNow = () => state.session?.user?.id || null;
  const myMembership = () => { const u = uidNow(); return u ? B.members.find(m => m.user_id === u) || null : null; };
  const bandById = id => B.bands.find(b => b.id === id) || null;
  const membersOf = id => B.members.filter(m => m.band_id === id).sort((a, b) => new Date(a.joined_at) - new Date(b.joined_at));
  const personName = id => { const p = B.profiles[id]; return p ? (p.character_name || p.username || "Estudiante") : "Estudiante"; };

  function bandError(e) {
    const code = String(e?.code || ""), msg = String(e?.message || "");
    if (code === "PGRST205" || code === "PGRST202" || code === "42P01" ||
        /could not find (the )?(table|function)/i.test(msg) || /relation .* does not exist/i.test(msg)) {
      return "Falta ejecutar supabase_bandas.sql en Supabase (SQL Editor).";
    }
    if (code === "23505") {
      return /name/i.test(msg)
        ? "Ya existe un grupo con ese nombre. Elige otro."
        : "Ya perteneces a un grupo. Sal de él para crear o unirte a otro.";
    }
    return showError(e);
  }

  // CARGA
  async function loadBands(force) {
    if (!state.client) return;
    // Caché de 30 s: evita repetir 3-4 consultas cada vez que se abre la pestaña.
    if (!force && B.loaded && B.at && Date.now() - B.at < 30000) { renderAll(); return; }
    B.at = Date.now();
    const tok = ++B.tok;
    const [bs, ms, rq] = await Promise.all([
      state.client.from("bands").select("*").order("created_at", { ascending: false }).limit(100),
      state.client.from("band_members").select("band_id,user_id,instrument,joined_at"),
      state.client.from("band_join_requests").select("*").eq("status","pending").order("created_at",{ascending:true}).limit(200)
    ]);
    if (tok !== B.tok) return;
    if (bs.error || ms.error) {
      console.warn("Error leyendo grupos:", bs.error || ms.error);
      B.error = bandError(bs.error || ms.error);
      B.bands = []; B.members = []; B.profiles = {}; B.requests=[];
    } else {
      B.error = "";
      B.bands = bs.data || [];
      B.members = ms.data || [];
      B.requests = rq.error ? [] : (rq.data || []);
      B.profiles = {};
      const ids = [...new Set([...B.members.map(m => m.user_id),...B.requests.map(r=>r.user_id)])];
      if (ids.length) {
        const { data } = await state.client.from("profiles").select("id,username,character_name,avatar_url,team").in("id", ids);
        if (tok !== B.tok) return;
        (data || []).forEach(p => { B.profiles[p.id] = p; });
      }
    }
    B.loaded = true;
    renderAll();
  }

  // RENDER
  function renderAll() {
    renderMine();
    renderGrid();
    renderDetail();
    renderProfileChip();
  }

  function renderRequests(){
    const box=$("#bandRequestsBox");if(!box)return;
    const mine=B.bands.filter(b=>b.leader_id===uidNow());
    const requests=B.requests.filter(r=>mine.some(b=>b.id===r.band_id));
    if(!requests.length){box.innerHTML="";return;}
    box.innerHTML=`<section class="band-pending-requests"><h3>Solicitudes para unirse</h3>${requests.map(r=>{
      const b=bandById(r.band_id),p=B.profiles[r.user_id]||{};
      return `<div class="band-request-card"><p><b>${escapeHTML(p.character_name||p.username||"Estudiante")}</b> quiere entrar en <b>${escapeHTML(b?.name||"tu banda")}</b><br><small>${roleLabel(r.instrument)} · ${escapeHTML(new Date(r.created_at).toLocaleString("es-PE"))}</small></p>
        <div class="band-request-actions"><button type="button" data-request-accept="${escapeHTML(r.id)}">Aceptar</button><button type="button" data-request-reject="${escapeHTML(r.id)}">Rechazar</button></div></div>`;
    }).join("")}</section>`;
  }

  function renderProfileChip() {
    const chip = $("#idBand");
    if (!chip) return;
    const m = myMembership();
    const b = m && bandById(m.band_id);
    renderRequests();
    chip.hidden = !b;
    if (b) chip.textContent = `♫ ${b.name}${b.leader_id === uidNow() ? " · Líder" : ""}`;
  }

  function avatarImg(person, fallback = "♪") {
    const url = safeProfileUrl(person?.avatar_url);
    return url ? `<img src="${escapeHTML(url)}" alt="" loading="lazy">` : `<span class="band-ph">${fallback}</span>`;
  }

  function renderMine() {
    const box = $("#myBandBox");
    if (!box) return;
    if (!state.session) {
      box.innerHTML = `<div class="band-mine-card"><div><b>¿Quieres tener tu propio grupo?</b><p>Inicia sesión para crear uno o unirte a uno existente.</p></div>
        <button class="button button-primary" type="button" data-b-act="login">Iniciar sesión</button></div>`;
      return;
    }
    if (!B.loaded) { box.innerHTML = `<div class="band-mine-card"><p>Cargando tus grupos…</p></div>`; return; }
    if (B.error) { box.innerHTML = ""; return; }
    const m = myMembership();
    const b = m && bandById(m.band_id);
    if (!b) {
      box.innerHTML = `<div class="band-mine-card"><div><b>Aún no tienes grupo</b>
        <p>Crea el tuyo y serás su líder, o explora los grupos de abajo y únete a uno. Solo puedes estar en un grupo a la vez.</p></div>
        <button class="button button-primary" type="button" data-b-act="create">♪ Crear mi grupo</button></div>
        <p class="form-message" id="myBandMsg" role="status"></p>`;
      return;
    }
    const leader = b.leader_id === uidNow();
    box.innerHTML = `<div class="band-mine-card is-in">
      <span class="band-mine-logo">${avatarImg({ avatar_url: b.avatar_url }, "♫")}</span>
      <div><small>${leader ? "★ ERES EL LÍDER DE" : "ERES INTEGRANTE DE"}</small><b>${escapeHTML(b.name)}</b>
        <p>Tu rol: ${roleLabel(m.instrument)} · ${membersOf(b.id).length}/${b.max_members} integrantes.
        ${leader ? "Como líder no puedes crear otro grupo." : "Para crear tu propio grupo primero debes salir de este."}</p></div>
      <div class="band-mine-actions">
        <button class="button button-primary" type="button" data-b-act="open-mine">Ver mi grupo</button>
        <button class="button button-quiet" type="button" data-b-act="leave">Salir</button>
      </div></div>
      <p class="form-message" id="myBandMsg" role="status"></p>`;
  }

  function bandCard(b) {
    const ms = membersOf(b.id);
    const full = ms.length >= b.max_members;
    const recruiting = b.is_open && !full;
    const mine = myMembership()?.band_id === b.id;
    const seeking = recruiting ? (b.seeking || []).slice(0, 4).map(k => `<span class="band-chip">${roleLabel(k)}</span>`).join("") : "";
    const logo = safeProfileUrl(b.avatar_url);
    return `<article class="band-card${mine ? " is-mine" : ""}" data-band-id="${escapeHTML(b.id)}">
      <div class="band-card-cover">${logo ? `<img src="${escapeHTML(logo)}" alt="" loading="lazy">` : `<span class="band-ph big">♫</span>`}
        <span class="band-tag ${recruiting ? "open" : "closed"}">${recruiting ? "Reclutando" : (full ? "Completo" : "Cerrado")}</span>
        ${mine ? '<span class="band-tag mine">TU GRUPO</span>' : ""}</div>
      <div class="band-card-body">
        <h4>${escapeHTML(b.name)}</h4>
        <p class="band-meta">${b.genre ? escapeHTML(b.genre) + " · " : ""}${ms.length}/${b.max_members} integrantes</p>
        <p class="band-desc">${escapeHTML((b.description || "Este grupo aún no tiene descripción.").slice(0, 120))}${(b.description || "").length > 120 ? "…" : ""}</p>
        ${seeking ? `<div class="band-chips"><small>Buscan:</small>${seeking}</div>` : ""}
        <button class="read-button" type="button" data-open-band="${escapeHTML(b.id)}">Ver grupo ↗</button>
      </div></article>`;
  }

  function renderGrid() {
    const grid = $("#bandsGrid"), status = $("#bandsStatus");
    if (!grid) return;
    if (!state.client) { grid.innerHTML = ""; return; }
    if (B.error) { status.textContent = ""; grid.innerHTML = `<div class="empty-state">No se pudieron cargar los grupos: ${escapeHTML(B.error)}</div>`; return; }
    if (!B.loaded) { status.textContent = "Cargando grupos…"; grid.innerHTML = ""; return; }
    const q = B.filters.q.trim().toLowerCase();
    const list = B.bands.filter(b => {
      const ms = membersOf(b.id);
      const recruiting = b.is_open && ms.length < b.max_members;
      if (q && !(`${b.name} ${b.genre || ""}`.toLowerCase().includes(q))) return false;
      if (B.filters.open && !recruiting) return false;
      if (B.filters.role && !(recruiting && (b.seeking || []).includes(B.filters.role))) return false;
      return true;
    });
    status.textContent = `${list.length} grupo${list.length === 1 ? "" : "s"} encontrado${list.length === 1 ? "" : "s"}.`;
    grid.innerHTML = list.length ? list.map(bandCard).join("")
      : `<div class="empty-state">${B.bands.length ? "Ningún grupo coincide con tu búsqueda." : "Todavía no hay grupos. ¡Crea el primero!"}</div>`;
  }

  function renderDetail() {
    const modal = $("#bandModal");
    if (!B.openId) return;
    const b = bandById(B.openId);
    if (!b) { B.openId = null; hideModal(modal); return; }
    const ms = membersOf(b.id);
    const me = myMembership();
    const uid = uidNow();
    const iAmLeader = b.leader_id === uid;
    const inThis = me && me.band_id === b.id;
    const full = ms.length >= b.max_members;
    const logo = safeProfileUrl(b.avatar_url);
    const social = safeProfileUrl(b.social_url);

    const memberRows = ms.map(m => {
      const p = B.profiles[m.user_id] || {};
      const isLeader = m.user_id === b.leader_id;
      const tools = iAmLeader && m.user_id !== uid
        ? `<span class="band-member-tools"><button type="button" class="band-mini" data-b-act="transfer" data-uid="${escapeHTML(m.user_id)}">Hacer líder</button><button type="button" class="band-mini danger" data-b-act="kick" data-uid="${escapeHTML(m.user_id)}">Expulsar</button></span>` : "";
      return `<li class="band-member${isLeader ? " is-leader" : ""}"><span class="member-avatar">${avatarImg(p, "♪")}</span>
        <span class="band-member-info"><b>${escapeHTML(personName(m.user_id))}${m.user_id === uid ? ' <span class="member-me">TÚ</span>' : ""}${isLeader ? ' <span class="member-rep">★ LÍDER</span>' : ""}</b>
        <small>${roleLabel(m.instrument)}${p.username ? " · @" + escapeHTML(p.username) : ""}</small></span>${tools}</li>`;
    }).join("");

    let actions;
    if (!state.session) {
      actions = `<p class="form-hint">Inicia sesión para unirte a este grupo.</p><button class="button button-primary" type="button" data-b-act="login">Iniciar sesión</button>`;
    } else if (inThis) {
      actions = `<div class="band-actions-row"><label>Mi rol en el grupo <select id="bandMyRole">${roleOptions(me.instrument, "Elige tu rol")}</select></label>
        <button class="button button-primary" type="button" data-b-act="role">Cambiar mi rol</button></div>
        <div class="band-actions-row">
        ${iAmLeader ? `<button class="button button-quiet" type="button" data-b-act="edit">✎ Editar grupo</button><button class="button button-quiet danger" type="button" data-b-act="disband">Disolver grupo</button>` : ""}
        <button class="button button-quiet" type="button" data-b-act="leave">Salir del grupo</button></div>`;
    } else if (me) {
      actions = `<p class="form-hint">Ya perteneces a otro grupo. Sal de él para poder unirte a este.</p>`;
    } else if (!b.is_open) {
      actions = `<p class="form-hint">Este grupo no está reclutando integrantes por ahora.</p>`;
    } else if (full) {
      actions = `<p class="form-hint">Este grupo ya está completo.</p>`;
    } else {
      actions = `<div class="band-actions-row"><label>¿Qué rol tendrás? <select id="bandJoinRole">${roleOptions("", "Elige tu rol")}</select></label>
        <button class="button button-primary" type="button" data-b-act="join">Solicitar ingreso</button></div>
        <p class="form-hint">Solo puedes estar en un grupo a la vez, y no podrás crear uno propio mientras estés en este.</p>`;
    }

    $("#bandDetail").innerHTML = `
      <div class="band-detail-head">
        <span class="band-detail-logo">${logo ? `<img src="${escapeHTML(logo)}" alt="Logo de ${escapeHTML(b.name)}">` : '<span class="band-ph big">♫</span>'}</span>
        <div><p class="eyebrow">${b.genre ? escapeHTML(b.genre).toUpperCase() : "GRUPO MUSICAL"}</p>
          <h2 class="band-detail-title">${escapeHTML(b.name)}</h2>
          <p class="band-meta">Líder: ${escapeHTML(personName(b.leader_id))} · ${ms.length}/${b.max_members} integrantes · creado el ${escapeHTML(new Date(b.created_at).toLocaleDateString("es-PE"))}</p>
          <span class="band-tag ${b.is_open && !full ? "open" : "closed"}">${b.is_open && !full ? "Reclutando" : (full ? "Completo" : "Cerrado")}</span></div>
      </div>
      <p class="band-detail-desc">${b.description ? escapeHTML(b.description) : "Este grupo aún no tiene descripción."}</p>
      ${social ? `<p><a class="text-link" href="${escapeHTML(social)}" target="_blank" rel="noopener noreferrer">Red social del grupo <span>↗</span></a></p>` : ""}
      ${b.is_open && !full && (b.seeking || []).length ? `<div class="band-chips"><small>Buscan:</small>${b.seeking.map(k => `<span class="band-chip">${roleLabel(k)}</span>`).join("")}</div>` : ""}
      <h3 class="band-sub">Integrantes</h3>
      <ul class="band-member-list">${memberRows}</ul>
      <div class="band-actions">${actions}<p class="form-message" id="bandMsg" role="status"></p></div>`;
  }

  function openBand(id) {
    B.openId = id;
    renderDetail();
    showModal($("#bandModal"));
  }

  function bandMsg(text, type = "info") {
    const detailOpen = $("#bandModal").classList.contains("open");
    const n = (detailOpen && $("#bandMsg")) || $("#myBandMsg") || $("#bandMsg");
    if (n) setMessage(n, text, type);
  }

  // ACCIONES
  async function rpc(name, args) {
    const { data, error } = await state.client.rpc(name, args || {});
    if (error) throw error;
    return data;
  }

  async function run(label, fn, okText) {
    try {
      await fn();
      await loadBands(true);
      if (okText) bandMsg(okText, "success");
    } catch (e) {
      console.error(label, e);
      bandMsg(bandError(e), "error");
    }
  }

  async function handleAction(btn) {
    const act = btn.dataset.bAct;
    const bid = B.openId;
    const me = myMembership();

    if (act === "login") { setAuthMode("login"); return; }
    if (act === "request-accept" || act === "request-reject") {
      const requestId=btn.dataset.requestId;
      const accept=act==="request-accept";
      if(!await F.askConfirm(accept?"¿Aceptar a este usuario en tu banda?":"¿Rechazar esta solicitud?","Gestionar solicitud"))return;
      await run("request",()=>rpc("respond_band_join_request",{p_request_id:requestId,p_accept:accept}),
        accept?"Solicitud aceptada. El usuario ya forma parte de la banda.":"Solicitud rechazada.");
      return;
    }

    if (act === "create") {
      if (!state.session) { setAuthMode("login"); return; }
      if (me) { bandMsg("Ya estás en un grupo. Sal de él para poder crear otro.", "error"); return; }
      openForm(null);
      return;
    }
    if (act === "open-mine") { if (me) openBand(me.band_id); return; }
    if (act === "edit") { const b = bandById(bid); if (b) openForm(b); return; }

    if (act === "join") {
      const role = $("#bandJoinRole")?.value;
      if (!role) { bandMsg("Elige tu rol antes de unirte.", "error"); return; }
      btn.disabled = true;
      await run("join", async () => {
        const {error}=await state.client.from("band_join_requests").insert({band_id:bid,user_id:uidNow(),instrument:role,status:"pending"});
        if(error)throw error;
      }, "Solicitud enviada. El líder debe aceptarte antes de que formes parte de la banda.");
      btn.disabled = false;
      return;
    }
    if (act === "role") {
      const role = $("#bandMyRole")?.value;
      if (!role) { bandMsg("Elige un rol.", "error"); return; }
      await run("role", () => rpc("set_instrument", { p_instrument: role }), "Rol actualizado.");
      return;
    }
    if (act === "leave") {
      const b = me && bandById(me.band_id);
      if (!b) return;
      const alone = membersOf(b.id).length === 1;
      const text = b.leader_id === uidNow()
        ? (alone ? "Eres el único integrante: si sales, el grupo se eliminará. ¿Continuar?"
                 : "Eres el líder: si sales, el liderazgo pasará al integrante más antiguo. ¿Continuar?")
        : "¿Salir de este grupo?";
      if (!await F.askConfirm(text,"Salir de la banda")) return;
      let result = "";
      await run("leave", async () => { result = await rpc("leave_band"); });
      if (result === "disbanded") B.openId = null;
      if (!B.error && !myMembership()) {
        if (B.openId && !bandById(B.openId)) hideModal($("#bandModal"));
        bandMsg(result === "disbanded" ? "El grupo se eliminó porque ya no quedaba nadie." : "Saliste del grupo. Ya puedes crear o unirte a otro.", "success");
      }
      return;
    }
    if (act === "disband") {
      const b = bandById(bid);
      if (!b || !await F.askConfirm(`¿Disolver «${b.name}» definitivamente? Todos los integrantes quedarán sin grupo.`,"Disolver banda")) return;
      try {
        const { data, error } = await state.client.from("bands").delete().eq("id", b.id).select("id");
        if (error) throw error;
        if (!data || !data.length) throw new Error("No se pudo disolver el grupo. Solo el líder puede hacerlo.");
        B.openId = null;
        hideModal($("#bandModal"));
        await loadBands(true);
        bandMsg("El grupo fue disuelto.", "success");
      } catch (e) { console.error(e); bandMsg(bandError(e), "error"); }
      return;
    }
    if (act === "kick") {
      const uid = btn.dataset.uid;
      if (!await F.askConfirm(`¿Expulsar a ${personName(uid)} del grupo?`,"Expulsar integrante")) return;
      await run("kick", () => rpc("kick_member", { p_user_id: uid }), "Integrante expulsado.");
      return;
    }
    if (act === "transfer") {
      const uid = btn.dataset.uid;
      if (!await F.askConfirm(`¿Ceder el liderazgo a ${personName(uid)}? Dejarás de ser líder.`,"Transferir liderazgo")) return;
      await run("transfer", () => rpc("transfer_leadership", { p_user_id: uid }), "Liderazgo cedido.");
    }
  }

  // FORMULARIO (crear / editar)
  function setLogoPreview(src) {
    const wrap = $("#bandLogoPreview");
    if (src) { $("img", wrap).src = src; wrap.hidden = false; } else { $("img", wrap).removeAttribute("src"); wrap.hidden = true; }
  }

  function bandFormSnapshot() {
    const f = $("#bandForm");
    const values = [...new FormData(f).entries()].filter(([key]) => key !== "id");
    const checks = [...$("#bandSeekBox").querySelectorAll('input[type="checkbox"]')]
      .map(c => [c.value, c.checked]);
    return JSON.stringify({ values, checks, logo: B.logoFile ? `${B.logoFile.name}:${B.logoFile.size}:${B.logoFile.lastModified}` : "" });
  }

  function bandFormDirty() {
    return B.formSnapshot !== null && bandFormSnapshot() !== B.formSnapshot;
  }

  async function closeBandForm(force = false) {
    if (!force && bandFormDirty()) {
      const discard = await F.askConfirm(
        "Tienes cambios sin guardar. ¿Quieres descartar lo escrito? Si eliges cancelar, seguirás editando el formulario.",
        "Cambios sin guardar"
      );
      if (!discard) return false;
    }
    hideModal($("#bandFormModal"));
    B.formSnapshot = null;
    B.logoFile = null;
    return true;
  }

  function openForm(band) {
    const f = $("#bandForm");
    f.reset();
    B.logoFile = null;
    f.elements.id.value = band ? band.id : "";
    $("#bandFormTitle").textContent = band ? "Editar mi grupo" : "Crear mi grupo";
    $("#bandFormIntro").textContent = band
      ? "Cambia los datos de tu grupo cuando quieras."
      : "Serás el líder. Recuerda: solo puedes estar en un grupo a la vez.";
    $("#bandFormSubmit").textContent = band ? "Guardar cambios" : "Crear grupo";
    $("#bandFormRoleWrap").hidden = !!band;
    $("#bandFormRole").required = !band;
    $("#bandFormRole").innerHTML = roleOptions("", "Elige tu rol");
    if (band) {
      f.elements.name.value = band.name || "";
      f.elements.genre.value = band.genre || "";
      f.elements.description.value = band.description || "";
      f.elements.social_url.value = band.social_url || "";
      f.elements.max_members.value = band.max_members;
      f.elements.is_open.checked = !!band.is_open;
      setLogoPreview(safeProfileUrl(band.avatar_url));
    } else {
      setLogoPreview("");
    }
    const seeking = new Set(band?.seeking || []);
    $("#bandSeekBox").querySelectorAll("input[type=checkbox]").forEach(c => { c.checked = seeking.has(c.value); });
    setMessage($("#bandFormMsg"), "");
    showModal($("#bandFormModal"));
    B.formSnapshot = bandFormSnapshot();
  }

  function buildSeekBox() {
    $("#bandSeekBox").innerHTML = ROLE_GROUPS.map(g =>
      `<div class="seek-group"><b>${escapeHTML(g.group)}</b><div>` +
      g.items.map(([k, i, l]) => `<label class="seek-chip"><input type="checkbox" value="${k}"><span>${i} ${escapeHTML(l)}</span></label>`).join("") +
      `</div></div>`).join("");
  }

  async function uploadLogo(file) {
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${uidNow()}/band-${crypto.randomUUID()}.${ext}`;
    const bucket = window.SUPABASE_STORAGE_BUCKET || "article-images";
    const { error } = await state.client.storage.from(bucket).upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
    if (error) throw error;
    return state.client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }

  async function submitForm(event) {
    event.preventDefault();
    const f = event.currentTarget;
    const msg = $("#bandFormMsg"), btn = $("#bandFormSubmit");
    if (!state.session) { setMessage(msg, "Inicia sesión primero.", "error"); return; }

    const id = f.elements.id.value;
    const name = f.elements.name.value.trim();
    const genre = f.elements.genre.value.trim();
    const description = f.elements.description.value.trim();
    const social = f.elements.social_url.value.trim();
    const max = parseInt(f.elements.max_members.value, 10);
    const isOpen = f.elements.is_open.checked;
    const seeking = [...$("#bandSeekBox").querySelectorAll("input:checked")].map(c => c.value);
    const role = f.elements.my_role.value;

    if (name.length < 3 || name.length > 40) { setMessage(msg, "El nombre debe tener entre 3 y 40 caracteres.", "error"); return; }
    if (description.length > 600) { setMessage(msg, "La descripción supera los 600 caracteres.", "error"); return; }
    if (social && !safeProfileUrl(social)) { setMessage(msg, "El enlace debe comenzar con https:// y ser una URL válida.", "error"); return; }
    if (!(max >= 2 && max <= 12)) { setMessage(msg, "El máximo de integrantes debe estar entre 2 y 12.", "error"); return; }
    if (!id && !role) { setMessage(msg, "Elige tu rol en el grupo.", "error"); return; }
    if (!id && myMembership()) { setMessage(msg, "Ya estás en un grupo. Sal de él para poder crear otro.", "error"); return; }
    if (id && max < membersOf(id).length) { setMessage(msg, "El máximo no puede ser menor que los integrantes actuales.", "error"); return; }
    const file = B.logoFile;
    if (file && (file.size > MAX_IMAGE_SIZE || !/^image\/(png|jpeg|webp|gif)$/.test(file.type))) {
      setMessage(msg, "La imagen debe ser JPG, PNG, WEBP o GIF y pesar máximo 5 MB.", "error"); return;
    }

    btn.disabled = true;
    setMessage(msg, id ? "Guardando…" : "Creando tu grupo…");
    try {
      let avatar = id ? (bandById(id)?.avatar_url || null) : null;
      if (file) avatar = await uploadLogo(file);
      else if ($("#bandLogoPreview").hidden) avatar = null; // el logo fue quitado

      let openId = id;
      if (id) {
        const { data, error } = await state.client.from("bands").update({
          name, genre: genre || null, description: description || null, social_url: social || null,
          avatar_url: avatar, seeking, is_open: isOpen, max_members: max
        }).eq("id", id).select("id");
        if (error) throw error;
        if (!data || !data.length) throw new Error("No se pudo guardar. Solo el líder puede editar el grupo.");
      } else {
        openId = await rpc("create_band", {
          p_name: name, p_description: description, p_genre: genre, p_avatar_url: avatar || "",
          p_social_url: social, p_seeking: seeking, p_is_open: isOpen, p_max: max, p_instrument: role
        });
      }
      B.formSnapshot = null;
      hideModal($("#bandFormModal"));
      await loadBands(true);
      if (openId) openBand(openId);
      bandMsg(id ? "¡Grupo actualizado!" : "¡Tu grupo está creado! Ahora eres su líder.", "success");
    } catch (e) {
      console.error("Error guardando grupo:", e);
      setMessage(msg, bandError(e), "error");
    } finally {
      btn.disabled = false;
    }
  }

  // INICIO
  function init() {
    buildSeekBox();
    $("#bandRoleFilter").innerHTML = roleOptions("", "Cualquier rol");

    $("#bandSearch").addEventListener("input", e => { B.filters.q = e.target.value; renderGrid(); });
    $("#bandRoleFilter").addEventListener("change", e => { B.filters.role = e.target.value; renderGrid(); });
    $("#bandOpenOnly").addEventListener("change", e => { B.filters.open = e.target.checked; renderGrid(); });

    $("#bandForm").addEventListener("submit", submitForm);
    $("#bandLogoFile").addEventListener("change", e => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > MAX_IMAGE_SIZE || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
        e.target.value = ""; B.logoFile = null;
        setMessage($("#bandFormMsg"), "La imagen debe ser JPG, PNG, WEBP o GIF y pesar máximo 5 MB.", "error");
        return;
      }
      B.logoFile = file;
      const reader = new FileReader();
      reader.onload = () => setLogoPreview(reader.result);
      reader.readAsDataURL(file);
    });
    $("#bandLogoRemove").addEventListener("click", () => { B.logoFile = null; $("#bandLogoFile").value = ""; setLogoPreview(""); });

    document.addEventListener("click", event => {
      const open = event.target.closest("[data-open-band]");
      if (open) { openBand(open.dataset.openBand); return; }
      const accept=event.target.closest("[data-request-accept]");
      const reject=event.target.closest("[data-request-reject]");
      if(accept||reject){handleAction({dataset:{bAct:accept?"request-accept":"request-reject",requestId:(accept||reject).dataset[accept?"requestAccept":"requestReject"]}});return;}
      const act = event.target.closest("[data-b-act]");
      if (act) handleAction(act);
    });

    $("#bandModal").addEventListener("click", e => {
      if (e.target === $("#bandModal")) { B.openId = null; hideModal($("#bandModal")); }
    });
    $("#bandFormModal").addEventListener("click", async e => {
      if (e.target === $("#bandFormModal")) await closeBandForm();
    });
    $("#bandFormModal").querySelector("[data-close]").addEventListener("click", closeBandForm);
    $("#bandModal").querySelector("[data-close]").addEventListener("click", () => { B.openId = null; });
    document.addEventListener("keydown", async e => {
      if (e.key === "Escape" && $("#bandFormModal").classList.contains("open")) {
        e.preventDefault();
        await closeBandForm();
      }
    });
  }

  let bandsChannel=null, bandsTimer=null;
  // Agrupa varios eventos seguidos en una sola recarga y espera si la pestaña está oculta.
  const reloadBandsSoon=()=>{
    clearTimeout(bandsTimer);
    bandsTimer=setTimeout(()=>{ if(document.hidden){ B.loaded=false; return; } loadBands(true); },2000);
  };
  function subscribeBands(){
    if(!state.client||bandsChannel)return;
    bandsChannel=state.client.channel("fnafhs-bands-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"bands"},reloadBandsSoon)
      .on("postgres_changes",{event:"*",schema:"public",table:"band_members"},reloadBandsSoon)
      .on("postgres_changes",{event:"*",schema:"public",table:"band_join_requests"},reloadBandsSoon)
      .subscribe();
  }
  F.onSession = () => {
    subscribeBands();
    const uid = uidNow();
    if (!B.loaded || uid !== B.uid) { B.uid = uid; loadBands(true); }
    else renderAll();
  };
  F.onBandsView = () => { subscribeBands(); if (B.loaded) loadBands(); };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
