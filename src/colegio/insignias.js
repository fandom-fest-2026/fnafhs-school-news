/* Insignias de evento: el alumno muestra su QR y un admin lo escanea con la cámara. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const target = new URLSearchParams(location.search).get('entregar');
  let db;

  async function render() {
    const list = $('#badgeList'), qr = $('#badgeQr'), give = $('#badgeGive');
    if (!list || !db) return;
    const user = (await db.auth.getSession()).data?.session?.user;
    const [all, mine] = await Promise.all([
      db.from('fnsn_event_badges').select('key,name,description,image_path'),
      user ? db.from('fnsn_user_event_badges').select('badge_key').eq('user_id', user.id) : { data: [] }
    ]);
    if (all.error) { list.textContent = 'No se pudieron cargar las insignias. Falta ejecutar docs/insignias-y-sobres.sql.'; return; }
    const have = new Set((mine.data || []).map(x => x.badge_key));
    list.innerHTML = all.data.map(b => `<article class="badge-item${have.has(b.key) ? '' : ' locked'}"><img src="${esc(b.image_path)}" alt=""><h3>${esc(b.name)}</h3><p>${esc(b.description)}</p><b>${have.has(b.key) ? '✅ Obtenida' : '🔒 Solo en el evento'}</b></article>`).join('');

    qr.innerHTML = '';
    if (!user) qr.textContent = 'Inicia sesión para ver tu QR personal.';
    else if (window.QRCode) {
      qr.innerHTML = '<h3>Tu QR personal</h3><p>Muéstralo a un administrador en el evento.</p><div class="badge-qr-code"></div>';
      new window.QRCode(qr.querySelector('div'), { text: `${location.origin}${location.pathname}?entregar=${user.id}#insignias`, width: 200, height: 200 });
    }

    give.hidden = true;
    if (!target || !UUID.test(target)) return;
    give.hidden = false;
    const me = user ? await db.from('profiles').select('role').eq('id', user.id).maybeSingle() : null;
    if (me?.data?.role !== 'admin') { give.textContent = 'Para entregar esta insignia, inicia sesión con una cuenta de administrador en este celular.'; return; }
    const p = (await db.from('profiles').select('username,character_name').eq('id', target).maybeSingle()).data;
    if (!p) { give.textContent = 'Este QR no corresponde a ningún usuario.'; return; }
    give.innerHTML = `<h3>Entregar a ${esc(p.character_name || p.username)}</h3><p>Usuario: ${esc(p.username)}</p><select id="badgePick">${all.data.map(b => `<option value="${esc(b.key)}">${esc(b.name)}</option>`).join('')}</select> <button type="button" class="button button-primary" id="badgeConfirm">Entregar insignia</button><p role="status" id="badgeMsg"></p>`;
    $('#badgeConfirm').onclick = async e => {
      const btn = e.currentTarget; btn.disabled = true;
      const r = await db.rpc('fnsn_award_event_badge', { p_user: target, p_badge: $('#badgePick').value });
      $('#badgeMsg').textContent = r.error ? 'No se pudo entregar: ' + r.error.message
        : r.data === 'repetida' ? 'Este usuario ya tenía la insignia.' : '✅ Insignia entregada. Ya puedes escanear al siguiente.';
      btn.disabled = false;
    };
  }

  let tries = 0;
  function init() {
    db = window.FNAF?.state?.client;
    if (!db) { if (tries++ < 80) setTimeout(init, 150); return; }
    render();
    db.auth.onAuthStateChange(() => setTimeout(render, 0));
    addEventListener('hashchange', () => { if (location.hash === '#insignias') render(); });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
