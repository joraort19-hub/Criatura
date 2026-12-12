/* ===== Documento, capas, composición y deshacer ===== */
const BLENDS=[['source-over','Normal'],['multiply','Multiplicar'],['screen','Trama'],['overlay','Superponer'],['soft-light','Luz suave'],['color-dodge','Sobreexponer'],['lighter','Añadir'],['color','Color']];
const blendName=b=>(BLENDS.find(x=>x[0]===b)||BLENDS[0])[1];
let doc=null;
const W={comp:null,c:null,bak:null,bkc:null,st:null,w:0,h:0};

/* Lienzos auxiliares del tamaño de la zona que cambia (evita copiar lienzos completos en cada cuadro) */
const SCR={};
function scratch(k,w,h){
  let o=SCR[k];
  if(!o||o.c.width<w||o.c.height<h){const nw=Math.max(w,o?o.c.width:0,64),nh=Math.max(h,o?o.c.height:0,64);const c=mkCanvas(nw,nh);o=SCR[k]={c,x:c.getContext('2d')}}
  const x=o.x;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);return o;
}
/* Búfer del trazo en mosaicos de 256 px: solo se tocan los mosaicos por donde pasa el pincel */
const TS=256;
class Tiles{
  constructor(w,h){this.w=w;this.h=h;this.nx=Math.ceil(w/TS);this.ny=Math.ceil(h/TS);this.t=new Array(this.nx*this.ny).fill(null)}
  each(r,make,fn){
    const i0=clamp(Math.floor(r.x/TS),0,this.nx-1),i1=clamp(Math.floor((r.x+r.w-1)/TS),0,this.nx-1),j0=clamp(Math.floor(r.y/TS),0,this.ny-1),j1=clamp(Math.floor((r.y+r.h-1)/TS),0,this.ny-1);
    if(r.x+r.w<=0||r.y+r.h<=0||r.x>=this.w||r.y>=this.h)return;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      let t=this.t[j*this.nx+i];
      if(!t){if(!make)continue;const c=mkCanvas(TS,TS);t=this.t[j*this.nx+i]={c,x:c.getContext('2d'),tx:i*TS,ty:j*TS}}
      fn(t);
    }
  }
  dab(box,fn){this.each(box,true,t=>{t.x.setTransform(1,0,0,1,-t.tx,-t.ty);fn(t.x)})}
  clear(r){if(!r)return;this.each(r,false,t=>{t.x.setTransform(1,0,0,1,0,0);t.x.clearRect(r.x-t.tx,r.y-t.ty,r.w,r.h)})}
  drawTo(x,r,ox,oy){this.each(r,false,t=>{const ax=Math.max(r.x,t.tx),ay=Math.max(r.y,t.ty),bx=Math.min(r.x+r.w,t.tx+TS),by=Math.min(r.y+r.h,t.ty+TS);if(bx>ax&&by>ay)x.drawImage(t.c,ax-t.tx,ay-t.ty,bx-ax,by-ay,ax-ox,ay-oy,bx-ax,by-ay)})}
}

function allocWork(){
  W.st=new Tiles(doc.w,doc.h);
  if(W.w===doc.w&&W.h===doc.h)return;
  W.w=doc.w;W.h=doc.h;
  W.comp=mkCanvas(doc.w,doc.h);W.c=W.comp.getContext('2d');
  W.bak=mkCanvas(doc.w,doc.h);W.bkc=W.bak.getContext('2d'); // respaldo para transformar
}
function newLayer(name,o={}){const c=mkCanvas(doc.w,doc.h);return Object.assign({id:uid(),name,canvas:c,ctx:c.getContext('2d'),visible:true,opacity:1,blend:'source-over',clip:false,lockAlpha:false,ref:false,ver:1,saved:0,blob:null,thumbVer:0},o)}
const activeLayer=()=>doc.layers[doc.active];
function touchLayer(L){L.ver++;docChanged()}
function makeDoc({name,w,h,paper,paperVisible,tpl}){
  doc={id:uid(),name,w,h,paper,paperVisible,layers:[],active:0,guide:{tpl:tpl||'libre',opacity:.6,visible:tpl&&tpl!=='libre'},created:Date.now(),updated:Date.now()};
  allocWork();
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
    c.globalCompositeOperation=st.erase?'destination-out':(L.lockAlpha?'source-atop':'source-over');
    c.drawImage(s.c,r.x-s.ox,r.y-s.oy,r.w,r.h,0,0,r.w,r.h);
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  return{c:b.c,ox:r.x,oy:r.y};
}
/* Trazo del rectángulo r (con grano de papel fijo al documento en lápiz y crayón) */
function strokeSource(st,r){
  const g=scratch('g',r.w,r.h);
  W.st.drawTo(g.x,r,r.x,r.y);
  if(st.B.grain){g.x.save();g.x.globalCompositeOperation='destination-in';g.x.translate(-r.x,-r.y);g.x.fillStyle=grainPattern(g.x,st.B.grain);g.x.fillRect(r.x,r.y,r.w,r.h);g.x.restore()}
  return{c:g.c,ox:r.x,oy:r.y};
}
const dI=(c,s,r)=>c.drawImage(s.c,r.x-s.ox,r.y-s.oy,r.w,r.h,r.x,r.y,r.w,r.h);

/* Compone un rectángulo del documento en el destino (por defecto, la caché de composición) */
function composeRect(r,dst=W.c,paper=doc.paperVisible){
  r=rClip(r,doc.w,doc.h);if(!r)return;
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
    if(B.visible&&B.opacity>0){
      const bs=layerSrc(B,r);
      c.globalAlpha=B.opacity;c.globalCompositeOperation=B.blend;dI(c,bs,r);
      for(let k=i+1;k<j;k++){
        const K=Ls[k];if(!K.visible||K.opacity<=0)continue;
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
function fullRecompose(){V.pending=null;composeRect({x:0,y:0,w:doc.w,h:doc.h});V.dirty=true}
function markDirty(r){if(!r)return;V.pending=rUnion(V.pending,r);V.dirty=true}
function flatten(paper){const c=mkCanvas(doc.w,doc.h);composeRect({x:0,y:0,w:doc.w,h:doc.h},c.getContext('2d'),paper);return c}

/* Caja del contenido no transparente de una capa */
function contentBox(L){
  const w=doc.w,h=doc.h,d=new Uint32Array(L.ctx.getImageData(0,0,w,h).data.buffer);
  let y0=-1,y1=-1,x0=w,x1=-1;
  for(let y=0;y<h;y++){const o=y*w;for(let x=0;x<w;x++)if(d[o+x]>>>24){if(y0<0)y0=y;y1=y;if(x<x0)x0=x;break}}
  if(y0<0)return null;
  for(let y=y0;y<=y1;y++){const o=y*w;for(let x=w-1;x>x1;x--)if(d[o+x]>>>24){x1=x;break}for(let x=0;x<x0;x++)if(d[o+x]>>>24){x0=x;break}}
  return{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}

/* ===== Historial por parches ===== */
const META=['name','opacity','blend','clip','lockAlpha','ref'];
function snapMeta(){return{active:doc.active,paper:doc.paper,layers:doc.layers.map(l=>{const o={l};META.forEach(k=>o[k]=l[k]);return o})}}
function restoreMeta(m){doc.layers=m.layers.map(o=>{META.forEach(k=>o.l[k]=o[k]);return o.l});doc.active=clamp(m.active,0,doc.layers.length-1);doc.paper=m.paper}
const Hist={
  stack:[],pos:0,bytes:0,MAXB:450e6,MAX:120,
  reset(){this.stack=[];this.pos=0;this.bytes=0;updateUndoUI()},
  push(e){
    while(this.stack.length>this.pos){const x=this.stack.pop();this.bytes-=x.bytes}
    e.bytes=(e.patches||[]).reduce((s,p)=>s+p.before.data.length+p.after.data.length,0);
    this.stack.push(e);this.pos++;this.bytes+=e.bytes;
    while((this.bytes>this.MAXB||this.stack.length>this.MAX)&&this.stack.length>1){const x=this.stack.shift();this.pos--;this.bytes-=x.bytes}
    updateUndoUI();docChanged();
  },
  undo(){
    if(Magic.on){Magic.cancel();return}
    if(Float.cur){Float.cancel();toast('Transformación cancelada');return}
    if(Stroke.live)return;
    if(!this.pos){toast('No hay nada que deshacer');return}
    const e=this.stack[--this.pos];this.apply(e,false);toast('Deshacer'+(e.label?': '+e.label:''),1200);
  },
  redo(){
    if(Float.cur||Stroke.live||Magic.on)return;
    if(this.pos>=this.stack.length){toast('No hay nada que rehacer');return}
    const e=this.stack[this.pos++];this.apply(e,true);toast('Rehacer'+(e.label?': '+e.label:''),1200);
  },
  apply(e,redo){
    const ps=e.patches||[];
    if(redo){if(e.metaAfter)restoreMeta(e.metaAfter);ps.forEach(p=>putPatch(p,p.after))}
    else{for(let i=ps.length-1;i>=0;i--)putPatch(ps[i],ps[i].before);if(e.metaBefore)restoreMeta(e.metaBefore)}
    if(e.metaBefore){fullRecompose();renderLayers()}else ps.forEach(p=>markDirty({x:p.x,y:p.y,w:p.before.width,h:p.before.height}));
    if(Pop.open==='layers')renderLayers();
    updateUndoUI();docChanged();
  }
};
function putPatch(p,data){p.layer.ctx.putImageData(data,p.x,p.y);p.layer.ver++}
function grab(L,r){return L.ctx.getImageData(r.x,r.y,r.w,r.h)}
/* Aplica un cambio de píxeles a una capa y lo registra para deshacer */
function commitPixels(L,r,fn,label){
  r=rClip(r,doc.w,doc.h);if(!r){fn();return}
  const before=grab(L,r);fn();const after=grab(L,r);
  Hist.push({label,patches:[{layer:L,x:r.x,y:r.y,before,after}]});
  L.ver++;markDirty(r);
}
/* Cambio de estructura de capas, con parches opcionales */
function metaOp(label,fn){
  const before=snapMeta();const patches=fn()||[];
  Hist.push({label,metaBefore:before,metaAfter:snapMeta(),patches});
  fullRecompose();renderLayers();
}

/* ===== Operaciones de capa ===== */
const Layers={
  add(){metaOp('nueva capa',()=>{let n=1;while(doc.layers.some(l=>l.name==='Capa '+n))n++;const L=newLayer('Capa '+n);doc.layers.splice(doc.active+1,0,L);doc.active++})},
  dup(){const S=activeLayer();metaOp('duplicar capa',()=>{const L=newLayer(S.name+' copia',{opacity:S.opacity,blend:S.blend,clip:S.clip,lockAlpha:S.lockAlpha});L.ctx.drawImage(S.canvas,0,0);doc.layers.splice(doc.active+1,0,L);doc.active++})},
  del(){
    if(doc.layers.length<2){toast('El dibujo necesita al menos una capa');return}
    metaOp('eliminar capa',()=>{doc.layers.splice(doc.active,1);doc.active=clamp(doc.active-1,0,doc.layers.length-1);if(doc.layers[0].clip)doc.layers[0].clip=false});
  },
  move(d){const i=doc.active,j=i+d;if(j<0||j>=doc.layers.length)return;metaOp('mover capa',()=>{const L=doc.layers;[L[i],L[j]]=[L[j],L[i]];doc.active=j;if(L[0].clip)L[0].clip=false})},
  mergeDown(){
    const i=doc.active;if(i<1){toast('No hay una capa debajo para combinar');return}
    const U=doc.layers[i],D=doc.layers[i-1];
    const box=contentBox(U);
    metaOp('combinar capas',()=>{
      let patches=[];
      if(box&&U.visible){
        const r=box,before=grab(D,r);
        let src=U.canvas;
        if(U.clip){const t=mkCanvas(doc.w,doc.h),a=t.getContext('2d');a.drawImage(U.canvas,0,0);a.globalCompositeOperation='destination-in';a.drawImage(doc.layers[clipBaseIndex(i)].canvas,0,0);src=t}
        D.ctx.save();D.ctx.globalAlpha=U.opacity;D.ctx.globalCompositeOperation=D.lockAlpha?'source-atop':U.blend;D.ctx.drawImage(src,0,0);D.ctx.restore();
        patches=[{layer:D,x:r.x,y:r.y,before,after:grab(D,r)}];D.ver++;
      }
      doc.layers.splice(i,1);doc.active=i-1;return patches;
    });
  },
  clear(){const L=activeLayer();const b=contentBox(L);if(!b){toast('La capa ya está vacía');return}commitPixels(L,b,()=>L.ctx.clearRect(b.x,b.y,b.w,b.h),'vaciar capa');renderLayers()},
  set(prop,val,label){const L=activeLayer();if(L[prop]===val)return;metaOp(label||'ajuste de capa',()=>{L[prop]=val;if(prop==='clip'&&doc.active===0)L.clip=false})},
  select(i){if(Float.cur)Float.commit();doc.active=clamp(i,0,doc.layers.length-1);renderLayers();updateLayerHint()}
};
