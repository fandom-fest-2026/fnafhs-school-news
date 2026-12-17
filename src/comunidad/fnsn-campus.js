(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const DAY=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const monthKey=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;};
  const characters=[
    ['Freddy','Los Animatrónicos','Positivo, leal y dispuesto a ayudar.','comun','Freedy.png',['support','loyal','lead']],
    ['Bonnie','Los Animatrónicos','Tranquilo, creativo y soñador.','especial','bonnie.png',['creative','calm','dream']],
    ['Chica','Los Animatrónicos','Enérgica, entusiasta y organizada.','raro','ann_chica.png',['energy','organize','support']],
    ['Foxy','Los Animatrónicos','Reservado, impulsivo y muy fiel.','especial','foxy.png',['loyal','bold','independent']],
    ['Golden Freddy','Los Animatrónicos','Carismático, seguro y de espíritu libre.','epico','golden.png',['bold','creative','independent']],
    ['Joy','Los Toys','Dulce, amable y sociable.','comun','joy.png',['support','social','empathy']],
    ['Meg (Mangle)','Los Toys','Protectora, firme y comprometida.','raro','meg.png',['protect','loyal','lead']],
    ['Bon','Los Toys','Esforzado, sensible y detallista.','especial','bon.png',['organize','empathy','creative']],
    ['Deuz','Los Nightmares','Líder estratégico y protector.','epico','deuz.png',['lead','strategy','protect']],
    ['Onnie','Los Nightmares','Impulsivo, bromista y directo.','comun','onnie.png',['energy','humor','bold']],
    ['Maggie','Los Nightmares','Sarcástica, observadora y reservada.','raro','maggie.png',['strategy','calm','independent']],
    ['Oxy','Los Nightmares','Competitivo, leal y lleno de actitud.','especial','oxy.png',['competitive','loyal','energy']],
    ['Fred','Alter ego de Freddy','Seguro, sarcástico y audaz.','legendario','shadow.png',['bold','humor','independent']],
    ['Puppet','Grupo de Mai y Puppet','Creativo, místico y fuera de lo común.','epico','puppet.png',['creative','dream','independent']],
    ['Mai','Grupo de Mai y Puppet','Creativa, divertida y original.','especial','may.png',['creative','social','energy']],
    ['Towntrap','Organizadores','Entusiasta, amigable y aventurero.','raro','towntrap.png',['energy','social','bold']],
    ['Abby','Los Funtime','Expresiva, imaginativa y entusiasta.','especial','abby.png',['creative','social','energy']],
    ['Félix','Los Funtime','Seguro, glamoroso y protector.','raro','felix.png',['bold','protect','social']],
    ['Fede','Los Funtime','Amable, empático y buen compañero.','comun','fede.png',['empathy','support','calm']],
    ['Lily','Los Funtime','Inteligente, organizada y analítica.','especial','lily.png',['organize','strategy','calm']],
    ['Loon','Idol Dúo Music','Tímido, dulce y dedicado.','comun','loon.png',['calm','empathy','creative']],
    ['Usagi Bon','Idol Dúo Music','Valiente, competitiva y aventurera.','epico','usagi.png',['bold','competitive','protect']],
    ['Spring','Los Toys','Optimista, trabajador y resiliente.','especial','spring.png',['support','energy','loyal']],
    ['Toddy','Los Toys / Nightmares','Elegante, competitiva y expresiva.','raro','toddy.png',['competitive','social','bold']],
    ['Eak','Comité','Práctico, directo y leal.','especial','eak.png',['loyal','strategy','independent']],
    ['Owynn','Villanos','Excéntrico, teatral e impredecible.','legendario','owynn.png',['creative','strategy','bold']],
    ['Cami','Villanos','Misteriosa, reservada y enfocada.','epico','cami.png',['strategy','calm','independent']]
  ];
  const questions=[
    ['Cuando tu equipo tiene un problema, tú…',[['support','Ayudas y animas a todos.'],['strategy','Analizas la situación antes de actuar.'],['bold','Tomas la iniciativa sin miedo.'],['creative','Propones una idea inesperada.']]],
    ['En tu tiempo libre prefieres…',[['creative','Crear, dibujar o imaginar historias.'],['social','Compartir tiempo con otras personas.'],['calm','Disfrutar de un momento tranquilo.'],['energy','Buscar una aventura o actividad.']]],
    ['¿Qué valoras más en una amistad?',[['loyal','La lealtad y la confianza.'],['empathy','La comprensión y la empatía.'],['humor','El humor y las bromas.'],['protect','Cuidarnos mutuamente.']]],
    ['Ante un reto nuevo…',[['competitive','Me esfuerzo por superarme.'],['organize','Hago un plan y sigo cada paso.'],['independent','Busco mi propio camino.'],['dream','Dejo volar mi imaginación.']]],
    ['¿Qué frase te representa mejor?',[['lead','Puedo guiar al grupo cuando hace falta.'],['energy','¡Siempre hay energía para algo nuevo!'],['calm','Observo primero y hablo cuando es necesario.'],['creative','No hay una sola forma de hacer las cosas.']]]
  ];
  const mapInfo={entrada:['Entrada principal','El punto de bienvenida del colegio. Desde aquí puedes explorar todas las secciones.','#inicio'],aulas:['Aulas','Espacio de clases y horarios personales.','#horario'],biblioteca:['Biblioteca','Un lugar para leer, escribir y compartir historias.','#ediciones'],auditorio:['Auditorio','Escenario para bandas, presentaciones y eventos.','#bandas'],cafeteria:['Cafetería','Punto de encuentro para la comunidad escolar.','#comunidad'],patio:['Patio central','Un espacio para convivir y consultar actividades.','#agenda'],departamentos:['Departamentos','Explora clubes, actividades y misiones.','#colegio'],arcade:['Sala arcade','Los minijuegos y juegos de rol siguen dentro de Departamentos.','#colegio']};
  let client=null, session=null, quizAnswers={}, quizResult=null;
  const msg=(el,t)=>{if(el)el.textContent=t;};
  function ready(){return window.FNAF?.state?.client;}
  async function auth(){client=ready();if(!client)return false;const r=await client.auth.getSession();session=r.data?.session||null;return !!session;}
  function requireUser(){if(!session){alert('Inicia sesión para usar esta función.');return false;}return true;}
  function dateLabel(v){try{return new Date(v).toLocaleString('es-PE',{dateStyle:'medium',timeStyle:'short'});}catch{return '';}}
  async function loadAgenda(){
    const box=$('#fnsnAgendaList');if(!box||!client)return;
    let own=[];
    if(session){const r=await client.from('fnsn_personal_events').select('id,title,description,starts_at,location').eq('user_id',session.user.id).order('starts_at').limit(50);if(r.error){box.textContent='No se pudo cargar tu agenda personal. Comprueba la migración SQL.';return;}own=(r.data||[]).map(e=>({...e,personal:true}));}
    const pub=await client.from('fnafhs_events').select('id,title,description,starts_at,location').gte('starts_at',new Date().toISOString()).order('starts_at').limit(30);
    const school=(pub.data||[]).map(e=>({...e,personal:false}));
    const all=[...own,...school].sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
    box.innerHTML=all.length?all.map(e=>`<article class="fnsn-item"><h3>${e.personal?'🗓️':'🏫'} ${esc(e.title)}</h3><span class="fnsn-meta">${dateLabel(e.starts_at)} ${e.location?'· '+esc(e.location):''} · ${e.personal?'Mi evento':'Evento del colegio'}</span><p>${esc(e.description||'')}</p>${e.personal?`<div class="fnsn-actions"><button data-delete-event="${e.id}">Eliminar</button></div>`:''}</article>`).join(''):'<p>No hay próximos eventos públicos. Inicia sesión para añadir eventos a tu agenda personal.</p>';
  }
  async function loadSchedule(){const box=$('#fnsnScheduleList');if(!box||!client)return;if(!session){box.textContent='Inicia sesión para crear tu horario.';return;}const {data,error}=await client.from('fnsn_student_schedule').select('id,weekday,subject,classroom,starts_at,ends_at').eq('user_id',session.user.id).order('weekday').order('starts_at');if(error){box.textContent='No se pudo cargar el horario. Comprueba la migración SQL.';return;}box.innerHTML=data?.length?data.map(x=>`<article class="fnsn-item"><h3>${DAY[x.weekday]} · ${esc(x.subject)}</h3><span class="fnsn-meta">${esc(x.starts_at)}–${esc(x.ends_at)} ${x.classroom?'· '+esc(x.classroom):''}</span><div class="fnsn-actions"><button data-delete-schedule="${x.id}">Quitar</button></div></article>`).join(''):'<p>Tu horario está vacío.</p>';}
  async function loadLost(){const box=$('#fnsnLostList');if(!box||!client)return;const {data,error}=await client.from('fnsn_lost_items').select('id,author_id,title,kind,location,description,contact,status,created_at').eq('status','open').order('created_at',{ascending:false}).limit(60);if(error){box.textContent='No se pudieron cargar los avisos. Comprueba la migración SQL.';return;}box.innerHTML=data?.length?data.map(x=>`<article class="fnsn-item"><h3>${x.kind==='found'?'🟢 Encontrado':'🔎 Perdido'} · ${esc(x.title)}</h3><span class="fnsn-meta">${esc(x.location||'Lugar no indicado')} · ${dateLabel(x.created_at)}</span><p>${esc(x.description||'')}</p>${x.contact?`<p><b>Contacto:</b> ${esc(x.contact)}</p>`:''}${session?.user?.id===x.author_id?`<div class="fnsn-actions"><button data-close-lost="${x.id}">Marcar como resuelto</button></div>`:''}</article>`).join(''):'<p>No hay avisos activos.</p>';}
  async function loadYearbook(){const box=$('#fnsnYearbookGrid');if(!box||!client)return;yearbookDirty=false;box.textContent='Cargando estudiantes…';const {data:profiles,error}=await client.from('profiles').select('id,username,character_name,avatar_url,bio,role').order('character_name').limit(150);if(error){box.textContent='No se pudo consultar el anuario. Comprueba los permisos de lectura pública de perfiles.';return;}const ids=(profiles||[]).map(p=>p.id);let details=[];if(ids.length){const r=await client.from('fnsn_student_public_details').select('user_id,age,show_age,grade,department,interests,favorite_character,personality,fav_subject,locker,about').in('user_id',ids);if(!r.error)details=r.data||[];}const by=Object.fromEntries(details.map(d=>[d.user_id,d]));let quiz={};if(ids.length){const q=await client.from('fnsn_quiz_results').select('user_id,character_name,character_group').in('user_id',ids);if(!q.error)quiz=Object.fromEntries((q.data||[]).map(v=>[v.user_id,v]));}box.innerHTML=(profiles||[]).map(p=>{const d=by[p.id]||{};return `<button class="fnsn-student-card" data-student="${p.id}"><img src="${esc(p.avatar_url||'') }" alt="" loading="lazy"><div><b>${esc(p.character_name||p.username||'Estudiante')}</b><small>${esc([d.department,d.grade].filter(Boolean).join(' · ')||'Comunidad FNAFHS')}</small></div></button>`;}).join('')||'<p>Aún no hay estudiantes visibles en el anuario.</p>';box.querySelectorAll('[data-student]').forEach(b=>b.addEventListener('click',()=>showStudent(b.dataset.student,profiles,by,quiz)));filterYearbook();}
  function showStudent(id,profiles,by,quiz={}){
    const p=profiles.find(x=>x.id===id),d=by[id]||{},q=quiz[id];if(!p)return;
    const row=(l,v)=>v?`<p><b>${l}:</b> ${esc(v)}</p>`:'';
    const details=[d.show_age&&d.age?row('Edad',d.age):'',row('Curso / año',d.grade),row('Departamento',d.department),row('Personalidad',d.personality),row('Materia favorita',d.fav_subject),row('Casillero',d.locker),row('Intereses',d.interests),row('Personaje favorito',d.favorite_character),row('Sobre mi personaje',d.about),q?`<p><b>Personaje FNAFHS:</b> ${esc(q.character_name)} · ${esc(q.character_group)}</p>`:''].filter(Boolean).join('');
    let modal=$('#fnsnStudentModal');if(!modal){modal=document.createElement('div');modal.id='fnsnStudentModal';modal.className='fnsn-modal';modal.hidden=true;document.body.append(modal);}
    modal.innerHTML=`<div class="fnsn-modal-backdrop" data-close-student></div><article class="fnsn-modal-card" role="dialog" aria-modal="true" aria-labelledby="fnsnStudentTitle"><button type="button" class="fnsn-modal-close" data-close-student aria-label="Cerrar">×</button><img src="${esc(p.avatar_url||'')}" alt=""><div><p class="eyebrow">ANUARIO FNAFHS</p><h2 id="fnsnStudentTitle">${esc(p.character_name||p.username||'Estudiante')}</h2><p>${esc(p.bio||'Sin biografía.')}</p>${details||'<p>Este estudiante aún no ha completado su ficha.</p>'}</div></article>`;modal.hidden=false;
  }
  function filterYearbook(){const q=($('#fnsnYearbookSearch')?.value||'').toLowerCase();$('#fnsnYearbookGrid')?.querySelectorAll('.fnsn-student-card').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q));}
  async function loadCards(){const box=$('#fnsnCardCollection');if(!box||!client)return;const {data:catalog,error}=await client.from('fnsn_character_cards').select('id,name,group_name,rarity,image_path,description').order('sort_order');if(error){box.textContent='No se pudo cargar el catálogo. Ejecuta la migración SQL.';return;}let owned=[];if(session){const r=await client.from('fnsn_user_cards').select('card_id,copies').eq('user_id',session.user.id);if(!r.error)owned=r.data||[];}const have=Object.fromEntries(owned.map(x=>[x.card_id,x.copies]));box.innerHTML=(catalog||[]).map(c=>`<article class="fnsn-character-card"><img src="${esc(c.image_path)}" alt="${esc(c.name)}" loading="lazy"><div><b>${esc(c.name)}</b><small>${esc(c.group_name)}</small><span class="fnsn-rarity ${esc(c.rarity)}">${esc(c.rarity)}</span><small>${have[c.id]?`Obtenida · x${have[c.id]}`:'Aún no obtenida'}</small></div></article>`).join('');}
  async function openPack(){if(!requireUser())return;const b=$('#fnsnOpenPack');b.disabled=true;try{const {data,error}=await client.rpc('fnsn_open_character_pack');if(error)throw error;const c=Array.isArray(data)?data[0]:data;msg($('#fnsnPackResult'),c?.name?`¡Obtuviste ${c.name} (${c.rarity})!`:'Sobre abierto.');await loadCards();}catch(e){msg($('#fnsnPackResult'),'No se pudo abrir el sobre. Detalle: '+(e.message||'error desconocido'));}finally{b.disabled=false;}}
  async function loadAwards(){
    const box=$('#fnsnAwardVote');if(!box||!client)return;
    const month=monthKey();
    const {data:noms,error}=await client.from('fnsn_artist_nominations').select('id,artist_name,description,month_key,winner').eq('month_key',month).eq('active',true).order('artist_name');
    if(error){box.textContent='No se pudieron cargar las nominaciones. La administración debe publicarlas.';return;}
    let mine=null,admin=false;
    if(session){const r=await client.from('fnsn_artist_votes').select('nomination_id').eq('month_key',month).eq('user_id',session.user.id).maybeSingle();mine=r.data;const role=await client.from('profiles').select('role').eq('id',session.user.id).maybeSingle();admin=role.data?.role==='admin';}
    box.innerHTML=noms?.length?noms.map(n=>`<article class="fnsn-item"><h3>${esc(n.artist_name)} ${n.winner?'🌟':''}</h3><p>${esc(n.description||'')}</p>${mine?'<small>Tu voto ya fue registrado este mes.</small>':`<button class="button button-primary" data-vote-artist="${n.id}">Votar por este artista</button>`}${admin?`<div class="fnsn-actions"><button data-declare-winner="${n.id}" data-month="${month}">${n.winner?'Artista elegido':'Declarar artista elegido'}</button></div>`:''}</article>`).join(''):'<p>Las nominaciones del mes todavía no han sido publicadas.</p>';
    if(admin)box.insertAdjacentHTML('afterbegin',`<form id="fnsnNominationForm" class="fnsn-form"><input name="artist_name" maxlength="80" required placeholder="Nombre del artista"><input name="description" maxlength="500" placeholder="Descripción"><button class="button button-primary">Publicar nominación del mes</button></form>`);
    const {data:totals}=await client.rpc('fnsn_get_artist_vote_totals',{p_month:month});
    const counts=Object.fromEntries((totals||[]).map(v=>[v.nomination_id,Number(v.votes)||0]));
    const declared=(noms||[]).find(n=>n.winner),leader=[...(noms||[])].sort((a,b)=>(counts[b.id]||0)-(counts[a.id]||0))[0];
    $('#fnsnAwardWinner').textContent=declared?`${declared.artist_name} · artista elegido oficialmente`:(leader?`${leader.artist_name} · lidera con ${counts[leader.id]||0} votos (votación en curso)`:'Todavía no hay un artista elegido.');
  }
  async function voteArtist(id){if(!requireUser())return;const month=monthKey();const {error}=await client.from('fnsn_artist_votes').insert({nomination_id:id,month_key:month,user_id:session.user.id});if(error){alert(error.code==='23505'?'Ya votaste este mes.':'No se pudo registrar tu voto.');return;}await loadAwards();}
  function renderQuiz(){const box=$('#fnsnQuiz');if(!box)return;if(quizResult){const c=quizResult;box.innerHTML=`<div class="fnsn-quiz-result"><img src="personajes/${esc(c[4])}" alt="${esc(c[0])}"><div><p class="eyebrow">TU RESULTADO FNAFHS</p><h2>${esc(c[0])}</h2><p>${esc(c[2])}</p><small>${esc(c[1])}</small><div class="fnsn-actions"><button class="button button-primary" id="fnsnSaveQuiz">Guardar en mi perfil</button><button id="fnsnRetryQuiz">Volver a realizar el test</button></div></div></div>`;return;}box.innerHTML=questions.map((q,i)=>`<div class="fnsn-quiz-question"><h3>${i+1}. ${q[0]}</h3><div class="fnsn-quiz-options">${q[1].map(([trait,label])=>`<button type="button" class="fnsn-quiz-option" data-q="${i}" data-trait="${trait}" aria-pressed="${quizAnswers[i]===trait}">${label}</button>`).join('')}</div></div>`).join('')+`<button class="button button-primary" id="fnsnFinishQuiz" ${Object.keys(quizAnswers).length!==questions.length?'disabled':''}>Descubrir mi personaje</button>`;}
  function finishQuiz(){const scores=characters.map(c=>({c,score:c[5].reduce((n,t)=>n+(Object.values(quizAnswers).filter(x=>x===t).length*2),0)})).sort((a,b)=>b.score-a.score);quizResult=scores[0].c;renderQuiz();}
  async function saveQuiz(){if(!requireUser())return;const {error}=await client.from('fnsn_quiz_results').upsert({user_id:session.user.id,character_name:quizResult[0],character_group:quizResult[1],share_on_profile:true,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error){alert('No se pudo guardar el resultado. Comprueba la migración SQL.');return;}alert('Resultado guardado en tu perfil.');}
  async function loadXp(){const box=$('#fnsnXpProfile');if(!box||!client||!session)return;const {data,error}=await client.from('department_game_progress').select('xp').eq('user_id',session.user.id);if(error){box.textContent='La experiencia aparecerá cuando se pueda consultar tu progreso.';return;}const xp=(data||[]).reduce((n,r)=>n+(Number(r.xp)||0),0);const levels=[0,100,250,500,850,1300,1900];let level=1;for(let i=0;i<levels.length;i++)if(xp>=levels[i])level=i+1;const next=levels[level]||levels[levels.length-1];const prev=levels[level-1]||0;const pct=level>=levels.length?100:Math.max(0,Math.min(100,(xp-prev)/(next-prev)*100));box.innerHTML=`<b>⭐ Nivel ${level}</b> · ${xp} XP<div class="fnsn-xp-track"><span style="width:${pct}%"></span></div><small>${level>=levels.length?'¡Nivel máximo alcanzado!':`${next-xp} XP para el siguiente nivel`}</small>`;}
  /* ===== Ficha única: una sola tabla (fnsn_student_details) alimenta Perfil, Vida escolar y Anuario ===== */
  const DEPT_OPTIONS=[['Consejo Estudiantil','consejo-estudiantil'],['Equipo de Computación','equipo-computacion'],['Equipo de Arte'],['Club de Ciencias'],['Equipo de Deportes'],['Club de Literatura'],['Teatro y Expresión'],['Bandas Escolares']];
  const RESTRICTED=DEPT_OPTIONS.filter(d=>d[1]).map(d=>d[1]);
  const FICHA_COLS='age,show_age,grade,department,interests,favorite_character,personality,fav_subject,locker,about';
  let myDetails=null,myDetailsUid=null,allowedSet=null,allowedUid=null,yearbookDirty=false;
  async function fetchMine(force){
    if(!session)return null;
    const uid=session.user.id;
    if(!force&&myDetailsUid===uid)return myDetails;
    const r=await client.from('fnsn_student_details').select(FICHA_COLS).eq('user_id',uid).maybeSingle();
    myDetails=r.data||{};myDetailsUid=uid;return myDetails;
  }
  async function allowedRestricted(){
    if(!session)return new Set();
    if(allowedSet&&allowedUid===session.user.id)return allowedSet;
    const uid=session.user.id;let out=new Set();
    const {data:p}=await client.from('profiles').select('role').eq('id',uid).maybeSingle();
    if(p?.role==='admin')out=new Set(RESTRICTED);
    else{
      const {data:ds}=await client.from('departments').select('id,slug').in('slug',RESTRICTED);
      const ids=(ds||[]).map(d=>d.id);
      if(ids.length){
        const {data:ms}=await client.from('department_members').select('department_id').eq('user_id',uid).eq('status','active').in('department_id',ids);
        const ok=new Set((ms||[]).map(m=>m.department_id));
        out=new Set((ds||[]).filter(d=>ok.has(d.id)).map(d=>d.slug));
      }
    }
    allowedSet=out;allowedUid=uid;return out;
  }
  function fichaHtml(d,allowed){
    const dep=d.department||'';
    const known=DEPT_OPTIONS.some(x=>x[0]===dep);
    const opts=['<option value="">Elige tu departamento</option>'].concat(DEPT_OPTIONS.map(([n,slug])=>{const locked=slug&&!allowed.has(slug);return `<option value="${esc(n)}"${locked?' disabled':''}${n===dep?' selected':''}>${locked?'🔒 '+esc(n)+' (solo integrantes)':esc(n)}</option>`;}));
    if(dep&&!known)opts.push(`<option value="${esc(dep)}" selected>${esc(dep)}</option>`);
    const inp=(n,label,max,ph)=>`<label>${label}<input name="${n}" maxlength="${max}" placeholder="${ph||''}" value="${esc(d[n]||'')}"></label>`;
    return `<input type="hidden" name="_f" value="1">
      <label>Edad (opcional)<input name="age" type="number" min="13" max="99" placeholder="Edad" value="${esc(d.age??'')}"></label>
      <label class="fnsn-check"><input name="show_age" type="checkbox"${d.show_age?' checked':''}> Mostrar mi edad en el anuario</label>
      ${inp('grade','Curso / año',40,'Ej. 3.º de secundaria')}
      <label>Departamento<select name="department">${opts.join('')}</select></label>
      ${inp('personality','Personalidad',120,'Ej. Tranquilo y creativo')}
      ${inp('fav_subject','Materia favorita',40)}
      ${inp('locker','Casillero',12)}
      ${inp('interests','Intereses',180)}
      ${inp('favorite_character','Personaje favorito',50)}
      <label>Sobre mi personaje<textarea name="about" rows="3" maxlength="300" placeholder="Cuenta algo de tu personaje">${esc(d.about||'')}</textarea></label>
      <button class="button button-primary" type="submit">Guardar ficha</button>
      <small class="fnsn-ficha-msg" role="status"></small>`;
  }
  async function mountFicha(form){
    if(!form)return;
    form.dataset.fnsnFicha='1';
    if(!client||!session){form.innerHTML='<p>Inicia sesión para completar tu ficha.</p>';return;}
    const [d,allowed]=await Promise.all([fetchMine(),allowedRestricted()]);
    form.innerHTML=fichaHtml(d||{},allowed);
  }
  const allFichaForms=()=>[...document.querySelectorAll('form[data-fnsn-ficha]')];
  async function saveDetails(form){
    if(!requireUser())return;
    const fm=form.querySelector('.fnsn-ficha-msg');
    const say=t=>{if(fm)fm.textContent=t;};
    const get=n=>String(form.elements[n]?.value||'').trim();
    const age=get('age')?Number(get('age')):null;
    if(age!==null&&(!Number.isInteger(age)||age<13||age>99)){say('La edad debe estar entre 13 y 99.');return;}
    const dep=get('department')||null;
    const depDef=DEPT_OPTIONS.find(x=>x[0]===dep);
    if(depDef?.[1]&&!(await allowedRestricted()).has(depDef[1])){say('Ese departamento es solo para sus integrantes.');return;}
    const button=form.querySelector('button[type="submit"]');
    if(button){button.disabled=true;button.textContent='Guardando…';}
    try{
      const row={user_id:session.user.id,age,show_age:!!form.elements.show_age?.checked,grade:get('grade')||null,department:dep,interests:get('interests')||null,favorite_character:get('favorite_character')||null,personality:get('personality')||null,fav_subject:get('fav_subject')||null,locker:get('locker')||null,about:get('about')||null,updated_at:new Date().toISOString()};
      const {error}=await client.from('fnsn_student_details').upsert(row,{onConflict:'user_id'});
      if(error)throw error;
      myDetails={...row};myDetailsUid=session.user.id;
      const allowed=await allowedRestricted();
      allFichaForms().forEach(f=>{f.innerHTML=fichaHtml(myDetails,allowed);const m=f.querySelector('.fnsn-ficha-msg');if(m)m.textContent='¡Ficha guardada! Ya aparece en tu perfil, en Vida escolar y en el anuario.';});
      document.dispatchEvent(new CustomEvent('fnsn:ficha-saved',{detail:{id:session.user.id}}));
      if(location.hash==='#anuario')loadYearbook();else yearbookDirty=true;
    }catch(error){
      console.error('Error actualizando ficha:',error);
      say('No se pudo guardar la ficha: '+(error.message||'revisa la migración SQL'));
      if(button){button.disabled=false;button.textContent='Guardar ficha';}
    }
  }
  async function loadProfileExtras(){
    const host=$('#perfil .profile-layout');if(!host||!session)return;
    let panel=$('#fnsnProfileExtra');
    if(!panel){panel=document.createElement('section');panel.id='fnsnProfileExtra';panel.className='fnsn-profile-extra';panel.innerHTML=`<h3>Mi ficha escolar</h3><p>Es la misma ficha de Vida escolar y del anuario: complétala una vez y se actualiza en todos lados. La edad permanece oculta salvo que actives la opción.</p><form id="fnsnDetailsForm" class="fnsn-ficha-form"></form><div id="fnsnXpProfile" class="fnsn-xp">Cargando experiencia…</div><div id="fnsnQuizProfile" class="fnsn-xp">Resultado de personalidad: aún no guardado.</div>`;host.append(panel);}
    await mountFicha($('#fnsnDetailsForm'));
    await loadXp();
    const q=await client.from('fnsn_quiz_results').select('character_name,character_group').eq('user_id',session.user.id).maybeSingle();
    $('#fnsnQuizProfile').textContent=q.data?`✨ Tu personaje: ${q.data.character_name} · ${q.data.character_group}`:'Resultado de personalidad: aún no guardado.';
  }
  function bind(){
    $('#fnsnEventForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!requireUser())return;const v=Object.fromEntries(new FormData(e.currentTarget));const {error}=await client.from('fnsn_personal_events').insert({user_id:session.user.id,title:v.title,starts_at:new Date(v.starts_at).toISOString(),location:v.location||null,description:v.description||null});if(error)alert('No se pudo guardar el evento.');else{e.currentTarget.reset();loadAgenda();}});
    $('#fnsnScheduleForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!requireUser())return;const v=Object.fromEntries(new FormData(e.currentTarget));if(v.ends_at<=v.starts_at){alert('La hora de fin debe ser posterior al inicio.');return;}const {error}=await client.from('fnsn_student_schedule').insert({user_id:session.user.id,weekday:Number(v.weekday),subject:v.subject,classroom:v.classroom||null,starts_at:v.starts_at,ends_at:v.ends_at});if(error)alert('No se pudo guardar la materia.');else{e.currentTarget.reset();loadSchedule();}});
    $('#fnsnLostForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!requireUser())return;const v=Object.fromEntries(new FormData(e.currentTarget));const {error}=await client.from('fnsn_lost_items').insert({author_id:session.user.id,title:v.title,kind:v.kind,location:v.location||null,description:v.description||null,contact:v.contact||null});if(error)alert('No se pudo publicar el aviso.');else{e.currentTarget.reset();loadLost();}});
    document.addEventListener('click',async e=>{const b=e.target.closest('[data-delete-event],[data-delete-schedule],[data-close-lost],[data-vote-artist],[data-declare-winner],#fnsnFinishQuiz,#fnsnSaveQuiz,#fnsnRetryQuiz');if(!b)return;if(b.dataset.deleteEvent){await client.from('fnsn_personal_events').delete().eq('id',b.dataset.deleteEvent).eq('user_id',session.user.id);loadAgenda();}if(b.dataset.deleteSchedule){await client.from('fnsn_student_schedule').delete().eq('id',b.dataset.deleteSchedule).eq('user_id',session.user.id);loadSchedule();}if(b.dataset.closeLost){await client.from('fnsn_lost_items').update({status:'resolved'}).eq('id',b.dataset.closeLost).eq('author_id',session.user.id);loadLost();}if(b.dataset.voteArtist)voteArtist(b.dataset.voteArtist);if(b.dataset.declareWinner){const role=await client.from('profiles').select('role').eq('id',session.user.id).maybeSingle();if(role.data?.role==='admin'){await client.from('fnsn_artist_nominations').update({winner:false}).eq('month_key',b.dataset.month);const {error}=await client.from('fnsn_artist_nominations').update({winner:true}).eq('id',b.dataset.declareWinner);if(error)alert('No se pudo declarar al artista.');await loadAwards();}}if(b.id==='fnsnFinishQuiz')finishQuiz();if(b.id==='fnsnSaveQuiz')saveQuiz();if(b.id==='fnsnRetryQuiz'){quizAnswers={};quizResult=null;renderQuiz();}});
    document.addEventListener('click',e=>{if(e.target.closest('[data-close-student]')){$('#fnsnStudentModal')?.remove();return;}const b=e.target.closest('[data-q]');if(b){quizAnswers[+b.dataset.q]=b.dataset.trait;renderQuiz();}});
    $('#fnsnOpenPack')?.addEventListener('click',openPack);$('#fnsnYearbookSearch')?.addEventListener('input',filterYearbook);document.addEventListener('submit',e=>{const f=e.target;if(!f?.matches?.('form[data-fnsn-ficha]'))return;e.preventDefault();saveDetails(f);});
    document.addEventListener('submit',async e=>{if(e.target.id!=='fnsnNominationForm')return;e.preventDefault();if(!requireUser())return;const role=await client.from('profiles').select('role').eq('id',session.user.id).maybeSingle();if(role.data?.role!=='admin'){alert('Solo administración puede publicar nominaciones.');return;}const v=Object.fromEntries(new FormData(e.target));const {error}=await client.from('fnsn_artist_nominations').insert({artist_name:v.artist_name,description:v.description||null,month_key:monthKey(),created_by:session.user.id});if(error)alert('No se pudo publicar la nominación.');else loadAwards();});
    $('#fnsnCampusMap')?.addEventListener('click',e=>{const b=e.target.closest('[data-place]');if(!b)return;const [name,desc,href]=mapInfo[b.dataset.place];$('#fnsnMapInfo').innerHTML=`<b>${esc(name)}</b><p>${esc(desc)}</p><a href="${href}">Ir a esta sección ↗</a>`;});
    $('#fnsnRankingGame')?.addEventListener('change',e=>window.FNAFHSRefreshRanking?.(e.target.value));
    window.addEventListener('hashchange',()=>{if(location.hash==='#anuario'&&yearbookDirty)loadYearbook();if(location.hash==='#clasificacion')setTimeout(()=>window.FNAFHSRefreshRanking?.($('#fnsnRankingGame')?.value||'club-ciencias'),50);});
  }
  async function refresh(){
    await auth();
    const uid=session?.user?.id||null;
    if(uid!==myDetailsUid){myDetails=null;myDetailsUid=null;}
    await Promise.all([loadAgenda(),loadSchedule(),loadLost(),loadYearbook(),loadCards(),loadAwards()]);
    if(session){await loadProfileExtras();}else $('#fnsnProfileExtra')?.remove();
    await mountFicha($('#rolSheetForm'));
  }
  document.addEventListener('DOMContentLoaded',async()=>{bind();renderQuiz();let tries=0;const init=async()=>{if(!ready()&&tries++<80){setTimeout(init,150);return;}if(!ready())return;await refresh();let lastUid=session?.user?.id||null;client.auth.onAuthStateChange((ev,sess)=>{const uid=sess?.user?.id||null;if(uid===lastUid)return;lastUid=uid;setTimeout(refresh,0);});};init();});
  window.FNSNCampusRefreshYearbook = loadYearbook;
  window.FNSN_FICHA = { mount: mountFicha };
})();
