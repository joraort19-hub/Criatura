'use strict';
const APP_VER='3.0';
/* ===== Utilidades ===== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const lerp=(a,b,t)=>a+(b-a)*t;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c}
function lsGet(k,d){try{const v=localStorage.getItem('criatura.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem('criatura.'+k,JSON.stringify(v))}catch(e){}}

/* Rectángulos en píxeles del documento */
function rUnion(a,b){if(!a)return b?{...b}:null;if(!b)return{...a};const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return{x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y}}
function rClip(r,W,H){if(!r)return null;const x0=Math.max(0,Math.floor(r.x)),y0=Math.max(0,Math.floor(r.y)),x1=Math.min(W,Math.ceil(r.x+r.w)),y1=Math.min(H,Math.ceil(r.y+r.h));return(x1<=x0||y1<=y0)?null:{x:x0,y:y0,w:x1-x0,h:y1-y0}}
function rGrow(r,d){return r?{x:r.x-d,y:r.y-d,w:r.w+2*d,h:r.h+2*d}:null}
function rHit(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h}

/* ===== Color ===== */
function hexToRgb(h){h=String(h).replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16)||0;return[(n>>16)&255,(n>>8)&255,n&255]}
function rgbToHex(r,g,b){return'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function rgbToHsv(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}return[h,mx?d/mx:0,mx]}
function hsvToRgb(h,s,v){const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r,g,b;[r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return[(r+m)*255,(g+m)*255,(b+m)*255]}
function rgbToHsl(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}return[h,s,l]}
function hslToRgb(h,s,l){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;let r,g,b;[r,g,b]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return[(r+m)*255,(g+m)*255,(b+m)*255]}
/* Tonos cel: la sombra gira hacia el azul violeta y la luz hacia el amarillo, como en la ilustración de caricatura */
function toneSet(hex){
  const[r,g,b]=hexToRgb(hex);const[h,s,l]=rgbToHsl(r,g,b);
  const toward=(hh,t,amt)=>{const d=((t-hh+540)%360)-180;return(hh+clamp(d,-amt,amt)+360)%360};
  const mk=(hh,ss,ll)=>rgbToHex(...hslToRgb(hh,clamp(ss,0,1),clamp(ll,0,1)));
  const sat=s<.08?s:s;
  return[
    mk(toward(h,250,26),sat+.08,l*.52),
    mk(toward(h,250,15),sat+.08,l*.76),
    rgbToHex(r,g,b),
    mk(toward(h,55,10),sat-.02,l+(1-l)*.34),
    mk(toward(h,55,16),sat-.14,l+(1-l)*.66)
  ];
}

/* ===== Iconos (trazo 1.8, esquinas redondeadas) ===== */
const ICONS={
brush:'<path d="M19.1 2.9a2.1 2.1 0 0 1 3 3L13 15l-3-3z"/><path d="M10 12.2c-2.6-.3-4.8 1.6-5 4.3-.2 2-1 3.3-3 4 4.2 1.7 9.3.6 10.5-2.4.6-1.6.3-3.1-.4-4.1"/>',
eraser:'<path d="M8 21h12"/><path d="M5.3 15.5 14.6 6.2a2 2 0 0 1 2.8 0l2.4 2.4a2 2 0 0 1 0 2.8L10.5 20.7a1 1 0 0 1-.7.3H7.7a1 1 0 0 1-.7-.3l-1.7-1.7a2.4 2.4 0 0 1 0-3.5z"/><path d="m9.5 11.3 5.2 5.2"/>',
bucket:'<path d="M19 11.5 11.5 4 4 11.5a2 2 0 0 0 0 2.8l5 5a2 2 0 0 0 2.8 0z"/><path d="M6.5 3.5 9 6"/><path d="M4 12.5h15"/><path d="M21.5 16c0 1.4-.9 2.5-2 2.5s-2-1.1-2-2.5c0-1.5 2-3.5 2-3.5s2 2 2 3.5z"/>',
lasso:'<path d="M7.5 21.5a4.5 4.5 0 0 1-1.6-3.3"/><path d="M4 14.7A6.6 6.6 0 0 1 2.5 10.5c0-4.4 4.3-8 9.5-8s9.5 3.6 9.5 8-4.3 8-9.5 8a11.6 11.6 0 0 1-4.6-.9"/><circle cx="5.5" cy="16.2" r="2"/>',
move:'<path d="M5 9l-3 3 3 3"/><path d="M9 5l3-3 3 3"/><path d="M15 19l-3 3-3-3"/><path d="M19 9l3 3-3 3"/><path d="M2 12h20"/><path d="M12 2v20"/>',
pipette:'<path d="m2.5 21.5 1-1h2.8l9-9"/><path d="M3.5 20.5v-2.8l9-9"/><path d="m14.5 6.2 3.6-3.6a2.1 2.1 0 1 1 3 3L17.5 9.2l.6.6a1.5 1.5 0 0 1-2.1 2.1L11.9 7.8a1.5 1.5 0 0 1 2.1-2.1z"/>',
face:'<circle cx="12" cy="12.5" r="9"/><path d="M8.2 15s1.4 2 3.8 2 3.8-2 3.8-2"/><ellipse cx="9" cy="10.6" rx="1.3" ry="1.7" fill="currentColor" stroke="none"/><ellipse cx="15" cy="10.6" rx="1.3" ry="1.7" fill="currentColor" stroke="none"/><path d="M6 6.2 4.5 2.8M18 6.2l1.5-3.4"/>',
guides:'<circle cx="12" cy="8" r="5.2"/><ellipse cx="12" cy="17.8" rx="7" ry="4.2"/><path d="M12 1.5v21" stroke-dasharray="1.6 2.6"/>',
sym:'<path d="M12 2.5v19" stroke-dasharray="1.6 2.6"/><path d="M9 6.5 3.5 12 9 17.5z"/><path d="M15 6.5l5.5 5.5-5.5 5.5z"/>',
undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
redo:'<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
layers:'<path d="m12 2.5 9.5 4.8-9.5 4.8-9.5-4.8z"/><path d="m2.5 12 9.5 4.8 9.5-4.8"/><path d="m2.5 16.7 9.5 4.8 9.5-4.8"/>',
grid:'<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
share:'<path d="M12 3v12"/><path d="m7.5 7.5 4.5-4.5 4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
wand:'<path d="m3 21 11.5-11.5"/><path d="m12.8 7.8 3.4 3.4"/><path d="M18 2.5v3M16.5 4h3M20.5 8.5v2M19.5 9.5h2M9.5 2.5v2M8.5 3.5h2"/>',
eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
eyeoff:'<path d="M10 4.2A9.6 9.6 0 0 1 12 4c6.4 0 10 8 10 8a17.6 17.6 0 0 1-2.3 3.3"/><path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.6 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="m2 2 20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
x:'<path d="M6 6l12 12M18 6 6 18"/>',
check:'<path d="m4.5 12.5 5 5 10-11"/>',
trash:'<path d="M3.5 6h17"/><path d="M8.5 6V4.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5V6"/><path d="M18.5 6l-.8 13.1a2 2 0 0 1-2 1.9H8.3a2 2 0 0 1-2-1.9L5.5 6"/>',
copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
merge:'<path d="M12 3v9"/><path d="m8 8 4 4 4-4"/><path d="M4 16.5 12 21l8-4.5"/>',
up:'<path d="m6 14 6-6 6 6"/>',
down:'<path d="m6 10 6 6 6-6"/>',
more:'<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
fliph:'<path d="M12 3v18" stroke-dasharray="1.6 2.6"/><path d="M8.5 7 3 17h5.5z"/><path d="M15.5 7 21 17h-5.5z"/>',
flipv:'<path d="M3 12h18" stroke-dasharray="1.6 2.6"/><path d="M7 8.5 17 3v5.5z"/><path d="M7 15.5 17 21v-5.5z"/>',
rotate:'<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.5 3.5v5h-5"/>',
fit:'<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/><rect x="8" y="8" width="8" height="8" rx="1.5"/>',
image:'<rect x="3" y="3.5" width="18" height="17" rx="3"/><circle cx="9" cy="9.5" r="1.8"/><path d="m21 15.5-4.6-4.6a1.5 1.5 0 0 0-2.1 0L4.5 20.5"/>',
upload:'<path d="M12 15V3"/><path d="m7.5 7.5 4.5-4.5 4.5 4.5"/><path d="M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15"/>',
save:'<path d="M12 3v12"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 15v3.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V15"/>',
lock:'<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
clip:'<path d="M5 3v9a5 5 0 0 0 5 5h9"/><path d="m15 13 4 4-4 4"/>',
target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
pencil:'<path d="M17 3.5a2.1 2.1 0 0 1 3 3L8.5 18 4 19.5 5.5 15z"/><path d="m14.5 6 3 3"/>',
erase2:'<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6.5 7l1 12.5h9l1-12.5"/>',
reset:'<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 3.5v5h5"/>'
};
function ic(n){return'<svg class="i" viewBox="0 0 24 24" aria-hidden="true">'+(ICONS[n]||'')+'</svg>'}
function fillIcons(root=document){$$('i[data-ic]',root).forEach(el=>{el.outerHTML=ic(el.dataset.ic)})}

/* ===== Aviso breve ===== */
let toastT=0;
function toast(msg,ms=2400){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms)}

/* ===== Diálogo propio (alert/confirm/prompt no existen en el visor) ===== */
function dialog({title,text='',input=null,ok='Aceptar',cancel='Cancelar',danger=false,html=''}){
  return new Promise(res=>{
    const m=$('#modal');
    m.innerHTML=`<div class="dlg" role="dialog" aria-modal="true"><h2></h2>${text?'<p></p>':''}${html}${input!=null?'<input type="text" id="dlg-in" maxlength="60" autocomplete="off">':''}<div class="foot">${cancel?`<button class="btn ghost" id="dlg-no" type="button"></button>`:''}<button class="btn ${danger?'danger':'acc'}" id="dlg-ok" type="button"></button></div></div>`;
    $('h2',m).textContent=title;if(text)$('p',m).textContent=text;
    $('#dlg-ok',m).textContent=ok;if(cancel)$('#dlg-no',m).textContent=cancel;
    const inp=$('#dlg-in',m);if(inp){inp.value=input;setTimeout(()=>{inp.focus();inp.select()},60)}
    m.hidden=false;
    const done=v=>{m.hidden=true;m.innerHTML='';res(v)};
    $('#dlg-ok',m).onclick=()=>done(inp?inp.value.trim():true);
    if(cancel)$('#dlg-no',m).onclick=()=>done(inp?null:false);
    if(inp)inp.onkeydown=e=>{if(e.key==='Enter')done(inp.value.trim());if(e.key==='Escape')done(null)};
    m.onpointerdown=e=>{if(e.target===m)done(inp?null:false)};
  });
}

/* ===== IndexedDB ===== */
const DB={
  db:null,
  open(){if(this.db)return Promise.resolve(this.db);return new Promise((res,rej)=>{let r;try{r=indexedDB.open('criatura-studio',2)}catch(e){rej(e);return}r.onupgradeneeded=()=>{const d=r.result;for(const[n,k]of[['meta','id'],['data','id'],['journal','k'],['snaps','k'],['kv','k']])if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:k})};r.onsuccess=()=>{this.db=r.result;this.db.onversionchange=()=>{this.db.close();this.db=null};res(this.db)};r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('bloqueado'))})},
  async run(store,mode,fn){const d=await this.open();return new Promise((res,rej)=>{const t=d.transaction(store,mode);const req=fn(t.objectStore(store));t.oncomplete=()=>res(req?req.result:undefined);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
  put(s,v){return this.run(s,'readwrite',o=>o.put(v))},
  get(s,k){return this.run(s,'readonly',o=>o.get(k))},
  all(s){return this.run(s,'readonly',o=>o.getAll())},
  del(s,k){return this.run(s,'readwrite',o=>o.delete(k))},
  range(s,lo,hi){return this.run(s,'readonly',o=>o.getAll(IDBKeyRange.bound(lo,hi)))},
  delRange(s,lo,hi){return this.run(s,'readwrite',o=>o.delete(IDBKeyRange.bound(lo,hi)))},
  async kget(k,d){try{const v=await this.get('kv',k);return v?v.v:d}catch(e){return d}},
  kset(k,v){return this.put('kv',{k,v})}
};
const MENU_ACT={};
const fmtBytes=n=>n<1e6?Math.max(1,Math.round(n/1e3))+' KB':(n/1e6).toFixed(n<1e7?1:0)+' MB';
const packSize=v=>!v?0:v instanceof Blob?v.size:v.buf?v.buf.byteLength:0;
/* Ventana modal genérica con contenido propio */
function sheet(title,html,o={}){
  const m=$('#modal');
  m.innerHTML=`<div class="dlg${o.wide?' wide':''}" role="dialog" aria-modal="true"><h2></h2><div class="dbody">${html}</div><div class="foot">${o.foot||''}<button class="btn ghost" type="button" data-close>Cerrar</button></div></div>`;
  $('h2',m).textContent=title;m.hidden=false;
  const close=()=>{if(m.hidden)return;m.hidden=true;m.innerHTML='';m.onclick=null;if(o.onClose)o.onClose()};
  m.onpointerdown=e=>{if(e.target===m)close()};
  m.onclick=e=>{if(e.target.closest('[data-close]'))close()};
  return{el:$('.dlg',m),close};
}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){try{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();const ok=document.execCommand('copy');a.remove();return ok}catch(_){return false}}}
/* Las imágenes se guardan como ArrayBuffer: Safari en navegación privada (y otros WebKit) no admite Blob en IndexedDB */
async function packBlob(b){return b?{buf:await b.arrayBuffer(),type:b.type||'image/png'}:null}
function unpackBlob(v){return!v?null:v instanceof Blob?v:v.buf?new Blob([v.buf],{type:v.type||'image/png'}):null}
/* Dibuja una capa guardada: píxeles exactos (deflate) o imagen PNG de versiones anteriores */
async function drawStored(v,ctx,x=0,y=0){
  if(!v)return false;
  if(v.kind==='rgba'){const px=new Uint8ClampedArray(await new Response(new Blob([v.buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());if(px.length!==v.w*v.h*4)throw new Error('datos de capa dañados');ctx.putImageData(new ImageData(px,v.w,v.h),x,y);return true}
  const b=unpackBlob(v);if(!b)return false;await blobToCanvasDraw(b,ctx,x,y);return true;
}
function canvasToBlob(c,type='image/png',q){return new Promise((res,rej)=>{try{c.toBlob(b=>b?res(b):rej(new Error('toBlob')),type,q)}catch(e){rej(e)}})}
async function blobToCanvasDraw(blob,ctx,x=0,y=0){if(window.createImageBitmap){const bm=await createImageBitmap(blob);ctx.drawImage(bm,x,y);bm.close&&bm.close();return}const url=URL.createObjectURL(blob);try{const im=await loadImg(url);ctx.drawImage(im,x,y)}finally{URL.revokeObjectURL(url)}}
function loadImg(src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('img'));im.src=src})}
function blobToDataURL(b){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)})}
async function dataURLToBlob(u){const r=await fetch(u);return r.blob()}

/* Guardar archivo: capacidad de descargas del visor de Claude, hoja de compartir del iPad o descarga normal */
async function saveFile(blob,filename){
  try{
    if(window.claude&&typeof window.claude.use==='function'){
      const dl=await Promise.race([window.claude.use('downloads'),new Promise(r=>setTimeout(()=>r(null),5000))]);
      if(dl){try{await dl.save({filename,data:blob});return true}catch(e){if(e&&/declin|cancel|abort/i.test(String(e.code||e.message||e)))return false;console.warn(e)}}
    }
  }catch(e){console.warn(e)}
  try{
    const file=new File([blob],filename,{type:blob.type});
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:filename});return true}
  }catch(e){if(e&&e.name==='AbortError')return false}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},5000);return true}catch(e){return false}
}
