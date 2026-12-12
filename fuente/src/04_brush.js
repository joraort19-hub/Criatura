/* ===== Pinceles y motor de trazo ===== */
const BRUSHES=[
  {id:'tinta',name:'Tinta caricatura',desc:'Línea con puntas afiladas',tip:'round',size:10,opacity:1,spacing:.05,pSize:.92,pOpa:0,min:.06,stream:.5,taper:true},
  {id:'pluma',name:'Pluma fina',desc:'Detalles, pelaje y brillos',tip:'round',size:4,opacity:1,spacing:.06,pSize:.8,pOpa:0,min:.14,stream:.42,taper:true},
  {id:'rotulador',name:'Rotulador',desc:'Contorno de grosor parejo',tip:'round',size:12,opacity:1,spacing:.05,pSize:.12,pOpa:0,min:.86,stream:.42,taper:false},
  {id:'boceto',name:'Lápiz de boceto',desc:'Grano de papel para bocetar',tip:'soft',hard:.55,grain:1,size:8,opacity:.9,spacing:.09,pSize:.45,pOpa:.8,min:.4,stream:.12,taper:false},
  {id:'pincel',name:'Pincel de color',desc:'Color plano de borde limpio',tip:'round',size:36,opacity:1,spacing:.05,pSize:.35,pOpa:0,min:.5,stream:.15,taper:false},
  {id:'crayon',name:'Crayón',desc:'Textura de cera para color',tip:'soft',hard:.85,grain:2,size:26,opacity:1,spacing:.07,pSize:.3,pOpa:.45,min:.6,stream:.1,taper:false},
  {id:'aero',name:'Aerógrafo',desc:'Degradados y brillos suaves',tip:'soft',hard:0,size:130,opacity:.6,spacing:.06,pSize:.25,pOpa:.85,min:.5,stream:.05,taper:false,flow:.1}
];
const brushById=id=>BRUSHES.find(b=>b.id===id)||BRUSHES[0];
const BS=lsGet('bstate',{});
function bstate(mode,id){
  const k=mode+':'+id;
  if(!BS[k]){const B=brushById(id);BS[k]={size:mode==='erase'?Math.max(B.size,24):B.size,opacity:mode==='erase'?1:B.opacity,stream:B.stream,taper:B.taper}}
  return BS[k];
}
const toolMode=()=>S.tool==='eraser'?'erase':'brush';
const curBrushId=()=>S.tool==='eraser'?S.eraserBrush:S.brush;
const curBrushState=()=>bstate(toolMode(),curBrushId());
const saveBS=()=>lsSet('bstate',BS);

/* Puntas: círculo duro o suave, coloreadas y guardadas en caché */
const tipCache=new Map();
function softTip(col,hard){
  const k=col+'|'+hard;let t=tipCache.get(k);if(t)return t;
  if(tipCache.size>40)tipCache.clear();
  t=mkCanvas(128,128);const x=t.getContext('2d'),[r,g,b]=hexToRgb(col);
  const gr=x.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,`rgba(${r},${g},${b},1)`);gr.addColorStop(clamp(hard,0,.98),`rgba(${r},${g},${b},${hard>0?1:.5})`);
  if(hard<=0)gr.addColorStop(.55,`rgba(${r},${g},${b},.28)`);
  gr.addColorStop(1,`rgba(${r},${g},${b},0)`);
  x.fillStyle=gr;x.fillRect(0,0,128,128);tipCache.set(k,t);return t;
}
/* Grano de papel procedimental: 1 fino (lápiz), 2 grueso (crayón) */
const grainTex={};
function grainPattern(c,kind){
  let t=grainTex[kind];
  if(!t){
    const n=256;t=mkCanvas(n,n);const x=t.getContext('2d');const im=x.createImageData(n,n);
    let seed=kind*977+13;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
    const base=new Float32Array(n*n);for(let i=0;i<n*n;i++)base[i]=rnd();
    // suavizado ligero para que el grano tenga cuerpo
    const sm=new Float32Array(n*n),R=kind===2?2:1;
    for(let y=0;y<n;y++)for(let xx=0;xx<n;xx++){let s=0,c2=0;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){s+=base[((y+dy+n)%n)*n+((xx+dx+n)%n)];c2++}sm[y*n+xx]=s/c2}
    const lo=kind===2?.42:.38,hi=kind===2?.56:.6;
    for(let i=0;i<n*n;i++){const v=clamp((sm[i]-lo)/(hi-lo),0,1);const a=kind===2?(.15+.85*v):(.3+.7*v);im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=0;im.data[i*4+3]=Math.round(a*255)}
    x.putImageData(im,0,0);grainTex[kind]=t;
  }
  return c.createPattern(t,'repeat');
}

/* ===== Trazo ===== */
const Stroke={live:null};
function pressureOf(e,speed){
  if(e.pointerType==='pen')return clamp(Math.pow(e.pressure||0,S.curve),0,1);
  return clamp(1.04-speed*.32,.42,1); // ratón y dedo: la velocidad afina la línea
}
function strokeBegin(pt,erase){
  const L=activeLayer();
  const id=erase?S.eraserBrush:S.brush,B=brushById(id),st=bstate(erase?'erase':'brush',id);
  Stroke.live={layer:L,B,size:st.size,opacity:st.opacity,stream:st.stream,taper:st.taper&&!erase,erase,color:S.color,pts:[],sm:{x:pt.x,y:pt.y,p:pt.p},raw:pt,residual:Infinity,bbox:null,frame:null,sym:S.sym,final:false,T:0,locked:false};
  addPoint(Stroke.live,{x:pt.x,y:pt.y,p:pt.p});
}
function strokeMove(pt){
  const s=Stroke.live;if(!s||s.locked)return;
  s.raw=pt;
  const R=s.stream*30/V.s; // estabilizador de cuerda: la tinta sigue al lápiz a distancia fija
  const dx=pt.x-s.sm.x,dy=pt.y-s.sm.y,d=Math.hypot(dx,dy);
  s.sm.p=lerp(s.sm.p,pt.p,.45);
  if(d>R){const k=(d-R)/d;s.sm.x+=dx*k;s.sm.y+=dy*k;addPoint(s,{x:s.sm.x,y:s.sm.y,p:s.sm.p})}
}
function addPoint(s,pt){
  const P=s.pts;
  if(P.length){const q=P[P.length-1];const d=Math.hypot(pt.x-q.x,pt.y-q.y);if(d<.35){q.p=Math.max(q.p,pt.p);return}pt.len=q.len+d}else pt.len=0;
  P.push(pt);
  if(P.length>=3)drawSeg(s,P.length-3);
}
function drawSeg(s,i){
  const P=s.pts,p1=P[i],p2=P[i+1];if(!p2)return;
  const p0=P[i-1]||p1,p3=P[i+2]||p2;
  const L=p2.len-p1.len,steps=Math.max(1,Math.ceil(L/1.5));
  const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)};
  let ax=p1.x,ay=p1.y,ap=p1.p,al=p1.len;
  for(let k=1;k<=steps;k++){
    const t=k/steps;
    const bx=cr(p0.x,p1.x,p2.x,p3.x,t),by=cr(p0.y,p1.y,p2.y,p3.y,t),bp=lerp(p1.p,p2.p,t),bl=lerp(p1.len,p2.len,t);
    const seg=Math.hypot(bx-ax,by-ay);
    if(s.residual===Infinity){stamp(s,ax,ay,ap,al);s.residual=0}
    let pos=0;
    while(seg>0){
      const f0=pos/seg,pr=lerp(ap,bp,f0),ln=lerp(al,bl,f0);
      const sp=Math.max(.5,dabSize(s,pr,ln)*2*s.B.spacing);
      const need=sp-s.residual;
      if(pos+need>seg){s.residual+=seg-pos;break}
      pos+=need;s.residual=0;
      const f=pos/seg;stamp(s,lerp(ax,bx,f),lerp(ay,by,f),lerp(ap,bp,f),lerp(al,bl,f));
    }
    ax=bx;ay=by;ap=bp;al=bl;
  }
}
function dabSize(s,p,len){
  const B=s.B;let f=Math.max(B.min,lerp(1,p,B.pSize));
  if(s.taper){
    const T=s.final?s.T:Infinity;
    const Ls=Math.min(s.size*3.2,s.final?T*.4:Infinity);
    if(len<Ls)f*=.12+.88*Math.pow(len/Ls,.55);
    if(s.final){const Le=Math.min(s.size*4.2,T*.42),rem=T-len;if(rem<Le)f*=.12+.88*Math.pow(Math.max(0,rem)/Le,.55)}
  }
  return Math.max(.45,s.size/2*f);
}
function stamp(s,x,y,p,len){
  const B=s.B,r=dabSize(s,p,len);
  const a=clamp((B.pOpa?lerp(1,p,B.pOpa):1)*(B.flow||1),0,1);
  const col=s.erase?'#000000':s.color,tip=B.tip==='round'?null:softTip(col,B.hard);
  const one=(xx)=>{
    const box={x:xx-r-2,y:y-r-2,w:r*2+4,h:r*2+4};
    (s.target||W.st).dab(box,c=>{c.globalAlpha=a;if(tip)c.drawImage(tip,xx-r,y-r,r*2,r*2);else{c.fillStyle=col;c.beginPath();c.arc(xx,y,r,0,Math.PI*2);c.fill()}});
    s.bbox=rUnion(s.bbox,box);s.frame=rUnion(s.frame,box);
  };
  one(x);if(s.sym)one(doc.w-x);
}
function strokeFlush(){const s=Stroke.live;if(s&&s.frame){markDirty(s.frame);s.frame=null}}
function strokeRender(s){ // vuelve a dibujar todo el trazo (puntas finales o forma rápida)
  if(s.bbox){W.st.clear(rGrow(s.bbox,2));markDirty(s.bbox)}
  s.residual=Infinity;const P=s.pts;
  if(P.length===1)stamp(s,P[0].x,P[0].y,P[0].p,0);else for(let i=0;i<P.length-1;i++)drawSeg(s,i);
  strokeFlush();
}
function strokeEnd(){
  const s=Stroke.live;if(!s)return;
  if(!s.locked){
    const r=s.raw;if(Math.hypot(r.x-s.sm.x,r.y-s.sm.y)>.5)addPoint(s,{x:r.x,y:r.y,p:s.sm.p});
    const P=s.pts;
    if(P.length===1)stamp(s,P[0].x,P[0].y,P[0].p,0);
    else{drawSeg(s,P.length-2);if(s.taper){s.final=true;s.T=P[P.length-1].len;strokeRender(s)}}
  }
  strokeFlush();
  const L=s.layer,box=rClip(s.bbox,doc.w,doc.h);
  if(box){
    commitPixels(L,box,()=>{const c=L.ctx;c.save();c.globalAlpha=s.opacity;c.globalCompositeOperation=s.erase?'destination-out':(L.lockAlpha?'source-atop':'source-over');
      const T=512;for(let y=box.y;y<box.y+box.h;y+=T)for(let x=box.x;x<box.x+box.w;x+=T){const r={x,y,w:Math.min(T,box.x+box.w-x),h:Math.min(T,box.y+box.h-y)};dI(c,strokeSource(s,r),r)}
      c.restore()},s.erase?'borrar':'trazo');
    W.st.clear(rGrow(box,2));
  }
  Stroke.live=null;if(box)markDirty(box);
  if(Pop.open==='layers')renderLayersSoon();
}
function strokeAbort(){const s=Stroke.live;if(!s)return;const b=rClip(rGrow(s.bbox,2),doc.w,doc.h);W.st.clear(b);Stroke.live=null;if(b)markDirty(b)}

/* ===== Forma rápida: mantener el lápiz quieto convierte el trazo en línea, arco, círculo o elipse ===== */
function quickShape(){
  const s=Stroke.live;if(!s||s.locked)return false;
  const P=s.pts,n=P.length;if(n<6)return false;
  const T=P[n-1].len;if(T*V.s<40)return false;
  const a=P[0],b=P[n-1];
  let pr=0;for(const p of P)pr+=p.p;pr/=n;
  let out=[],kind='';
  const closed=Math.hypot(a.x-b.x,a.y-b.y)<Math.max(T*.16,14/V.s);
  if(closed){
    let cx=0,cy=0;for(const p of P){cx+=p.x;cy+=p.y}cx/=n;cy/=n;
    let xx=0,yy=0,xy=0;for(const p of P){const dx=p.x-cx,dy=p.y-cy;xx+=dx*dx;yy+=dy*dy;xy+=dx*dy}xx/=n;yy/=n;xy/=n;
    const tr=xx+yy,det=xx*yy-xy*xy,disc=Math.sqrt(Math.max(0,tr*tr/4-det));
    const l1=tr/2+disc,l2=Math.max(1e-6,tr/2-disc);
    let ra=Math.sqrt(2*l1),rb=Math.sqrt(2*l2),ang=.5*Math.atan2(2*xy,xx-yy);
    if(ra/rb<1.13){ra=rb=(ra+rb)/2;ang=0;kind='Círculo'}else kind='Elipse';
    const per=Math.PI*(3*(ra+rb)-Math.sqrt((3*ra+rb)*(ra+3*rb)));const m=Math.max(24,Math.ceil(per/2));
    const a0=Math.atan2(a.y-cy,a.x-cx)-ang;
    for(let i=0;i<=m;i++){const t=a0+i/m*Math.PI*2;const ex=ra*Math.cos(t),ey=rb*Math.sin(t);out.push({x:cx+ex*Math.cos(ang)-ey*Math.sin(ang),y:cy+ex*Math.sin(ang)+ey*Math.cos(ang),p:pr})}
    s.taper=false;
  }else{
    const L=Math.hypot(b.x-a.x,b.y-a.y)||1;let maxd=0,mi=0;
    for(let i=0;i<n;i++){const p=P[i];const d=Math.abs((b.x-a.x)*(a.y-p.y)-(a.x-p.x)*(b.y-a.y))/L;if(d>maxd){maxd=d;mi=i}}
    const m=P[Math.round(n/2)];
    const circ=circumcircle(a,m,b);
    if(maxd<L*.1+3/V.s||!circ||circ.r>L*4){
      kind='Línea';const k=Math.max(2,Math.ceil(L/2));for(let i=0;i<=k;i++)out.push({x:lerp(a.x,b.x,i/k),y:lerp(a.y,b.y,i/k),p:pr});
    }else{
      kind='Arco';const t0=Math.atan2(a.y-circ.y,a.x-circ.x),tm=Math.atan2(m.y-circ.y,m.x-circ.x),t1=Math.atan2(b.y-circ.y,b.x-circ.x);
      const norm=v=>((v%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
      let sweep=norm(t1-t0);if(norm(tm-t0)>sweep)sweep-=2*Math.PI;
      const k=Math.max(12,Math.ceil(Math.abs(sweep)*circ.r/2));
      for(let i=0;i<=k;i++){const t=t0+sweep*i/k;out.push({x:circ.x+circ.r*Math.cos(t),y:circ.y+circ.r*Math.sin(t),p:pr})}
    }
  }
  let len=0;out.forEach((p,i)=>{if(i)len+=Math.hypot(p.x-out[i-1].x,p.y-out[i-1].y);p.len=len});
  s.pts=out;s.locked=true;
  if(s.taper){s.final=true;s.T=len}
  strokeRender(s);
  toast(kind,900);
  return true;
}
function circumcircle(a,b,c){const d=2*(a.x*(b.y-c.y)+b.x*(c.y-a.y)+c.x*(a.y-b.y));if(Math.abs(d)<1e-6)return null;const a2=a.x*a.x+a.y*a.y,b2=b.x*b.x+b.y*b.y,c2=c.x*c.x+c.y*c.y;const x=(a2*(b.y-c.y)+b2*(c.y-a.y)+c2*(a.y-b.y))/d,y=(a2*(c.x-b.x)+b2*(a.x-c.x)+c2*(b.x-a.x))/d;return{x,y,r:Math.hypot(a.x-x,a.y-y)}}

/* Vista previa de un pincel en una tira pequeña (usa el motor real) */
function brushPreview(cv,B,col){
  const w=cv.width,h=cv.height,c=cv.getContext('2d');c.clearRect(0,0,w,h);
  const tmp=mkCanvas(w,h),tc=tmp.getContext('2d');
  const fake={target:{dab:(box,fn)=>fn(tc)},B,size:Math.min(B.size,h*.42)*(B.tip==='soft'&&B.hard===0?.9:1),opacity:1,taper:B.taper,erase:false,color:col,pts:[],residual:Infinity,bbox:null,frame:null,sym:false,final:true,T:0};
  if(B.id==='aero')fake.size=h*.8;
  const pts=[];for(let i=0;i<=40;i++){const t=i/40;pts.push({x:w*.08+t*w*.84,y:h/2+Math.sin(t*Math.PI*2)*h*.22,p:Math.sin(t*Math.PI)*.8+.2})}
  let len=0;pts.forEach((p,i)=>{if(i)len+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);p.len=len});fake.pts=pts;fake.T=len;
  for(let i=0;i<pts.length-1;i++)drawSeg(fake,i);
  if(B.grain){tc.globalCompositeOperation='destination-in';tc.fillStyle=grainPattern(tc,B.grain);tc.fillRect(0,0,w,h);tc.globalCompositeOperation='source-over'}
  c.globalAlpha=B.opacity;c.drawImage(tmp,0,0);c.globalAlpha=1;
}
