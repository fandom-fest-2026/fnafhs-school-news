/* Especial Navidad FNAFHS 2026.
   Este archivo NO contiene fotos, videos, música ni textos del especial:
   el servidor (Supabase) los entrega solo a administradores o cuando llega la hora. */
(()=>{
"use strict";
let DATA = { photos: [], videos: [] };
let MUSIC_URL = "";
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const CAT_NAME={"Recursos FNAFHS":"Recursos","Colaboración Nightcore":"Nightcore"};
const CAT_ICON={"Personajes":"🎭","Picnic HS":"🧺","Cine HS":"🎬","Flashback Fever":"⚡","Colaboración Nightcore":"🎵","Recursos FNAFHS":"🎁"};
const BULBS=["#ff4d6d","#ffd23a","#4dd2ff","#7dff9b","#ff9be0"];
const thumbImg=(u,w)=>u.replace("/image/upload/",`/image/upload/w_${w},c_limit,q_auto,f_auto/`);
const thumbVid=u=>u.replace("/video/upload/","/video/upload/so_0.6,w_360,h_360,c_fill,q_auto,f_jpg/").replace(/\.[a-z0-9]+$/i,".jpg");
function branchClip(t,rand){
 const S=9,L=[];
 for(let k=0;k<=S;k++){const f=k/S;L.push([t*(1-f)+(k%2&&k<S?3+rand()*2.5:0),f*100]);}
 const R=[];
 for(let k=0;k<=S;k++){const f=k/S;R.push([100-(t*(1-f)+(k%2&&k<S?3+rand()*2.5:0)),f*100]);}
 const B=14,bt=[];
 for(let j=0;j<B;j++){bt.push([(j+.5)/B*100,92+rand()*3.5]);bt.push([(j+1)/B*100,100]);}
 const pts=[...L,...bt.slice(0,-1),...R.reverse()];
 return "polygon("+pts.map(q=>`${q[0].toFixed(1)}% ${q[1].toFixed(1)}%`).join(",")+")";
}
function applyPhotoFilter(grid,filter){
 const all=filter==="Todas";
 grid.querySelectorAll(".xtree-photo").forEach(a=>{
  const hit=filter==="Videos"?a.dataset.kind==="video":filter==="Fotos"?a.dataset.kind==="photo":a.dataset.cat===filter;
  a.classList.toggle("is-dim",!all&&!hit);a.classList.toggle("is-hit",!all&&hit);
 });
 grid.querySelectorAll(".xtier").forEach(t=>t.classList.toggle("is-hit",t.dataset.cat===filter));
}
function renderPhotos(filter="Todas"){
 const grid=$("#christmasPhotoGrid"); if(!grid)return;
 if(grid.dataset.built){applyPhotoFilter(grid,filter);return;}
 const rand=rng(2026),cats={};
 const slot=c=>cats[c]||(cats[c]={photos:[],videos:[]});
 DATA.photos.forEach(x=>slot(x.category).photos.push(x));
 DATA.videos.forEach(x=>slot(x.category).videos.push(x));
 const tot=c=>cats[c].photos.length+cats[c].videos.length;
 const order=Object.keys(cats).sort((a,b)=>tot(a)-tot(b));
 const item=(it,kind)=>{
  const r=((rand()-.5)*9).toFixed(1),v=kind==="video";
  const src=v?thumbVid(it.url):thumbImg(it.url,480);
  const inner=`<img src="${src}" alt="${v?"":esc(it.category)+" · "+esc(it.name)}" loading="lazy" decoding="async">${v?'<span class="xtree-play" aria-hidden="true">▶</span>':""}`;
  return `<a class="xtree-photo${v?" xtree-video":""}" href="${it.url}" style="--r:${r}deg" data-christmas-photo="${esc(v?it.url:thumbImg(it.url,1800))}" data-kind="${kind}" data-photo-name="${esc(it.name)}" data-cat="${esc(it.category)}" title="${esc(CAT_NAME[it.category]||it.category)}" aria-label="${v?"Reproducir video":"Ampliar fotografía"}: ${esc(it.category)} · ${esc(it.name)}">${inner}</a>`;
 };
 const n=order.length;
 const tiers=order.map((cat,i)=>{
  const c=cats[cat],t=n>1?i/(n-1):1,w=(44+56*t).toFixed(1),wm=(64+36*t).toFixed(1),name=CAT_NAME[cat]||cat;
  const bulbs=Array.from({length:9},(_,b)=>{const q=(b+.5)/9;
   return `<i style="left:${(q*92+4).toFixed(1)}%;--c:${BULBS[(b+i)%BULBS.length]};--y:${(Math.sin(Math.PI*q)*1.6).toFixed(2)}cqw;animation-delay:${(-rand()*2).toFixed(2)}s"></i>`;}).join("");
  return `<section class="xtier" data-cat="${esc(cat)}" style="--w:${w}%;--wm:${wm}%;--clip:${branchClip(i===0?30:12,rand)};--d:${(-i*1.3).toFixed(1)}s" aria-label="Rama ${esc(name)}">
   <div class="xtier-tag">${CAT_ICON[cat]||"✨"} ${esc(name)} <small>${c.photos.length} 📷${c.videos.length?` · ${c.videos.length} ▶`:""}</small></div>
   ${c.photos.length?`<div class="xtier-sub">Fotos</div><div class="xtier-row">${c.photos.map(x=>item(x,"photo")).join("")}</div>`:""}
   ${c.videos.length?`<div class="xtier-sub xtier-sub-v">Videos</div><div class="xtier-row">${c.videos.map(x=>item(x,"video")).join("")}</div>`:""}
   <div class="xtier-bulbs" aria-hidden="true">${bulbs}</div></section>`;
 }).join("");
 const star=(()=>{let pts="";for(let i=0;i<10;i++){const r=i%2?19:48,an=-Math.PI/2+i*Math.PI/5;pts+=`${(50+r*Math.cos(an)).toFixed(1)},${(52+r*Math.sin(an)).toFixed(1)} `;}
  return `<svg class="xtree-star" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><polygon points="${pts}" fill="#ffd23a" stroke="#c98a00" stroke-width="3" stroke-linejoin="round"/></svg>`;})();
 grid.innerHTML=`${star}${tiers}<div class="xtree-scene" aria-hidden="true"><div class="xtree-pines"></div><div class="xtree-trunk"></div><div class="xtree-hill"></div><div class="xtree-mound"></div><div class="xtree-gifts"><span style="--x:-33cqw">⛄</span><span style="--x:-22cqw">🎁</span><span style="--x:-13cqw;font-size:5cqw">🎁</span><span style="--x:13cqw;font-size:5cqw">🎁</span><span style="--x:22cqw">🎁</span></div></div>`;
 grid.dataset.built="1";
 grid.querySelectorAll("img").forEach(img=>img.addEventListener("error",()=>{const a=img.closest("a");if(a&&a.dataset.kind==="video"){img.removeAttribute("src");img.alt="";}else{a?.classList.add("media-error");}},{once:true}));
 if("IntersectionObserver" in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle("xt-off",!e.isIntersecting)),{rootMargin:"160px"});
  grid.querySelectorAll(".xtier,.xtree-star").forEach(el=>io.observe(el));
  document.querySelectorAll(".xthanks-card").forEach(el=>io.observe(el));
 }
 applyPhotoFilter(grid,filter);
}

function initMusic() {

    // Crear reproductor de audio invisible
    const audio = document.createElement("audio");
    audio.id = "christmasBackgroundMusic";
    audio.src = MUSIC_URL;
    audio.loop = true;
    audio.volume = 0.35;
    audio.preload = "auto";

    document.body.appendChild(audio);

    // Ocultar el antiguo apartado de música
    const musicSection = $("#christmasMusicTitle")?.closest("section");
    if (musicSection) musicSection.hidden = true;

    const oldButton = $("#christmasPlayMusic");
    if (oldButton) oldButton.hidden = true;

    const oldHost = $("#christmasYoutube");
    if (oldHost) {
        oldHost.innerHTML = "";
        oldHost.hidden = true;
    }

    const oldHint = $("#christmasMusicHint");
    if (oldHint) oldHint.hidden = true;

    // Crear botón flotante
    const button = document.createElement("button");
    button.id = "christmasMusicToggle";
    button.type = "button";
    button.className = "christmas-music-floating";
    button.textContent = "♫ Activar música";
    button.setAttribute("aria-label", "Activar música navideña");

    // Estilos propios (no dependen de que el CSS esté actualizado)
    if (!document.getElementById("christmasMusicStyle")) {
        const st = document.createElement("style");
        st.id = "christmasMusicStyle";
        st.textContent =
            ".christmas-music-floating{position:fixed;right:18px;bottom:18px;z-index:60;" +
            "display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:12px 18px;" +
            "border:1px solid #e8c77d88;border-radius:999px;background:linear-gradient(135deg,#39205e,#21143f);" +
            "color:#ffe8ac;font:700 13px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px #05031366}" +
            ".christmas-music-floating.is-playing{background:linear-gradient(135deg,#9c3d9c,#5b2a8c)}";
        document.head.appendChild(st);
    }

    button.style.display = "none"; // oculto por defecto
    document.body.appendChild(button);

    let playing = false;

    async function playMusic() {
        try {
            await audio.play();
            playing = true;
            button.textContent = "♫ Música activada";
            button.classList.add("is-playing");
            button.setAttribute("aria-label", "Pausar música navideña");
        } catch (error) {
            playing = false;
            button.textContent = "♫ Activar música";
            button.classList.remove("is-playing");
        }
    }

    function pauseMusic() {
        audio.pause();
        playing = false;
        button.textContent = "♫ Activar música";
        button.classList.remove("is-playing");
        button.setAttribute("aria-label", "Activar música navideña");
    }

    // El botón y la música existen SOLO en la sección Especial Navidad
    const enNavidad = () =>
        (document.body.dataset.apartado === "navidad2026" || location.hash === "#navidad2026") &&
        !document.body.classList.contains("christmas-is-locked");

    function syncMusicVisibility() {
        const visible = enNavidad();
        button.style.display = visible ? "inline-flex" : "none";
        if (!visible && playing) pauseMusic();
    }

    // Botón para pausar y reanudar
    button.addEventListener("click", async () => {
        if (playing) {
            pauseMusic();
        } else {
            await playMusic();
        }
    });

    // Reintentar al primer gesto del visitante (solo dentro de Navidad)
    const unlockMusic = (e) => {
        if (!enNavidad() || button.contains(e.target)) return;
        if (!playing) playMusic();

        document.removeEventListener("pointerdown", unlockMusic);
        document.removeEventListener("keydown", unlockMusic);
    };

    document.addEventListener("pointerdown", unlockMusic);
    document.addEventListener("keydown", unlockMusic);

    // Mostrar / ocultar al cambiar de apartado
    new MutationObserver(syncMusicVisibility).observe(document.body, {
        attributes: true,
        attributeFilter: ["data-apartado", "class"]
    });
    window.addEventListener("hashchange", syncMusicVisibility);

    syncMusicVisibility();
    if (enNavidad()) playMusic();

    // Avisar si Cloudinary no puede cargar el archivo
    audio.addEventListener("error", () => {
        button.textContent = "♫ Música no disponible";
        button.classList.remove("is-playing");
    });
}


function initQuickLinks(){
 // Estos controles son botones, no enlaces con #anclas: app.js intercepta
 // los enlaces internos y los interpreta como cambios de sección.
 const group=$(".christmas-quick-links");
 if(!group)return;
 group.querySelectorAll("button[data-christmas-jump]").forEach(btn=>{
   // Mantener el aspecto de los antiguos enlaces incluso si el CSS solo
   // contiene reglas para .christmas-quick-links a.
   Object.assign(btn.style,{
     display:"inline-flex",alignItems:"center",justifyContent:"center",
     gap:"7px",padding:"11px 17px",border:"1px solid #e8c77d88",
     borderRadius:"999px",background:"linear-gradient(135deg,#39205e,#21143f)",
     color:"#ffe8ac",font:"700 12px var(--sans)",cursor:"pointer",
     boxShadow:"0 8px 24px #05031344",transition:"transform .2s,background .2s"
   });
   btn.addEventListener("mouseenter",()=>{btn.style.transform="translateY(-3px)";});
   btn.addEventListener("mouseleave",()=>{btn.style.transform="";});
 });
 group.addEventListener("click",e=>{
   const btn=e.target.closest("button[data-christmas-jump]");
   if(!btn)return;
   e.preventDefault();
   e.stopPropagation();
   const target=document.getElementById(btn.dataset.christmasJump);
   if(!target)return;
   target.scrollIntoView({behavior:"smooth",block:"start"});
   if(btn.dataset.christmasPlayMusic==="true"){
     const play=document.getElementById("christmasPlayMusic");
     const host=document.getElementById("christmasYoutube");
     // El clic del usuario en este botón habilita el intento de reproducción.
     if(play&&host&&host.hidden) play.click();
   }
 });
}
function initFilters(){
 const group=$("#christmasPhotoFilters");if(!group)return;
 group.addEventListener("click",e=>{
  const b=e.target.closest("button[data-filter]");if(!b)return;
  group.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));
  renderPhotos(b.dataset.filter);
  const hit=document.querySelector("#christmasPhotoGrid .xtier.is-hit");
  if(hit)hit.scrollIntoView({behavior:"smooth",block:"center"});
 });
}
function createSnow(){
 const host=$("#christmasSnow");if(!host||host.childElementCount)return;
 for(let i=0;i<55;i++){
  const f=document.createElement("i");f.className="snowflake";
  f.style.setProperty("--x",`${Math.random()*100}%`);
  f.style.setProperty("--delay",`${-Math.random()*18}s`);
  f.style.setProperty("--duration",`${10+Math.random()*14}s`);
  f.style.setProperty("--size",`${2+Math.random()*6}px`);
  f.style.setProperty("--drift",`${-35+Math.random()*70}px`);
  host.appendChild(f);
 }
}
function initLightbox(){
 const grid=$("#christmasPhotoGrid"),box=$("#christmasLightbox"),img=$("#christmasLightboxImage"),caption=$("#christmasLightboxCaption"),close=$("#christmasLightboxClose");
 if(!grid||!box||!img||!close)return;
 let vid=null;
 const hide=()=>{box.hidden=true;img.src="";img.hidden=false;if(vid){vid.pause();vid.remove();vid=null;}document.body.classList.remove("christmas-lightbox-open");};
 grid.addEventListener("click",e=>{
  const link=e.target.closest("a[data-christmas-photo]");if(!link)return;
  e.preventDefault();
  const name=link.dataset.photoName||"";
  if(link.dataset.kind==="video"){
   img.hidden=true;img.src="";
   if(vid)vid.remove();
   vid=document.createElement("video");vid.className="christmas-lightbox-video";vid.controls=true;vid.autoplay=true;vid.playsInline=true;vid.src=link.dataset.christmasPhoto;
   img.after(vid);
  }else{
   img.hidden=false;img.src=link.dataset.christmasPhoto;img.alt=name||"Fotografía FNAFHS";
  }
  caption.textContent=name.replace(/\.[^.]+$/,"").replace(/_/g," ");
  box.hidden=false;document.body.classList.add("christmas-lightbox-open");close.focus();
 });
 close.addEventListener("click",hide);
 box.addEventListener("click",e=>{if(e.target===box)hide();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!box.hidden)hide();});
}
function init(){
 renderPhotos();
 initFilters();
 document.querySelectorAll("[data-christmas-filter]").forEach(b=>b.addEventListener("click",()=>{const f=document.querySelector(`#christmasPhotoFilters [data-filter="${b.dataset.christmasFilter}"]`);if(f)f.click();}));
 initMusic();
 initQuickLinks();
 initLightbox();
 createSnow();
}
let booted=false;
window.FNAFHSChristmasBoot=function(content){
 if(booted||!content)return;
 booted=true;
 DATA={photos:content.photos||[],videos:content.videos||[]};
 MUSIC_URL=content.music_url||"";
 init();
 window.FNAFHSChristmas2026={photoCount:DATA.photos.length,videoCount:DATA.videos.length};
};
})();