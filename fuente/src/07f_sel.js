/* ===== Selección y capas: lazo por puntos, sumar y restar, distorsionar, copiar y pegar, reordenar y candado ===== */
const lockedMsg=L=>{toast('La capa «'+L.name+'» está bloqueada. Quita el candado en Capas para cambiarla.',2600);return true};
const isLocked=L=>!!(L&&L.locked)&&lockedMsg(L);

/* Selección acumulada (sumar y restar trazos de lazo antes de moverla) */
const Sel={paths:[],
  clear(){if(this.paths.length){this.paths=[];V.uiDirty=true}},
  box(){let b=null;for(const p of this.paths)if(!p.sub)b=rUnion(b,lassoBox(p.pts));return b&&rClip(b,doc.w,doc.h)},
  mask(box){const m=mkCanvas(box.w,box.h),c=m.getContext('2d');c.translate(-box.x,-box.y);c.fillStyle='#000';for(const p of this.paths){c.globalCompositeOperation=p.sub?'destination-out':'source-over';c.fill(lassoPath(p.pts))}return m},
  go(){
    const L=activeLayer();if(!this.paths.length)return false;if(!L.visible){toast('La capa está oculta');return false}if(isLocked(L))return false;
    const box=this.box();if(!box){this.clear();return false}
    const m=this.mask(box);this.paths=[];V.uiDirty=true;
    return Float.begin(L,null,box,m);
  }
};
function lassoPathM(pts,M){const p=new Path2D();pts.forEach((q,i)=>{const x=M?M.a*q.x+M.c*q.y+M.e:q.x,y=M?M.b*q.x+M.d*q.y+M.f:q.y;i?p.lineTo(x,y):p.moveTo(x,y)});p.closePath();return p}
function polyCancel(){if(Lasso.polyOn){Lasso.polyOn=false;Lasso.pts=null;V.uiDirty=true;renderOpts()}}

/* Distorsión por esquinas: la imagen se dibuja como una malla de triángulos con perspectiva */
function homography(q){
  const[p0,p1,p2,p3]=q,dx1=p1.x-p2.x,dx2=p3.x-p2.x,sx=p0.x-p1.x+p2.x-p3.x,dy1=p1.y-p2.y,dy2=p3.y-p2.y,sy=p0.y-p1.y+p2.y-p3.y,den=dx1*dy2-dx2*dy1;
  let g=0,h=0;if(Math.abs(den)>1e-9&&(Math.abs(sx)>1e-9||Math.abs(sy)>1e-9)){g=(sx*dy2-dx2*sy)/den;h=(dx1*sy-sx*dy1)/den}
  const a=p1.x-p0.x+g*p1.x,b=p3.x-p0.x+h*p3.x,c=p0.x,d=p1.y-p0.y+g*p1.y,e=p3.y-p0.y+h*p3.y,f=p0.y;
  return(u,v)=>{const w=g*u+h*v+1;return{x:(a*u+b*v+c)/w,y:(d*u+e*v+f)/w}};
}
function drawQuad(c,img,quad){
  const H=homography(quad),N=12,w=img.width,h=img.height,G=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)G.push(H(i/N,j/N));
  const tri=(s0,s1,s2,d0,d1,d2)=>{
    const den=(s1.x-s0.x)*(s2.y-s0.y)-(s2.x-s0.x)*(s1.y-s0.y);if(Math.abs(den)<1e-9)return;
    const a=((d1.x-d0.x)*(s2.y-s0.y)-(d2.x-d0.x)*(s1.y-s0.y))/den,cc=((d2.x-d0.x)*(s1.x-s0.x)-(d1.x-d0.x)*(s2.x-s0.x))/den;
    const b=((d1.y-d0.y)*(s2.y-s0.y)-(d2.y-d0.y)*(s1.y-s0.y))/den,d=((d2.y-d0.y)*(s1.x-s0.x)-(d1.y-d0.y)*(s2.x-s0.x))/den;
    const e=d0.x-a*s0.x-cc*s0.y,f=d0.y-b*s0.x-d*s0.y,mx=(d0.x+d1.x+d2.x)/3,my=(d0.y+d1.y+d2.y)/3,ex=p=>{const dx=p.x-mx,dy=p.y-my,l=Math.hypot(dx,dy)||1;return[p.x+dx/l*1.8,p.y+dy/l*1.8]};
    c.save();c.beginPath();c.moveTo(...ex(d0));c.lineTo(...ex(d1));c.lineTo(...ex(d2));c.closePath();c.clip();c.transform(a,b,cc,d,e,f);c.drawImage(img,0,0);c.restore();
  };
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const k=j*(N+1)+i,d00=G[k],d10=G[k+1],d01=G[k+N+1],d11=G[k+N+2],x0=i/N*w,x1=(i+1)/N*w,y0=j/N*h,y1=(j+1)/N*h;
    tri({x:x0,y:y0},{x:x1,y:y0},{x:x0,y:y1},d00,d10,d01);tri({x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1},d10,d11,d01);
  }
}
function quadOf(f){const c=Math.cos(f.rot),s=Math.sin(f.rot),hw=f.w/2*f.sx*f.fh,hh=f.h/2*f.sy*f.fv;return[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([x,y])=>({x:f.cx+x*c-y*s,y:f.cy+x*s+y*c}))}
function toggleDistort(){const f=Float.cur;if(!f)return;if(f.quad){f.quad=null;toast('Distorsión quitada')}else{f.quad=quadOf(f);toast('Arrastra cada esquina para deformar o dar perspectiva',2400)}Float.changed();renderOpts()}

/* Copiar y pegar: el recorte se conserva al cambiar de capa y de personaje */
const Clip={c:null,
  async copy(){
    let src=null;
    if(Float.cur){const f=Float.cur,b=rClip(Float.box(),doc.w,doc.h);if(b){src=mkCanvas(b.w,b.h);const x=src.getContext('2d');x.translate(-b.x,-b.y);drawFloat(x,f)}}
    else{const L=activeLayer(),b=contentBox(L);if(b){src=mkCanvas(b.w,b.h);src.getContext('2d').drawImage(L.canvas,b.x,b.y,b.w,b.h,0,0,b.w,b.h)}}
    if(!src){toast('No hay nada que copiar en esta capa');return false}
    this.c=src;toast('Copiado: puedes pegarlo en otra capa o en otro personaje',2400);
    try{await DB.kset('clip',{w:src.width,h:src.height,px:await Enc.raw(src,{x:0,y:0,w:src.width,h:src.height})})}catch(e){console.warn(e)}
    return true;
  },
  async paste(){
    if(!this.c){try{const v=await DB.kget('clip',null);if(v&&v.px){const c=mkCanvas(v.w,v.h);await drawStored(v.px,c.getContext('2d'),0,0);this.c=c}}catch(e){}}
    if(!this.c){toast('Todavía no has copiado nada');return false}
    const L=activeLayer();if(isLocked(L))return false;
    if(Float.cur)Float.commit();
    const cp=mkCanvas(this.c.width,this.c.height);cp.getContext('2d').drawImage(this.c,0,0);
    const ctr=toDoc(V.w/2,V.h/2),k=Math.min(1,doc.w*.9/cp.width,doc.h*.9/cp.height);
    /* a tamaño real se coloca en píxeles enteros para que no pierda nitidez */
    const px=clamp(ctr.x,0,doc.w),py=clamp(ctr.y,0,doc.h),cx=k===1?Math.round(px-cp.width/2)+cp.width/2:px,cy=k===1?Math.round(py-cp.height/2)+cp.height/2:py;
    Float.place(L,cp,cx,cy,k,'pegar');
    toast('Pegado: muévelo y toca Aplicar',2000);return true;
  }
};
Layers.moveTo=function(i,j){j=clamp(j,0,doc.layers.length-1);if(i===j||i<0||i>=doc.layers.length)return false;metaOp('mover capa',()=>{const L=doc.layers,x=L.splice(i,1)[0];L.splice(j,0,x);doc.active=j;if(L[0].clip)L[0].clip=false});return true};
/* Reordenar capas arrastrando la miniatura */
function bindLayerDrag(){
  const list=$('#l-list');let d=null;
  const rowOf=i=>{const cv=$(`canvas[data-th="${i}"]`,list);return cv&&cv.closest('.lr')};
  list.addEventListener('pointerdown',e=>{const cv=e.target.closest('canvas[data-th]');if(!cv||!doc)return;const row=cv.closest('.lr');d={i:+cv.dataset.th,y0:e.clientY,row,on:false,h:row.getBoundingClientRect().height+4,n:0};try{list.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
  list.addEventListener('pointermove',e=>{
    if(!d)return;const dy=e.clientY-d.y0;
    if(!d.on&&Math.abs(dy)>8){d.on=true;if(S.layerOpts){S.layerOpts=false;renderLayers();d.row=rowOf(d.i)}if(d.row)d.row.classList.add('dragging')}
    if(d.on&&d.row){d.row.style.transform=`translateY(${dy}px)`;d.n=Math.round(dy/d.h);const j=clamp(d.i-d.n,0,doc.layers.length-1);$$('.lr',list).forEach(r=>r.classList.remove('drop'));const t=rowOf(j);if(t&&j!==d.i)t.classList.add('drop')}
  });
  const end=e=>{if(!d)return;const x=d;d=null;if(!x.on){if(e.type==='pointerup'&&doc.active!==x.i){Layers.select(x.i);S.layerOpts=false;renderLayers()}return}
    const j=clamp(x.i-x.n,0,doc.layers.length-1);if(e.type==='pointerup'&&j!==x.i)Layers.moveTo(x.i,j);else renderLayers()};
  list.addEventListener('pointerup',end);list.addEventListener('pointercancel',end);
}
addEventListener('keydown',e=>{
  if($('#studio').hidden||!$('#modal').hidden||!doc)return;if(e.target.matches&&e.target.matches('input,textarea,select'))return;
  const k=e.key.toLowerCase();if(!(e.metaKey||e.ctrlKey))return;
  if(k==='c'){e.preventDefault();Clip.copy()}else if(k==='v'){e.preventDefault();Clip.paste()}
});

function saveUserPart(){toast('Disponible en un momento')}
