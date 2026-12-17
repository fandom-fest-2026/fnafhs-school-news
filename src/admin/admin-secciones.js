/* Secciones del panel + escáner QR de insignias. */
(() => {
  const dash = document.querySelector('#adminDashboard'); if (!dash) return;
  const SECS = { pub: '📰 Publicaciones', com: '💬 Comentarios', eq: '👥 Equipos', comu: '🎨 Comunidad', qr: '📷 Escanear QR' };
  const MAP = { commentsModule: 'com', departmentAdminModule: 'eq', communityAdminTools: 'comu', qrModule: 'qr' };
  document.head.insertAdjacentHTML('beforeend', `<style>[data-sec]:not(.sec-on){display:none!important}
  .sec-nav{display:flex;gap:8px;overflow-x:auto;padding:8px 0;margin:12px 0}
  .sec-nav button,#qrModule button,#qrModule select{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid #8886;cursor:pointer;white-space:nowrap;font:inherit}
  .sec-nav [aria-selected=true]{background:#b3202a;color:#fff}#qrReader{max-width:420px;margin:12px 0}</style>`);
  const nav = document.createElement('nav'); nav.className = 'sec-nav'; nav.setAttribute('role', 'tablist');
  nav.innerHTML = Object.entries(SECS).map(([k, v]) => `<button type="button" role="tab" data-go="${k}">${v}</button>`).join('');
  const qr = document.createElement('section'); qr.id = 'qrModule';
  qr.innerHTML = `<h2>Entregar insignias</h2><label>Insignia <select id="qrBadge"></select></label> <button type="button" id="qrStart">Abrir cámara</button><div id="qrReader"></div><p id="qrMsg" role="status" aria-live="polite"></p><div id="qrGive"></div>`;
  (dash.querySelector('.admin-warning') || dash.firstElementChild).after(nav); dash.append(qr);
  const $ = s => qr.querySelector(s), msg = t => { $('#qrMsg').textContent = t; };
  let current = 'pub', scanner, db, busy = false;
  function paint() {
    [...dash.children].forEach(el => {
      if (el === nav || el.matches('.admin-title-row,.admin-warning')) return;
      const s = MAP[el.id] || 'pub'; el.dataset.sec = s; el.classList.toggle('sec-on', s === current);
    });
    nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.go === current));
  }
  async function stop() { const s = scanner; scanner = null; if (s) { try { await s.stop(); s.clear(); } catch {} } }
  nav.onclick = e => { const k = e.target.dataset.go; if (!k) return; current = k; paint(); if (k === 'qr') badges(); else stop(); };
  new MutationObserver(paint).observe(dash, { childList: true }); paint();
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.querySelector('#adminLogout')?.addEventListener('click', stop);
  async function badges() {
    db ||= window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    if ($('#qrBadge').options.length) return;
    const { data, error } = await db.from('fnsn_event_badges').select('key,name');
    if (error) return msg('No se pudieron cargar las insignias: ' + error.message);
    data.forEach(b => $('#qrBadge').add(new Option(b.name, b.key)));
  }
  const loadLib = () => window.Html5Qrcode ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';
    s.onload = ok; s.onerror = () => { s.remove(); no(new Error('sin conexión')); }; document.head.append(s);
  });
  async function onScan(text) {
    if (busy) return; busy = true; await stop();
    let id; try { id = new URL(text).searchParams.get('entregar'); } catch {}
    if (!/^[0-9a-f-]{36}$/i.test(id || '')) { busy = false; return msg('Ese QR no es de insignias. Vuelve a abrir la cámara.'); }
    const { data: p } = await db.from('profiles').select('username,character_name').eq('id', id).maybeSingle();
    busy = false;
    if (!p) return msg('El QR no corresponde a ningún usuario.');
    msg('');
    const give = $('#qrGive'), btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = `Entregar a ${p.character_name || p.username}`; give.replaceChildren(btn);
    btn.onclick = async () => {
      btn.disabled = true;
      const r = await db.rpc('fnsn_award_event_badge', { p_user: id, p_badge: $('#qrBadge').value });
      if (r.error) { btn.disabled = false; return msg('No se pudo entregar: ' + r.error.message); }
      msg(r.data === 'repetida' ? 'Este usuario ya tenía la insignia.' : '✅ Insignia entregada.'); give.replaceChildren();
    };
  }
  $('#qrStart').onclick = async () => {
    if (scanner) return;
    $('#qrGive').replaceChildren(); msg('Abriendo cámara…');
    try {
      await badges(); await loadLib(); scanner = new window.Html5Qrcode('qrReader');
      await scanner.start({ facingMode: 'environment' }, { fps: 8, qrbox: 220 }, onScan);
      msg('Apunta al QR del alumno.');
    } catch (e) { scanner = null; msg('No se pudo abrir la cámara. Usa HTTPS y permite el acceso. ' + (e.message || e)); }
  };
})();
