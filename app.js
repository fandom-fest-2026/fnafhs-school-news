
(() => {
  "use strict";

  const DAYS = ["lunes","martes","miercoles","jueves","viernes","sabado","domingo"];
  const DAY_LABELS = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
  const CATEGORY_LABELS = {
    noticia:"Noticia",
    rumor:"Rumor",
    entrevista:"Entrevista",
    evento:"Evento",
    aviso:"Aviso",
    carta:"Carta",
    batalla:"Batalla de canto",
    ship:"Ship"
  };
  const GLYPH = {
    noticia:"★",
    rumor:"♥",
    entrevista:"♫",
    evento:"♪",
    aviso:"✦",
    carta:"✉",
    batalla:"♬",
    ship:"❤"
  };

  const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
  const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
  const $ = (selector, root=document) => root.querySelector(selector);

  const state = {
    client:null,
    session:null,
    profile:null,
    day:"",
    category:"",
    authMode:"login",
    selectedFile:null,
    selectedVideoFile:null,
    loadingFeed:false,
    members:[],
    votes:[],
    elections:[],
    votesError:"", membersAt:0, lastUid:null, feedPage:0, feedPageSize:20, feedDate:"", feedTotal:0, profileCache:{}
  };

  const el = {
    feed:$("#newsFeed"),
    feedStatus:$("#feedStatus"),
    dayTabs:$("#dayTabs"),
    heading:$("#feedHeading"),
    authModal:$("#authModal"),
    articleModal:$("#articleModal"),
    articleForm:$("#articleForm"),
    articleMessage:$("#articleMessage"),
    submitArticle:$("#submitArticle"),
    imageFile:$("#imageFile"),
    videoFile:$("#videoFile"),
    videoPreview:$("#videoPreview"),
    previewVideo:$("#previewVideo"),
    videoFileName:$("#videoFileName"),
    imagePreview:$("#imagePreview"),
    previewImage:$("#previewImage"),
    authForm:$("#authForm"),
    authMessage:$("#authMessage"),
    authTitle:$("#authTitle"),
    authDescription:$("#authDescription"),
    authSubmit:$("#authSubmit"),
    usernameField:$("#usernameField"),
    passwordRecoveryModal:$("#passwordRecoveryModal"),
    passwordRecoveryForm:$("#passwordRecoveryForm"),
    passwordRecoveryMessage:$("#passwordRecoveryMessage"),
    saveNewPassword:$("#saveNewPassword")
  };

  // ---- Utilidades de ahorro de recursos (RAM/CPU de la base de datos) ----
  function debounce(fn,ms=1500){
    let t;
    return (...args)=>{clearTimeout(t);t=setTimeout(()=>fn(...args),ms);};
  }
  // Ejecuta fn solo si la pestaña está visible; si no, la deja pendiente
  // y la ejecuta cuando el usuario vuelve (evita consultas en segundo plano).
  function whenVisible(fn){
    let pending=false;
    document.addEventListener("visibilitychange",()=>{
      if(!document.hidden&&pending){pending=false;fn();}
    });
    return (...args)=>{
      if(document.hidden){pending=true;return;}
      fn(...args);
    };
  }
  // Pide a la BD solo los perfiles que aún no están en caché.
  async function fetchProfiles(ids){
    const missing=[...new Set(ids.filter(Boolean))].filter(id=>!state.profileCache[id]);
    if(!missing.length)return;
    const {data}=await state.client.from("profiles")
      .select("id,username,character_name,avatar_url").in("id",missing);
    (data||[]).forEach(p=>state.profileCache[p.id]=p);
  }

  function escapeHTML(value=""){
    return String(value).replace(/[&<>"']/g,ch=>({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    }[ch]));
  }

  function setMessage(node,message,type="info"){
    node.textContent=message;
    node.dataset.type=type;
  }

  function dateLocal(){
    const d=new Date();
    d.setMinutes(d.getMinutes()-d.getTimezoneOffset());
    return d.toISOString().slice(0,10);
  }

  function dayLabel(day){
    const i=DAYS.indexOf(day);
    return i<0?day:DAY_LABELS[i];
  }

  function showModal(node){
    node.classList.add("open");
    node.setAttribute("aria-hidden","false");
  }

  function hideModal(node){
    node.classList.remove("open");
    node.setAttribute("aria-hidden","true");
  }

  function askConfirm(message, title="Confirmar acción"){
    return new Promise(resolve=>{
      let modal=$("#actionConfirmModal");
      if(!modal){
        modal=document.createElement("div");
        modal.id="actionConfirmModal"; modal.className="confirm-overlay";
        modal.innerHTML=`<section class="confirm-card" role="dialog" aria-modal="true">
          <span class="confirm-mark">!</span><h2 id="confirmTitle"></h2><p id="confirmText"></p>
          <div class="confirm-actions"><button type="button" class="button button-quiet" data-confirm-no>Cancelar</button><button type="button" class="button button-primary" data-confirm-yes>Continuar</button></div></section>`;
        document.body.appendChild(modal);
      }
      $("#confirmTitle",modal).textContent=title; $("#confirmText",modal).textContent=message;
      modal.classList.add("open");
      const finish=value=>{modal.classList.remove("open");modal.removeEventListener("click",click);document.removeEventListener("keydown",key);resolve(value);};
      const click=e=>{if(e.target===modal||e.target.closest("[data-confirm-no]"))finish(false);else if(e.target.closest("[data-confirm-yes]"))finish(true);};
      const key=e=>{if(e.key==="Escape")finish(false);};
      modal.addEventListener("click",click); document.addEventListener("keydown",key);
    });
  }

  function showError(error){
    return error?.message || "Ha ocurrido un error inesperado. Inténtalo de nuevo.";
  }

  // VALIDACIÓN DE CORREO PARA EL REGISTRO
  // Comprueba sintaxis, bloquea dominios temporales conocidos y consulta DNS.
  // Esto valida el dominio, NO confirma que el buzón individual exista.
  const DISPOSABLE_EMAIL_DOMAINS = new Set([
    "10minutemail.com", "10minutemail.net", "tempmail.com", "temp-mail.org",
    "tempmail.net", "guerrillamail.com", "guerrillamail.net", "mailinator.com",
    "yopmail.com", "yopmail.fr", "throwawaymail.com", "getnada.com",
    "sharklasers.com", "grr.la", "dispostable.com", "maildrop.cc",
    "mintemail.com", "fakeinbox.com", "trashmail.com", "trashmail.net",
    "mailnesia.com", "mohmal.com", "emailondeck.com", "burnermail.io",
    "inboxkitten.com", "dropmail.me", "tempail.com", "tempr.email",
    "discard.email", "spamgourmet.com", "crazymailing.com"
  ]);

  function validateEmailSyntax(email){
    if(!email || email.length > 254){
      throw new Error("Escribe un correo electrónico válido.");
    }

    const parts=email.split("@");
    if(parts.length!==2){
      throw new Error("El correo debe tener un formato válido, por ejemplo nombre@gmail.com.");
    }

    const [local,domain]=parts;
    if(!local || local.length>64 || !domain || domain.length>253){
      throw new Error("El correo electrónico no tiene un formato válido.");
    }

    const localPattern=/^[a-zA-Z0-9.!#$%&'*+\/=?^_`{|}~-]+$/;
    if(!localPattern.test(local) || local.startsWith(".") || local.endsWith(".") || local.includes("..")){
      throw new Error("La parte anterior a @ del correo no es válida.");
    }

    const labels=domain.toLowerCase().split(".");
    if(labels.length<2 || labels.some(label=>
      !label || label.length>63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    )){
      throw new Error("El dominio del correo no es válido. Comprueba lo que escribiste después de @.");
    }

    const tld=labels[labels.length-1];
    if(tld.length<2 || /^\d+$/.test(tld)){
      throw new Error("La extensión del dominio del correo no es válida.");
    }

    return {local,domain:domain.toLowerCase()};
  }

  async function hasMailDomainRecords(domain){
    const types=["MX","A","AAAA"];

    for(const type of types){
      const url=`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`;
      const response=await fetch(url,{
        method:"GET",
        headers:{"Accept":"application/dns-json"},
        signal:AbortSignal.timeout(7000)
      });

      if(!response.ok){
        throw new Error("No pudimos comprobar el dominio del correo en este momento. Comprueba tu conexión e inténtalo otra vez.");
      }

      const dns=await response.json();
      if(dns.Status===0 && Array.isArray(dns.Answer) && dns.Answer.some(record=>record.type===15 || record.type===1 || record.type===28)){
        return true;
      }
    }

    return false;
  }

  async function validateRegistrationEmail(email){
    const {domain}=validateEmailSyntax(email);

    if(DISPOSABLE_EMAIL_DOMAINS.has(domain)){
      throw new Error("No se permiten correos temporales o desechables. Utiliza una dirección personal permanente.");
    }

    const hasRecords=await hasMailDomainRecords(domain);
    if(!hasRecords){
      throw new Error("El dominio de ese correo no parece existir o no está configurado para recibir correo. Revisa la dirección e inténtalo con otro correo.");
    }
  }

  // MENSAJES ESPECÍFICOS PARA ERRORES DE AUTENTICACIÓN
  function authErrorMessage(error){
    const code=String(error?.code||"").toLowerCase();
    const message=String(error?.message||"").toLowerCase();

    if(
      code==="over_email_send_rate_limit" ||
      message.includes("email rate limit") ||
      message.includes("email_send_rate_limit")
    ){
      return "Supabase alcanzó el límite de envío de correos. Espera a que se renueve el límite o configura un SMTP personalizado.";
    }

    if(
      code==="over_request_rate_limit" ||
      message.includes("too many requests") ||
      message.includes("rate limit")
    ){
      return "Se alcanzó el límite temporal de solicitudes de Supabase. Espera unos minutos antes de volver a intentarlo.";
    }

    if(
      code==="23505" ||
      message.includes("profiles_username_key") ||
      message.includes("duplicate key")
    ){
      return "Ese nombre de usuario ya está ocupado. Prueba con otro.";
    }

    if(
      code==="user_already_exists" ||
      message.includes("user already registered")
    ){
      return "Ya existe una cuenta con ese correo. Inicia sesión o utiliza otro correo.";
    }

    return showError(error);
  }

  function isConfigured(){
    return window.SUPABASE_URL &&
      window.SUPABASE_ANON_KEY &&
      !window.SUPABASE_URL.includes("TU-PROYECTO") &&
      !window.SUPABASE_ANON_KEY.includes("TU-CLAVE");
  }

  // DÍAS DE PUBLICACIÓN
  function renderDays(){
    el.dayTabs.innerHTML =
      `<button class="day-tab active" type="button" data-day="">Toda la semana</button>`+
      DAY_LABELS.map((label,index)=>
        `<button class="day-tab" type="button" data-day="${DAYS[index]}">${label}</button>`
      ).join("");

    el.dayTabs.addEventListener("click",event=>{
      const button=event.target.closest("[data-day]");
      if(!button)return;

      state.day=button.dataset.day;state.feedPage=0;

      el.dayTabs.querySelectorAll(".day-tab").forEach(item=>
        item.classList.toggle("active",item===button)
      );

      el.heading.textContent=state.day
        ? `Edición: ${dayLabel(state.day)}`
        : "Todas las historias";

      loadArticles();
    });
  }

  // TARJETAS DE NOTICIAS
  function renderCard(article){
    const image=article.image_url
      ? `<img class="news-image" src="${escapeHTML(article.image_url)}" alt="${escapeHTML(article.title)}" loading="lazy">`
      : article.video_url
        ? `<div class="image-placeholder video-card-placeholder" aria-label="Publicación con video">▶<small>VER VIDEO</small></div>`
        : `<div class="image-placeholder" aria-hidden="true">♪</div>`;

    const excerpt=(article.excerpt ?? (article.subtitle || article.content || "")).slice(0,155);
    const author=state.profileCache[article.author_id];
    const authorName=author?.character_name||author?.username||"Estudiante";

    return `
      <article class="news-card">
        <span class="card-badge" aria-hidden="true">${GLYPH[article.category]||"♪"}</span>
        ${image}
        <div class="news-card-body">
          <div class="card-meta">
            ${escapeHTML(CATEGORY_LABELS[article.category]||article.category)}
            · ${escapeHTML(dayLabel(article.day_of_week))}
            ${article.video_url?'<span class="media-tag">▶ VIDEO</span>':''}
          </div>
          <button class="article-author" type="button" data-open-profile="${escapeHTML(article.author_id||"")}">
            ${author?.avatar_url?`<img src="${escapeHTML(author.avatar_url)}" alt="">`:'<span>♪</span>'}
            <span>Publicado por <b>${escapeHTML(authorName)}</b></span>
          </button>
          <h4>${escapeHTML(article.title)}</h4>
          <p>${escapeHTML(excerpt)}${excerpt.length>=155?"…":""}</p>
          <div class="card-foot">
            <span class="card-date">${escapeHTML(article.edition_date||"")}</span>
            <button class="read-button" type="button" data-open-article="${article.id}">
              Leer artículo ↗
            </button>
          </div>
        </div>
      </article>`;
  }

  // CARGAR NOTICIAS
  async function loadArticles(){
    if(!state.client){el.feed.innerHTML='<div class="empty-state">Configura tus credenciales de Supabase para cargar el periódico.</div>';return;}
    el.feedStatus.textContent="Consultando el archivo…";
    const from=state.feedPage*state.feedPageSize;
    // Se usa la vista articles_feed (solo trae un extracto de 155 caracteres, no el texto completo).
    // Si aún no ejecutaste optimizacion_ram.sql, cae automáticamente a la tabla original.
    const buildQuery=(source)=>{
      const cols=source==="articles_feed"
        ? "id,title,subtitle,excerpt,image_url,video_url,category,day_of_week,edition_date,created_at,author_id"
        : "id,title,subtitle,content,image_url,video_url,category,day_of_week,edition_date,created_at,author_id";
      // El conteo exacto solo se pide en la página 1; en las demás se reutiliza el anterior.
      let q=state.client.from(source)
        .select(cols,state.feedPage===0?{count:"exact"}:undefined)
        .eq("status","published").order("edition_date",{ascending:false}).order("created_at",{ascending:false});
      if(state.day)q=q.eq("day_of_week",state.day);
      if(state.category)q=q.eq("category",state.category);
      if(state.feedDate)q=q.eq("edition_date",state.feedDate);
      return q.range(from,from+state.feedPageSize-1);
    };
    let res=await buildQuery(state.feedSource||"articles_feed");
    if(res.error&&!state.feedSource){ // la vista no existe todavía
      res=await buildQuery("articles");
      if(!res.error)state.feedSource="articles";
    }else if(!res.error&&!state.feedSource){state.feedSource="articles_feed";}
    const {data,error,count}=res;
    if(error){el.feed.innerHTML="";setMessage(el.feedStatus,`No se pudieron cargar las publicaciones: ${showError(error)}`,"error");return;}
    if(count!=null)state.feedTotal=count;
    const rows=data||[];
    await fetchProfiles(rows.map(a=>a.author_id));
    el.feedStatus.textContent=`${state.feedTotal} publicación${state.feedTotal===1?"":"es"} · Página ${state.feedPage+1}`;
    el.feed.innerHTML=rows.length?rows.map(renderCard).join(""):'<div class="empty-state">No hay publicaciones para esta búsqueda.</div>';
    renderFeedPagination();
  }
  function renderFeedPagination(){
    let nav=$("#feedPagination");
    if(!nav){nav=document.createElement("div");nav.id="feedPagination";nav.className="feed-pagination";el.feed.after(nav);}
    const pages=Math.max(1,Math.ceil(state.feedTotal/state.feedPageSize));
    nav.innerHTML=`<button class="button button-quiet" data-feed-page="-1" ${state.feedPage===0?"disabled":""}>← Anterior</button><span>Página ${state.feedPage+1} de ${pages}</span><button class="button button-quiet" data-feed-page="1" ${state.feedPage+1>=pages?"disabled":""}>Siguiente →</button>`;
    nav.hidden=!state.feedTotal;
  }
    // PERFIL DEL USUARIO
  async function loadProfile(){
    state.profile=null;
    if(!state.session)return;

    const cols="id,username,character_name,avatar_url,bio,role,store_url,social_url,website_url";
    let {data,error}=await withTeam2(t2=>state.client
      .from("profiles")
      .select(cols+",team"+t2)
      .eq("id",state.session.user.id)
      .maybeSingle());

    if(error){
      // Aún no existe la columna team: se lee el perfil sin ella.
      ({data,error}=await state.client
        .from("profiles")
        .select(cols)
        .eq("id",state.session.user.id)
        .maybeSingle());
    }

    if(error){
      console.error("Error leyendo perfil:",error);
      return;
    }

    state.profile=data;
  }

  function safeProfileUrl(value){
    const raw=String(value||"").trim();
    if(!raw)return "";
    try{
      const url=new URL(raw);
      return url.protocol==="https:" ? url.href : "";
    }catch(_){return "";}
  }

  // ── CARNET / QR ─────────────────────────────────────────────────────────
  const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  function carnetIdFromUrl(){
    const id=new URLSearchParams(location.search).get("perfil");
    return id&&UUID_RE.test(id)?id.toLowerCase():"";
  }

  // El QR apunta a una URL limpia (solo ?perfil=ID): esa página muestra únicamente el carnet.
  function studentPublicUrl(userId){
    const url=new URL(window.location.href);
    url.search="";
    url.searchParams.set("perfil",userId);
    url.hash="";
    return url.href;
  }

  // Código de barras CODE128: contiene la misma URL pública que el QR.
  // Así, un lector compatible devuelve un enlace que abre directamente el carnet.
  function drawBarcode(node,url){
    if(!node)return;
    node.innerHTML="";
    if(!window.JsBarcode){node.textContent="No se pudo cargar el generador de código de barras";return;}
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("role","img");
    svg.setAttribute("aria-label","Código de barras para abrir el carnet del estudiante");
    node.appendChild(svg);
    try{
      JsBarcode(svg,url,{format:"CODE128",lineColor:"#1f0b52",background:"#ffffff",width:2,height:54,displayValue:false,margin:8});
    }catch(error){
      console.error("No se pudo generar el código de barras:",error);
      node.textContent="No se pudo generar el código de barras";
    }
  }

  // QR nítido: se dibuja al doble de resolución y el CSS lo reduce al tamaño visible.
  function drawQr(node,url,size){
    node.innerHTML="";
    if(!window.QRCode){node.textContent="No se pudo cargar el generador QR";return;}
    const px=Math.round(size*2);
    new QRCode(node,{
      text:url,width:px,height:px,
      colorDark:"#1f0b52",colorLight:"#ffffff",
      correctLevel:QRCode.CorrectLevel.M
    });
    const img=node.querySelector("img");
    if(img)img.alt="Código QR del carnet";
  }

  function toast(message){
    let t=$("#fnToast");
    if(!t){
      t=document.createElement("div");
      t.id="fnToast";t.className="fn-toast no-print";
      t.setAttribute("role","status");
      document.body.appendChild(t);
    }
    t.textContent=message;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer=setTimeout(()=>t.classList.remove("show"),2600);
  }

  async function copyLink(url){
    try{
      await navigator.clipboard.writeText(url);
      toast("Enlace del carnet copiado ✓");
    }catch(_){
      window.prompt("Copia el enlace del carnet:",url);
    }
  }

  function renderStudentCredential(){
    const profile=state.profile||{};
    const codeNode=$("#studentIdCode");
    const qrNode=$("#studentQr");
    const barcodeNode=$("#studentBarcode");
    if(!codeNode||!qrNode)return;
    if(!profile.id){
      codeNode.textContent="FNSN- SIN ASIGNAR";
      qrNode.innerHTML='<span class="qr-placeholder">Inicia sesión para generar tu QR</span>';
      if(barcodeNode)barcodeNode.innerHTML='<span class="qr-placeholder">Inicia sesión para generar tu código de barras</span>';
      return;
    }
    const normalized=String(profile.id).replace(/-/g,"").toUpperCase();
    codeNode.textContent=`FNSN-${normalized.slice(0,12)}`;
    const publicUrl=studentPublicUrl(profile.id);
    drawQr(qrNode,publicUrl,138);
    drawBarcode(barcodeNode,`FNSN-${normalized.slice(0,12)}`);
  }

    // ── IMPRESIÓN FOTOCHECK 54×86 mm: FRENTE (datos) + REVERSO (QR y barras) ──
  const BADGE_CSS=`
    @page{size:54mm 86mm;margin:0}
    html,body{margin:0 !important;padding:0 !important;width:54mm !important;height:auto !important;
      overflow:visible !important;background:#fff !important;
      print-color-adjust:exact;-webkit-print-color-adjust:exact}
    .fb-page{position:relative;width:54mm;height:85.8mm;overflow:hidden;background:#fff;
      break-after:page;page-break-after:always}
    .fb-page:last-child{break-after:auto;page-break-after:auto}
    .fb-page .id-card{
      position:absolute !important;left:0 !important;top:0 !important;right:auto !important;bottom:auto !important;
      display:block !important;box-sizing:border-box !important;
      width:300px !important;max-width:none !important;min-width:0 !important;
      height:478px !important;min-height:0 !important;max-height:478px !important;
      margin:0 !important;padding-bottom:0 !important;overflow:hidden !important;
      border-radius:22px !important;box-shadow:none !important;
      animation:none !important;transition:none !important;
      transform:scale(.68) !important;transform-origin:top left !important;
    }
    .fb-page .holo-foil,.fb-page .holo-sparkle,.fb-page .holo-glare{display:none !important}
    .fb-page .id-card h3{background:none !important;-webkit-text-fill-color:#fff !important;color:#fff !important}

    /* FRENTE: contenido variable con límites */
    .fb-front .id-card h3{font-size:26px !important;white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important}
    .fb-front .id-card>p{display:-webkit-box !important;-webkit-box-orient:vertical !important;-webkit-line-clamp:3 !important;
      overflow:hidden !important;font-size:13px !important;line-height:1.35 !important;margin:6px 0 !important;
      min-height:0 !important;overflow-wrap:anywhere !important}
    .fb-front .profile-links-preview{display:flex !important;flex-wrap:wrap !important;justify-content:center !important;
      gap:4px !important;margin:5px 0 !important;max-height:46px !important;overflow:hidden !important}
    .fb-front .profile-links-preview a{font-size:10px !important;padding:3px 8px !important}
    .fb-front .id-team span{display:inline-block !important;max-width:100% !important;white-space:nowrap !important;
      overflow:hidden !important;text-overflow:ellipsis !important;font-size:12px !important}
    .fb-front .id-band{white-space:nowrap !important;overflow:hidden !important;text-overflow:ellipsis !important;font-size:12px !important}
    .fb-front .student-id-code{margin:6px auto 4px !important}

    /* REVERSO: QR + código de barras con el diseño del equipo */
    .fb-back .profile-cover{height:104px !important}
    .fb-back .team-sticker{height:96px !important;top:38px !important}
    .fb-back .student-id-code{margin:8px auto 4px !important}
    .fb-back .student-qr-wrap{margin:8px auto 6px !important;gap:4px !important}
    .fb-back .student-qr{width:128px !important;min-height:128px !important;padding:6px !important}
    .fb-back .student-qr img,.fb-back .student-qr canvas{width:116px !important;height:116px !important}
    .fb-back .student-barcode-wrap{position:absolute !important;left:16px !important;right:16px !important;
      bottom:16px !important;width:auto !important;margin:0 !important;padding:5px !important}
    .fb-back .student-barcode{min-height:44px !important}
    .fb-back .student-barcode svg{max-height:48px !important}
  `;

  async function printBadge(card){
    if(!card){toast("No se encontró el carnet para imprimir.");return;}

    // 1) Copia limpia del carnet (sin botones, destellos ni ids repetidos)
    const base=card.cloneNode(true);
    base.removeAttribute("id");
    base.classList.remove("is-hot");
    ["--mx","--my","--rx","--ry","--ang"].forEach(v=>base.style.removeProperty(v));
    base.querySelectorAll("[id]").forEach(n=>n.removeAttribute("id"));
    base.querySelectorAll(".student-card-actions,.no-print,.holo-foil,.holo-sparkle,.holo-glare").forEach(n=>n.remove());

    // 2) FRENTE: sin QR ni barras
    const front=base.cloneNode(true);
    front.querySelectorAll(".student-qr-wrap,.student-barcode-wrap,.id-number,.profile-links-preview").forEach(n=>n.remove());

    // 3) REVERSO: misma tarjeta pero solo con diseño de equipo + QR + barras
    const back=base.cloneNode(true);
    back.querySelectorAll(".profile-avatar,.profile-role,h3,.profile-links-preview,.id-band,.id-number").forEach(n=>n.remove());
    back.querySelectorAll(":scope>p,:scope>small").forEach(n=>n.remove());

    // 4) CSS del sitio SIN las reglas @media print (para que no estorben)
    let css="";const links=[];
    for(const sheet of document.styleSheets){
      try{
        css+=[...sheet.cssRules]
          .filter(r=>!(r.type===CSSRule.MEDIA_RULE&&/print/i.test(r.media.mediaText)))
          .map(r=>r.cssText).join("\n");
      }catch(_){if(sheet.href)links.push(sheet.href);} // hojas externas (Google Fonts)
    }

    // 5) iframe oculto con las 2 páginas
    const frame=document.createElement("iframe");
    frame.setAttribute("aria-hidden","true");
    frame.style.cssText="position:fixed;right:0;bottom:0;width:900px;height:900px;border:0;opacity:0;pointer-events:none";
    document.body.appendChild(frame);
    const doc=frame.contentDocument;
    doc.open();
    doc.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><base href="${document.baseURI}">
      ${links.map(h=>`<link rel="stylesheet" href="${h}">`).join("")}
      <style>${css}</style><style>${BADGE_CSS}</style></head>
      <body>
        <section class="fb-page fb-front">${front.outerHTML}</section>
        <section class="fb-page fb-back">${back.outerHTML}</section>
      </body></html>`);
    doc.close();

    // 6) esperar imágenes y fuentes, y abrir el diálogo de impresión
    const imgs=[...doc.images].map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=i.onerror=r;}));
    await Promise.race([
      Promise.all([...imgs,doc.fonts?doc.fonts.ready:Promise.resolve()]),
      new Promise(r=>setTimeout(r,4000))
    ]);
    const win=frame.contentWindow;
    win.addEventListener("afterprint",()=>setTimeout(()=>frame.remove(),500));
    win.focus();
    win.print();
    setTimeout(()=>frame.remove(),120000);
  }
  function printStudentCredential(){
    if(!state.profile?.id){
      toast("Inicia sesión para imprimir tu credencial.");
      return;
    }
    printBadge($("#idCard"));
  }

  async function shareStudentCredential(userId=state.profile?.id,name=""){
    if(!userId){
      toast("Inicia sesión para compartir tu credencial.");
      return;
    }
    const url=studentPublicUrl(userId);
    try{
      if(navigator.share){
        await navigator.share({title:name?`Carnet FNAFHS · ${name}`:"Mi carnet FNAFHS",text:"Mira este carnet de FNAFHS School News",url});
      }else{
        await copyLink(url);
      }
    }catch(error){
      if(error?.name!=="AbortError")await copyLink(url);
    }
  }

  // ── PÁGINA DEL CARNET (lo que abre el QR): solo la tarjeta ───────────────
  function carnetSoloMessage(title,text){
    const root=$("#carnetSoloInner");
    if(!root)return;
    const site=location.origin+location.pathname;
    root.innerHTML=`<div class="carnet-missing"><h2>${escapeHTML(title)}</h2><p>${escapeHTML(text)}</p>
      <a class="carnet-solo-link primary" href="${escapeHTML(site)}">Ir a FNAFHS School News</a></div>`;
  }

  async function openCarnetSolo(userId){
    const root=$("#carnetSoloInner");
    if(!root)return;

    // Se prueban las consultas de más a menos columnas: role/team2 pueden no existir aún.
    const base="id,username,character_name,avatar_url,bio,store_url,social_url,website_url";
    let {data:profile,error}=await withTeam2(t2=>state.client.from("profiles")
      .select(base+",role,team"+t2).eq("id",userId).maybeSingle());
    if(error)({data:profile,error}=await withTeam2(t2=>state.client.from("profiles")
      .select(base+",team"+t2).eq("id",userId).maybeSingle()));
    if(error)({data:profile,error}=await state.client.from("profiles")
      .select(base).eq("id",userId).maybeSingle());

    if(error){
      console.error("Error leyendo carnet:",error);
      carnetSoloMessage("No pudimos cargar el carnet","Revisa tu conexión e inténtalo de nuevo en unos segundos.");
      return;
    }
    if(!profile){
      carnetSoloMessage("Carnet no encontrado","Este código QR no corresponde a ningún estudiante de FNAFHS.");
      return;
    }

    // Grupo musical del estudiante (opcional: si falla, el carnet sale igual).
    let band=null;
    try{
      const {data:m}=await state.client.from("band_members").select("band_id").eq("user_id",userId).maybeSingle();
      if(m?.band_id){
        const {data:b}=await state.client.from("bands").select("id,name,leader_id").eq("id",m.band_id).maybeSingle();
        band=b||null;
      }
    }catch(_){}

    const name=profile.character_name||profile.username||"Estudiante";
    const teams=[profile.team,profile.team2].filter((k,i,a)=>TEAMS[k]&&a.indexOf(k)===i).slice(0,MAX_TEAMS);
    const info=TEAMS[teams[0]],info2=TEAMS[teams[1]];
    const color1=info?info.color:"#ff3d9a";
    const color2=info2?info2.color:(info?info.color:"#6a1fb5");
    const photo=safeProfileUrl(profile.avatar_url);
    const glyphs=[...(info?info.glyphs:["♪","★","♫","✦"]),...(info2?info2.glyphs:[])];
    const code="FNSN-"+String(profile.id).replace(/-/g,"").toUpperCase().slice(0,12);
    const teamLabel=teams.length?"Equipo "+teams.map(k=>TEAMS[k].name).join(" + "):"Sin equipo";
    const isOwner=state.session?.user?.id===profile.id;
    const site=location.origin+location.pathname;
    const links=[["Tienda",profile.store_url],["Red social",profile.social_url],["Web / proyecto",profile.website_url]]
      .filter(([,u])=>safeProfileUrl(u))
      .map(([label,u])=>`<a href="${escapeHTML(safeProfileUrl(u))}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)} ↗</a>`).join("");

    const avatar=photo
      ?`<img class="profile-avatar" src="${escapeHTML(photo)}" alt="Foto de ${escapeHTML(name)}">`
      :info
        ?`<img class="profile-avatar is-char" src="personajes/${info.key}.png" alt="${escapeHTML(info.name)}">`
        :`<div class="profile-avatar profile-avatar-ph" aria-hidden="true">♪</div>`;

    root.innerHTML=`<div class="carnet-reveal">
      <article class="profile-preview-card id-card" id="carnetCard" data-teams="${teams.length}"
        style="--team:${color1};--team2:${color2}" aria-label="Carnet de ${escapeHTML(name)}">
        <div class="id-top"><span>FNAFHS HIGH</span><span>CARNET ESTUDIANTIL</span></div>
        <div class="profile-cover"><span>♪ BATALLA DE CANTO ♪</span></div>
        <div class="id-glyphs" aria-hidden="true">${Array.from({length:8},(_,i)=>`<i>${glyphs[i%glyphs.length]}</i>`).join("")}</div>
        ${info&&photo?`<img class="team-sticker" src="personajes/${info.key}.png" alt="">`:""}
        ${info2?`<img class="team-sticker team-sticker-2" src="personajes/${info2.key}.png" alt="">`:""}
        ${avatar}
        <span class="profile-role">${profile.role==="admin"?"ADMINISTRADOR":"MIEMBRO"}</span>
        <h3>${escapeHTML(name)}</h3>
        <p>${escapeHTML(profile.bio||"Este estudiante todavía no ha añadido una biografía.")}</p>
        ${links?`<div class="profile-links-preview">${links}</div>`:""}
        ${profile.username?`<small>@${escapeHTML(profile.username)}</small>`:""}
        <div class="id-team"><span>${escapeHTML(teamLabel)}</span></div>
        ${band?`<div class="id-band">♫ ${escapeHTML(band.name)}${band.leader_id===profile.id?" · Líder":""}</div>`:""}
        <div class="student-id-code">${code}</div>
        <div class="student-qr-wrap">
          <div class="student-qr" id="carnetSoloQr" aria-label="Código QR de este carnet"></div>
          <small>ESCANEA PARA VER EL PERFIL</small>
        </div>
        <div class="student-barcode-wrap">
          <div class="student-barcode" id="carnetSoloBarcode"></div>
          <small>ESCANEA EL CÓDIGO DE BARRAS PARA ABRIR ESTE CARNET</small>
        </div>
        <div class="student-card-actions no-print">
          <button type="button" class="student-card-button" id="carnetPrint">Imprimir credencial</button>
          <button type="button" class="student-card-button secondary" id="carnetShare">Compartir enlace</button>
        </div>
        <small class="id-number">FNSN · IDENTIFICACIÓN DIGITAL</small>
        <div class="holo-foil" aria-hidden="true"></div>
        <div class="holo-sparkle" aria-hidden="true"></div>
        <div class="holo-glare" aria-hidden="true"></div>
      </article></div>
      <div class="carnet-solo-links no-print">
        <a class="carnet-solo-link primary" href="${escapeHTML(site)}">Ver FNAFHS School News</a>
        ${isOwner?`<a class="carnet-solo-link" href="${escapeHTML(site)}#perfil">Editar mi perfil</a>`:""}
      </div>`;

    const wrap=$("#carnetSolo");
    wrap.style.setProperty("--bg-team",color1);
    wrap.style.setProperty("--bg-team2",color2);
    document.title=`${name} · Carnet FNAFHS`;
    root.querySelectorAll("img").forEach(i=>i.addEventListener("error",()=>{i.hidden=true;}));
    const publicUrl=studentPublicUrl(profile.id);
    drawQr($("#carnetSoloQr"),publicUrl,162);
    drawBarcode($("#carnetSoloBarcode"),`FNSN-${String(profile.id).replace(/-/g,"").toUpperCase().slice(0,12)}`);
    $("#carnetPrint").addEventListener("click",()=>printBadge($("#carnetCard")));
    $("#carnetShare").addEventListener("click",()=>shareStudentCredential(profile.id,name));
  }

  function renderProfile(){
    const profile=state.profile||{};
    const form=$("#profileForm");
    if(!form)return;
    form.elements.character_name.value=profile.character_name||"";
    form.elements.bio.value=profile.bio||"";
    form.elements.store_url.value=profile.store_url||"";
    form.elements.social_url.value=profile.social_url||"";
    form.elements.website_url.value=profile.website_url||"";
    const avatar=$("#profileAvatarPreview");
    avatar.src=profile.avatar_url||"";
    avatar.hidden=!profile.avatar_url;
    $("#profileNamePreview").textContent=profile.character_name||profile.username||"Tu nombre";
    $("#profileBioPreview").textContent=profile.bio||"Tu descripción aparecerá aquí.";
    $("#profileRole").textContent=profile.role==="admin"?"ADMINISTRADOR":"MIEMBRO";
    $("#profileUsernamePreview").textContent=profile.username?`@${profile.username}`:"";
    const links=[["Tienda",profile.store_url],["Red social",profile.social_url],["Web / proyecto",profile.website_url]].filter(([,url])=>safeProfileUrl(url));
    $("#profileLinksPreview").innerHTML=links.map(([label,url])=>
      `<a href="${escapeHTML(safeProfileUrl(url))}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)} ↗</a>`
    ).join("");
    renderStudentCredential();
    applyTeam();
  }

  // EQUIPOS HS
  // Para editar textos o colores de un equipo, cambia esta lista.
  const TEAM_LIST=[
    {key:"Freedy",slug:"freddy",name:"Freddy",color:"#c2884a",dark:"#4a2c12",glyphs:["🎩","♪","★","✦"],
      tag:"Los showmen del campus",
      desc:"Sombrero puesto y micrófono en mano. El equipo de Freddy vive para el escenario: carisma, voces potentes y entradas que nadie olvida."},
    {key:"ann_chica",slug:"chica",name:"Chica",color:"#ffc933",dark:"#7a4a00",glyphs:["✿","♥","★","♪"],
      tag:"Energía a mil, voz a todo volumen",
      desc:"Ojos brillantes, sonrisa enorme y cero vergüenza. El equipo de Chica canta con el corazón y contagia ánimo a todo el pasillo."},
    {key:"bonnie",slug:"bonnie",name:"Bonnie",color:"#9b5cf0",dark:"#2e1260",glyphs:["🎸","♪","♫","✦"],
      tag:"Guitarras, ritmo y buena onda",
      desc:"Riffs, acordes y mucha actitud. El equipo de Bonnie pone la música en vivo y siempre tiene una melodía lista para la próxima batalla."},
    {key:"foxy",slug:"foxy",name:"Foxy",color:"#ff6a3d",dark:"#6b1d0a",glyphs:["🔥","✦","★","♪"],
      tag:"Rebeldes con mucho estilo",
      desc:"Chaqueta abierta y mirada de pocos amigos. El equipo de Foxy canta fuerte, compite en serio y nunca pasa desapercibido."},
    {key:"golden",slug:"golden",name:"Golden",color:"#e0b93c",dark:"#5a4308",glyphs:["☀","★","♪","✿"],
      tag:"Tranquilos, tímidos y llenos de talento",
      desc:"Parecen calmados, pero cuando suena la música brillan como el oro. El equipo de Golden es puro talento escondido."},
    {key:"shadow",slug:"shadow",name:"Shadow",color:"#7d7a99",dark:"#1d1b2e",glyphs:["☾","✦","♪","★"],
      tag:"Los silenciosos que cantan en las sombras",
      desc:"Misteriosos, elegantes y con corbata roja. El equipo de Shadow aparece cuando se apagan las luces y deja a todos sin palabras."},
    // ── Equipos con personajes fijos ─────────────────────────────────────
    // n = número del grupo en el esquema del menú. roster = [nombre, alias, rol].
    // La imagen de cada personaje es personajes/<nombre en minúsculas>.png
    // (sin tildes, espacios → "_"). Si el archivo se llama distinto, se pone como 4º dato:
    // ["Mai","Marionette","rol…","may"] usa personajes/may.png
    {key:"meg",slug:"toys",n:2,name:"Los Toys",short:"Toys",color:"#3da5ff",dark:"#0f3a73",glyphs:["🎤","♪","★","✦"],
      tag:"Color, ritmo y mucha ternura",
      desc:"Meg lidera a los Toys con voz, teclado y guitarra eléctrica. Y cuando toca subir el volumen, Spring llega con sus rimas a darles una mano.",
      roster:[
        ["Meg","Mangle","Voz principal y líder."],
        ["Joy","","Teclado y segunda voz."],
        ["Bon","","Guitarra eléctrica."],
        ["Spring","Springtrap","Rapero y amigo cercano de la banda (les ayuda en sus presentaciones)."]]},
    {key:"deuz",slug:"nightmare",n:3,name:"Los Nightmare",short:"Nightmare",color:"#d6283a",dark:"#3a060c",glyphs:["☾","✦","♪","★"],
      tag:"Pesadillas hechas música",
      desc:"Deuz manda al frente de una banda con guitarra, batería y bajo. Toddy se sumó por obligación en la competencia, y aun así sube al escenario con ellos.",
      roster:[
        ["Deuz","","Voz principal y líder."],
        ["Onnie","","Guitarra eléctrica."],
        ["Oxy","","Batería."],
        ["Maggie","","Bajo."],
        ["Toddy","","Integrante añadida por obligación en la competencia (no toca un instrumento fijo)."]]},
    {key:"abby",slug:"funtime",n:4,name:"Los Funtime",short:"Funtime",color:"#ff5fa8",dark:"#6e1243",glyphs:["✿","♥","★","♪"],
      tag:"Pop, brillo y coreografía",
      desc:"Abby lidera a un grupo estilo idol / pop donde las voces se apoyan entre sí y la coreografía no se negocia.",
      roster:[
        ["Abby","","Voz y líder del grupo."],
        ["Félix","","Voz y apoyo vocal."],
        ["Fede","","Voz y apoyo vocal."],
        ["Lily","","Voz y coreografía (forman un grupo estilo idol / pop)."]]},
    {key:"loon",slug:"idol-duo",n:5,name:"Idol Dúo Music",short:"Idol Dúo",color:"#35d0b8",dark:"#0b4d44",glyphs:["♫","♥","✦","★"],
      tag:"Dos voces, un solo escenario",
      desc:"Loon y Bombón son un dúo de pura voz y canto. Sin banda detrás: solo dos personas y mucha armonía.",
      roster:[
        ["Loon","","Voz y canto."],
        ["Usagi Bon","Bombón","Voz y canto.","usagi"]]},
    {key:"puppet",slug:"mai-y-puppet",n:6,name:"Grupo de Mai y Puppet",short:"Mai y Puppet",color:"#7a8aa8",dark:"#171b2b",glyphs:["🎭","✦","♪","★"],
      tag:"Teatro, música y misterio",
      desc:"Puppet participa en el evento con un acto teatral y musical, y Mai siempre está a su lado con sus coreografías.",
      roster:[
        ["Puppet","","Participa en el evento con un acto teatral/musical."],
        ["Mai","Marionette","Acompaña a Puppet en sus presentaciones y coreografías.","may"]]},
    {key:"towntrap",slug:"organizadores",n:8,name:"Organizadores y antagonistas",short:"Organizadores",color:"#6fbf4a",dark:"#244a12",glyphs:["★","✦","♪","☾"],
      tag:"Quienes organizan el evento… y quienes lo complican",
      desc:"Detrás del Evento de Primavera hay quien lo organiza y quien lo sabotea desde las sombras. Aquí están los dos bandos.",
      roster:[
        ["Towntrap","","Organizador del Evento de Primavera."],
        ["Eak","","Co-organizador y asistente de Towntrap."],
        ["Owynn","","Antagonista principal e infiltrado en el evento."],
        ["Cami","Taath","Antagonista misteriosa que controla a otros personajes."]]}
  ];
  // Los 6 equipos clásicos (sin "n") se agrupan bajo el número 1 del esquema.
  const CLASSIC_GROUP="1. Los clásicos";
  const TEAMS={};
  TEAM_LIST.forEach(t=>{TEAMS[t.key]=t;});

  function teamKey(){return "fnafhs-team-"+(state.session?.user?.id||"anon");}

  // Máximo de equipos por usuario y duración de la votación de representante.
  const MAX_TEAMS=2;
  const VOTE_MS=24*60*60*1000; // 24 h desde el primer voto del equipo
  const inTeam=(p,key)=>!!p&&(p.team===key||p.team2===key);

  // La columna "team2" la crea supabase_elecciones_representantes_v2.sql. Si aún no existe, se reintenta sin ella.
  async function withTeam2(run){
    let r=await run(state.noTeam2?"":",team2");
    if(r.error&&!state.noTeam2&&/team2/.test(r.error.message||"")){
      state.noTeam2=true;
      r=await run("");
    }
    return r;
  }

  // Equipos del usuario (máx. 2). Si la columna "team" existe en la base de datos manda ella; si no, el navegador.
  function getTeams(){
    const uniq=(k,i,a)=>k&&TEAMS[k]&&a.indexOf(k)===i;
    if(state.profile&&"team" in state.profile)
      return [state.profile.team,state.profile.team2].filter(uniq).slice(0,MAX_TEAMS);
    try{return (localStorage.getItem(teamKey())||"").split(",").filter(uniq).slice(0,MAX_TEAMS);}catch(_){return [];}
  }
  function getTeam(){return getTeams()[0]||"";}

  function applyTeam(){
    const mine=getTeams();
    const t=mine[0]||"";
    const info=TEAMS[t];
    const card=$("#idCard");
    if(card){
      card.style.setProperty("--team",info?info.color:"#ff3d9a");
      const info2=TEAMS[mine[1]];
      card.style.setProperty("--team2",info2?info2.color:(info?info.color:"#6a1fb5"));
      card.dataset.teams=String(mine.length);
      const glyphs=[...(info?info.glyphs:["♪","★","♫","✦"]),...(info2?info2.glyphs:[])];
      const gl=$("#idGlyphs");
      if(gl)gl.innerHTML=Array.from({length:8},(_,i)=>`<i>${glyphs[i%glyphs.length]}</i>`).join("");
      const sticker2=$("#teamSticker2");
      if(sticker2){sticker2.hidden=!info2;if(info2)sticker2.src="personajes/"+mine[1]+".png";}
      const sticker=$("#teamSticker");
      const hasPhoto=!!state.profile?.avatar_url;
      sticker.hidden=!(info&&hasPhoto);
      if(info)sticker.src="personajes/"+t+".png";
      let teamLabel=info?"Equipo "+mine.map(k=>TEAMS[k].name).join(" + "):"Sin equipo";
      if(info&&state.session){
        const uid=state.session.user.id;
        if(mine.some(k=>{const rp=teamStanding(k).rep;return rp&&rp.id===uid;}))teamLabel+=" · ★ Representante";
      }
      $("#teamName").textContent=teamLabel;
      const avatar=$("#profileAvatarPreview");
      avatar.classList.toggle("is-char",!hasPhoto&&!!info);
      if(!hasPhoto&&info){avatar.src="personajes/"+t+".png";avatar.hidden=false;}
    }
    document.querySelectorAll(".stage-char").forEach(b=>{
      const on=mine.includes(b.dataset.team);
      b.classList.toggle("on",on);
      b.setAttribute("aria-pressed",String(on));
    });
    document.querySelectorAll(".team-join").forEach(b=>{
      const isMine=mine.includes(b.dataset.team);
      const full=!isMine&&mine.length>=MAX_TEAMS;
      b.classList.toggle("is-mine",isMine);
      b.classList.toggle("is-full",full);
      b.textContent=isMine?"✓ Eres de este equipo · Salir":full?`Ya estás en ${MAX_TEAMS} equipos`:"Unirme a este equipo";
    });
  }

  function teamMessage(text){
    document.querySelectorAll("#teamMessage,.team-join-msg").forEach(n=>{n.textContent=text;});
  }

  async function chooseTeam(t,goToTeam=false){
    if(!state.session){
      setAuthMode("signup");
      teamMessage("Crea tu cuenta o inicia sesión para unirte a un equipo.");
      return;
    }
    const cur=getTeams();
    const removing=cur.includes(t);
    const actionText=removing
      ? `¿Quieres salir del equipo ${TEAMS[t].name}? Tu pertenencia cambiará solo si confirmas.`
      : `¿Quieres unirte al equipo ${TEAMS[t].name}? Tu pertenencia actual se conservará si cancelas.`;
    if(!await askConfirm(actionText, removing ? "Salir del equipo" : "Confirmar unión")) return;
    let next;
    if(cur.includes(t))next=cur.filter(k=>k!==t);
    else if(cur.length>=MAX_TEAMS){
      teamMessage(`Solo puedes estar en ${MAX_TEAMS} equipos como máximo. Sal de uno para unirte a ${TEAMS[t].name}.`);
      return;
    }else next=[...cur,t];
    const joined=next.includes(t);
    let saved=false;
    if(state.client){
      const uid=state.session.user.id;
      let {error}=await state.client.from("profiles").update({team:next[0]||null,team2:next[1]||null}).eq("id",uid);
      if(error&&/team2/.test(error.message||"")){
        // Aún no existe la columna team2: con un solo equipo se puede guardar igual.
        state.noTeam2=true;
        if(next.length<=1)({error}=await state.client.from("profiles").update({team:next[0]||null}).eq("id",uid));
      }
      if(error){console.warn("No se pudo guardar el equipo en Supabase:",error);}
      else{
        saved=true;
        state.profile=state.profile||{};
        state.profile.team=next[0]||null;
        if(!state.noTeam2)state.profile.team2=next[1]||null;
      }
    }
    if(!saved){
      try{next.length?localStorage.setItem(teamKey(),next.join(",")):localStorage.removeItem(teamKey());}catch(_){}
      if(state.profile){delete state.profile.team;delete state.profile.team2;}
    }
    applyTeam();
    const info=TEAMS[t];
    teamMessage(saved
      ?(joined?`¡Listo! Ahora eres del equipo ${info.name} (${next.length}/${MAX_TEAMS}).`:`Saliste del equipo ${info.name} (${next.length}/${MAX_TEAMS}).`)
      :"Tu equipo se guardó solo en este navegador. Falta ejecutar supabase_elecciones_representantes_v2.sql en Supabase para que los demás te vean.");
    // Desde el perfil: la información se guarda y te lleva directo a la página del equipo.
    if(goToTeam&&joined){
      const target="#equipo-"+info.slug;
      if(location.hash!==target)location.hash=target;
    }
    if(saved)await loadMembers(true);
  }

  async function loadMembers(force=false){
    // Caché de 60 s: evita releer todos los perfiles y votos en cada evento.
    if(!force&&state.membersAt&&Date.now()-state.membersAt<60000){renderTeams();return;}
    state.members=[];
    state.membersError="";
    if(state.client){
      state.membersAt=Date.now();
      const {data,error}=await withTeam2(t2=>{
        const q=state.client.from("profiles")
          .select("id,username,character_name,avatar_url,bio,role,store_url,social_url,website_url,team"+t2);
        return (t2?q.or("team.not.is.null,team2.not.is.null"):q.not("team","is",null))
          .order("username",{ascending:true});
      });
      if(error){console.error("Error leyendo equipos:",error);state.membersError=showError(error);}
      else state.members=data||[];
      await loadVotes();
    }
    renderTeams();
  }

  // VOTACIÓN DE REPRESENTANTE: cada periodo tiene su propio election_id.
  // El historial permanece en Supabase; solo se muestran los votos de la elección vigente.
  async function loadVotes(){
    state.votes=[];
    state.elections=[];
    state.votesError="";
    const [vr,er]=await Promise.all([
      state.client.from("team_votes").select("election_id,voter_id,candidate_id,team,created_at"),
      state.client.from("team_elections").select("id,team,status,started_at,ends_at,winner_id,created_at,closed_at").order("created_at",{ascending:false})
    ]);
    if(vr.error){console.warn("Error leyendo votos:",vr.error);state.votesError=showError(vr.error);return;}
    if(er.error){console.warn("Error leyendo elecciones:",er.error);state.votesError=showError(er.error);return;}
    state.votes=vr.data||[];
    state.elections=er.data||[];
  }

  function teamStanding(key){
    const members=(state.members||[]).filter(m=>inTeam(m,key));
    const ids=new Set(members.map(m=>m.id));
    const elections=(state.elections||[]).filter(e=>e.team===key);
    const election=elections.find(e=>e.status==="pending"||e.status==="open")||elections.find(e=>e.status==="closed")||null;
    const votes=election?(state.votes||[]).filter(v=>v.election_id===election.id):[];
    const counts={},first={};
    let total=0;
    votes.forEach(v=>{
      const ts=new Date(v.created_at).getTime()||0;
      // El voto emitido se conserva aunque el votante luego salga del equipo.
      if(!ids.has(v.candidate_id))return;
      counts[v.candidate_id]=(counts[v.candidate_id]||0)+1;
      total++;
      if(!(v.candidate_id in first)||ts<first[v.candidate_id])first[v.candidate_id]=ts;
    });
    let leader=null;
    members.forEach(m=>{
      const c=counts[m.id]||0;
      if(!c)return;
      if(!leader||c>counts[leader.id]||(c===counts[leader.id]&&first[m.id]<first[leader.id]))leader=m;
    });
    const started=election?.started_at?new Date(election.started_at).getTime():0;
    const closesAt=election?.ends_at?new Date(election.ends_at).getTime():0;
    const closed=!!election&&(election.status==="closed"||election.status==="superseded"||(!!closesAt&&Date.now()>=closesAt));
    const open=!!election&&election.status==="open"&&!closed;
    const rep=closed?(members.find(m=>m.id===election.winner_id)||leader):null;
    return {members,counts,first,total,leader,rep,started,closesAt,closed,open,election};
  }

  function myVoteFor(key,st){
    if(!state.session||!st.election)return null;
    const v=(state.votes||[]).find(x=>x.election_id===st.election.id&&x.voter_id===state.session.user.id);
    return v&&st.members.some(m=>m.id===v.candidate_id)?v.candidate_id:null;
  }

  function voteMessage(key,text){
    const t=TEAMS[key];
    const n=t&&$("#equipo-"+t.slug+" [data-vote-msg]");
    if(n)n.textContent=text;
  }

  // mode: toggle, pick o clear. La validación y escritura se realizan en una RPC atómica.
  async function castVote(key,candidateId,mode="toggle"){
    if(!state.session){setAuthMode("login");voteMessage(key,"Inicia sesión para votar.");return;}
    if(!inTeam(state.profile,key)){voteMessage(key,"Solo los integrantes de este equipo pueden votar.");return;}
    const st=teamStanding(key);
    if(st.closed){voteMessage(key,"La votación de este equipo ya cerró: el representante quedó elegido.");return;}
    if(mode!=="clear"&&!st.members.some(m=>m.id===candidateId)){
      voteMessage(key,"Ese integrante ya no está en el equipo.");return;
    }
    const mine=myVoteFor(key,st);
    const same=!!mine&&mine===candidateId;
    if(mode==="pick"&&same){voteMessage(key,"Ya estás votando por esa persona.");return;}
    const removing=mode==="clear"||(mode==="toggle"&&same);
    const {error}=await state.client.rpc("cast_team_vote",{
      p_team:key,
      p_candidate_id:removing?null:candidateId,
      p_action:removing?"clear":"vote"
    });
    if(error){
      console.error("Error al votar:",error);
      voteMessage(key,"No se pudo guardar tu voto: "+showError(error));
      return;
    }
    await loadVotes();
    renderTeams();
    voteMessage(key,removing?"Quitaste tu voto.":"¡Voto guardado! Puedes cambiarlo mientras la votación siga abierta.");
  }

  function memberHTML(m,t,st){
    const isRep=!!(st&&st.rep&&st.rep.id===m.id);
    const name=m.character_name||m.username||"Estudiante";
    const photo=safeProfileUrl(m.avatar_url);
    const img=photo
      ?`<img src="${escapeHTML(photo)}" alt="" loading="lazy">`
      :`<img class="is-char" src="personajes/${t.key}.png" alt="">`;
    const links=[["Tienda",m.store_url],["Red social",m.social_url],["Web / proyecto",m.website_url]]
      .filter(([,u])=>safeProfileUrl(u))
      .map(([label,u])=>`<a href="${escapeHTML(safeProfileUrl(u))}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)} ↗</a>`).join("");
    const me=state.session&&m.id===state.session.user.id?'<span class="member-me">TÚ</span>':"";
    return `<details class="member">
      <summary><span class="member-avatar">${img}</span>
        <span class="member-name"><b>${escapeHTML(name)} ${me}</b><small>${m.username?"@"+escapeHTML(m.username):""}</small>${isRep?'<span class="member-rep">★ REPRESENTANTE</span>':""}</span>
        <span class="chev" aria-hidden="true">▾</span></summary>
      <div class="member-body">
        <span class="member-role">${isRep?"REPRESENTANTE":"INTEGRANTE"} · EQUIPO ${escapeHTML(t.name.toUpperCase())}</span>${m.role==="admin"?' <span class="member-role member-role-site">ADMIN DEL SITIO</span>':""}
        <p>${m.bio?escapeHTML(m.bio):"Este estudiante aún no escribió su biografía."}</p>
        ${links?`<div class="member-links">${links}</div>`:""}
      </div></details>`;
  }

  function renderTeams(){
    const members=state.members||[];
    TEAM_LIST.forEach(t=>{
      const list=members.filter(m=>inTeam(m,t.key));
      document.querySelectorAll(`[data-count="${t.key}"]`).forEach(n=>{n.textContent=list.length;});
      document.querySelectorAll(`[data-plural="${t.key}"]`).forEach(n=>{n.textContent=list.length===1?"integrante":"integrantes";});
      const page=$("#equipo-"+t.slug);
      if(!page)return;
      const box=$("[data-list]",page);
      const status=$("[data-status]",page);
      if(state.membersError){
        status.textContent="No se pudieron cargar los integrantes. ¿Ejecutaste supabase_elecciones_representantes_v2.sql? ("+state.membersError+")";
        box.innerHTML="";
        return;
      }
      status.textContent=list.length?`${list.length} integrante${list.length===1?"":"s"}. Toca un perfil para abrirlo.`:"";
      const st=teamStanding(t.key);
      const ordered=list.slice().sort((a,b)=>(st.rep&&b.id===st.rep.id)-(st.rep&&a.id===st.rep.id));
      box.innerHTML=list.length
        ?ordered.map(m=>memberHTML(m,t,st)).join("")
        :`<div class="empty-state">Todavía no hay nadie en el equipo ${escapeHTML(t.name)}. ¡Sé el primero en unirte!</div>`;
      renderVote(page,t,st);
    });
    applyTeam();
  }

  function voteAvatar(m,t){
    const photo=safeProfileUrl(m.avatar_url);
    return photo
      ?`<img src="${escapeHTML(photo)}" alt="" loading="lazy">`
      :`<img class="is-char" src="personajes/${t.key}.png" alt="">`;
  }

  const fmtLeft=ms=>{
    const s=Math.max(0,Math.ceil(ms/1000));
    return [Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(n=>String(n).padStart(2,"0")).join(":");
  };

  // Un solo temporizador para todas las cuentas regresivas; se apaga solo cuando no hay ninguna abierta.
  function ensureVoteTimer(){
    if(state.voteTimer)return;
    state.voteTimer=setInterval(()=>{
      const now=Date.now();
      let any=false,expired=false;
      document.querySelectorAll("[data-closes]").forEach(n=>{
        const left=Number(n.dataset.closes)-now;
        if(left<=0)expired=true;
        else{any=true;n.textContent=fmtLeft(left);}
      });
      if(expired||!any){
        clearInterval(state.voteTimer);
        state.voteTimer=null;
        if(expired)loadMembers(true); // al cerrar, se relee todo y aparece el representante
      }
    },1000);
  }

  function renderVote(page,t,st){
    const repBox=$("[data-rep]",page);
    const listBox=$("[data-vote-list]",page);
    if(!repBox||!listBox)return;

    if(state.votesError){
      repBox.innerHTML="";
      listBox.innerHTML=`<div class="empty-state">No se pudo cargar la votación. ¿Ejecutaste supabase_elecciones_representantes_v2.sql? (${escapeHTML(state.votesError)})</div>`;
      return;
    }

    const nameOf=m=>escapeHTML(m.character_name||m.username||"Estudiante");
    const votos=n=>`${n} voto${n===1?"":"s"}`;

    if(st.closed&&st.rep){
      const n=st.counts[st.rep.id];
      repBox.innerHTML=`<div class="rep-card"><span class="member-avatar">${voteAvatar(st.rep,t)}</span>
        <span class="rep-copy"><small>REPRESENTANTE ELEGIDO · VOTACIÓN CERRADA</small><b>${nameOf(st.rep)}</b>
        <em>${votos(n)} de ${st.total}</em></span><span class="rep-crown" aria-hidden="true">♛</span></div>`;
    }else if(st.closed){
      repBox.innerHTML=`<div class="rep-card is-empty"><span class="rep-copy"><small>VOTACIÓN CERRADA</small><b>Sin representante</b><em>Ningún voto válido: los votantes ya no están en el equipo.</em></span></div>`;
    }else if(st.open){
      ensureVoteTimer();
      repBox.innerHTML=`<div class="rep-card is-open"><span class="rep-copy"><small>VOTACIÓN ABIERTA · CIERRA EN</small>
        <b class="vote-countdown" data-closes="${st.closesAt}">${fmtLeft(st.closesAt-Date.now())}</b>
        <em>${st.leader?`Va ganando ${nameOf(st.leader)} con ${votos(st.counts[st.leader.id])}. Al cerrar, quien tenga más votos será el representante.`:"Al cerrar, quien tenga más votos será el representante."}</em></span><span class="rep-crown" aria-hidden="true">⏳</span></div>`;
    }else{
      repBox.innerHTML=`<div class="rep-card is-empty"><span class="rep-copy"><small>REPRESENTANTE</small><b>Aún no hay representante</b><em>${st.members.length?"La votación abre con el primer voto y dura 24 horas.":"Cuando el equipo tenga integrantes podrán votar."}</em></span></div>`;
    }

    const canVote=!!(state.session&&state.profile&&inTeam(state.profile,t.key));
    const mine=myVoteFor(t.key,st);
    const prevPick=$("[data-vote-select]",listBox)?.value||"";

    // Solo se muestran los 3 integrantes con más votos.
    const top=st.members.filter(m=>st.counts[m.id]).sort((a,b)=>
      (st.counts[b.id]-st.counts[a.id])||
      ((st.first[a.id]||0)-(st.first[b.id]||0))||
      String(a.username||"").localeCompare(String(b.username||""))).slice(0,3);
    const max=Math.max(1,...top.map(m=>st.counts[m.id]));

    const hint=canVote?"":`<p class="vote-hint">${state.session?"Únete a este equipo para poder votar.":"Inicia sesión y únete a este equipo para poder votar."}</p>`;

    const rows=top.length?top.map((m,i)=>{
      const c=st.counts[m.id];
      const isRep=!!(st.rep&&st.rep.id===m.id);
      const me=state.session&&m.id===state.session.user.id?' <span class="member-me">TÚ</span>':"";
      const btn=canVote&&st.open
        ?`<button type="button" class="vote-btn${mine===m.id?" is-voted":""}" data-vote-for="${escapeHTML(m.id)}" data-vote-team="${t.key}">${mine===m.id?"✓ Tu voto · Quitar":"Votar"}</button>`
        :"";
      return `<div class="vote-row r${i+1}${isRep?" is-rep":""}">
        <span class="vote-rank" aria-label="Puesto ${i+1}">${i+1}</span>
        <span class="member-avatar">${voteAvatar(m,t)}</span>
        <span class="vote-info"><b>${nameOf(m)}${me}</b>
          <small>${isRep?"★ REPRESENTANTE":"INTEGRANTE"}${m.username?" · @"+escapeHTML(m.username):""}</small>
          <span class="vote-bar"><i style="width:${Math.round(c/max*100)}%"></i></span></span>
        <span class="vote-count"><b>${c}</b> voto${c===1?"":"s"}</span>${btn}</div>`;
    }).join("")+`<p class="vote-note">Se muestran solo los 3 integrantes con más votos.</p>`
      :`<div class="empty-state">Todavía no hay votos. El primer voto abre la votación de 24 horas.</div>`;

    // Para votar por cualquier integrante (aunque no esté en el top 3).
    const pick=canVote&&st.open&&st.members.length
      ?`<div class="vote-pick">
          <label>Tu voto
            <select data-vote-select>
              <option value="">Elige a un integrante…</option>
              ${st.members.map(m=>`<option value="${escapeHTML(m.id)}"${mine===m.id?" selected":""}>${nameOf(m)}${state.session&&m.id===state.session.user.id?" (tú)":""}</option>`).join("")}
            </select>
          </label>
          <button type="button" class="vote-btn" data-vote-pick data-vote-team="${t.key}">Votar</button>
          ${mine?`<button type="button" class="vote-btn is-voted" data-vote-clear data-vote-team="${t.key}">Quitar mi voto</button>`:""}
        </div>`
      :"";

    listBox.innerHTML=hint+pick+rows;
    if(prevPick&&prevPick!==mine){
      const sel=$("[data-vote-select]",listBox);
      if(sel&&[...sel.options].some(o=>o.value===prevPick))sel.value=prevPick;
    }
  }

  // Personajes fijos de un equipo (lista tipo esquema). Imagen: personajes/<nombre>.png
  const charFile=n=>String(n).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"_");
  function rosterHTML(t){
    if(!t.roster||!t.roster.length)return "";
    return `<div class="team-roster">
          <h3>Personajes del equipo ${escapeHTML(t.name)} <small>(${t.roster.length})</small></h3>
          <ul class="roster-tree">${t.roster.map(([name,alias,role,file])=>
            `<li class="roster-item"><span class="char-avatar"><b aria-hidden="true">${escapeHTML(name.charAt(0))}</b><img src="personajes/${charFile(file||name)}.png" alt="${escapeHTML(name)}" loading="lazy" decoding="async" data-fb></span>
              <span class="roster-info"><b>${escapeHTML(name)}${alias?` <em>(${escapeHTML(alias)})</em>`:""}</b><small>${escapeHTML(role)}</small></span></li>`).join("")}</ul>
        </div>`;
  }

  function buildTeams(){
    // Menú en forma de esquema (árbol): grupos numerados y sus equipos debajo.
    const navList=$("#teamNavList");
    navList.classList.add("tree");
    const leaf=(t,label)=>`<div class="tree-node"><a href="#equipo-${t.slug}">${label}</a></div>`;
    const classics=TEAM_LIST.filter(t=>!t.n);
    const firstClassic=classics[0];
    navList.insertAdjacentHTML("beforeend",
      `<div class="tree-node"><a href="#equipos">Todos los equipos</a></div>`+
      (firstClassic ? `<div class="tree-node"><a href="#equipos">${CLASSIC_GROUP} <small>(${classics.length} personajes)</small></a></div>` : "")+
      TEAM_LIST.filter(t=>t.n).sort((a,b)=>a.n-b.n).map(t=>leaf(t,`${t.n}. ${t.name} <small>(${t.roster.length})</small>`)).join(""));

    // Fila de personajes del perfil: se genera desde TEAM_LIST (un solo lugar para editar).
    $("#stageRow").innerHTML=TEAM_LIST.map(t=>
      `<button type="button" class="stage-char" data-team="${t.key}" aria-pressed="false"><img src="personajes/${t.key}.png" alt="" loading="lazy" decoding="async" data-fb><span>${t.short||t.name}</span></button>`).join("");

    $("#teamsGrid").innerHTML=TEAM_LIST.map(t=>
      `<a class="team-card" href="#equipo-${t.slug}" style="--t:${t.color};--t2:${t.dark}">
        <span class="team-card-img"><img src="personajes/${t.key}.png" alt="" loading="lazy" decoding="async" data-fb></span>
        <span class="team-card-body"><b>${t.name}</b><small>${t.tag}</small>
        <span class="team-card-count"><span data-count="${t.key}">0</span> <span data-plural="${t.key}">integrantes</span> ↗</span></span></a>`
    ).join("");

    const spots=[["4%","90px","-12deg"],["90%","70px","14deg"],["12%","46%","8deg"],["86%","58%","-10deg"],["48%","30px","12deg"]];
    $("#teamViews").innerHTML=TEAM_LIST.map(t=>{
      const doodles=spots.map(([x,y,r],i)=>
        `<span class="doodle" aria-hidden="true" style="left:${x};top:${y};--c:${i%2?"#ffd23a":"#fff"};--r:${r}">${t.glyphs[i%t.glyphs.length]}</span>`).join("");
      return `<section class="team-page" id="equipo-${t.slug}" data-view="equipo-${t.slug}" style="--t:${t.color};--t2:${t.dark}">
        ${doodles}
        <img class="team-mark m1" src="personajes/${t.key}.png" alt="" aria-hidden="true" loading="lazy" decoding="async" data-fb>
        <img class="team-mark m2" src="personajes/${t.key}.png" alt="" aria-hidden="true" loading="lazy" decoding="async" data-fb>
        <div class="team-hero">
          <div class="team-hero-copy">
            <a class="team-back" href="#equipos">← Todos los equipos</a>
            <p class="eyebrow">EQUIPO HS ${t.glyphs[0]}</p>
            <h2>${t.name}</h2>
            <p class="team-tag">${t.tag}</p>
            <p class="team-desc">${t.desc}</p>
            <div class="team-stats">
              <span class="team-count"><b data-count="${t.key}">0</b> <span data-plural="${t.key}">integrantes</span></span>
              <button type="button" class="button button-primary team-join" data-team="${t.key}">Unirme a este equipo</button>
            </div>
            <p class="team-join-msg" role="status"></p>
          </div>
          <div class="team-hero-stage"><img class="team-hero-img" src="personajes/${t.key}.png" alt="Personaje del equipo ${t.name}" loading="lazy" decoding="async" data-fb></div>
        </div>
        ${rosterHTML(t)}
        <div class="team-vote">
          <h3>★ Votación de representante</h3>
          <p class="vote-intro">Cada integrante vota por quien quiere que represente al equipo ${t.name}. La votación abre con el primer voto y dura <b>24 horas</b>: cuando termina, quien tenga más votos queda como representante y toma las decisiones del equipo en temas futuros. Es un rol del equipo: <b>no es administrador</b> del sitio. Mientras esté abierta puedes cambiar tu voto.</p>
          <div data-rep></div>
          <p class="vote-msg" data-vote-msg role="status"></p>
          <div class="vote-list" data-vote-list></div>
        </div>
        <div class="team-members">
          <h3>Integrantes del equipo ${t.name}</h3>
          <p class="status-message" data-status role="status"></p>
          <div class="member-list" data-list><div class="empty-state">Cargando integrantes…</div></div>
        </div>
      </section>`;
    }).join("");

    VIEWS.equipos="equipos";
    TEAM_LIST.forEach(t=>{VIEWS["equipo-"+t.slug]="equipo-"+t.slug;});

    // Si falta la imagen de un personaje, se oculta en vez de mostrar un icono roto.
    // (error no burbujea: se escucha en fase de captura; al cargar bien se vuelve a mostrar)
    if(!buildTeams.fb){
      buildTeams.fb=true;
      document.addEventListener("error",e=>{const i=e.target;if(i&&i.tagName==="IMG"&&i.hasAttribute("data-fb"))i.classList.add("img-missing");},true);
      document.addEventListener("load",e=>{const i=e.target;if(i&&i.tagName==="IMG"&&i.classList.contains("img-missing"))i.classList.remove("img-missing");},true);
    }
    applyTeam();
  }

  async function handleProfileSubmit(event){
    event.preventDefault();
    if(!state.session||!state.profile){
      setMessage($("#profileMessage"),"Inicia sesión para editar tu perfil.","error");
      return;
    }
    const form=event.currentTarget;
    const button=$("#saveProfileButton");
    const file=$("#profileAvatarFile").files[0];
    const name=String(form.elements.character_name.value||"").trim();
    const bio=String(form.elements.bio.value||"").trim();
    const urls={store_url:String(form.elements.store_url.value||"").trim(),social_url:String(form.elements.social_url.value||"").trim(),website_url:String(form.elements.website_url.value||"").trim()};
    if(name.length>40||bio.length>500){
      setMessage($("#profileMessage"),"Revisa el nombre o la descripción: superan el máximo permitido.","error");return;
    }
    for(const [key,value] of Object.entries(urls)){
      if(value&&!safeProfileUrl(value)){
        const labels={store_url:"tienda",social_url:"red social",website_url:"página web"};
        setMessage($("#profileMessage"),`El enlace de ${labels[key]} debe comenzar con https:// y ser una URL válida.`,"error");return;
      }
    }
    if(file&&(file.size>MAX_IMAGE_SIZE||!/^image\/(png|jpeg|webp|gif)$/.test(file.type))){
      setMessage($("#profileMessage"),"La foto debe ser JPG, PNG, WEBP o GIF y pesar máximo 5 MB.","error");return;
    }
    button.disabled=true;button.textContent="Guardando...";
    setMessage($("#profileMessage"),"Guardando tu perfil...");
    try{
      let avatarUrl=state.profile.avatar_url||null;
      if(file){
        const extension=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
        const path=`${state.session.user.id}/profile-${crypto.randomUUID()}.${extension}`;
        const bucket=window.SUPABASE_STORAGE_BUCKET||"article-images";
        const {error:uploadError}=await state.client.storage.from(bucket).upload(path,file,{cacheControl:"3600",upsert:false,contentType:file.type});
        if(uploadError)throw uploadError;
        avatarUrl=state.client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
      }
      const {error}=await state.client.from("profiles").update({character_name:name||null,bio:bio||null,avatar_url:avatarUrl,...urls}).eq("id",state.session.user.id);
      if(error)throw error;
      await loadProfile();
      renderProfile();renderSession();
      $("#profileAvatarFile").value="";
      setMessage($("#profileMessage"),"¡Perfil actualizado correctamente!","success");
    }catch(error){
      console.error("Error guardando perfil:",error);
      setMessage($("#profileMessage"),`No se pudo guardar el perfil: ${showError(error)}`,"error");
    }finally{button.disabled=false;button.innerHTML='Guardar cambios <span>↗</span>';}
  }

  function renderSession(){
    const logged=!!state.session;

    $("#authActions").hidden=logged;
    $("#userActions").hidden=!logged;
    $("#profileButton").hidden=!logged;
    renderProfile();

    $("#currentUser").textContent=
      state.profile?.character_name ||
      state.profile?.username ||
      state.session?.user?.email ||
      "Estudiante";

    try{if(window.FNAF&&window.FNAF.onSession)window.FNAF.onSession();}catch(e){console.error("bandas:",e);}

    const adminEntry=$("#adminEntry");

    if(adminEntry){
      adminEntry.hidden=!(
        state.profile?.role==="admin" &&
        state.session?.user?.id==="56eed30d-24de-41e5-af65-093b9512b1f7" &&
        state.session?.user?.email?.toLowerCase()==="josuedarioherrerafernandes123@gmail.com"
      );
    }
  }

  async function syncSession(){
    if(!state.client)return;

    const {data,error}=await state.client.auth.getSession();

    if(error){
      console.error(error);
      return;
    }

    state.session=data.session;
    await loadProfile();
    renderSession();
  }

  // CAMBIAR ENTRE LOGIN Y REGISTRO
  function setAuthMode(mode){
    state.authMode=mode;

    const signup=mode==="signup";

    el.authTitle.textContent=signup
      ?"Únete al periódico"
      :"Bienvenido de nuevo";

    el.authDescription.textContent=signup
      ?"Crea tu cuenta de estudiante para enviar historias."
      :"Inicia sesión para participar en el periódico.";

    el.authSubmit.textContent=signup
      ?"Crear cuenta"
      :"Iniciar sesión";

    el.usernameField.hidden=!signup;

    $('input[name="username"]',el.authForm).required=signup;

    $("#switchAuth").textContent=signup
      ?"¿Ya tienes cuenta? Inicia sesión"
      :"¿No tienes cuenta? Regístrate";

    setMessage(el.authMessage,"");
    showModal(el.authModal);
  }

  // RECUPERACIÓN DE CONTRASEÑA
  async function requestPasswordRecovery(){
    if(!state.client){setMessage(el.authMessage,"Configura primero Supabase en config.js.","error");return;}
    const email=String($('input[name="email"]',el.authForm).value||"").trim().toLowerCase();
    if(!email){setMessage(el.authMessage,"Escribe tu correo electrónico para enviarte el enlace de recuperación.","error");$('input[name="email"]',el.authForm).focus();return;}
    const button=$("#forgotPassword");
    button.disabled=true;
    try{
      const redirectTo=`${window.location.origin}${window.location.pathname}`;
      const {error}=await state.client.auth.resetPasswordForEmail(email,{redirectTo});
      if(error)throw error;
      setMessage(el.authMessage,"Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.","success");
    }catch(error){
      setMessage(el.authMessage,`No se pudo enviar el enlace: ${showError(error)}`,"error");
      console.error("Error al solicitar recuperación:",error);
    }finally{button.disabled=false;}
  }

  async function saveRecoveredPassword(event){
    event.preventDefault();
    const form=new FormData(el.passwordRecoveryForm);
    const password=String(form.get("newPassword")||"");
    const confirmation=String(form.get("confirmPassword")||"");
    if(password.length<6){setMessage(el.passwordRecoveryMessage,"La contraseña debe tener al menos 6 caracteres.","error");return;}
    if(password!==confirmation){setMessage(el.passwordRecoveryMessage,"Las contraseñas no coinciden.","error");return;}
    el.saveNewPassword.disabled=true;
    try{
      const {error}=await state.client.auth.updateUser({password});
      if(error)throw error;
      setMessage(el.passwordRecoveryMessage,"Contraseña actualizada correctamente. Ya puedes iniciar sesión con tu nueva contraseña.","success");
      await state.client.auth.signOut();
      setTimeout(()=>hideModal(el.passwordRecoveryModal),1600);
    }catch(error){
      setMessage(el.passwordRecoveryMessage,`No se pudo actualizar la contraseña: ${showError(error)}`,"error");
      console.error("Error al actualizar contraseña:",error);
    }finally{el.saveNewPassword.disabled=false;}
  }

  // REGISTRO E INICIO DE SESIÓN
  async function handleAuth(event){
    event.preventDefault();

    if(!state.client){
      setMessage(el.authMessage,"Configura primero Supabase en config.js.","error");
      return;
    }

    const form=new FormData(el.authForm);
    const email=String(form.get("email")||"").trim().toLowerCase();
    const password=String(form.get("password")||"");

    el.authSubmit.disabled=true;
    el.authSubmit.textContent="Procesando…";

    try{
      let result;

      if(state.authMode==="login"){
        result=await state.client.auth.signInWithPassword({
          email,
          password
        });

      }else{
        await validateRegistrationEmail(email);

        const username=String(form.get("username")||"").trim();

        if(username.length<3 || username.length>24){
          throw new Error("El nombre de usuario debe tener entre 3 y 24 caracteres.");
        }

        if(!/^[a-zA-Z0-9_.-]+$/.test(username)){
          throw new Error("Usa solo letras, números, punto, guion o guion bajo en tu usuario.");
        }

        const {
          data:existingProfile,
          error:profileCheckError
        }=await state.client
          .from("profiles")
          .select("id")
          .eq("username",username)
          .maybeSingle();

        if(profileCheckError){
          throw profileCheckError;
        }

        if(existingProfile){
          throw new Error("Ese nombre de usuario ya está ocupado. Prueba con otro.");
        }

        result=await state.client.auth.signUp({
          email,
          password,
          options:{
            data:{
              username:username
            }
          }
        });
      }

      if(result.error){
        throw result.error;
      }

      if(state.authMode==="signup" && !result.data.session){
        setMessage(
          el.authMessage,
          "Cuenta creada. Revisa tu correo para confirmar el registro y después inicia sesión.",
          "success"
        );

      }else{
        setMessage(el.authMessage,"Acceso correcto.","success");
        hideModal(el.authModal);
        await syncSession();
      }

    }catch(error){
      setMessage(
        el.authMessage,
        authErrorMessage(error),
        "error"
      );

      console.error("Error de autenticación:",error);

    }finally{
      el.authSubmit.disabled=false;

      el.authSubmit.textContent=state.authMode==="signup"
        ?"Crear cuenta"
        :"Iniciar sesión";
    }
  }

  // IMÁGENES
  function clearImage(){
    state.selectedFile=null;
    el.imageFile.value="";
    el.previewImage.removeAttribute("src");
    el.imagePreview.hidden=true;
  }

  function handleImageSelection(){
    const file=el.imageFile.files?.[0];

    if(!file){
      clearImage();
      return;
    }

    if(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)){
      clearImage();
      setMessage(el.articleMessage,"Formato no válido. Selecciona JPG, PNG, WEBP o GIF.","error");
      return;
    }

    if(file.size>MAX_IMAGE_SIZE){
      clearImage();
      setMessage(el.articleMessage,"La imagen supera los 5 MB permitidos.","error");
      return;
    }

    state.selectedFile=file;
    el.previewImage.src=URL.createObjectURL(file);
    el.imagePreview.hidden=false;

    setMessage(el.articleMessage,`Imagen seleccionada: ${file.name}`,"success");
  }

  function clearVideo(){
    if(el.previewVideo.src) URL.revokeObjectURL(el.previewVideo.src);
    state.selectedVideoFile=null;
    el.videoFile.value="";
    el.previewVideo.pause();
    el.previewVideo.removeAttribute("src");
    el.previewVideo.load();
    el.videoPreview.hidden=true;
    el.videoFileName.textContent="";
  }

  function handleVideoSelection(){
    const file=el.videoFile.files?.[0];
    if(!file){clearVideo();return;}
    const allowed=["video/mp4","video/webm","video/quicktime","video/ogg"];
    if(!allowed.includes(file.type)){
      clearVideo();
      setMessage(el.articleMessage,"Formato de video no válido. Usa MP4, WEBM, MOV u OGG.","error");
      return;
    }
    if(file.size>MAX_VIDEO_SIZE){
      clearVideo();
      setMessage(el.articleMessage,"El video supera los 50 MB permitidos.","error");
      return;
    }
    state.selectedVideoFile=file;
    el.previewVideo.src=URL.createObjectURL(file);
    el.videoFileName.textContent=`${file.name} · ${(file.size/1024/1024).toFixed(1)} MB`;
    el.videoPreview.hidden=false;
    setMessage(el.articleMessage,`Video seleccionado: ${file.name}`,"success");
  }

  async function uploadArticleVideo(file,userId){
    const bucket=window.SUPABASE_STORAGE_BUCKET||"article-images";
    const extension=(file.name.split(".").pop()||"mp4").toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=`${userId}/videos/${crypto.randomUUID()}.${extension}`;
    const {data,error}=await state.client.storage.from(bucket).upload(path,file,{
      contentType:file.type,upsert:false,cacheControl:"3600"
    });
    if(error) throw new Error(`No se pudo subir el video: ${error.message}. Comprueba el bucket '${bucket}' y su límite de tamaño.`);
    const {data:publicData}=state.client.storage.from(bucket).getPublicUrl(data.path);
    if(!publicData?.publicUrl) throw new Error("El video se subió, pero no se pudo obtener su URL pública.");
    return publicData.publicUrl;
  }

  async function uploadArticleImage(file,userId){
    const bucket=window.SUPABASE_STORAGE_BUCKET||"article-images";

    const extension=(file.name.split(".").pop()||"jpg")
      .toLowerCase()
      .replace(/[^a-z0-9]/g,"");

    const path=`${userId}/${crypto.randomUUID()}.${extension}`;

    const {data,error}=await state.client.storage
      .from(bucket)
      .upload(path,file,{
        contentType:file.type,
        upsert:false
      });

    if(error){
      throw new Error(
        `No se pudo subir la imagen: ${error.message}. Comprueba que exista el bucket '${bucket}' y sus políticas.`
      );
    }

    const {data:publicData}=state.client.storage
      .from(bucket)
      .getPublicUrl(data.path);

    if(!publicData?.publicUrl){
      throw new Error("La imagen se subió, pero no se pudo obtener su URL pública.");
    }

    return publicData.publicUrl;
  }

  // ENVIAR PUBLICACIONES
  async function handleArticleSubmit(event){
    event.preventDefault();

    if(!state.session){
      setMessage(el.articleMessage,"Debes iniciar sesión para enviar una publicación.","error");
      setAuthMode("login");
      return;
    }

    const form=new FormData(el.articleForm);

    const title=String(form.get("title")||"").trim();
    const content=String(form.get("content")||"").trim();
    const editionDate=String(form.get("date")||"");

    if(!title||!content||!editionDate){
      setMessage(el.articleMessage,"Completa el titular, el contenido y la fecha.","error");
      return;
    }

    el.submitArticle.disabled=true;
    el.submitArticle.textContent="Enviando publicación…";

    let uploadedImageUrl=null;
    let uploadedVideoUrl=null;

    try{
      if(state.selectedFile){
        uploadedImageUrl=await uploadArticleImage(
          state.selectedFile,
          state.session.user.id
        );
      }

      if(state.selectedVideoFile){
        el.submitArticle.innerHTML="Subiendo video…";
        uploadedVideoUrl=await uploadArticleVideo(state.selectedVideoFile,state.session.user.id);
      }

      const payload={
        author_id:state.session.user.id,
        title,
        subtitle:String(form.get("subtitle")||"").trim()||null,
        content,
        image_url:uploadedImageUrl,
        video_url:uploadedVideoUrl,
        category:String(form.get("category")),
        day_of_week:String(form.get("day")),
        edition_date:editionDate,
        status:"pending"
      };

      const {error}=await state.client
        .from("articles")
        .insert(payload);

      if(error)throw error;

      el.articleForm.reset();
      clearImage();
      clearVideo();

      el.articleForm.elements.date.value=dateLocal();

      setMessage(
        el.articleMessage,
        "¡Publicación enviada! Quedó pendiente de revisión por la redacción.",
        "success"
      );

    }catch(error){
      setMessage(
        el.articleMessage,
        `No se pudo crear la publicación: ${showError(error)}`,
        "error"
      );

      console.error("Error al crear artículo:",error);

    }finally{
      el.submitArticle.disabled=false;
      el.submitArticle.innerHTML='Enviar a revisión <span>↗</span>';
    }
  }

    // ABRIR ARTÍCULOS Y COMENTARIOS
  async function openPublicProfile(userId){
    if(!userId)return;
    let profile=state.profileCache[userId];
    if(!profile){
      const {data,error}=await withTeam2(t2=>state.client.from("profiles")
        .select("id,username,character_name,avatar_url,bio,store_url,social_url,website_url,team"+t2).eq("id",userId).maybeSingle());
      if(error||!data)return;
      profile=state.profileCache[userId]=data;
    }
    const name=profile.character_name||profile.username||"Estudiante";
    const avatar=safeProfileUrl(profile.avatar_url);
    const links=[["Tienda",profile.store_url],["Red social",profile.social_url],["Sitio web",profile.website_url]]
      .filter(x=>safeProfileUrl(x[1])).map(([label,url])=>`<a href="${escapeHTML(safeProfileUrl(url))}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join("");
    $("#publicProfileContent").innerHTML=`${avatar?`<img class="public-profile-avatar" src="${escapeHTML(avatar)}" alt="">`:'<div class="public-profile-avatar">♪</div>'}
      <h2>${escapeHTML(name)}</h2><small>@${escapeHTML(profile.username||"estudiante")}</small>
      <p>${escapeHTML(profile.bio||"Este estudiante todavía no ha añadido una biografía.")}</p>
      ${(()=>{const n=[profile.team,profile.team2].filter((k,i,a)=>TEAMS[k]&&a.indexOf(k)===i).map(k=>TEAMS[k].name);return n.length?`<p>${n.length>1?"Equipos":"Equipo"}: ${escapeHTML(n.join(" + "))}</p>`:"";})()}<div class="public-profile-links">${links}</div>`;
    showModal($("#publicProfileModal"));
  }

  async function openArticle(articleId){
    const {data:article,error}=await state.client.from("articles").select("*").eq("id",articleId).single();
    if(error){setMessage(el.feedStatus,`No se pudo abrir el artículo: ${showError(error)}`,"error");return;}
    const [{data:comments,error:commentError},{data:replies},{data:reactions}] = await Promise.all([
      state.client.from("comments").select("id,author_id,content,created_at").eq("article_id",articleId).order("created_at",{ascending:true}),
      state.client.from("comment_replies").select("id,comment_id,author_id,content,created_at").eq("article_id",articleId).order("created_at",{ascending:true}),
      state.client.from("comment_reactions").select("comment_id,user_id,reaction").eq("article_id",articleId)
    ]);
    const commentList=commentError?[]:(comments||[]);
    const ids=[...new Set([...commentList.map(c=>c.author_id),...(replies||[]).map(r=>r.author_id)].filter(Boolean))];
    await fetchProfiles(ids);
    const image=article.image_url?`<img class="detail-image" src="${escapeHTML(article.image_url)}" alt="${escapeHTML(article.title)}">`:"";
    const video=article.video_url?`<div class="detail-video-wrap"><p class="eyebrow">VIDEO DE LA PUBLICACIÓN</p><video class="detail-video" src="${escapeHTML(article.video_url)}" controls playsinline preload="metadata">Tu navegador no puede reproducir este video.</video></div>`:"";
    const profileButton=(uid)=>{
      const p=state.profileCache[uid]||{},name=p.character_name||p.username||"Estudiante";
      return `<button class="comment-user" type="button" data-open-profile="${escapeHTML(uid||"")}">
        ${p.avatar_url?`<img src="${escapeHTML(p.avatar_url)}" alt="">`:'<span class="comment-avatar-placeholder">♪</span>'}
        <b>${escapeHTML(name)}</b></button>`;
    };
    const renderReply=r=>`<div class="comment-reply">${profileButton(r.author_id)}<small>${escapeHTML(new Date(r.created_at).toLocaleString("es-PE",{timeZone:"America/Lima",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}))}</small><p>${escapeHTML(r.content)}</p></div>`;
    const renderComment=c=>{
      const own=state.session?.user?.id===c.author_id,canDelete=own||state.profile?.role==="admin";
      const rs=(replies||[]).filter(r=>r.comment_id===c.id);
      const rx=(reactions||[]).filter(r=>r.comment_id===c.id);
      const likes=rx.filter(r=>r.reaction==="like").length,dislikes=rx.filter(r=>r.reaction==="dislike").length;
      const mine=rx.find(r=>r.user_id===state.session?.user?.id)?.reaction;
      return `<div class="comment-item" data-comment-id="${escapeHTML(c.id)}">
        <div class="comment-comment-head">${profileButton(c.author_id)}<small>${escapeHTML(new Date(c.created_at).toLocaleString("es-PE",{timeZone:"America/Lima",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}))}</small></div>
        <p>${escapeHTML(c.content)}</p>
        <div class="comment-actions">
          ${state.session?`<button type="button" data-react="like" data-comment="${escapeHTML(c.id)}" aria-pressed="${mine==="like"}">♥ Me gusta (${likes})</button><button type="button" data-react="dislike" data-comment="${escapeHTML(c.id)}" aria-pressed="${mine==="dislike"}">👎 No me gusta (${dislikes})</button><button type="button" data-reply="${escapeHTML(c.id)}">↳ Responder</button>`:`<small>♥ ${likes} · 👎 ${dislikes}</small>`}
          ${canDelete?`<button class="comment-delete" type="button" data-delete-comment="${escapeHTML(c.id)}">Eliminar</button>`:""}
        </div>
        ${rs.map(renderReply).join("")}
        <form class="reply-form" data-reply-form="${escapeHTML(c.id)}" hidden>
          <textarea name="content" rows="2" maxlength="1000" required placeholder="Escribe tu respuesta…"></textarea>
          <button class="button button-quiet" type="submit">Enviar respuesta</button>
        </form>
      </div>`;
    };
    const author=state.profileCache[article.author_id]||{};
    $("#articleDetail").innerHTML=`
      <div data-article-id="${escapeHTML(articleId)}" hidden></div>
      <div class="card-meta">${escapeHTML(CATEGORY_LABELS[article.category]||article.category)} · ${escapeHTML(dayLabel(article.day_of_week))} · ${escapeHTML(article.edition_date||"")}</div>
      <h2 class="detail-title">${escapeHTML(article.title)}</h2>
      ${article.subtitle?`<p class="detail-subtitle">${escapeHTML(article.subtitle)}</p>`:""}
      <p class="article-byline">Publicado por <button type="button" data-open-profile="${escapeHTML(article.author_id||"")}">${escapeHTML(author.character_name||author.username||"Estudiante")}</button></p>
      ${image}${video}<div class="detail-content">${escapeHTML(article.content)}</div>
      <div class="comments-area"><h3>Conversación del campus</h3>
        ${commentList.map(renderComment).join("")||'<p class="form-hint">Todavía no hay comentarios. ¡Sé el primero!</p>'}
        ${state.session?`<form id="commentForm"><label>Escribe un comentario<textarea name="content" rows="3" maxlength="2000" required placeholder="Comparte tu opinión con respeto…"></textarea></label><button class="button button-primary" type="submit">Publicar comentario</button><p class="form-message" id="commentMessage"></p></form>`:'<p class="form-hint">Inicia sesión para comentar esta publicación.</p>'}
      </div>`;
    const detail=$("#articleDetail");
    detail.addEventListener("click",async event=>{
      const replyBtn=event.target.closest("[data-reply]");
      if(replyBtn){const form=detail.querySelector(`[data-reply-form="${replyBtn.dataset.reply}"]`);form.hidden=!form.hidden;return;}
      const reaction=event.target.closest("[data-react]");
      if(reaction){
        const cid=reaction.dataset.comment,kind=reaction.dataset.react,uid=state.session?.user?.id;
        if(!uid)return;
        const current=(reactions||[]).find(r=>r.comment_id===cid&&r.user_id===uid);
        let result;
        if(current?.reaction===kind)result=await state.client.from("comment_reactions").delete().eq("comment_id",cid).eq("user_id",uid);
        else result=await state.client.from("comment_reactions").upsert({article_id:articleId,comment_id:cid,user_id:uid,reaction:kind},{onConflict:"comment_id,user_id"});
        if(result.error){setMessage($("#commentMessage")||el.feedStatus,showError(result.error),"error");return;}
        await openArticle(articleId);return;
      }
      const del=event.target.closest("[data-delete-comment]");
      if(del){
        if(!await askConfirm("Esta acción eliminará el comentario y sus respuestas. ¿Deseas continuar?","Eliminar comentario"))return;
        const {error}=await state.client.from("comments").delete().eq("id",del.dataset.deleteComment);
        if(error){setMessage(el.feedStatus,showError(error),"error");return;} await openArticle(articleId);
      }
    });
    detail.querySelectorAll("[data-reply-form]").forEach(form=>form.addEventListener("submit",async event=>{
      event.preventDefault();const content=new FormData(form).get("content").trim();if(!content)return;
      const {error}=await state.client.from("comment_replies").insert({article_id:articleId,comment_id:form.dataset.replyForm,author_id:state.session.user.id,content});
      if(error){setMessage($("#commentMessage")||el.feedStatus,`No se pudo responder: ${showError(error)}`,"error");return;}await openArticle(articleId);
    }));
    const commentForm=$("#commentForm");
    if(commentForm)commentForm.addEventListener("submit",async event=>{
      event.preventDefault();const content=new FormData(commentForm).get("content").trim();if(!content)return;
      const {error}=await state.client.from("comments").insert({article_id:articleId,author_id:state.session.user.id,content});
      if(error){setMessage($("#commentMessage"),`No se pudo publicar: ${showError(error)}`,"error");return;}await openArticle(articleId);
    });
    showModal(el.articleModal);
  }

  // EVENTOS DE LA INTERFAZ
  function bindUI(){
    $("#loginButton").addEventListener("click",()=>setAuthMode("login"));

    $("#signupButton").addEventListener("click",()=>setAuthMode("signup"));

    $("#logoutButton").addEventListener("click",async()=>{
      if(!await askConfirm("¿Quieres cerrar tu sesión?","Cerrar sesión"))return;
      const {error}=await state.client.auth.signOut();

      if(error){
        setMessage(el.feedStatus,showError(error),"error");
      }else{
        state.session=null;
        state.profile=null;
        renderSession();
        await loadArticles();
        // Reinicia la vista y limpia cualquier estado visual tras cerrar sesión.
        window.location.replace(`${window.location.pathname}#inicio`);
      }
    });

    el.authForm.addEventListener("submit",handleAuth);
    $("#forgotPassword").addEventListener("click",requestPasswordRecovery);
    el.passwordRecoveryForm.addEventListener("submit",saveRecoveredPassword);
    $("#profileForm").addEventListener("submit",handleProfileSubmit);
    $("#profileAvatarFile").addEventListener("change",event=>{
      const file=event.target.files[0];if(!file)return;
      if(file.size>MAX_IMAGE_SIZE||!/^image\/(png|jpeg|webp|gif)$/.test(file.type)){
        event.target.value="";
        setMessage($("#profileMessage"),"La foto debe ser JPG, PNG, WEBP o GIF y pesar máximo 5 MB.","error");return;
      }
      const reader=new FileReader();
      reader.onload=()=>{$("#profileAvatarPreview").src=reader.result;$("#profileAvatarPreview").hidden=false;};
      reader.readAsDataURL(file);
    });

    $("#switchAuth").addEventListener("click",()=>{
      setAuthMode(state.authMode==="login"?"signup":"login");
    });

    el.articleForm.addEventListener("submit",handleArticleSubmit);

    el.imageFile.addEventListener("change",handleImageSelection);
    el.videoFile.addEventListener("change",handleVideoSelection);
    $("#removeVideo").addEventListener("click",()=>clearVideo());

    $("#removeImage").addEventListener("click",()=>clearImage());

    const setCategory=c=>{
      state.category=c;state.feedPage=0;
      $("#categoryFilter").value=c;

      document.querySelectorAll(".crew-member").forEach(x=>
        x.classList.toggle("active",x.dataset.cat===c)
      );

      loadArticles();
    };

    $("#categoryFilter").addEventListener("change",event=>
      setCategory(event.target.value)
    );
    $("#feedDateFilter").addEventListener("change",event=>{
      state.feedDate=event.target.value;state.feedPage=0;loadArticles();
    });
    $("#feedPagination").addEventListener("click",event=>{
      const button=event.target.closest("[data-feed-page]");if(!button||button.disabled)return;
      state.feedPage=Math.max(0,state.feedPage+Number(button.dataset.feedPage));loadArticles();
      $("#hemeroteca").scrollIntoView({behavior:"smooth"});
    });

    document.querySelectorAll(".crew-member").forEach(b=>
      b.addEventListener("click",()=>{
        setCategory(state.category===b.dataset.cat?"":b.dataset.cat);
        $("#hemeroteca").scrollIntoView({behavior:"smooth"});
      })
    );

    const menuToggle=$("#menuToggle"),mainNav=$("#mainNav");
    const closeNavigation=()=>{
      mainNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded","false");
      menuToggle.setAttribute("aria-label","Abrir menú de navegación");
    };
    menuToggle.addEventListener("click",()=>{
      const opening=!mainNav.classList.contains("open");
      mainNav.classList.toggle("open",opening);
      menuToggle.setAttribute("aria-expanded",String(opening));
      menuToggle.setAttribute("aria-label",opening?"Cerrar menú de navegación":"Abrir menú de navegación");
    });
    mainNav.addEventListener("click",event=>{
      if(event.target.closest("a")){closeNavigation();}
    });
    document.addEventListener("click",event=>{
      if(!mainNav.contains(event.target)&&!menuToggle.contains(event.target))closeNavigation();
    });
    document.addEventListener("keydown",event=>{if(event.key==="Escape")closeNavigation();});

    document.querySelectorAll("[data-close]").forEach(button=>
      button.addEventListener("click",()=>{
        const modal=button.closest(".modal");
        if(modal?.id==="bandFormModal")return; // bands.js valida cambios antes de cerrar
        hideModal(modal);
      })
    );

    [el.authModal,el.articleModal,el.passwordRecoveryModal].forEach(modal=>
      modal.addEventListener("click",event=>{
        if(event.target===modal)hideModal(modal);
      })
    );

    el.feed.addEventListener("click",event=>{
      const profile=event.target.closest("[data-open-profile]");
      if(profile){openPublicProfile(profile.dataset.openProfile);return;}
      const button=event.target.closest("[data-open-article]");
      if(button)openArticle(button.dataset.openArticle);
    });

    document.addEventListener("click",event=>{
      const p=event.target.closest("[data-open-profile]");
      if(p&&!el.feed.contains(p))openPublicProfile(p.dataset.openProfile);
    });
    $("#year").textContent=new Date().getFullYear();

    $("#todayLabel").textContent=new Date().toLocaleDateString(
      "es-PE",
      {day:"2-digit",month:"long",year:"numeric"}
    );

    el.articleForm.elements.date.value=dateLocal();
  }

  // APARTADOS Y DECORACIÓN
  const VIEWS={
    inicio:"inicio",
    portada:"inicio",
    ediciones:"ediciones",
    hemeroteca:"ediciones",
    colabora:"colabora",
    enviar:"colabora",
    acerca:"acerca",
    perfil:"perfil",
    bandas:"bandas",
    colegio:"inicio",
    consejo:"consejo",
    computacion:"computacion",
    arte:"arte",
    ciencias:"ciencias",
    deportes:"deportes",
    literatura:"literatura",
    teatro:"teatro",
    navidad2026:"navidad2026"
  };

  const VIEW_CATEGORY={ediciones:""};
  const VIEW_TITLE={ediciones:"Todas las historias"};

  // [apartado, categoría en la base de datos, título]
  [
    ["noticias","noticia","Noticias"],
    ["rumores","rumor","Rumores"],
    ["entrevistas","entrevista","Entrevistas"],
    ["eventos","evento","Eventos"],
    ["avisos","aviso","Avisos"],
    ["cartas","carta","Cartas"],
    ["batallas","batalla","Batallas de canto"],
    ["ships","ship","Ships y relaciones"]
  ].forEach(([view,category,title])=>{
    VIEWS[view]=view;
    VIEW_CATEGORY[view]=category;
    VIEW_TITLE[view]=title;
  });

  const CHAR_FILES=["Freedy.png","bonnie.png","ann_chica.png","foxy.png","golden.png","shadow.png"];

  const DECO_FILES={
    inicio:["Freedy.png","bonnie.png","ann_chica.png","foxy.png"],
    colabora:["golden.png","Freedy.png","shadow.png","bonnie.png"],
    acerca:["shadow.png","foxy.png","golden.png","ann_chica.png"]
  };
  Object.keys(VIEW_CATEGORY).forEach((view,i)=>{
    DECO_FILES[view]=[0,1,2,3].map(k=>CHAR_FILES[(i+k)%CHAR_FILES.length]);
  });

  function decoRow(name,files,cls){
    const row=document.createElement("div");

    row.className="deco-row "+cls;
    row.dataset.view=name;
    row.setAttribute("aria-hidden","true");

    files.forEach(file=>{
      const img=document.createElement("img");

      img.alt="";
      img.src="personajes/"+file;

      img.onerror=()=>{
        img.remove();
        if(!row.querySelector("img"))row.remove();
      };

      row.appendChild(img);
    });

    return row;
  }

  function buildDecos(){
    const first=name=>
      name==="inicio"?$("#portada"):
      name==="colabora"?$("#enviar"):
      name==="acerca"?$("#acerca"):
      $("#hemeroteca");

    const last=name=>name==="inicio"?$(".intro-grid"):first(name);

    Object.keys(DECO_FILES).forEach(name=>{
      const f=DECO_FILES[name];
      const a=decoRow(name,f.slice(0,2),"a");
      const b=decoRow(name,f.slice(2,4),"b");

      if(name==="inicio")first(name).after(a);
      else first(name).before(a);

      last(name).after(b);
    });
  }


  // Especial Navidad 2026: bloqueo y vista previa exclusiva para administradores.
  const CHRISTMAS_UNLOCK_AT = new Date("2026-12-20T13:30:00-05:00").getTime();
  let christmasTimer = null;
  function isChristmasAdmin(){
    return !!(state.session && state.profile && state.profile.role === "admin");
  }
  function updateChristmasGate(){
    const lock=$("#christmasLock");
    if(!lock)return;
    const onPage=location.hash==="#navidad2026";
    const admin=isChristmasAdmin();
    const remaining=CHRISTMAS_UNLOCK_AT-Date.now();
    const locked=onPage&&!admin&&remaining>0;
    const wasLocked=document.body.classList.contains("christmas-is-locked");
    lock.hidden=!locked;
    document.body.classList.toggle("christmas-is-locked",locked);
    if(locked)document.body.dataset.christmasWasLocked="1";
    if(!locked&&wasLocked&&document.body.dataset.christmasWasLocked==="1"){
      document.body.classList.add("christmas-unlocked");
      window.setTimeout(()=>document.body.classList.remove("christmas-unlocked"),1100);
      delete document.body.dataset.christmasWasLocked;
    }
    const preview=$("#christmas2026Content");
    if(preview)preview.classList.toggle("christmas-admin-preview",onPage&&admin&&remaining>0);
    if(onPage&&admin&&remaining>0){
      const note=$("#christmasAdminPreviewNote");
      if(!note){
        const p=document.createElement("p");
        p.id="christmasAdminPreviewNote";
        p.className="christmas-admin-note";
        p.textContent="VISTA PREVIA DE ADMINISTRACIÓN · El público verá la cuenta regresiva hasta el desbloqueo.";
        preview?.prepend(p);
      }
    }else $("#christmasAdminPreviewNote")?.remove();
    if(locked){
      const d=Math.floor(remaining/86400000),h=Math.floor(remaining%86400000/3600000),m=Math.floor(remaining%3600000/60000),s=Math.floor(remaining%60000/1000);
      [["#christmasDays",d],["#christmasHours",h],["#christmasMinutes",m],["#christmasSeconds",s]].forEach(([sel,v])=>{
        const n=$(sel);if(n)n.textContent=String(v).padStart(2,"0");
      });
    }
  }
  function startChristmasCountdown(){
    if(christmasTimer)clearInterval(christmasTimer);
    updateChristmasGate();
    christmasTimer=setInterval(()=>{
      updateChristmasGate();
      if(Date.now()>=CHRISTMAS_UNLOCK_AT){clearInterval(christmasTimer);christmasTimer=null;}
    },1000);
  }

  function showView(){
    let name=VIEWS[location.hash.slice(1)]||"inicio";
    if(name==="perfil"&&!state.session){
      name="inicio";
      history.replaceState(null,"", "#inicio");
    }

    document.body.dataset.apartado=name;
    updateChristmasGate();

    document.querySelectorAll("[data-view]").forEach(n=>
      n.classList.toggle(
        "is-off",
        !n.dataset.view.split(" ").includes(name)
      )
    );

    document.querySelectorAll("#mainNav a").forEach(a=>
      a.classList.toggle("on",VIEWS[a.hash.slice(1)]===name)
    );

    document.querySelectorAll(".nav-group").forEach(g=>{
      g.classList.toggle("has-on",!!g.querySelector("a.on"));
      g.classList.remove("open");
      $(".nav-parent",g).setAttribute("aria-expanded","false");
    });

    $("#mainNav").classList.remove("open");

    if(name in VIEW_CATEGORY){
      state.category=VIEW_CATEGORY[name];state.feedPage=0;
      $("#categoryFilter").value=state.category;

      el.heading.textContent=state.day
        ? `Edición: ${dayLabel(state.day)}`
        : VIEW_TITLE[name];

      if(state.client)loadArticles();
    }

    if(name==="bandas"){
      try{if(window.FNAF&&window.FNAF.onBandsView)window.FNAF.onBandsView();}catch(e){console.error("bandas:",e);}
    }

    if(location.hash==="#bandas"){
      document.querySelector("#bandas")?.scrollIntoView({behavior:"smooth",block:"start"});
    }else{
      window.scrollTo(0,0);
    }
  }

  // INICIAR APLICACIÓN
  async function start(){
    startChristmasCountdown();
    // La navegación se registra PRIMERO y no depende de nada más:
    // aunque otra parte falle, el menú siempre funciona.
    window.addEventListener("hashchange",showView);

    document.addEventListener("click",event=>{
      const link=event.target.closest('a[href^="#"]');
      if(!link)return;
      const target=link.getAttribute("href");
      if(target.length<2)return;
      event.preventDefault();
      if(location.hash===target){
        showView();
      }else{
        location.hash=target;
      }
    });

    document.addEventListener("click",event=>{
      const v=event.target.closest("[data-vote-for]");
      if(v){castVote(v.dataset.voteTeam,v.dataset.voteFor);return;}
      const pk=event.target.closest("[data-vote-pick]");
      if(pk){
        const sel=pk.closest(".vote-pick").querySelector("select");
        if(!sel.value){voteMessage(pk.dataset.voteTeam,"Elige a un integrante de la lista para votar.");return;}
        castVote(pk.dataset.voteTeam,sel.value,"pick");return;
      }
      const cl=event.target.closest("[data-vote-clear]");
      if(cl){castVote(cl.dataset.voteTeam,null,"clear");return;}
      const stage=event.target.closest(".stage-char");
      if(stage){
        const info=TEAMS[stage.dataset.team];
        if(info)location.hash="#equipo-"+info.slug; // visitar un equipo nunca modifica la pertenencia
        return;
      }
      const join=event.target.closest(".team-join");
      if(join){chooseTeam(join.dataset.team,false);return;}

      // Menús desplegables (esquema)
      const parent=event.target.closest(".nav-parent");
      document.querySelectorAll(".nav-group").forEach(g=>{
        const mine=parent&&g.contains(parent);
        const open=mine?!g.classList.contains("open"):false;
        g.classList.toggle("open",open);
        $(".nav-parent",g).setAttribute("aria-expanded",String(open));
      });
      const sub=event.target.closest(".nav-sub a");
      if(sub){
        const g=sub.closest(".nav-group");
        g.classList.add("shut");
        g.addEventListener("mouseleave",()=>g.classList.remove("shut"),{once:true});
        if(document.activeElement)document.activeElement.blur();
      }
    });

    document.addEventListener("keydown",event=>{
      if(event.key!=="Escape")return;
      document.querySelectorAll(".nav-group.open").forEach(g=>g.classList.remove("open"));
    });

    try{renderDays();}catch(e){console.error("renderDays:",e);}
    try{bindUI();}catch(e){console.error("bindUI:",e);}
    $("#printStudentCard")?.addEventListener("click",()=>printStudentCredential());
    $("#shareStudentCard")?.addEventListener("click",()=>shareStudentCredential());
    try{buildDecos();}catch(e){console.error("buildDecos:",e);}
    try{buildTeams();}catch(e){console.error("buildTeams:",e);}
    try{showView();}catch(e){console.error("showView:",e);}

    if(!isConfigured()){
      if(carnetIdFromUrl())carnetSoloMessage("Sitio sin configurar","Falta configurar Supabase en config.js.");
      setMessage(
        el.feedStatus,
        "Falta configurar la URL y la clave pública de Supabase en config.js.",
        "error"
      );

      el.feed.innerHTML=
        '<div class="empty-state">Abre config.js y coloca las credenciales públicas de tu proyecto Supabase.</div>';

      return;
    }

    if(!window.supabase?.createClient){
      if(carnetIdFromUrl())carnetSoloMessage("Sin conexión","No se pudo cargar la biblioteca de datos. Comprueba tu internet.");
      setMessage(
        el.feedStatus,
        "No se pudo cargar la biblioteca de Supabase. Comprueba tu conexión a internet.",
        "error"
      );
      return;
    }

    state.client=window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_ANON_KEY
    );

    // Un QR abre SOLO el carnet: no se carga el resto del sitio ni el tiempo real.
    const soloId=carnetIdFromUrl();
    if(soloId){
      try{
        const {data}=await state.client.auth.getSession();
        state.session=data?.session||null;
      }catch(_){}
      await openCarnetSolo(soloId);
      return;
    }

    // Tiempo real optimizado: se agrupan eventos (debounce) y no se consulta
    // nada mientras la pestaña esté oculta.
    const reloadFeed=whenVisible(debounce(()=>loadArticles(),2000));
    const reloadOpenArticle=whenVisible(debounce(()=>{
      if(!el.articleModal.classList.contains("open"))return;
      // No refrescar si el usuario está escribiendo un comentario o respuesta.
      if([...el.articleModal.querySelectorAll("textarea,input")].some(i=>i.value&&i.value.trim()))return;
      const id=$("#articleDetail [data-article-id]")?.dataset.articleId;
      if(id)openArticle(id);
    },2000));

    state.client.channel("fnafhs-publications-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"articles"},reloadFeed)
      .on("postgres_changes",{event:"*",schema:"public",table:"comments"},reloadOpenArticle)
      .on("postgres_changes",{event:"*",schema:"public",table:"comment_replies"},reloadOpenArticle)
      .subscribe();
    // comment_reactions ya no escucha en tiempo real: se refresca al reaccionar o al reabrir el artículo.

    await syncSession();
    state.lastUid=state.session?.user?.id||null;
    await loadArticles();
    await loadMembers();

    // Solo recargar cuando REALMENTE cambia el usuario (login/logout).
    // Se ignoran TOKEN_REFRESHED / INITIAL_SESSION y los SIGNED_IN repetidos al volver a la pestaña.
    state.client.auth.onAuthStateChange((event,session)=>{
      state.session=session;
      if(event==="PASSWORD_RECOVERY"){
        setMessage(el.passwordRecoveryMessage,"Enlace verificado. Ahora crea tu nueva contraseña.","success");
        showModal(el.passwordRecoveryModal);
        return;
      }
      if(event==="INITIAL_SESSION"||event==="TOKEN_REFRESHED"||event==="USER_UPDATED")return;
      const uid=session?.user?.id||null;
      if(uid===state.lastUid)return;
      state.lastUid=uid;
      setTimeout(async()=>{
        await loadProfile();
        renderSession();
        await loadMembers(true);
      },0);
    });
  }

  // Puente para módulos extra (bands.js)
  window.FNAF={
    state,$,escapeHTML,safeProfileUrl,showError,setAuthMode,showModal,hideModal,setMessage,askConfirm,MAX_IMAGE_SIZE
  };

  document.addEventListener("DOMContentLoaded",start);

})();