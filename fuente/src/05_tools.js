/* ===== Relleno inteligente ===== */
function dilate(src,w,h,r){
  if(r<=0)return src;
  const t=new Uint8Array(w*h),o=new Uint8Array(w*h);
  for(let y=0;y<h;y++){const b=y*w;let last=-1e9;for(let x=0;x<w;x++){if(src[b+x])last=x;if(x-last<=r)t[b+x]=1}last=1e9;for(let x=w-1;x>=0;x--){if(src[b+x])last=x;if(last-x<=r)t[b+x]=1}}
  for(let x=0;x<w;x++){let last=-1e9;for(let y=0;y<h;y++){if(t[y*w+x])last=y;if(y-last<=r)o[y*w+x]=1}last=1e9;for(let y=h-1;y>=0;y--){if(t[y*w+x])last=y;if(last-y<=r)o[y*w+x]=1}}
  return o;
}
function flood(bar,w,h,sx,sy){
  const out=new Uint8Array(w*h);let x0=w,y0=h,x1=-1,y1=-1,count=0;const st=[sy*w+sx];
  while(st.length){
    const s=st.pop();if(out[s]||bar[s])continue;
    const y=(s/w)|0,x=s-y*w,row=y*w;
    let l=x,r=x;
    while(l>0&&!bar[row+l-1]&&!out[row+l-1])l--;
    while(r<w-1&&!bar[row+r+1]&&!out[row+r+1])r++;
    let up=false,dn=false;
    for(let i=l;i<=r;i++){
      const k=row+i;out[k]=1;count++;
      if(y>0){const u=k-w,ok=!bar[u]&&!out[u];if(ok&&!up)st.push(u);up=ok}
      if(y<h-1){const d=k+w,ok=!bar[d]&&!out[d];if(ok&&!dn)st.push(d);dn=ok}
    }
    if(l<x0)x0=l;if(r>x1)x1=r;if(y<y0)y0=y;if(y>y1)y1=y;
  }
  return{m:out,count,box:x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}};
}
/* Caché de bordes: rellenar varias zonas seguidas no vuelve a leer ni a dilatar la línea */
const FC={key:null,bar:null,dil:null,dilKey:null,src:null,srcKey:null};
function fillBarrier(mode,L,ref,seed){
  const w=doc.w,h=doc.h,N=w*h;
  if(mode==='ref'){
    const k=ref.id+':'+ref.ver;
    if(FC.key!==k){const d=new Uint32Array(ref.ctx.getImageData(0,0,w,h).data.buffer),bar=new Uint8Array(N);for(let i=0;i<N;i++)bar[i]=(d[i]>>>24)>100?1:0;FC.key=k;FC.bar=bar;FC.dil=null;FC.dilKey=null}
    return FC.bar;
  }
  const k=mode==='layer'?'L'+L.id+':'+L.ver:'C'+W.cver;
  if(FC.srcKey!==k){FC.src=(mode==='layer'?L.ctx:W.c).getImageData(0,0,w,h).data;FC.srcKey=k}
  const src=FC.src,j0=seed*4,r0=src[j0],g0=src[j0+1],b0=src[j0+2],a0=src[j0+3],tol=S.fill.tol*2.55,bar=new Uint8Array(N);
  for(let i=0,j=0;i<N;i++,j+=4){const dd=Math.max(Math.abs(src[j]-r0),Math.abs(src[j+1]-g0),Math.abs(src[j+2]-b0),Math.abs(src[j+3]-a0));bar[i]=dd>tol?1:0}
  return bar;
}
function dilatedFor(bar,gap){
  if(!gap)return bar;
  if(bar===FC.bar){const k=FC.key+':'+gap;if(FC.dilKey!==k){FC.dil=dilate(bar,doc.w,doc.h,gap);FC.dilKey=k}return FC.dil}
  return dilate(bar,doc.w,doc.h,gap);
}
function doFill(px,py){
  const L=activeLayer();if(!L.visible){toast('La capa está oculta');return}
  const w=doc.w,h=doc.h;px=Math.floor(px);py=Math.floor(py);if(px<0||py<0||px>=w||py>=h)return;
  let mode=S.fill.sample,ref=null;
  if(mode==='ref'){ref=refLayer();if(!ref){mode='all';toast('No hay capa de referencia: se usa todo el dibujo')}}
  const N=w*h,seed=py*w+px,bar=fillBarrier(mode,L,ref,seed);
  if(bar[seed]){toast(mode==='ref'?'Toca dentro de una zona, no sobre la línea':'Ese punto ya es del color de borde');return}
  const gap=S.fill.gap|0;
  let use=dilatedFor(bar,gap);
  if(use[seed])use=bar; // tocaste muy cerca de la línea: rellena sin cerrar huecos
  const f=flood(use,w,h,px,py);if(!f.box)return;
  const m=f.m,grow=(use===bar?0:gap)+(S.fill.expand|0);
  if(grow>0){
    const box=rClip(rGrow(f.box,grow+1),w,h),g=dilate(m,w,h,grow),lim=use===bar?dilate(bar,w,h,1):use;
    for(let y=box.y;y<box.y+box.h;y++){const o=y*w;for(let x=box.x;x<box.x+box.w;x++){const i=o+x;if(g[i]&&!m[i]&&(lim[i]||bar[i]))m[i]=1}}
  }
  let box=rClip(rGrow(f.box,grow+1),w,h);
  const[r,g,b]=hexToRgb(S.color),img=new ImageData(box.w,box.h),D=new Uint32Array(img.data.buffer),col=(255<<24)|(b<<16)|(g<<8)|r;
  for(let y=0;y<box.h;y++){const so=(y+box.y)*w+box.x,dO=y*box.w;for(let x=0;x<box.w;x++)if(m[so+x])D[dO+x]=col}
  const tmp=mkCanvas(box.w,box.h);tmp.getContext('2d').putImageData(img,0,0);
  let r2=box;if(S.sym)r2=rUnion(box,{x:doc.w-box.x-box.w,y:box.y,w:box.w,h:box.h});
  commitPixels(L,r2,()=>{const c=L.ctx;c.save();c.globalCompositeOperation=L.lockAlpha?'source-atop':'source-over';c.drawImage(tmp,box.x,box.y);if(S.sym){c.translate(doc.w,0);c.scale(-1,1);c.drawImage(tmp,box.x,box.y)}c.restore()},'relleno');
  queueFree(tmp);
  if(mode==='ref'&&f.count>N*.9)toast('El relleno cubrió casi todo: cierra la línea o sube «Huecos»',3200);
  if(Pop.open==='layers')renderLayersSoon();
}

/* ===== Lazo: rellenar, borrar o seleccionar para mover ===== */
const Lasso={pts:null,select:false};
function lassoPath(pts,mirror){const p=new Path2D();pts.forEach((q,i)=>{const x=mirror?doc.w-q.x:q.x;i?p.lineTo(x,q.y):p.moveTo(x,q.y)});p.closePath();return p}
function lassoBox(pts){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y)}return{x:x0-2,y:y0-2,w:x1-x0+4,h:y1-y0+4}}
function lassoEnd(){
  const pts=Lasso.pts;Lasso.pts=null;V.uiDirty=true;
  if(!pts||pts.length<3)return;
  const box=lassoBox(pts);if(box.w*V.s<6||box.h*V.s<6)return;
  const L=activeLayer();if(!L.visible){toast('La capa está oculta');return}
  if(S.lasso==='select'){Float.begin(L,lassoPath(pts),rClip(box,doc.w,doc.h));return}
  const erase=S.lasso==='erase';
  let r=box;if(S.sym)r=rUnion(r,{x:doc.w-box.x-box.w,y:box.y,w:box.w,h:box.h});
  commitPixels(L,r,()=>{const c=L.ctx;c.save();c.globalCompositeOperation=erase?'destination-out':(L.lockAlpha?'source-atop':'source-over');c.fillStyle=S.color;c.fill(lassoPath(pts));if(S.sym)c.fill(lassoPath(pts,true));c.restore()},erase?'borrar con lazo':'relleno con lazo');
  if(Pop.open==='layers')renderLayersSoon();
}

/* ===== Selección flotante y transformar ===== */
const Float={
  cur:null,drag:null,
  begin(L,path,box){
    if(!L.visible){toast('La capa está oculta');return false}
    if(!box){box=contentBox(L);if(!box){toast('La capa está vacía: no hay nada que transformar');return false}}
    const bk=ensureBak();bk.clearRect(0,0,doc.w,doc.h);bk.drawImage(L.canvas,0,0);
    const fc=mkCanvas(box.w,box.h),f=fc.getContext('2d');
    if(path){f.save();f.translate(-box.x,-box.y);f.clip(path);f.drawImage(L.canvas,0,0);f.restore();L.ctx.save();L.ctx.globalCompositeOperation='destination-out';L.ctx.fill(path);L.ctx.restore()}
    else{f.drawImage(L.canvas,box.x,box.y,box.w,box.h,0,0,box.w,box.h);L.ctx.clearRect(box.x,box.y,box.w,box.h)}
    this.cur={layer:L,canvas:fc,w:box.w,h:box.h,cx:box.x+box.w/2,cy:box.y+box.h/2,sx:1,sy:1,rot:0,fh:1,fv:1,orig:{...box},isNew:false,last:{...box}};
    setTool('transform',true);markDirty(box);return true;
  },
  place(L,canvas,cx,cy,scale,label){
    if(this.cur)this.commit();
    if(!L.visible){L.visible=true;renderLayers()}
    const bk=ensureBak();bk.clearRect(0,0,doc.w,doc.h);bk.drawImage(L.canvas,0,0);
    this.cur={layer:L,canvas,w:canvas.width,h:canvas.height,cx,cy,sx:scale,sy:scale,rot:0,fh:1,fv:1,orig:null,isNew:true,last:null,label};
    this.cur.last=this.box();setTool('transform',true);markDirty(this.cur.last);
  },
  corners(f=this.cur){const c=Math.cos(f.rot),s=Math.sin(f.rot),hw=f.w/2*f.sx,hh=f.h/2*f.sy;return[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>({x:f.cx+x*c-y*s,y:f.cy+x*s+y*c}))},
  box(){const p=this.corners();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;p.forEach(q=>{x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);x1=Math.max(x1,q.x);y1=Math.max(y1,q.y)});return{x:x0-3,y:y0-3,w:x1-x0+6,h:y1-y0+6}},
  changed(){const f=this.cur;const b=this.box();markDirty(rUnion(f.last,b));f.last=b;V.uiDirty=true},
  commit(){
    const f=this.cur;if(!f)return;const L=f.layer;
    const u=rClip(rUnion(f.orig,this.box()),doc.w,doc.h);
    this.cur=null;this.drag=null;V.uiDirty=true;
    if(!u){markDirty(f.last);freeBak();updateUndoUI();return}
    const c=L.ctx;c.save();c.globalCompositeOperation=L.lockAlpha&&f.isNew?'source-atop':'source-over';drawFloat(c,f);c.restore();
    const before=snapRegion(W.bak,u);
    Hist.push({label:f.label||'transformar',patches:[{layer:L,x:u.x,y:u.y,w:u.w,h:u.h,c:before}]});
    L.ver++;growBounds(L,u);markDirty(rUnion(u,f.last));freeBak();queueFree(f.canvas);renderOpts();if(Pop.open==='layers')renderLayersSoon();
  },
  cancel(){
    const f=this.cur;if(!f)return;const L=f.layer;this.cur=null;this.drag=null;V.uiDirty=true;
    if(f.orig&&W.bak){const o=f.orig;L.ctx.clearRect(o.x,o.y,o.w,o.h);L.ctx.drawImage(W.bak,o.x,o.y,o.w,o.h,o.x,o.y,o.w,o.h);L.ver++}
    markDirty(rUnion(f.orig,f.last));freeBak();queueFree(f.canvas);renderOpts();updateUndoUI();
  }
};
function drawFloat(c,f){c.save();c.translate(f.cx,f.cy);c.rotate(f.rot);c.scale(f.sx*f.fh,f.sy*f.fv);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(f.canvas,-f.w/2,-f.h/2);c.restore()}
function handlePoints(){
  const f=Float.cur,P=Float.corners(),mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const top=mid(P[0],P[1]);const up={x:Math.sin(f.rot),y:-Math.cos(f.rot)};const off=44/V.s;
  return{c:P,e:[top,mid(P[1],P[2]),mid(P[2],P[3]),mid(P[3],P[0])],rot:{x:top.x+up.x*off,y:top.y+up.y*off},top};
}
function drawHandles(c){
  const px=1/V.s,H=handlePoints(),P=H.c;
  c.save();c.setLineDash([]);
  c.beginPath();P.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();
  c.lineWidth=3*px;c.strokeStyle='rgba(6,38,53,.5)';c.stroke();c.lineWidth=1.5*px;c.strokeStyle='#5ec8f2';c.stroke();
  c.beginPath();c.moveTo(H.top.x,H.top.y);c.lineTo(H.rot.x,H.rot.y);c.stroke();
  const dot=(p,r,fill)=>{c.beginPath();c.arc(p.x,p.y,r*px,0,Math.PI*2);c.fillStyle=fill;c.fill();c.lineWidth=2*px;c.strokeStyle='#5ec8f2';c.stroke()};
  P.forEach(p=>dot(p,9,'#fff'));H.e.forEach(p=>dot(p,6,'#fff'));dot(H.rot,9,'#5ec8f2');
  c.restore();
}
function xformDown(p,scr){
  const f=Float.cur;if(!f)return;
  const H=handlePoints(),dist=q=>{const s=toScr(q.x,q.y);return Math.hypot(s.x-scr.x,s.y-scr.y)};
  const base={p0:p,cx:f.cx,cy:f.cy,sx:f.sx,sy:f.sy,rot:f.rot};
  /* Gana el asa más cercana; en selecciones pequeñas, el centro gana a las asas para poder moverlas */
  let best=null;const take=(d,r,mode,i)=>{if(d<r&&(!best||d<best.d))best={d,mode,i}};
  take(dist(H.rot),26,'rot');H.c.forEach((q,i)=>take(dist(q),26,'scale',i));H.e.forEach((q,i)=>take(dist(q),22,'axis',i));
  if(best&&best.mode!=='rot'&&inQuad(p,H.c)&&dist({x:f.cx,y:f.cy})<best.d)best=null;
  if(!best)Float.drag={...base,mode:'move'};
  else if(best.mode==='rot')Float.drag={...base,mode:'rot',a0:Math.atan2(p.y-f.cy,p.x-f.cx)};
  else if(best.mode==='scale')Float.drag={...base,mode:'scale',d0:Math.max(1,Math.hypot(p.x-f.cx,p.y-f.cy))};
  else{const ax=best.i%2===0?'y':'x';Float.drag={...base,mode:'axis',ax,pr0:proj(p,f,ax)}}
}
function inQuad(p,Q){let sg=0;for(let i=0;i<4;i++){const a=Q[i],b=Q[(i+1)%4],c=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);if(c){const k=Math.sign(c);if(sg&&k!==sg)return false;sg=k}}return true}
function proj(p,f,ax){const c=Math.cos(f.rot),s=Math.sin(f.rot),dx=p.x-f.cx,dy=p.y-f.cy;return ax==='x'?dx*c+dy*s:-dx*s+dy*c}
function xformMove(p){
  const f=Float.cur,d=Float.drag;if(!f||!d)return;
  if(d.mode==='move'){f.cx=d.cx+(p.x-d.p0.x);f.cy=d.cy+(p.y-d.p0.y)}
  else if(d.mode==='scale'){const k=Math.hypot(p.x-f.cx,p.y-f.cy)/d.d0;f.sx=Math.max(.02,d.sx*k);f.sy=Math.max(.02,d.sy*k)}
  else if(d.mode==='axis'){const pr=proj(p,{...f,rot:d.rot,cx:d.cx,cy:d.cy},d.ax);const k=Math.abs(d.pr0)>1?pr/d.pr0:1;if(d.ax==='x')f.sx=clamp(d.sx*k,-50,50)||.02;else f.sy=clamp(d.sy*k,-50,50)||.02}
  else if(d.mode==='rot'){let a=d.rot+Math.atan2(p.y-f.cy,p.x-f.cx)-d.a0;const st=Math.PI/12,n=Math.round(a/st);if(Math.abs(a-n*st)<.045)a=n*st;f.rot=a}
  Float.changed();
}
function xformUp(){Float.drag=null}

/* ===== Piezas de personaje (diseños originales en trazo de caricatura) ===== */
const PINK='#ff8fab';
const ell=(c,x,y,rx,ry)=>{c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2)};
function eye(c,x,lw,col,flip,big){
  c.fillStyle='#fff';c.strokeStyle=col;c.lineWidth=lw;ell(c,x+30,40,26,36);c.fill();c.stroke();
  const px=x+30+(flip?-3:3);c.fillStyle=col;ell(c,px,46,big?18:16,big?25:22);c.fill();
  c.fillStyle='#fff';ell(c,px-6,36,big?8:6.5,big?9:6.5);c.fill();ell(c,px+6,57,3.4,3.4);c.fill();
  if(big){c.beginPath();const sx=px+7,sy=31;c.moveTo(sx,sy-6);c.quadraticCurveTo(sx,sy,sx+6,sy);c.quadraticCurveTo(sx,sy,sx,sy+6);c.quadraticCurveTo(sx,sy,sx-6,sy);c.quadraticCurveTo(sx,sy,sx,sy-6);c.fill()}
}
const PARTS=[
  {id:'ojos',name:'Par de ojos',w:150,h:80,d:(c,lw,col)=>{eye(c,0,lw,col,false);eye(c,90,lw,col,true)}},
  {id:'ojo',name:'Ojo',w:60,h:80,d:(c,lw,col)=>eye(c,0,lw,col,false)},
  {id:'brillo',name:'Ojos brillantes',w:150,h:80,d:(c,lw,col)=>{eye(c,0,lw,col,false,true);eye(c,90,lw,col,true,true)}},
  {id:'feliz',name:'Ojos felices',w:150,h:40,d:(c,lw,col)=>{c.lineWidth=lw*1.5;c.strokeStyle=col;[0,90].forEach(o=>{c.beginPath();c.moveTo(o+6,34);c.quadraticCurveTo(o+30,-6,o+54,34);c.stroke()})}},
  {id:'cerrados',name:'Ojos cerrados',w:150,h:36,d:(c,lw,col)=>{c.lineWidth=lw*1.5;c.strokeStyle=col;[0,90].forEach(o=>{c.beginPath();c.moveTo(o+6,6);c.quadraticCurveTo(o+30,40,o+54,6);c.stroke();c.lineWidth=lw;c.beginPath();if(o){c.moveTo(o+51,13);c.lineTo(o+58,17)}else{c.moveTo(9,13);c.lineTo(2,17)}c.stroke();c.lineWidth=lw*1.5})}},
  {id:'sonrisa',name:'Sonrisa',w:80,h:40,d:(c,lw,col)=>{c.lineWidth=lw*1.3;c.strokeStyle=col;c.beginPath();c.moveTo(8,10);c.quadraticCurveTo(40,46,72,10);c.stroke();c.lineWidth=lw;c.beginPath();c.moveTo(3,4);c.lineTo(10,12);c.moveTo(77,4);c.lineTo(70,12);c.stroke()}},
  {id:'gato',name:'Boca de gato',w:80,h:32,d:(c,lw,col)=>{c.lineWidth=lw*1.3;c.strokeStyle=col;c.beginPath();c.moveTo(6,8);c.quadraticCurveTo(23,32,40,10);c.quadraticCurveTo(57,32,74,8);c.stroke()}},
  {id:'abierta',name:'Boca abierta',w:80,h:60,d:(c,lw,col)=>{const m=new Path2D('M6 8 L74 8 Q72 56 40 56 Q8 56 6 8 Z');c.fillStyle='#5a2333';c.fill(m);c.save();c.clip(m);c.fillStyle=PINK;ell(c,40,56,22,14);c.fill();c.restore();c.lineWidth=lw;c.strokeStyle=col;c.stroke(m)}},
  {id:'colmillos',name:'Colmillos',w:60,h:30,d:(c,lw,col)=>{c.fillStyle='#fff';c.strokeStyle=col;c.lineWidth=lw*.8;[[6,22],[38,54]].forEach(([a,b])=>{c.beginPath();c.moveTo(a,3);c.lineTo(b,3);c.lineTo((a+b)/2,27);c.closePath();c.fill();c.stroke()})}},
  {id:'nariz',name:'Nariz',w:40,h:30,d:(c,lw,col)=>{const p=new Path2D('M5 7 Q20 -1 35 7 Q37 11 22 26 Q20 28 18 26 Q3 11 5 7 Z');c.fillStyle=col;c.fill(p);c.fillStyle='rgba(255,255,255,.75)';ell(c,15,9,5,3);c.fill()}},
  {id:'boton',name:'Nariz botón',w:36,h:28,d:(c,lw,col)=>{c.fillStyle=col;ell(c,18,14,16,12);c.fill();c.fillStyle='rgba(255,255,255,.75)';ell(c,12,9,5,3.5);c.fill()}},
  {id:'orejap',name:'Oreja puntiaguda',w:70,h:92,d:(c,lw,col)=>{c.strokeStyle=col;c.lineWidth=lw;c.beginPath();c.moveTo(6,90);c.bezierCurveTo(8,52,18,16,32,3);c.bezierCurveTo(46,20,62,56,64,90);c.stroke();c.lineWidth=lw*.7;c.beginPath();c.moveTo(20,84);c.bezierCurveTo(23,58,28,36,33,24);c.bezierCurveTo(40,40,48,62,50,84);c.stroke()}},
  {id:'orejar',name:'Oreja redonda',w:72,h:66,d:(c,lw,col)=>{c.strokeStyle=col;c.lineWidth=lw;c.beginPath();c.arc(36,36,30,Math.PI*.78,Math.PI*.22,false);c.stroke();c.lineWidth=lw*.7;c.beginPath();c.arc(36,40,17,Math.PI*.85,Math.PI*.15,false);c.stroke()}},
  {id:'mejillas',name:'Rubor',w:160,h:36,d:(c)=>{c.fillStyle=PINK;c.globalAlpha=.6;ell(c,22,18,20,11);c.fill();ell(c,138,18,20,11);c.fill();c.globalAlpha=1}},
  {id:'destello',name:'Destello',w:52,h:52,d:(c,lw,col)=>{const p=new Path2D('M26 2 Q29 23 50 26 Q29 29 26 50 Q23 29 2 26 Q23 23 26 2 Z');c.fillStyle='#fff';c.fill(p);c.strokeStyle=col;c.lineWidth=lw*.5;c.stroke(p)}}
];
function partCanvas(P,k,lw,col){
  const pad=lw*1.2+4,cw=Math.ceil(P.w*k+pad*2),ch=Math.ceil(P.h*k+pad*2);
  const cv=mkCanvas(cw,ch),c=cv.getContext('2d');
  c.translate(pad,pad);c.scale(k,k);c.lineCap='round';c.lineJoin='round';
  P.d(c,lw/k,col);return cv;
}
function placePart(id){
  const P=PARTS.find(p=>p.id===id);if(!P)return;
  const L=activeLayer();
  const vis=Math.min(V.w-180,V.h-180)/V.s;const target=clamp(vis*.28,40,Math.min(doc.w,doc.h)*.6);
  const k=target/Math.max(P.w,P.h*1.2);
  const lw=Math.max(2,bstate('brush','tinta').size*.9);
  const ink=isDark(S.color)?S.color:'#2a2230';
  const cv=partCanvas(P,k,lw,ink);
  const c=toDoc(V.w/2,V.h/2);
  Float.place(L,cv,clamp(c.x,0,doc.w),clamp(c.y,0,doc.h),1,P.name.toLowerCase());
  Pop.close();toast('Arrastra para mover, usa las esquinas para escalar',2600);
}
function isDark(hex){const[r,g,b]=hexToRgb(hex);return(r*.299+g*.587+b*.114)<110}

/* Pasar guías a la capa Boceto como líneas editables */
function stampGuides(){
  const tpl=doc.guide.tpl;if(tpl==='libre'){toast('Elige primero una plantilla');return}
  let L=findLayer('Boceto');if(!L)L=activeLayer();
  if(!L.visible){L.visible=true}
  commitPixels(L,{x:0,y:0,w:doc.w,h:doc.h},()=>{const c=L.ctx;c.save();c.strokeStyle='#6aa9e0';c.fillStyle='#6aa9e0';c.lineWidth=Math.max(2,Math.min(doc.w,doc.h)/600);c.lineCap='round';drawGuideShapes(c,tpl,doc.w,doc.h,false);c.restore()},'guías al boceto');
  doc.guide.visible=false;Layers.select(doc.layers.indexOf(L));renderGuides();toast('Guías copiadas a la capa '+L.name);
}

/* ===== Pintura mágica: tono, saturación y brillo en tiempo real ===== */
const Magic={
  on:false,targets:[],raf:0,
  open(){
    if(Float.cur)Float.commit();
    const grp=S.magicTarget==='group'?clipGroup(doc.active):[activeLayer()];
    this.targets=[];
    for(const L of grp){const b=contentBox(L);if(b)this.targets.push({L,b,orig:L.ctx.getImageData(b.x,b.y,b.w,b.h),work:new ImageData(b.w,b.h),before:snapRegion(L.canvas,b)})}
    if(!this.targets.length){toast('No hay color que cambiar en esta capa');return false}
    this.on=true;return true;
  },
  preview(h,s,b){
    if(!this.on)return;cancelAnimationFrame(this.raf);
    this.raf=requestAnimationFrame(()=>{
      const M=colorMatrix(h,s);const bb=b/100;
      for(const t of this.targets){applyMatrix(t.orig.data,t.work.data,M,bb);t.L.ctx.putImageData(t.work,t.b.x,t.b.y);markDirty(t.b)}
    });
  },
  apply(){
    if(!this.on)return;cancelAnimationFrame(this.raf);
    const v=magicValues();const M=colorMatrix(v.h,v.s);
    const changed=!!(v.h||v.s||v.b);
    const patches=this.targets.map(t=>{if(changed){applyMatrix(t.orig.data,t.work.data,M,v.b/100);t.L.ctx.putImageData(t.work,t.b.x,t.b.y)}else putRegion(t.L,t.b,t.before);t.L.ver++;markDirty(t.b);return{layer:t.L,x:t.b.x,y:t.b.y,w:t.b.w,h:t.b.h,c:t.before}});
    this.on=false;this.targets=[];
    if(changed)Hist.push({label:'pintura mágica',patches});else patches.forEach(p=>queueFree(p.c));
  },
  cancel(){
    if(!this.on)return;cancelAnimationFrame(this.raf);
    for(const t of this.targets){putRegion(t.L,t.b,t.before);queueFree(t.before);markDirty(t.b)}
    this.on=false;this.targets=[];$('#sheet-magic').hidden=true;placeCursor();
  }
};
function colorMatrix(deg,sat){
  const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const H=[.213+c*.787-s*.213,.715-c*.715-s*.715,.072-c*.072+s*.928,.213-c*.213+s*.143,.715+c*.285+s*.14,.072-c*.072-s*.283,.213-c*.213-s*.787,.715-c*.715+s*.715,.072+c*.928+s*.072];
  const k=1+sat/100;
  const Sm=[.213+.787*k,.715-.715*k,.072-.072*k,.213-.213*k,.715+.285*k,.072-.072*k,.213-.213*k,.715-.715*k,.072+.928*k];
  const R=new Float32Array(9);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)R[i*3+j]=Sm[i*3]*H[j]+Sm[i*3+1]*H[3+j]+Sm[i*3+2]*H[6+j];
  return R;
}
function applyMatrix(src,dst,M,b){
  for(let i=0;i<src.length;i+=4){
    const a=src[i+3];dst[i+3]=a;if(!a){dst[i]=dst[i+1]=dst[i+2]=0;continue}
    const r=src[i],g=src[i+1],bl=src[i+2];
    let R=M[0]*r+M[1]*g+M[2]*bl,G=M[3]*r+M[4]*g+M[5]*bl,B=M[6]*r+M[7]*g+M[8]*bl;
    if(b>0){R+=(255-R)*b;G+=(255-G)*b;B+=(255-B)*b}else if(b<0){R*=1+b;G*=1+b;B*=1+b}
    dst[i]=R;dst[i+1]=G;dst[i+2]=B;
  }
}
const MAGIC_PRESETS=[['Original',0,0,0],['Tono +60°',60,0,0],['Tono +120°',120,0,0],['Opuesto',180,0,0],['Tono −120°',-120,0,0],['Tono −60°',-60,0,0],['Pastel',0,-45,30],['Vibrante',0,55,0],['Sombrío',0,-15,-32],['Fantasma',0,-80,25]];

/* ===== Cuentagotas ===== */
function pickAt(px,py){
  px=Math.floor(px);py=Math.floor(py);if(px<0||py<0||px>=doc.w||py>=doc.h)return null;
  const d=W.c.getImageData(px,py,1,1).data;if(d[3]<8)return doc.paperVisible?doc.paper:null;
  return rgbToHex(d[0],d[1],d[2]);
}
