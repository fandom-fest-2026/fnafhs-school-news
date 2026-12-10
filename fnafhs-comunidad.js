/* FNAFHS Comunidad · funciones adicionales con consultas bajo demanda y sin Realtime */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const STORE = {theme:'fnafhs_theme', reminders:'fnafhs_event_reminders', session:'fnafhs_analytics_session'};
  let client=null, user=null, searchTimer=null, deferredInstall=null, loadedPoll=false, loadedEvents=false, loadedContests=false;
  const profile = () => window.FNAF?.state?.profile || null;
  const signedIn = () => !!(user?.id || window.FNAF?.state?.session?.user?.id);
  const uid = () => user?.id || window.FNAF?.state?.session?.user?.id || null;
  const notify = (msg) => { let n=$('#communityToast'); if(!n){n=document.createElement('div');n.id='communityToast';n.className='fc-toast';document.body.append(n);} n.textContent=msg; n.classList.add('show'); clearTimeout(n._t); n._t=setTimeout(()=>n.classList.remove('show'),3200); };
  const modal = (title, body) => { let m=$('#fcModal'); if(!m){m=document.createElement('div');m.id='fcModal';m.className='fc-modal';document.body.append(m);} m.innerHTML=`<section class="fc-dialog" role="dialog" aria-modal="true"><button class="fc-close" data-fc-close aria-label="Cerrar">×</button><h2>${esc(title)}</h2><div class="fc-dialog-body">${body}</div></section>`;m.classList.add('open'); };
  const closeModal = () => $('#fcModal')?.classList.remove('open');
  function applyTheme(){ const theme=localStorage.getItem(STORE.theme)==='light'?'light':'dark'; document.documentElement.dataset.fnafhsTheme=theme; delete document.documentElement.dataset.fnafhsText; }
  
function toolbar(){
  const host = $('#accountTools');

  if (!host || $('#fcToolbar')) return;

  const bar = document.createElement('div');

  bar.id = 'fcToolbar';
  bar.className = 'fc-account-tools';

  bar.innerHTML = `
    <button type="button"
      class="account-menu-item"
      data-fc="search">
      <span>⌕</span> Buscar
    </button>

    <button type="button"
      class="account-menu-item"
      data-fc="notifications">
      <span>♧</span> Notificaciones
      <i id="fcNoticeCount" hidden></i>
    </button>

    <button type="button"
      class="account-menu-item"
      data-fc="theme">
      <span>◐</span> Cambiar tema
    </button>
  `;

  host.append(bar);
}

function initAccountDropdown() {
  const dropdown = document.getElementById('accountDropdown');
  const trigger = document.getElementById('accountTrigger');

  if (!dropdown || !trigger) return;

  const close = () => {
    dropdown.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
  };

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();

    const open = dropdown.classList.toggle('is-open');

    trigger.setAttribute('aria-expanded', String(open));
  });

  dropdown.addEventListener('mouseenter', () => {
    dropdown.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  });

  dropdown.addEventListener('mouseleave', close);

  document.addEventListener('click', (event) => {
    if (!dropdown.contains(event.target)) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
}

  function searchDialog(){modal('Buscar en FNAFHS',`<label class="fc-field">Noticias, bandas, usuarios y departamentos<input id="fcSearchInput" type="search" maxlength="60" placeholder="Escribe al menos 2 caracteres…" autocomplete="off"></label><div id="fcSearchResults" class="fc-results"><p>Busca en todo el colegio desde un solo lugar.</p></div>`);$('#fcSearchInput')?.focus();}
  async function runSearch(q){const box=$('#fcSearchResults');if(!box||!client)return; q=q.trim();if(q.length<2){box.innerHTML='<p>Escribe al menos 2 caracteres.</p>';return;}box.innerHTML='<p>Buscando…</p>';const {data,error}=await client.rpc('fnafhs_global_search',{q});if(error){box.innerHTML='<p>No se pudo buscar. Comprueba que ejecutaste fnafhs_comunidad.sql.</p>';return;}box.innerHTML=data?.length?data.map(x=>{const attr=x.kind==='usuario'?'data-open-profile':x.kind==='noticia'?'data-open-article':x.kind==='banda'?'data-open-band':'';return attr?`<button type="button" class="fc-result" ${attr}="${esc(x.id)}"><small>${esc(x.kind)}</small><b>${esc(x.title)}</b><span>${esc(x.detail||'')}</span></button>`:`<a class="fc-result" href="${esc(x.href)}"><small>${esc(x.kind)}</small><b>${esc(x.title)}</b><span>${esc(x.detail||'')}</span></a>`;}).join(''):'<p>No encontramos resultados.</p>';}
  async function loadUnreadCount(){if(!signedIn()||!client)return;const {count,error}=await client.from('fnafhs_notifications').select('id',{count:'exact',head:true}).eq('recipient_id',uid()).is('read_at',null);if(error)return;const badge=$('#fcNoticeCount');if(badge){badge.hidden=!count;badge.textContent=count>9?'9+':String(count||0);}}
  async function loadNotifications(){const box=$('#fcNoticeList');if(!box)return;if(!signedIn()){box.innerHTML='<p>Inicia sesión para consultar tus avisos.</p>';return;}box.innerHTML='<p>Cargando…</p>';const {data,error}=await client.from('fnafhs_notifications').select('id,kind,message,target_type,target_id,created_at,read_at').eq('recipient_id',uid()).order('created_at',{ascending:false}).limit(20);if(error){box.innerHTML='<p>No se pudieron cargar los avisos.</p>';return;}box.innerHTML=data?.length?data.map(n=>`<button class="fc-notice ${n.read_at?'':'unread'}" data-notice="${n.id}" data-target="${esc(n.target_type||'')}" data-target-id="${esc(n.target_id||'')}"><b>${esc(n.message)}</b><small>${new Date(n.created_at).toLocaleString('es-PE')}</small></button>`).join(''):'<p>No tienes avisos todavía.</p>';await loadUnreadCount();}
  async function openNotifications(){modal('Campanita de avisos','<div id="fcNoticeList" class="fc-results"><p>Cargando…</p></div>');await loadNotifications();}
  async function report(targetType,targetId){if(!signedIn()){notify('Inicia sesión para reportar.');return;}if(!targetType||!targetId){notify('No se pudo identificar el contenido.');return;}modal('Reportar contenido',`<form id="fcReportForm" class="fc-form"><input type="hidden" name="target_type" value="${esc(targetType)}"><input type="hidden" name="target_id" value="${esc(targetId)}"><label>Motivo<select name="reason" required><option value="">Selecciona un motivo</option><option>Spam o publicidad</option><option>Acoso o insultos</option><option>Contenido inapropiado</option><option>Suplantación de identidad</option><option>Información personal</option><option>Otro</option></select></label><label>Detalles (opcional)<textarea name="details" maxlength="700" rows="3" placeholder="Explica brevemente el problema"></textarea></label><button class="fc-primary" type="submit">Enviar reporte</button><p id="fcReportMsg" role="status"></p></form>`);}
  function addReportButtons(root=document){root.querySelectorAll('[data-article-id]:not([data-fc-report-ready])').forEach(n=>{const id=n.dataset.articleId;if(!id)return;n.dataset.fcReportReady='1';const b=document.createElement('button');b.className='fc-report-link';b.type='button';b.dataset.reportType='article';b.dataset.reportId=id;b.textContent='⚑ Reportar noticia';n.parentElement?.append(b);});root.querySelectorAll('.comment-item:not([data-fc-report-ready])').forEach(n=>{const id=n.dataset.commentId;if(!id)return;n.dataset.fcReportReady='1';const b=document.createElement('button');b.className='fc-report-link';b.type='button';b.dataset.reportType='comment';b.dataset.reportId=id;b.textContent='⚑ Reportar';n.append(b);});root.querySelectorAll('.band-card[data-band-id]:not([data-fc-report-ready])').forEach(n=>{n.dataset.fcReportReady='1';const b=document.createElement('button');b.className='fc-report-link';b.type='button';b.dataset.reportType='band';b.dataset.reportId=n.dataset.bandId;b.textContent='⚑ Reportar banda';n.append(b);});root.querySelectorAll('[data-open-profile]:not([data-fc-report-ready])').forEach(n=>{n.dataset.fcReportReady='1';const b=document.createElement('button');b.className='fc-report-link';b.type='button';b.dataset.reportType='profile';b.dataset.reportId=n.dataset.openProfile;b.textContent='⚑';b.title='Reportar perfil';n.insertAdjacentElement('afterend',b);});}
function communitySection(){
  if($('#fcCommunity')) return;
  const main=$('main'); if(!main)return;
  const s=document.createElement('section');
  s.id='fcCommunity'; s.className='fc-community'; s.dataset.view='comunidad';
  if(document.body.dataset.apartado!=='comunidad')s.classList.add('is-off');
  s.innerHTML=`
    <div class="fc-community-head">
      <p class="eyebrow">✦ FNAFHS HIGH SCHOOL · PARTICIPA ✦</p>
      <h2>Vida de la comunidad</h2>
      <p>Un espacio para mostrar tu talento, conseguir reconocimientos y ayudar a decidir el futuro de FNAFHS.</p>
    </div>
    <div class="fc-community-grid fc-community-hub">
      <article class="fc-panel"><h3>🏅 Insignias oficiales</h3><p class="fc-panel-intro">Reconocimientos obtenidos por tus aportes y participación.</p><div id="fcBadges"><p>Inicia sesión para consultar tus insignias.</p></div></article>
      <article class="fc-panel"><h3>📊 Encuestas de la comunidad</h3><p class="fc-panel-intro">Tu opinión ayuda a elegir qué agregar o mejorar en la página.</p><div id="fcPoll"><p>Cargando encuestas…</p></div></article>
      <article class="fc-panel fc-wide"><div class="fc-panel-title-row"><div><h3>🎨 Galería de fanarts</h3><p class="fc-panel-intro">Obras compartidas por estudiantes de FNAFHS.</p></div><button type="button" class="fc-primary" id="fcPublishFanart">＋ Publicar fanart</button></div><div id="fcFanartGallery"><p>Cargando ilustraciones…</p></div></article>
      <article class="fc-panel fc-wide"><h3>🏆 Concursos y desafíos</h3><p class="fc-panel-intro">Actividades oficiales creadas por la administración.</p><div id="fcContests"><p>Cargando concursos…</p></div></article>
    </div>
    <div class="fc-events-footer"><a href="#inicio" class="fc-events-back">← Volver al inicio</a></div>`;
  main.appendChild(s);
}

  function eventsSection(){
  if($('#fcEventsPage')) return;

  const main = $('main');
  if(!main) return;

  const s = document.createElement('section');

  s.id = 'fcEventsPage';
  s.dataset.view = 'eventos';
  s.className = 'fc-community fc-events-page';

  s.innerHTML = `
    <div class="fc-community-head">

      <p class="eyebrow">✦ AGENDA ESCOLAR FNAFHS ✦</p>

      <h2>Calendario de eventos</h2>

      <p>
        Mantente al tanto de las actividades,
        celebraciones, torneos y encuentros
        de nuestra comunidad.
      </p>

    </div>

    <div class="fc-community-grid">

      <article class="fc-panel fc-wide">

        <h3>📅 Próximos eventos</h3>

        <p class="fc-events-description">
          Aquí encontrarás las próximas actividades
          publicadas por la administración.
        </p>

        <div id="fcEvents">
          <p>Cargando eventos...</p>
        </div>

      </article>

    </div>

    <div class="fc-events-footer">
      <a href="#inicio" class="fc-events-back">
        ← Volver al inicio
      </a>
    </div>
  `;

  main.appendChild(s);
}
  async function loadPoll(){if(loadedPoll||!client)return;loadedPoll=true;const box=$('#fcPoll');if(!box)return;const {data,error}=await client.from('fnafhs_weekly_polls').select('id,question,options,starts_at,ends_at').eq('active',true).lte('starts_at',new Date().toISOString()).gte('ends_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(1).maybeSingle();if(error||!data){box.innerHTML='<p>No hay una encuesta activa esta semana.</p>';return;}const {data:mine}=signedIn()?await client.from('fnafhs_poll_votes').select('option_index').eq('poll_id',data.id).eq('user_id',uid()).maybeSingle():{data:null};const opts=Array.isArray(data.options)?data.options:[];box.innerHTML=`<p><b>${esc(data.question)}</b></p>${mine?`<p>¡Tu voto ya fue registrado!</p>`:signedIn()?`<form id="fcPollForm" data-poll="${data.id}">${opts.map((o,i)=>`<label class="fc-option"><input type="radio" name="option" value="${i}" required>${esc(o)}</label>`).join('')}<button class="fc-primary" type="submit">Votar</button></form>`:'<p>Inicia sesión para votar.</p>'}`;}
  async function loadEvents(){if(loadedEvents||!client)return;loadedEvents=true;const box=$('#fcEvents');if(!box)return;const {data,error}=await client.from('fnafhs_events').select('id,title,description,starts_at,ends_at,location').gte('starts_at',new Date(Date.now()-86400000).toISOString()).order('starts_at').limit(8);if(error||!data?.length){box.innerHTML='<p>No hay eventos próximos publicados.</p>';return;}const reminders=JSON.parse(localStorage.getItem(STORE.reminders)||'[]');box.innerHTML=data.map(e=>`<div class="fc-event"><b>${esc(e.title)}</b><time>${new Date(e.starts_at).toLocaleString('es-PE',{dateStyle:'medium',timeStyle:'short'})}</time><small>${esc(e.location||e.description||'')}</small><button type="button" data-remind="${e.id}" data-title="${esc(e.title)}" data-date="${e.starts_at}" data-location="${esc(e.location||'')}" data-description="${esc(e.description||'')}">${reminders.includes(e.id)?'✓ Recordatorio guardado':'＋ Recordarme'}</button></div>`).join('');}
  async function loadContests(){
    if(!client)return;
    const box=$('#fcContests'); if(!box)return;
    const {data,error}=await client.from('fnafhs_fanart_contests').select('id,title,description,starts_at,ends_at,status').eq('status','open').order('ends_at').limit(12);
    if(error){box.innerHTML='<p>No se pudieron cargar los concursos.</p>';return;}
    box.innerHTML=data?.length?data.map(c=>`<article class="fc-contest"><div><b>${esc(c.title)}</b><p>${esc(c.description||'')}</p><small>Finaliza: ${new Date(c.ends_at).toLocaleDateString('es-PE')}</small></div><span class="fc-contest-status">Abierto</span></article>`).join(''):'<p>No hay concursos abiertos por ahora. ¡Vuelve pronto!</p>';
  }
  async function loadFanartGallery(){
    const box=$('#fcFanartGallery');if(!box||!client)return;
    const {data,error}=await client.from('fnafhs_fanart_entries').select('id,title,image_url,description,author_id,created_at').eq('status','approved').order('created_at',{ascending:false}).limit(36);
    if(error){box.innerHTML='<p>No se pudo cargar la galería. Verifica la migración SQL.</p>';return;}
    if(!data?.length){box.innerHTML='<p>Aún no hay fanarts publicados. ¡Puedes ser la primera persona en compartir uno!</p>';return;}
    const ids=[...new Set(data.map(x=>x.author_id).filter(Boolean))];
    let profiles={};
    if(ids.length){const {data:ps}=await client.from('profiles').select('id,character_name,username').in('id',ids);(ps||[]).forEach(x=>profiles[x.id]=x);}
    box.innerHTML=`<div class="fc-art-grid">${data.map(a=>{const pr=profiles[a.author_id]||{};const author=pr.character_name||pr.username||pr.full_name||'Estudiante FNAFHS';return `<article class="fc-art-card"><a href="${esc(a.image_url)}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(a.image_url)}" alt="${esc(a.title)}"></a><div><b>${esc(a.title)}</b><p>${esc(a.description||'')}</p><small>Por ${esc(author)}</small></div></article>`;}).join('')}</div>`;
  }
  const BADGE_CATALOG={
    first_article:['📰','Primera noticia','Publica tu primera noticia y consigue que la redacción la apruebe.','Automática'],
    seven_day_checkin:['🔥','Una semana presente','Registra tu asistencia durante siete días consecutivos.','Automática'],
    community_voice:['📣','Voz de la comunidad','Participa en cinco encuestas de la comunidad.','Automática'],
    fanart_creator:['🎨','Artista FNAFHS','Consigue que tu primer fanart sea aprobado y aparezca en la galería.','Automática'],
    founding_member:['⭐','Miembro fundador','Reconocimiento especial reservado a los primeros miembros.','Administración'],
    special_contributor:['💜','Colaborador especial','Reconocimiento otorgado por contribuciones extraordinarias.','Administración']
  };
  function badgeCards(earned){return Object.entries(BADGE_CATALOG).map(([key,b])=>{const got=earned.has(key);return `<article class="fc-badge-card ${got?'earned':'locked'}"><span class="fc-badge-icon">${b[0]}</span><div><b>${esc(b[1])}</b><p>${esc(b[2])}</p><small>${got?'✓ Desbloqueada':`🔒 ${esc(b[3])}`}</small></div></article>`;}).join('');}
  async function showBadgeCatalog(targetId){
    if(!client||!targetId)return;
    const {data,error}=await client.from('fnafhs_user_badges').select('badge_key,awarded_at').eq('user_id',targetId).order('awarded_at',{ascending:true});
    const earned=new Set((data||[]).map(x=>x.badge_key));
    const owner=targetId===uid();
    modal('Vitrina de insignias',`<p class="fc-badge-intro">${owner?'Tus logros en FNAFHS. ¡Sigue participando para desbloquear más!':'Reconocimientos que este estudiante ha conseguido en la comunidad.'}</p><div class="fc-badge-catalog">${badgeCards(earned)}</div><p class="fc-badge-foot">Las insignias automáticas se entregan al cumplir los objetivos y las especiales son otorgadas por administración.</p>`);
    if(error)$('#fcModal .fc-dialog-body').innerHTML='<p>No se pudieron consultar las insignias. Inténtalo de nuevo.</p>';
  }
  async function loadBadgesFor(targetId,container,slot){
    if(!targetId||!container||!client||container.dataset.fcBadgesFor===targetId)return;
    container.dataset.fcBadgesFor=targetId;
    const {data}=await client.from('fnafhs_user_badges').select('badge_key').eq('user_id',targetId);
    const earned=new Set((data||[]).map(b=>b.badge_key));
    // Las insignias solo se muestran en la vitrina del perfil, nunca en el carnet.
    if(slot!=='profile')return;
    const button=container.querySelector('[data-open-badges]');
    if(button)button.innerHTML=`🏅 Ver vitrina de insignias · ${earned.size}/${Object.keys(BADGE_CATALOG).length}`;
    loadPublicProfileStats(targetId,container);
  }
  async function loadPublicProfileStats(targetId,container){
    const box=container.querySelector(`[data-profile-stats="${CSS.escape(targetId)}"]`);if(!box||box.dataset.loaded)return;box.dataset.loaded='1';
    const [articles,fanarts,badges]=await Promise.all([
      client.from('articles').select('id',{count:'exact',head:true}).eq('author_id',targetId).eq('status','published'),
      client.from('fnafhs_fanart_entries').select('id',{count:'exact',head:true}).eq('author_id',targetId).eq('status','approved'),
      client.from('fnafhs_user_badges').select('id',{count:'exact',head:true}).eq('user_id',targetId)
    ]);
    const vals=[articles.count??0,fanarts.count??0,badges.count??0];
    box.innerHTML=vals.map((v,i)=>`<span><b>${v}</b><small>${['Noticias','Fanarts','Insignias'][i]}</small></span>`).join('');
  }
  async function loadBadges(){const box=$('#fcBadges');if(!box||!signedIn()){if(box)box.innerHTML='<p>Inicia sesión para ver tus logros.</p>';return;}const {data,error}=await client.from('fnafhs_user_badges').select('badge_key,awarded_at').eq('user_id',uid()).order('awarded_at');if(error){box.innerHTML='<p>No se pudieron cargar las insignias.</p>';return;}const labels=BADGE_CATALOG;box.innerHTML=data?.length?data.map(b=>{const x=labels[b.badge_key]||['🏅',b.badge_key,'Logro desbloqueado'];return `<span class="fc-badge" title="${esc(x[2])}">${x[0]} ${esc(x[1])}</span>`;}).join(''):'<p>Aún no tienes insignias. ¡Tu primera noticia puede ser el comienzo!</p>';}
  async function dailyCheckin(){if(!signedIn())return;const now=new Date(),today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);const before=await client.from('fnafhs_user_badges').select('id',{count:'exact',head:true}).eq('user_id',uid()).eq('badge_key','seven_day_checkin');const {error}=await client.from('fnafhs_checkins').upsert({user_id:uid(),checkin_date:today},{onConflict:'user_id,checkin_date',ignoreDuplicates:true});if(error){console.warn('[FNAFHS] No se pudo registrar asistencia:',error.message);return;}const after=await client.from('fnafhs_user_badges').select('id',{count:'exact',head:true}).eq('user_id',uid()).eq('badge_key','seven_day_checkin');if(!before.count&&after.count)notify('¡Insignia desbloqueada: Una semana presente!');loadBadges();}
  function analytics(){if(!client)return;let key=localStorage.getItem(STORE.session);if(!key){key=(crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`);localStorage.setItem(STORE.session,key);}const day=new Date().toISOString().slice(0,10);const seen=JSON.parse(sessionStorage.getItem('fnafhs_analytics_seen')||'{}');const write=(type,section)=>{const k=`${day}:${type}:${section}`;if(seen[k])return;seen[k]=1;sessionStorage.setItem('fnafhs_analytics_seen',JSON.stringify(seen));client.from('fnafhs_analytics').upsert({session_key:key,event_date:day,event_type:type,section},{onConflict:'session_key,event_date,event_type,section',ignoreDuplicates:true}).then(()=>{});};write('visit','all');const track=()=>{const sec=(location.hash||'#inicio').slice(1).replace(/[^a-z0-9_-]/gi,'').slice(0,50)||'inicio';write('section',sec);};track();window.addEventListener('hashchange',track,{passive:true});}
  function installSetup(){window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;const b=$('#fcInstall');if(b)b.hidden=false;});window.addEventListener('appinstalled',()=>{deferredInstall=null;const b=$('#fcInstall');if(b)b.hidden=true;notify('¡FNAFHS quedó instalada!');});}
  function bind(){
    /* En escritorio los desplegables se abren con hover, no quedan fijados por un clic. */
    document.addEventListener('click',e=>{
      const parent=e.target.closest('#mainNav .nav-parent');
      if(parent && window.matchMedia('(min-width: 721px)').matches){
        e.preventDefault(); e.stopImmediatePropagation();
      }
    },true);
    document.addEventListener('click',async e=>{const b=e.target.closest('[data-fc]');if(b){const a=b.dataset.fc;if(a==='search')searchDialog();if(a==='notifications')openNotifications();if(a==='theme'){localStorage.setItem(STORE.theme,document.documentElement.dataset.fnafhsTheme==='light'?'dark':'light');applyTheme();}if(a==='install'){if(deferredInstall){const promptEvent=deferredInstall;deferredInstall=null;await promptEvent.prompt();const choice=await promptEvent.userChoice;if(choice?.outcome==='accepted')b.hidden=true;}else notify('La instalación no está disponible ahora en este navegador. Prueba desde el menú del navegador: Instalar aplicación.');}return;}
      const rep=e.target.closest('[data-report-type]');if(rep){report(rep.dataset.reportType,rep.dataset.reportId);return;}
      const badgeButton=e.target.closest('[data-open-badges]');if(badgeButton){showBadgeCatalog(badgeButton.dataset.openBadges);return;}
      const notice=e.target.closest('[data-notice]');if(notice){await client.from('fnafhs_notifications').update({read_at:new Date().toISOString()}).eq('id',notice.dataset.notice).eq('recipient_id',uid());if(notice.dataset.target==='article')location.hash='#noticias';else if(notice.dataset.target==='band')location.hash='#bandas';else if(notice.dataset.target==='department')location.hash='#colegio';notice.classList.remove('unread');return;}
      const remind=e.target.closest('[data-remind]');if(remind){const list=JSON.parse(localStorage.getItem(STORE.reminders)||'[]');if(!list.includes(remind.dataset.remind))list.push(remind.dataset.remind);localStorage.setItem(STORE.reminders,JSON.stringify(list));remind.textContent='✓ Recordatorio guardado';const start=new Date(remind.dataset.date),end=new Date(start.getTime()+3600000),fmt=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),icsText=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//FNAFHS//Eventos//ES\r\nBEGIN:VEVENT\r\nUID:${remind.dataset.remind}@fnafhs\r\nDTSTAMP:${fmt(new Date())}\r\nDTSTART:${fmt(start)}\r\nDTEND:${fmt(end)}\r\nSUMMARY:${(remind.dataset.title||'Evento FNAFHS').replace(/[\\,;]/g,'\\$&')}\r\nDESCRIPTION:${(remind.dataset.description||'Evento de FNAFHS').replace(/[\\,;]/g,'\\$&')}\r\nLOCATION:${(remind.dataset.location||'').replace(/[\\,;]/g,'\\$&')}\r\nBEGIN:VALARM\r\nTRIGGER:-PT15M\r\nACTION:DISPLAY\r\nDESCRIPTION:Evento FNAFHS en 15 minutos\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR`;const blob=new Blob([icsText],{type:'text/calendar;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='recordatorio-fnafhs.ics';a.click();URL.revokeObjectURL(url);notify('Se descargó el recordatorio .ics. Ábrelo para añadirlo a tu calendario.');return;}
      const publish=e.target.closest('#fcPublishFanart');if(publish){if(!signedIn()){notify('Inicia sesión para publicar tu fanart.');return;}modal('Publicar fanart',`<form id="fcFanForm" class="fc-form"><label>Título de tu obra<input name="title" required maxlength="100"></label><label>Enlace directo de la imagen<input name="image_url" type="url" required maxlength="1000" placeholder="https://…"></label><label>Descripción<textarea name="description" maxlength="500"></textarea></label><button class="fc-primary">Enviar a revisión</button><p>Tu obra aparecerá en la galería cuando un administrador la apruebe.</p></form>`);return;}
      const vote=e.target.closest('[data-art-vote]');if(vote){if(!signedIn()){notify('Inicia sesión para votar.');return;}const {error}=await client.from('fnafhs_fanart_votes').insert({entry_id:vote.dataset.artVote,user_id:uid()});notify(error?(error.code==='23505'?'Ya votaste por esta obra.':'No se pudo registrar tu voto.'):'¡Voto registrado!');}
    });
    document.addEventListener('input',e=>{if(e.target.id==='fcSearchInput'){clearTimeout(searchTimer);searchTimer=setTimeout(()=>runSearch(e.target.value),450);}});
    document.addEventListener('submit',async e=>{if(e.target.id==='fcReportForm'){e.preventDefault();const f=new FormData(e.target);const msg=$('#fcReportMsg');const {error}=await client.from('fnafhs_reports').insert({reporter_id:uid(),target_type:f.get('target_type'),target_id:f.get('target_id'),reason:f.get('reason'),details:f.get('details')||''});if(error){msg.textContent='No se pudo enviar el reporte. Inténtalo más tarde.';return;}closeModal();notify('Reporte enviado al equipo de administración.');}
      if(e.target.id==='fcPollForm'){e.preventDefault();if(!signedIn()){notify('Inicia sesión para votar.');return;}const idx=Number(new FormData(e.target).get('option'));const {error}=await client.from('fnafhs_poll_votes').insert({poll_id:e.target.dataset.poll,user_id:uid(),option_index:idx});notify(error?'No se pudo registrar el voto (quizá ya votaste).':'¡Gracias por participar!');loadedPoll=false;loadPoll();}
      if (!error) {
        window.FNAFHSWeeklyMissions?.track("poll_vote");
    }
      if(e.target.id==='fcFanForm'){e.preventDefault();if(!signedIn())return;const f=new FormData(e.target);const url=String(f.get('image_url')||'');if(!/^https:\/\//i.test(url)){notify('Usa un enlace seguro que comience con https://');return;}const {error}=await client.from('fnafhs_fanart_entries').insert({contest_id:null,author_id:uid(),title:f.get('title'),image_url:url,description:f.get('description')||'',status:'pending'});if(error){notify('No se pudo enviar el fanart. Verifica la migración SQL y que el enlace sea válido.');return;}closeModal();notify('¡Fanart enviado! Quedará pendiente de revisión.');loadFanartGallery();}
      window.FNAFHSWeeklyMissions?.track("fanart");
    });
    document.addEventListener('click',e=>{if(e.target.closest('[data-fc-close]')||e.target.id==='fcModal')closeModal();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
  }

async function start() {
  applyTheme();
  toolbar();

  initAccountDropdown();
  communitySection();
  eventsSection();

  installSetup();
  bind();

  // Obtener el cliente de Supabase
  const api = window.FNAF;

  if (!api?.state?.client) {
    console.warn('[FNAFHS] Cliente Supabase no disponible.');
    return;
  }

  client = api.state.client;

  // Recuperar sesión actual
  const { data, error } = await client.auth.getSession();

  if (error) {
    console.error('[FNAFHS] Error recuperando sesión:', error);
  }

  user = data?.session?.user || null;

  if (user) {
    dailyCheckin();
    loadUnreadCount();
  }

  // Funciones que necesitan Supabase
  analytics();
  loadPoll();
  loadEvents();
  loadContests();
  loadBadges();

  // Detectar cambios de sesión
  client.auth.onAuthStateChange((event, session) => {
    user = session?.user || null;

    if (user) {
      dailyCheckin();
      loadBadges();
      loadUnreadCount();
    } else {
      const nb = $('#fcNoticeCount');

      if (nb) nb.hidden = true;

      loadedPoll = false;
      loadPoll();
      loadBadges();
    }
  });

  // Detectar nuevos elementos para añadir botones de reporte
  const obs = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      mutation.addedNodes.forEach(node => {
        if (node.nodeType === 1) {
          addReportButtons(node);
        }
      });
    });
  });

  obs.observe(document.body, {
    childList: true,
    subtree: true
  });

  addReportButtons();

  // Detectar perfiles abiertos
  let publicProfileId = null;

  document.addEventListener('click', e => {
    const p = e.target.closest('[data-open-profile]');

    if (p) {
      publicProfileId = p.dataset.openProfile;
    }
  }, true);

  const profileObserver = new MutationObserver(() => {
    const target = $('#publicProfileContent');

    if (target && publicProfileId && target.children.length) {
      loadBadgesFor(publicProfileId, target, 'profile');
    }

  });

  const pp = $('#publicProfileContent');
  const ci = $('#carnetSoloInner');

  if (pp) {
    profileObserver.observe(pp, {
      childList: true,
      subtree: true
    });
  }

  if (ci) {
    profileObserver.observe(ci, {
      childList: true,
      subtree: true
    });
  }


  console.info('[FNAFHS] Comunidad inicializada correctamente.');
}

  document.addEventListener('DOMContentLoaded',start);
})();
