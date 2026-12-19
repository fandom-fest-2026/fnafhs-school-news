/* Cinemática de Navidad FNAFHS 2026.
   Video a pantalla completa que se ve DESPUÉS de romperse las cadenas y ANTES de la sorpresa.
   - La URL del video NO está en este archivo: la entrega el servidor dentro de
     get_christmas_content (campo intro_video_url), igual que el resto del especial.
   - Sin controles: no se puede pausar, adelantar, cerrar ni tocar la página de atrás.
   - Uso (lo llama app.js):  await FNAFHSChristmasCinematic.run({url, waitFor});
                             ...mostrar la sorpresa...  FNAFHSChristmasCinematic.close(); */
(()=>{
"use strict";
const ID="christmasCinematic";
let active=null,current=null;

function injectStyle(){
  if(document.getElementById("christmasCinematicStyle"))return;
  const st=document.createElement("style");
  st.id="christmasCinematicStyle";
  st.textContent=`
    html.christmas-cine-lock,body.christmas-cine-lock{overflow:hidden!important}
    body.christmas-intro-pending #navidad2026{visibility:hidden!important}
    #${ID}{position:fixed!important;inset:0!important;z-index:2147483647!important;display:flex;align-items:center;justify-content:center;background:#000!important;color:#fff;opacity:0;visibility:hidden;user-select:none;-webkit-user-select:none;touch-action:none;overscroll-behavior:contain;cursor:none}
    #${ID}.on{opacity:1;visibility:visible}
    #${ID}.out{opacity:0;transition:opacity .6s ease;pointer-events:none}
    #${ID} [hidden]{display:none!important}
    #${ID} video{width:100%;height:100%;max-width:100vw;max-height:100vh;max-height:100dvh;object-fit:contain;background:#000;pointer-events:none}
    #${ID} .cine-load{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border:4px solid #ffffff33;border-top-color:#ffe08a;border-radius:50%;animation:cineSpin 1s linear infinite}
    #${ID} .cine-start{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:16px 30px;border:2px solid #ffe08a;border-radius:999px;background:linear-gradient(135deg,#39205e,#21143f);color:#ffe8ac;font:700 1.1rem system-ui,sans-serif;cursor:pointer;box-shadow:0 0 40px #ffd76a55}
    @keyframes cineSpin{to{transform:rotate(360deg)}}
  `;
  document.head.appendChild(st);
}

function build(url){
  const root=document.createElement("div");
  root.id=ID;
  root.setAttribute("role","dialog");
  root.setAttribute("aria-modal","true");
  root.setAttribute("aria-label","Presentación navideña FNAFHS");
  const video=document.createElement("video");
  video.src=url;
  video.preload="auto";          // se va cargando mientras se rompen las cadenas
  video.playsInline=true;
  video.controls=false;
  video.disablePictureInPicture=true;
  video.disableRemotePlayback=true;
  video.tabIndex=-1;
  video.setAttribute("controlslist","nodownload noremoteplayback noplaybackrate nofullscreen");
  const load=document.createElement("div");
  load.className="cine-load";
  load.setAttribute("aria-hidden","true");
  const btn=document.createElement("button");
  btn.type="button";
  btn.className="cine-start";
  btn.textContent="▶ Ver la sorpresa";
  btn.hidden=true;
  root.append(video,load,btn);
  document.body.appendChild(root);
  return {root,video,load,btn};
}

// Reproduce el video; resuelve true si llegó al final y false si no se pudo cargar.
function play(ui){
  return new Promise(resolve=>{
    const {root,video,load,btn}=ui;
    let done=false,started=false,lastOk=0,wdTime=-1,stuck=0;
    const cleanups=[];
    const on=(t,ev,fn,opt)=>{t.addEventListener(ev,fn,opt);cleanups.push(()=>t.removeEventListener(ev,fn,opt));};

    // La página de atrás queda inerte (sin teclado ni lectores de pantalla)
    const inerted=[...document.body.children].filter(n=>n!==root&&!n.inert&&!/^(SCRIPT|STYLE|LINK)$/.test(n.tagName));
    inerted.forEach(n=>{n.inert=true;});
    document.documentElement.classList.add("christmas-cine-lock");
    document.body.classList.add("christmas-cine-lock");
    root.classList.add("on");

    const tryPlay=()=>{
      let p;
      try{p=video.play();}catch(_){p=null;}
      if(!p||!p.then)return;
      p.then(()=>{btn.hidden=true;}).catch(err=>{
        if(done||(err&&err.name==="AbortError"))return;
        // El navegador exige un toque para reproducir con sonido
        load.hidden=true;btn.hidden=false;
        try{btn.focus({preventScroll:true});}catch(_){}
      });
    };

    const finish=ok=>{
      if(done)return;
      done=true;
      clearInterval(timer);
      guards.forEach(g=>g.disconnect());
      cleanups.forEach(fn=>fn());
      inerted.forEach(n=>{n.inert=false;});
      try{
        if("mediaSession" in navigator){
          ["pause","stop","seekbackward","seekforward","seekto","previoustrack","nexttrack"].forEach(a=>{try{navigator.mediaSession.setActionHandler(a,null);}catch(_){}});
          navigator.mediaSession.metadata=null;
        }
      }catch(_){}
      load.hidden=true;btn.hidden=true;
      resolve(!!ok);
    };

    // ── Bloqueos ──
    on(video,"playing",()=>{started=true;load.hidden=true;btn.hidden=true;});
    on(video,"waiting",()=>{if(started&&!done)load.hidden=false;});
    on(video,"pause",()=>{if(!done&&!video.ended)tryPlay();});        // no se puede pausar
    on(video,"timeupdate",()=>{if(!video.seeking)lastOk=video.currentTime;});
    on(video,"seeking",()=>{if(!done&&Math.abs(video.currentTime-lastOk)>0.6)video.currentTime=lastOk;}); // no se puede adelantar
    on(video,"ratechange",()=>{if(video.playbackRate!==1)video.playbackRate=1;});
    on(video,"ended",()=>finish(true));
    on(video,"error",()=>finish(false));                               // si falla la carga, no se deja la página trabada
    on(document,"visibilitychange",()=>{if(!done&&!document.hidden&&video.paused&&!video.ended)tryPlay();});
    const stop=e=>{if(btn.contains(e.target))return;e.preventDefault();e.stopPropagation();};
    on(root,"click",stop);on(root,"dblclick",stop);on(root,"contextmenu",stop);
    on(root,"touchmove",e=>e.preventDefault(),{passive:false});
    on(root,"wheel",e=>e.preventDefault(),{passive:false});
    const KEYS=new Set([" ","Spacebar","Escape","Tab","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown","MediaPlayPause","MediaPause","MediaStop","MediaTrackNext","MediaTrackPrevious"]);
    on(window,"keydown",e=>{
      if(e.target===btn&&(e.key==="Enter"||e.key===" "))return;       // el botón sí se puede usar con teclado
      if(KEYS.has(e.key)){e.preventDefault();e.stopPropagation();}
    },true);
    on(btn,"click",e=>{e.preventDefault();btn.hidden=true;load.hidden=false;tryPlay();});

    // Controles del celular (pantalla bloqueada / notificación): no pausan
    try{
      if("mediaSession" in navigator){
        navigator.mediaSession.metadata=new MediaMetadata({title:"Navidad FNAFHS 2026"});
        ["pause","stop","seekbackward","seekforward","seekto","previoustrack","nexttrack"].forEach(a=>{
          try{navigator.mediaSession.setActionHandler(a,a==="pause"?()=>tryPlay():()=>{});}catch(_){}
        });
      }
    }catch(_){}

    // Si alguien lo borra o lo cambia desde "Inspeccionar", se restaura mientras dura el video
    const guards=[];
    const gBody=new MutationObserver(()=>{if(!done&&!root.isConnected)document.body.appendChild(root);});
    gBody.observe(document.body,{childList:true});guards.push(gBody);
    const gRoot=new MutationObserver(()=>{
      if(done)return;
      if(root.hidden)root.hidden=false;
      if(!root.classList.contains("on"))root.classList.add("on");
      if(root.classList.contains("out"))root.classList.remove("out");
      if(root.getAttribute("style"))root.removeAttribute("style");
      if(!video.isConnected)root.prepend(video);
    });
    gRoot.observe(root,{attributes:true,attributeFilter:["class","style","hidden"],childList:true});guards.push(gRoot);
    const gVid=new MutationObserver(()=>{if(video.controls)video.controls=false;});
    gVid.observe(video,{attributes:true,attributeFilter:["controls"]});guards.push(gVid);

    // Vigilante: si el video se queda trabado 45 s sin avanzar, se sigue a la sorpresa
    const timer=setInterval(()=>{
      if(done||!btn.hidden)return;
      const t=video.currentTime;
      if(!video.ended&&Math.abs(t-wdTime)<0.05){if(++stuck>=45)finish(false);}
      else{stuck=0;wdTime=t;}
    },1000);

    load.hidden=false;
    tryPlay();
  });
}

// opts.url: dirección del video (https). opts.waitFor: promesa que debe terminar antes de mostrarlo
// (por ejemplo, la animación de las cadenas). Mientras tanto el video se va descargando.
function run(opts){
  opts=opts||{};
  if(active)return active;
  active=(async()=>{
    try{
      let url="";
      try{url=new URL(String(opts.url||"")).href;}catch(_){return false;}
      if(!/^https:\/\//i.test(url))return false;
      injectStyle();
      current=build(url);
      if(opts.waitFor){try{await opts.waitFor;}catch(_){}}
      const ok=await play(current);
      setTimeout(close,4000);   // seguro: si nadie la cierra, se quita sola
      return ok;
    }catch(e){
      console.error("Cinemática:",e);
      return false;
    }finally{active=null;}
  })();
  return active;
}

// Quita el negro con un desvanecido (se llama cuando la sorpresa ya está lista detrás).
function close(){
  const ui=current;
  document.body.classList.remove("christmas-intro-pending");
  if(!ui)return;
  current=null;
  ui.root.classList.add("out");
  setTimeout(()=>{
    ui.root.remove();
    document.documentElement.classList.remove("christmas-cine-lock");
    document.body.classList.remove("christmas-cine-lock");
    try{ui.video.removeAttribute("src");ui.video.load();}catch(_){}
  },650);
}

window.FNAFHSChristmasCinematic={run,close,injectStyle};
})();
