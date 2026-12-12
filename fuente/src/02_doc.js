/* ===== Documento, capas, composición y deshacer ===== */
const BLENDS=[['source-over','Normal'],['multiply','Multiplicar'],['screen','Trama'],['overlay','Superponer'],['soft-light','Luz suave'],['color-dodge','Sobreexponer'],['lighter','Añadir'],['color','Color']];
const blendName=b=>(BLENDS.find(x=>x[0]===b)||BLENDS[0])[1];
let doc=null;
/* comp: lienzo del documento compuesto; se muestra tal cual en pantalla con transformación CSS (la GPU hace zoom y giro) */
const W={comp:null,c:null,bak:null,bkc:null,st:null,w:0,h:0,cver:0};

/* Lienzos que se liberan en el cuadro siguiente (nunca en medio de un dibujo que aún los usa) */
const FREE=[];
function queueFree(c){if(c)FREE.push(c)}
function flushFree(){while(FREE.length)freeCanvas(FREE.pop())}
function freeCanvas(c){if(c){c.width=0;c.height=0}}

/* Lienzos auxiliares del tamaño de la zona que cambia (máximo 512 px por lado) */
const SCR={};
function scratch(k,w,h){
  let o=SCR[k];
  if(!o||o.c.width<w||o.c.height<h){const nw=Math.max(w,o?o.c.width:0,64),nh=Math.max(h,o?o.c.height:0,64);if(o)queueFree(o.c);const c=mkCanvas(nw,nh);o=SCR[k]={c,x:c.getContext('2d')}}
  const x=o.x;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);return o;
}
/* Búfer del trazo en mosaicos de 256 px: solo existen los mosaicos por donde pasa el pincel */
const TS=256;
class Tiles{
  constructor(w,h){this.w=w;this.h=h;this.nx=Math.ceil(w/TS);this.ny=Math.ceil(h/TS);this.t=new Array(this.nx*this.ny).fill(null)}
  each(r,make,fn){
    if(!r||r.x+r.w<=0||r.y+r.h<=0||r.x>=this.w||r.y>=this.h)return;
    const i0=clamp(Math.floor(r.x/TS),0,this.nx-1),i1=clamp(Math.floor((r.x+r.w-1)/TS),0,this.nx-1),j0=clamp(Math.floor(r.y/TS),0,this.ny-1),j1=clamp(Math.floor((r.y+r.h-1)/TS),0,this.ny-1);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      let t=this.t[j*this.nx+i];
      if(!t){if(!make)continue;const c=mkCanvas(TS,TS);t=this.t[j*this.nx+i]={c,x:c.getContext('2d'),tx:i*TS,ty:j*TS}}
      fn(t);
    }
  }
  dab(box,fn,clip){this.each(box,true,t=>{const x=t.x;x.setTransform(1,0,0,1,-t.tx,-t.ty);if(clip){x.save();x.beginPath();x.rect(clip.x,clip.y,clip.w,clip.h);x.clip();fn(x);x.restore()}else fn(x)})}
  clear(r){if(!r)return;this.each(r,false,t=>{t.x.setTransform(1,0,0,1,0,0);t.x.clearRect(r.x-t.tx,r.y-t.ty,r.w,r.h)})}
  drawTo(x,r,ox,oy){this.each(r,false,t=>{const ax=Math.max(r.x,t.tx),ay=Math.max(r.y,t.ty),bx=Math.min(r.x+r.w,t.tx+TS),by=Math.min(r.y+r.h,t.ty+TS);if(bx>ax&&by>ay)x.drawImage(t.c,ax-t.tx,ay-t.ty,bx-ax,by-ay,ax-ox,ay-oy,bx-ax,by-ay)})}
  free(){this.t.forEach(t=>t&&queueFree(t.c));this.t.fill(null)}
}

function allocWork(){
  if(W.st)W.st.free();
  W.st=new Tiles(doc.w,doc.h);
  if(!W.comp||W.w!==doc.w||W.h!==doc.h){
    if(W.comp){W.comp.remove();queueFree(W.comp)}
    W.w=doc.w;W.h=doc.h;W.comp=mkCanvas(doc.w,doc.h);W.comp.id='doc';W.c=W.comp.getContext('2d');
  }
  freeBak();FC.key=null;FC.src=null;FC.dil=null;
}
function ensureBak(){if(!W.bak||W.bak.width!==doc.w||W.bak.height!==doc.h){W.bak=mkCanvas(doc.w,doc.h);W.bkc=W.bak.getContext('2d')}return W.bkc}
function freeBak(){if(W.bak){queueFree(W.bak);W.bak=null;W.bkc=null}}

function newLayer(name,o={}){const c=mkCanvas(doc.w,doc.h);return Object.assign({id:uid(),name,canvas:c,ctx:c.getContext('2d'),visible:true,opacity:1,blend:'source-over',clip:false,lockAlpha:false,ref:false,locked:false,ver:1,saved:0,blob:null,bounds:null,thumbVer:-1},o)}
/* bounds: límite superior de la zona con contenido (evita leer el lienzo completo) */
function growBounds(L,r){L.bounds=rClip(rUnion(L.bounds,r),doc.w,doc.h)}
const activeLayer=()=>doc.layers[doc.active];
function makeDoc({name,w,h,paper,paperVisible,tpl}){
  doc={id:uid(),name,w,h,paper,paperVisible,layers:[],active:0,guide:{tpl:tpl||'libre',opacity:.6,visible:!!(tpl&&tpl!=='libre')},created:Date.now(),updated:Date.now()};
  allocWork();Journal.reset();
  const add=(n,o)=>doc.layers.push(newLayer(n,o));
  add('Color base');
  add('Sombras',{blend:'multiply',clip:true});
  add('Brillos',{blend:'screen',clip:true,opacity:.85});
  add('Boceto',{opacity:.5});
  add('Línea',{ref:true});
  doc.active=doc.guide.visible?3:4;
  Hist.reset();
}
function findLayer(name){return doc.layers.find(l=>l.name===name)}
function refLayer(){for(let i=doc.layers.length-1;i>=0;i--)if(doc.layers[i].ref)return doc.layers[i];return null}
function clipBaseIndex(i){while(i>0&&doc.layers[i].clip)i--;return i}
function clipGroup(i){const b=clipBaseIndex(i);const g=[doc.layers[b]];for(let j=b+1;j<doc.layers.length&&doc.layers[j].clip;j++)g.push(doc.layers[j]);return g}

/* Fuente de píxeles de una capa para el rectángulo r: {c, ox, oy}. Incluye el trazo en curso o la selección flotante */
function layerSrc(L,r){
  const st=Stroke.live,fl=Float.cur;
  const sh=st&&st.layer===L&&st.bbox,fh=fl&&fl.layer===L;
  if(!sh&&!fh)return{c:L.canvas,ox:0,oy:0};
  const b=scratch('b',r.w,r.h),c=b.x;
  c.drawImage(L.canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
  if(fh){c.save();c.beginPath();c.rect(0,0,r.w,r.h);c.clip();c.translate(-r.x,-r.y);drawFloat(c,fl);c.restore()}
  if(sh){
    const s=strokeSource(st,r);
    c.globalAlpha=st.opacity;
    c.globalCompositeOperation=st.erase?'destination-out':st.behind?'destination-over':(L.lockAlpha?'source-atop':'source-over');
    c.drawImage(s.c,r.x-s.ox,r.y-s.oy,r.w,r.h,0,0,r.w,r.h);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  return{c:b.c,ox:r.x,oy:r.y};
}
/* Patrones de grano en caché por contexto */
const PAT=new WeakMap();
function grainFill(x,kind){let m=PAT.get(x);if(!m){m={};PAT.set(x,m)}return m[kind]||(m[kind]=grainPattern(x,kind))}
/* Trazo del rectángulo r (con grano de papel fijo al documento en lápiz y crayón) */
function strokeSource(st,r){
  const g=scratch('g',r.w,r.h);
  W.st.drawTo(g.x,r,r.x,r.y);
  if(st.B.grain){g.x.save();g.x.globalCompositeOperation='destination-in';g.x.translate(-r.x,-r.y);g.x.fillStyle=grainFill(g.x,st.B.grain);g.x.fillRect(r.x,r.y,r.w,r.h);g.x.restore()}
  if(!st.erase){g.x.globalCompositeOperation='source-in';g.x.fillStyle=st.color;g.x.fillRect(0,0,r.w,r.h);g.x.globalCompositeOperation='source-over'}
  return{c:g.c,ox:r.x,oy:r.y};
}
const dI=(c,s,r)=>c.drawImage(s.c,r.x-s.ox,r.y-s.oy,r.w,r.h,r.x,r.y,r.w,r.h);

/* Compone un rectángulo del documento (en trozos de hasta 512 px) */
function composeRect(r,dst=W.c,paper=doc.paperVisible){
  r=rClip(r,doc.w,doc.h);if(!r)return;
  if(dst===W.c)W.cver++;
  const T=512;
  if(r.w>T||r.h>T){for(let y=r.y;y<r.y+r.h;y+=T)for(let x=r.x;x<r.x+r.w;x+=T)composePart({x,y,w:Math.min(T,r.x+r.w-x),h:Math.min(T,r.y+r.h-y)},dst,paper);return}
  composePart(r,dst,paper);
}
function composePart(r,dst,paper){
  const c=dst;c.save();c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();
  c.globalCompositeOperation='source-over';c.globalAlpha=1;c.clearRect(r.x,r.y,r.w,r.h);
  if(paper){c.fillStyle=doc.paper;c.fillRect(r.x,r.y,r.w,r.h)}
  const Ls=doc.layers;let i=0;
  while(i<Ls.length){
    const B=Ls[i];let j=i+1;while(j<Ls.length&&Ls[j].clip)j++;
    if(B.visible&&B.opacity>0&&showsIn(B,r)){
      const bs=layerSrc(B,r);
      c.globalAlpha=B.opacity;c.globalCompositeOperation=B.blend;dI(c,bs,r);
      for(let k=i+1;k<j;k++){
        const K=Ls[k];if(!K.visible||K.opacity<=0||!showsIn(K,r))continue;
        const ks=layerSrc(K,r),a=scratch('a',r.w,r.h);
        a.x.drawImage(ks.c,r.x-ks.ox,r.y-ks.oy,r.w,r.h,0,0,r.w,r.h);
        a.x.globalCompositeOperation='destination-in';a.x.drawImage(bs.c,r.x-bs.ox,r.y-bs.oy,r.w,r.h,0,0,r.w,r.h);
        c.globalAlpha=K.opacity;c.globalCompositeOperation=K.blend;
        c.drawImage(a.c,0,0,r.w,r.h,r.x,r.y,r.w,r.h);
      }
    }
    i=j;
  }
  c.restore();
}
/* ¿La capa puede aportar algo a este rectángulo? (todas las fusiones dejan intacto lo de abajo donde la capa es transparente) */
function showsIn(L,r){
  if(L.bounds&&rHit(L.bounds,r))return true;
  const st=Stroke.live;if(st&&st.layer===L&&st.bbox&&!st.erase&&rHit(st.bbox,r))return true;
  const f=Float.cur;return!!(f&&f.layer===L);
}
function fullRecompose(){V.pending=null;composeRect({x:0,y:0,w:doc.w,h:doc.h})}
function markDirty(r){if(!r)return;V.pending=rUnion(V.pending,r)}
function flatten(paper){const c=mkCanvas(doc.w,doc.h);composeRect({x:0,y:0,w:doc.w,h:doc.h},c.getContext('2d'),paper);return c}

/* Caja exacta del contenido: solo lee dentro de los límites conocidos de la capa */
function contentBox(L){
  const B=L.bounds;if(!B)return null;
  const w=B.w,h=B.h,d=new Uint32Array(L.ctx.getImageData(B.x,B.y,w,h).data.buffer);
  let y0=-1,y1=-1,x0=w,x1=-1;
  for(let y=0;y<h;y++){const o=y*w;for(let x=0;x<w;x++)if(d[o+x]>>>24){if(y0<0)y0=y;y1=y;if(x<x0)x0=x;break}}
  if(y0<0){L.bounds=null;return null}
  for(let y=y0;y<=y1;y++){const o=y*w;for(let x=w-1;x>x1;x--)if(d[o+x]>>>24){x1=x;break}for(let x=0;x<x0;x++)if(d[o+x]>>>24){x0=x;break}}
  const r={x:B.x+x0,y:B.y+y0,w:x1-x0+1,h:y1-y0+1};L.bounds={...r};return r;
}

/* ===== Historial: copias de lienzo (sin leer píxeles, sin pérdida) que se intercambian al deshacer y rehacer ===== */
const META=['name','opacity','blend','clip','lockAlpha','ref','locked'];
function snapMeta(){return{active:doc.active,paper:doc.paper,layers:doc.layers.map(l=>{const o={l};META.forEach(k=>o[k]=l[k]);return o})}}
function restoreMeta(m){doc.layers=m.layers.map(o=>{META.forEach(k=>o.l[k]=o[k]);return o.l});doc.active=clamp(m.active,0,doc.layers.length-1);doc.paper=m.paper}
function snapRegion(src,r){const c=mkCanvas(r.w,r.h);c.getContext('2d').drawImage(src,r.x,r.y,r.w,r.h,0,0,r.w,r.h);return c}
function putRegion(L,r,c){const x=L.ctx;x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.clearRect(r.x,r.y,r.w,r.h);x.drawImage(c,0,0,r.w,r.h,r.x,r.y,r.w,r.h);x.restore();L.ver++;growBounds(L,r)}
function swapPatch(p){const cur=snapRegion(p.layer.canvas,p);putRegion(p.layer,p,p.c);queueFree(p.c);p.c=cur}
function freeEntry(e){(e.patches||[]).forEach(p=>{queueFree(p.c);p.c=null;p.z=null})}
const Hist={
  stack:[],pos:0,bytes:0,MAXB:380e6,MAX:300,KEEP:12,ct:0,inflating:null,
  /* Los pasos antiguos se comprimen sin pérdida mientras no dibujas: caben más pasos en la misma memoria */
  kick(){clearTimeout(this.ct);this.ct=setTimeout(()=>this.compressIdle(),1500)},
  async compressIdle(){
    if(Stroke.live||P.act||Float.cur||Magic.on||this.inflating){this.kick();return}
    for(let i=0;i<this.pos-this.KEEP;i++){
      const e=this.stack[i],p=(e.patches||[]).find(q=>q.c&&!q.z);if(!p)continue;
      try{
        const c=p.c,z=await Enc.raw(c,{x:0,y:0,w:p.w,h:p.h});
        if(p.c===c&&this.stack.includes(e)&&this.stack.indexOf(e)<this.pos-this.KEEP+1&&z&&z.kind==='rgba'){const d=p.w*p.h*4-packSize(z);if(d>0){queueFree(c);p.c=null;p.z=z;e.bytes-=d;this.bytes-=d}else p.z=false}
        else if(p.c===c)p.z=false;
      }catch(err){p.z=false}
      clearTimeout(this.ct);this.ct=setTimeout(()=>this.compressIdle(),60);return;
    }
  },
  ready(e){return(e.patches||[]).every(p=>p.c)},
  async inflate(e){for(const p of e.patches||[]){if(p.c||!p.z)continue;const c=mkCanvas(p.w,p.h),z=p.z;await drawStored(z,c.getContext('2d'),0,0);if(!p.c&&p.z===z){p.c=c;p.z=null;const d=p.w*p.h*4-packSize(z);e.bytes+=d;this.bytes+=d}}},
  waitFor(e,again){if(this.inflating)return;toast('Recuperando el paso…',900);this.inflating=this.inflate(e).then(()=>{this.inflating=null;again()},()=>{this.inflating=null})},
  prefetch(){for(let k=1;k<=2;k++){const e=this.stack[this.pos-k];if(e&&!this.ready(e))this.inflate(e)}},
  reset(){this.stack.forEach(freeEntry);this.stack=[];this.pos=0;this.bytes=0;updateUndoUI()},
  push(e){
    while(this.stack.length>this.pos){const x=this.stack.pop();this.bytes-=x.bytes;freeEntry(x)}
    e.bytes=(e.patches||[]).reduce((s,p)=>s+p.w*p.h*4,0)+(e.extra||0);
    this.stack.push(e);this.pos++;this.bytes+=e.bytes;
    if(e.metaBefore)Journal.needFull=true;(e.patches||[]).forEach(p=>Journal.note(p.layer,p));
    while((this.bytes>this.MAXB||this.stack.length>this.MAX)&&this.stack.length>1){const x=this.stack.shift();this.pos--;this.bytes-=x.bytes;freeEntry(x)}
    this.kick();updateUndoUI();docChanged();if(Pop.open==='hist')renderHist();
  },
  undo(){
    if(ShapeEdit.on){ShapeEdit.abort();toast('Forma eliminada',1200);return}
    if(Magic.on){Magic.cancel();closeMagic();return}
    if(Float.cur){Float.cancel();toast('Transformación cancelada');return}
    if(Stroke.live||P.act)return;
    if(!this.pos){toast('No hay nada que deshacer');return}
    if(!this.ready(this.stack[this.pos-1])){this.waitFor(this.stack[this.pos-1],()=>this.undo());return}
    const e=this.stack[--this.pos];this.apply(e,false);if(!this.quiet)toast('Deshacer'+(e.label?': '+e.label:''),1200);this.prefetch();
  },
  redo(){
    if(Float.cur||Stroke.live||Magic.on||P.act)return;
    if(this.pos>=this.stack.length){toast('No hay nada que rehacer');return}
    if(!this.ready(this.stack[this.pos])){this.waitFor(this.stack[this.pos],()=>this.redo());return}
    const e=this.stack[this.pos++];this.apply(e,true);if(!this.quiet)toast('Rehacer'+(e.label?': '+e.label:''),1200);
  },
  apply(e,redo){
    const ps=e.patches||[];
    if(redo){if(e.metaAfter)restoreMeta(e.metaAfter);ps.forEach(swapPatch)}
    else{for(let i=ps.length-1;i>=0;i--)swapPatch(ps[i]);if(e.metaBefore)restoreMeta(e.metaBefore)}
    if(e.metaBefore){fullRecompose();renderLayers();renderOpts();Journal.needFull=true}else ps.forEach(p=>markDirty(p));
    ps.forEach(p=>Journal.note(p.layer,p));
    if(Pop.open==='layers')renderLayersSoon();
    if(Pop.open==='hist'&&!this.going)renderHist();
    updateUndoUI();docChanged();
  }
};
/* Aplica un cambio de píxeles a una capa y lo registra para deshacer */
function commitPixels(L,r,fn,label,compose=true){
  r=rClip(r,doc.w,doc.h);if(!r){fn();return}
  const c=snapRegion(L.canvas,r);fn();
  Hist.push({label,patches:[{layer:L,x:r.x,y:r.y,w:r.w,h:r.h,c}]});
  L.ver++;growBounds(L,r);if(compose)markDirty(r);
}
/* Cambio de estructura de capas, con parches opcionales */
function metaOp(label,fn,extra=0){
  const before=snapMeta();const patches=fn()||[];
  Hist.push({label,metaBefore:before,metaAfter:snapMeta(),patches,extra});
  fullRecompose();renderLayers();
}

/* ===== Operaciones de capa ===== */
const LAYER_BYTES=()=>doc.w*doc.h*4;
/* Capas permitidas según la memoria que ocupa cada una (un lienzo de 2048 px admite 14; uno más pequeño, más) */
function maxLayers(w=doc.w,h=doc.h){return clamp(Math.floor((S.memTier==='alta'?420e6:235e6)/(w*h*4)),5,40)}
const layersMsg=()=>'Máximo '+maxLayers()+' capas en este tamaño de lienzo, para cuidar la memoria del iPad';
/* ¿El equipo puede reservar n lienzos de ese tamaño? (se comprueba escribiendo y leyendo un píxel en cada uno) */
function canAlloc(w,h,n){const L=[];let ok=true;try{for(let i=0;i<n;i++){const c=mkCanvas(w,h),x=c.getContext('2d');L.push(c);x.fillStyle='#fff';x.fillRect(w-2,h-2,2,2);if(x.getImageData(w-1,h-1,1,1).data[3]!==255){ok=false;break}}}catch(e){ok=false}L.forEach(freeCanvas);return ok}
const Layers={
  add(){metaOp('nueva capa',()=>{let n=1;while(doc.layers.some(l=>l.name==='Capa '+n))n++;const L=newLayer('Capa '+n);doc.layers.splice(doc.active+1,0,L);doc.active++},LAYER_BYTES())},
  dup(){const S2=activeLayer();metaOp('duplicar capa',()=>{const L=newLayer(S2.name+' copia',{opacity:S2.opacity,blend:S2.blend,clip:S2.clip,lockAlpha:S2.lockAlpha,bounds:S2.bounds?{...S2.bounds}:null});L.ctx.drawImage(S2.canvas,0,0);doc.layers.splice(doc.active+1,0,L);doc.active++},LAYER_BYTES())},
  del(){
    if(doc.layers.length<2){toast('El dibujo necesita al menos una capa');return}
    if(isLocked(activeLayer()))return;
    metaOp('eliminar capa',()=>{doc.layers.splice(doc.active,1);doc.active=clamp(doc.active-1,0,doc.layers.length-1);if(doc.layers[0].clip)doc.layers[0].clip=false},LAYER_BYTES());
  },
  move(d){const i=doc.active,j=i+d;if(j<0||j>=doc.layers.length)return;metaOp('mover capa',()=>{const L=doc.layers;[L[i],L[j]]=[L[j],L[i]];doc.active=j;if(L[0].clip)L[0].clip=false})},
  mergeDown(){
    const i=doc.active;if(i<1){toast('No hay una capa debajo para combinar');return}
    const U=doc.layers[i],D=doc.layers[i-1];if(isLocked(U)||isLocked(D))return;
    const box=contentBox(U);
    metaOp('combinar capas',()=>{
      let patches=[];
      if(box&&U.visible){
        const r=box,before=snapRegion(D.canvas,r);
        let src=U.canvas,sx=r.x,sy=r.y;
        if(U.clip){const t=mkCanvas(r.w,r.h),a=t.getContext('2d');a.drawImage(U.canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);a.globalCompositeOperation='destination-in';a.drawImage(doc.layers[clipBaseIndex(i)].canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);src=t;sx=0;sy=0}
        D.ctx.save();D.ctx.globalAlpha=U.opacity;D.ctx.globalCompositeOperation=D.lockAlpha?'source-atop':U.blend;D.ctx.drawImage(src,sx,sy,r.w,r.h,r.x,r.y,r.w,r.h);D.ctx.restore();
        if(src!==U.canvas)queueFree(src);
        patches=[{layer:D,x:r.x,y:r.y,w:r.w,h:r.h,c:before}];D.ver++;growBounds(D,r);
      }
      doc.layers.splice(i,1);doc.active=i-1;return patches;
    },LAYER_BYTES());
  },
  clear(){const L=activeLayer();if(isLocked(L))return;const b=contentBox(L);if(!b){toast('La capa ya está vacía');return}commitPixels(L,b,()=>L.ctx.clearRect(b.x,b.y,b.w,b.h),'vaciar capa');L.bounds=null;renderLayers()},
  set(prop,val,label){const L=activeLayer();if(L[prop]===val)return;metaOp(label||'ajuste de capa',()=>{L[prop]=val;if(prop==='clip'&&doc.active===0)L.clip=false})},
  select(i){if(Float.cur)Float.commit();doc.active=clamp(i,0,doc.layers.length-1);renderLayers();updateLayerHint()}
};
