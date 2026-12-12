/* ===== Pinceles y motor de trazo ===== */
/* Simetría: lista de transformaciones (matrices afines) que repiten lo que dibujas */
function symMats(){return S.sym?[{a:-1,b:0,c:0,d:1,e:doc.w,f:0}]:[]}
function matRect(M,r){const P=[[r.x,r.y],[r.x+r.w,r.y],[r.x,r.y+r.h],[r.x+r.w,r.y+r.h]].map(([x,y])=>[M.a*x+M.c*y+M.e,M.b*x+M.d*y+M.f]);const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);return{x:x0,y:y0,w:Math.max(...xs)-x0,h:Math.max(...ys)-y0}}
const BRUSHES=[
  {id:'tinta',name:'Tinta caricatura',desc:'Línea con puntas afiladas',tip:'round',size:10,opacity:1,spacing:.05,pSize:.92,pOpa:0,min:.06,stream:.22,taper:true},
  {id:'pluma',name:'Pluma fina',desc:'Detalles, pelaje y brillos',tip:'round',size:4,opacity:1,spacing:.06,pSize:.8,pOpa:0,min:.14,stream:.2,taper:true},
  {id:'rotulador',name:'Rotulador',desc:'Contorno de grosor parejo',tip:'round',size:12,opacity:1,spacing:.05,pSize:.12,pOpa:0,min:.86,stream:.2,taper:false},
  {id:'boceto',name:'Lápiz de boceto',desc:'Grano de papel; inclina el lápiz para sombrear',tip:'soft',hard:.55,grain:1,size:8,opacity:.9,spacing:.09,pSize:.45,pOpa:.8,min:.4,stream:.08,taper:false,tilt:1},
  {id:'pincel',name:'Pincel de color',desc:'Color plano de borde limpio',tip:'round',size:36,opacity:1,spacing:.05,pSize:.35,pOpa:0,min:.5,stream:.1,taper:false},
  {id:'crayon',name:'Crayón',desc:'Textura de cera; responde a la inclinación',tip:'soft',hard:.85,grain:2,size:26,opacity:1,spacing:.07,pSize:.3,pOpa:.45,min:.6,stream:.05,taper:false,tilt:.8},
  {id:'aero',name:'Aerógrafo',desc:'Degradados y brillos suaves',tip:'soft',hard:0,size:130,opacity:.6,spacing:.06,pSize:.25,pOpa:.85,min:.5,stream:0,taper:false,flow:.1}
];
const brushById=id=>BRUSHES.find(b=>b.id===id)||BRUSHES[0];
/* bstate2: ajustes por pincel (clave nueva: el estabilizador de la versión anterior dejaba la tinta lejos de la punta) */
const BS=lsGet('bstate2',{});
function bstate(mode,id){
  const k=mode+':'+id;
  if(!BS[k]){const B=brushById(id);BS[k]={size:mode==='erase'?Math.max(B.size,24):B.size,opacity:mode==='erase'?1:B.opacity,stream:B.stream,taper:B.taper}}
  return BS[k];
}
const toolMode=()=>S.tool==='eraser'?'erase':'brush';
const curBrushId=()=>S.tool==='eraser'?S.eraserBrush:S.brush;
const curBrushState=()=>bstate(toolMode(),curBrushId());
const saveBS=()=>lsSet('bstate2',BS);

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
    const sm=new Float32Array(n*n),R=kind===2?2:1;
    for(let y=0;y<n;y++)for(let xx=0;xx<n;xx++){let s=0,c2=0;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){s+=base[((y+dy+n)%n)*n+((xx+dx+n)%n)];c2++}sm[y*n+xx]=s/c2}
    const lo=kind===2?.42:.38,hi=kind===2?.56:.6;
    for(let i=0;i<n*n;i++){const v=clamp((sm[i]-lo)/(hi-lo),0,1);const a=kind===2?(.15+.85*v):(.3+.7*v);im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=0;im.data[i*4+3]=Math.round(a*255)}
    x.putImageData(im,0,0);grainTex[kind]=t;
  }
  return c.createPattern(t,'repeat');
}

/* ===== Del lápiz a la pincelada ===== */
const Stroke={live:null};
function pressureOf(e,speed){
  if(e.pointerType==='pen'){let p=+e.pressure||0;if(S.calOn&&S.cal){const c=S.cal;return clamp(Math.pow(clamp((p-c.lo)/(c.hi-c.lo),0,1),c.g),0,1)}const m=S.minPress||0;if(m)p=clamp((p-m)/(1-m),0,1);return clamp(Math.pow(p,S.curve),0,1)}
  return clamp(1.04-speed*.32,.42,1); // ratón y dedo: la velocidad afina la línea
}
/* Inclinación: 0 con el lápiz vertical, 1 casi acostado */
function tiltOf(e){
  if(e.pointerType!=='pen')return 0;
  let alt=e.altitudeAngle;
  if(alt==null||isNaN(alt)){const tx=(e.tiltX||0)*Math.PI/180,ty=(e.tiltY||0)*Math.PI/180;if(!tx&&!ty)return 0;alt=Math.atan(1/Math.hypot(Math.tan(tx),Math.tan(ty)))}
  return clamp(1-alt/(Math.PI/2),0,1);
}
function strokeBegin(pt,erase){
  const L=activeLayer();
  const id=erase?S.eraserBrush:S.brush,B=brushById(id),st=bstate(erase?'erase':'brush',id);
  const now=performance.now();
  const s=Stroke.live={layer:L,B,size:st.size,opacity:st.opacity,stream:st.stream,taper:st.taper&&!erase,erase,color:S.color,pts:[],sm:{x:pt.x,y:pt.y,p:pt.p,tl:pt.tl||0},raw:{...pt},rawT:now,maxP:pt.p,residual:Infinity,bbox:null,frame:null,sym:S.sym,final:false,T:0,locked:false,clipR:null,tail:null};
  const f={x:pt.x,y:pt.y,p:pt.p,tl:pt.tl||0,len:0};s.pts.push(f);
  stamp(s,f.x,f.y,f.p,0,f.tl);s.residual=0; // la marca aparece al tocar, antes de mover el lápiz
  strokeFlush();
}
/* Estabilizador de cuerda: la tinta sigue a la punta a una distancia corta fija en pantalla */
function strokeMove(pt){
  const s=Stroke.live;if(!s||s.locked)return;
  /* Estabilizador según la velocidad: más firme al trazar despacio, casi libre al trazar rápido */
  const now=pt.t||performance.now(),vel=Math.hypot(pt.x-s.raw.x,pt.y-s.raw.y)*V.s/Math.max(1,now-s.rawT);
  s.vel=s.vel==null?vel:lerp(s.vel,vel,.35);
  const kv=S.vstab?(s.vel<.15?1.5:s.vel>1.2?.35:lerp(1.5,.35,(s.vel-.15)/1.05)):1;
  s.raw=pt;s.rawT=now;if(pt.p>s.maxP)s.maxP=pt.p;
  s.sm.p=s.stream?lerp(s.sm.p,pt.p,.6):pt.p;s.sm.tl=lerp(s.sm.tl,pt.tl||0,.4);
  const R=s.stream*22*kv/V.s,dx=pt.x-s.sm.x,dy=pt.y-s.sm.y,d=Math.hypot(dx,dy);
  if(d>R){const k=(d-R)/d;s.sm.x+=dx*k;s.sm.y+=dy*k;addPoint(s,{x:s.sm.x,y:s.sm.y,p:s.sm.p,tl:s.sm.tl})}
}
/* Si el lápiz se detiene, la tinta alcanza la punta en pocos cuadros */
function strokeCatchUp(t){
  const s=Stroke.live;if(!s||s.locked||!s.stream)return;
  if(performance.now()-s.rawT<45)return;
  const dx=s.raw.x-s.sm.x,dy=s.raw.y-s.sm.y,d=Math.hypot(dx,dy);if(d<.35)return;
  const k=d<1.5?1:.4;s.sm.x+=dx*k;s.sm.y+=dy*k;s.sm.p=lerp(s.sm.p,s.raw.p,.4);
  addPoint(s,{x:s.sm.x,y:s.sm.y,p:s.sm.p,tl:s.sm.tl});strokeFlush();
}
function addPoint(s,pt){
  const P=s.pts,q=P[P.length-1],d=Math.hypot(pt.x-q.x,pt.y-q.y);
  if(d<.3){q.p=Math.max(q.p,pt.p);return}
  pt.len=q.len+d;P.push(pt);drawSeg(s,P.length-2); // el tramo nuevo se dibuja en el mismo evento
}
const cr=(a,b,c,d,t)=>{const t2=t*t,t3=t2*t;return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)};
function drawSeg(s,i){
  const P=s.pts,p1=P[i],p2=P[i+1];if(!p2)return;
  const p0=P[i-1]||p1,p3=p2; // sin mirar el punto siguiente: la forma en vivo y la final coinciden
  const L=p2.len-p1.len,steps=Math.max(1,Math.ceil(L/1.5));
  let ax=p1.x,ay=p1.y,ap=p1.p,al=p1.len,at=p1.tl||0;
  for(let k=1;k<=steps;k++){
    const t=k/steps;
    const bx=cr(p0.x,p1.x,p2.x,p3.x,t),by=cr(p0.y,p1.y,p2.y,p3.y,t),bp=lerp(p1.p,p2.p,t),bl=lerp(p1.len,p2.len,t),bt=lerp(p1.tl||0,p2.tl||0,t);
    const seg=Math.hypot(bx-ax,by-ay);
    if(s.residual===Infinity){stamp(s,ax,ay,ap,al,at);s.residual=0}
    let pos=0;
    while(seg>0){
      const f0=pos/seg,pr=lerp(ap,bp,f0),ln=lerp(al,bl,f0);
      const sp=Math.max(.5,dabSize(s,pr,ln)*2*s.B.spacing*(Perf.lite&&s.B.tip==='round'&&!s.B.pOpa?1.6:1));
      const need=sp-s.residual;
      if(pos+need>seg){s.residual+=seg-pos;break}
      pos+=need;s.residual=0;
      const f=pos/seg;stamp(s,lerp(ax,bx,f),lerp(ay,by,f),lerp(ap,bp,f),lerp(al,bl,f),lerp(at,bt,f));
    }
    ax=bx;ay=by;ap=bp;al=bl;at=bt;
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
function stamp(s,x,y,p,len,tl){
  const B=s.B;let r=dabSize(s,p,len);
  let a=(B.pOpa?lerp(1,p,B.pOpa):1)*(B.flow||1);
  if(B.tilt&&tl>.05){r*=1+B.tilt*tl*1.6;a*=1-B.tilt*tl*.45}
  a=clamp(a,0,1);
  /* En el búfer del trazo solo se guarda la cobertura (en blanco); el color se aplica una sola vez al componer.
     Así el aerógrafo y las puntas suaves no pierden matiz al acumular muchos toques muy tenues en 8 bits. */
  const col=s.target?(s.erase?'#000000':s.color):'#ffffff',tip=B.tip==='round'?null:softTip(col,B.hard),tg=s.target||W.st,clip=s.clipR;
  const one=xx=>{
    const box={x:xx-r-2,y:y-r-2,w:r*2+4,h:r*2+4};
    if(clip&&!rHit(box,clip))return;
    tg.dab(box,c=>{c.globalAlpha=a;if(tip)c.drawImage(tip,xx-r,y-r,r*2,r*2);else{c.fillStyle=col;c.beginPath();c.arc(xx,y,r,0,Math.PI*2);c.fill()}},clip);
    s.bbox=rUnion(s.bbox,box);s.frame=rUnion(s.frame,box);
  };
  one(x);if(s.sym)one(doc.w-x);
}
function strokeFlush(){const s=Stroke.live;if(s&&s.frame){markDirty(s.frame);s.frame=null}}
function strokeRender(s){ // vuelve a dibujar todo el trazo (forma rápida)
  if(s.bbox){W.st.clear(rGrow(s.bbox,2));markDirty(s.bbox)}
  s.residual=Infinity;const P=s.pts;
  if(P.length===1)stamp(s,P[0].x,P[0].y,P[0].p,0,P[0].tl);else for(let i=0;i<P.length-1;i++)drawSeg(s,i);
  strokeFlush();
}
/* Puntas afiladas al final: solo se redibuja la zona del final del trazo */
function finalTaper(s){
  const P=s.pts,T=P[P.length-1].len;if(T<=0)return;
  const Le=Math.min(s.size*4.2,T*.42),from=T-Le-s.size,shortStroke=T*.4<s.size*3.2,pad=s.size*.5+4;
  let A=null;
  for(const p of P)if(shortStroke||p.len>=from)A=rUnion(A,{x:p.x-pad,y:p.y-pad,w:pad*2,h:pad*2});
  s.final=true;s.T=T;
  if(!A)return;
  if(s.sym)A=rUnion(A,{x:doc.w-A.x-A.w,y:A.y,w:A.w,h:A.h});
  A=rClip(A,doc.w,doc.h);if(!A)return;
  W.st.clear(A);s.clipR=A;s.residual=Infinity;
  for(let i=0;i<P.length-1;i++)drawSeg(s,i);
  s.clipR=null;markDirty(A);
}
function strokeEnd(){
  const s=Stroke.live;if(!s)return;
  s.tail=null;V.uiDirty=true;
  if(!s.locked){
    const P=s.pts,r=s.raw,moved=P.length>1||Math.hypot(r.x-P[0].x,r.y-P[0].y)>.5;
    if(!moved){ // toque breve: un punto con la presión máxima registrada
      if(s.bbox){W.st.clear(rGrow(s.bbox,2));markDirty(s.bbox)}
      const tp=s.taper;s.taper=false;s.bbox=null;stamp(s,P[0].x,P[0].y,Math.max(P[0].p,s.maxP),0,P[0].tl);s.taper=tp;
    }else{
      addPoint(s,{x:r.x,y:r.y,p:s.sm.p,tl:s.sm.tl}); // el trazo termina exactamente donde se levantó el lápiz
      if(s.taper&&s.pts.length>1)finalTaper(s);
    }
  }
  strokeFlush();
  const L=s.layer,box=rClip(s.bbox,doc.w,doc.h);
  if(box){
    commitPixels(L,box,()=>{
      const c=L.ctx;c.save();c.globalAlpha=s.opacity;c.globalCompositeOperation=s.erase?'destination-out':(L.lockAlpha?'source-atop':'source-over');
      if(s.erase&&!s.B.grain)W.st.drawTo(c,box,0,0);
      else{const T=512;for(let y=box.y;y<box.y+box.h;y+=T)for(let x=box.x;x<box.x+box.w;x+=T){const q={x,y,w:Math.min(T,box.x+box.w-x),h:Math.min(T,box.y+box.h-y)};dI(c,strokeSource(s,q),q)}}
      c.restore();
    },s.erase?'borrar':'trazo',false); // la pantalla ya muestra el resultado: no hace falta recomponer
    W.st.clear(rGrow(box,2));
  }
  Stroke.live=null;placeCursor();
  if(Pop.open==='layers')renderLayersSoon();
}
function strokeAbort(){const s=Stroke.live;if(!s)return;const b=rClip(rGrow(s.bbox,2),doc.w,doc.h);W.st.clear(b);Stroke.live=null;V.uiDirty=true;if(b)markDirty(b)}

/* Punta predicha: un tramo provisional hasta donde está (o estará) la punta, solo en tintas opacas */
/* Tintas opacas y también puntas suaves con grano (lápiz, crayón); el aerógrafo acumula y no se puede anticipar */
function tailEligible(s){const B=s.B,L=s.layer;return S.predict&&!Perf.lite&&!s.erase&&!s.locked&&!s.behind&&!B.flow&&(B.tip==='round'?(!B.pOpa&&s.opacity>=.9):B.hard>0)&&L.blend==='source-over'&&!L.clip&&!L.lockAlpha&&L.visible}
function drawTail(c,s){
  const t=s.tail,a=s.pts[s.pts.length-1];if(!t||!a||!tailEligible(s))return;
  const d=Math.hypot(t.x-a.x,t.y-a.y);if(d<.5||d*V.s>140)return;
  const B=s.B,soft=B.tip!=='round';
  c.save();c.globalAlpha=s.opacity*s.layer.opacity*(soft?(B.pOpa?lerp(1,s.sm.p,B.pOpa):1)*(B.grain?.6:.85):1);c.strokeStyle=s.color;c.lineCap='round';c.lineWidth=dabSize(s,s.sm.p,a.len+d)*(soft?1.5:2);
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(t.x,t.y);if(s.sym){c.moveTo(doc.w-a.x,a.y);c.lineTo(doc.w-t.x,t.y)}c.stroke();c.restore();
}

/* ===== Forma rápida: mantener el lápiz quieto convierte el trazo en línea, arco, círculo o elipse ===== */
function quickShape(){
  const s=Stroke.live;if(!s||s.locked)return false;
  const P=s.pts,n=P.length;if(n<6)return false;
  const T=P[n-1].len;if(T*V.s<40)return false;
  const a=P[0],b=P[n-1];
  let pr=0;for(const p of P)pr+=p.p;pr/=n;
  let out=[],kind='';
  const closed=Math.hypot(a.x-b.x,a.y-b.y)<Math.max(T*.16,14/V.s);
  const Q=resampleLen(P,closed?96:64,closed);
  if(closed){
    const E=fitEllipse(Q)||momentEllipse(Q);
    let {cx,cy,ra,rb,ang}=E;
    if(ra/rb<1.13){let r=0;for(const q of Q)r+=Math.hypot(q.x-cx,q.y-cy);ra=rb=r/Q.length;ang=0;kind='Círculo'}
    else{kind='Elipse';const k=Math.round(ang/(Math.PI/2));if(Math.abs(ang-k*Math.PI/2)<3*Math.PI/180)ang=k*Math.PI/2}
    const per=Math.PI*(3*(ra+rb)-Math.sqrt((3*ra+rb)*(ra+3*rb)));const m=Math.max(24,Math.ceil(per/2));
    const dx=a.x-cx,dy=a.y-cy,co=Math.cos(ang),si=Math.sin(ang);
    const a0=Math.atan2((-dx*si+dy*co)/rb,(dx*co+dy*si)/ra);
    for(let i=0;i<=m;i++){const t=a0+i/m*Math.PI*2;const ex=ra*Math.cos(t),ey=rb*Math.sin(t);out.push({x:cx+ex*co-ey*si,y:cy+ex*si+ey*co,p:pr,tl:0})}
    s.taper=false;
  }else{
    const L=Math.hypot(b.x-a.x,b.y-a.y)||1;let maxd=0;
    for(const p of Q){const d=Math.abs((b.x-a.x)*(a.y-p.y)-(a.x-p.x)*(b.y-a.y))/L;if(d>maxd)maxd=d}
    const circ=arcFit(Q,a,b);
    if(maxd<L*.1+3/V.s||!circ||circ.r>L*4){
      kind='Línea';const k=Math.max(2,Math.ceil(L/2));for(let i=0;i<=k;i++)out.push({x:lerp(a.x,b.x,i/k),y:lerp(a.y,b.y,i/k),p:pr,tl:0});
    }else{
      const m=Q[Q.length>>1];
      kind='Arco';const t0=Math.atan2(a.y-circ.y,a.x-circ.x),tm=Math.atan2(m.y-circ.y,m.x-circ.x),t1=Math.atan2(b.y-circ.y,b.x-circ.x);
      const norm=v=>((v%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
      let sweep=norm(t1-t0);if(norm(tm-t0)>sweep)sweep-=2*Math.PI;
      const k=Math.max(12,Math.ceil(Math.abs(sweep)*circ.r/2));
      for(let i=0;i<=k;i++){const t=t0+sweep*i/k;out.push({x:circ.x+circ.r*Math.cos(t),y:circ.y+circ.r*Math.sin(t),p:pr,tl:0})}
    }
  }
  let len=0;out.forEach((p,i)=>{if(i)len+=Math.hypot(p.x-out[i-1].x,p.y-out[i-1].y);p.len=len});
  s.pts=out;s.locked=true;s.tail=null;V.uiDirty=true;
  if(s.taper){s.final=true;s.T=len}
  strokeRender(s);
  toast(kind,900);
  return true;
}
/* Puntos repartidos por igual a lo largo del trazo: el ajuste no depende de la velocidad al dibujar */
function resampleLen(P,k,closed){
  const T=P[P.length-1].len||1,out=[],n=closed?k:k-1;let j=1;
  for(let i=0;i<k;i++){const L=T*i/n;while(j<P.length-1&&P[j].len<L)j++;const p0=P[j-1],p1=P[j],d=(p1.len-p0.len)||1,t=clamp((L-p0.len)/d,0,1);out.push({x:lerp(p0.x,p1.x,t),y:lerp(p0.y,p1.y,t)})}
  return out;
}
/* Elipse por momentos (respaldo) */
function momentEllipse(Q){
  const n=Q.length;let cx=0,cy=0;for(const p of Q){cx+=p.x;cy+=p.y}cx/=n;cy/=n;
  let xx=0,yy=0,xy=0;for(const p of Q){const dx=p.x-cx,dy=p.y-cy;xx+=dx*dx;yy+=dy*dy;xy+=dx*dy}xx/=n;yy/=n;xy/=n;
  const tr=xx+yy,det=xx*yy-xy*xy,disc=Math.sqrt(Math.max(0,tr*tr/4-det));
  return{cx,cy,ra:Math.sqrt(2*(tr/2+disc)),rb:Math.sqrt(2*Math.max(1e-6,tr/2-disc)),ang:.5*Math.atan2(2*xy,xx-yy)};
}
/* Ajuste directo de elipse por mínimos cuadrados (Fitzgibbon; forma estable de Halíř y Flusser) */
function fitEllipse(Q){
  const n=Q.length;let mx=0,my=0;for(const q of Q){mx+=q.x;my+=q.y}mx/=n;my/=n;
  let sc=0;for(const q of Q)sc+=Math.hypot(q.x-mx,q.y-my);sc=sc/n;if(!(sc>1e-6))return null;
  const S=[0,1,2,3,4,5].map(()=>[0,0,0,0,0,0]);
  for(const q of Q){const x=(q.x-mx)/sc,y=(q.y-my)/sc,d=[x*x,x*y,y*y,x,y,1];for(let i=0;i<6;i++)for(let j=i;j<6;j++)S[i][j]+=d[i]*d[j]}
  for(let i=0;i<6;i++)for(let j=0;j<i;j++)S[i][j]=S[j][i];
  const blk=(r,c)=>[0,1,2].map(i=>[0,1,2].map(j=>S[r+i][c+j]));
  const S1=blk(0,0),S2=blk(0,3),S3=blk(3,3),S3i=inv3(S3);if(!S3i)return null;
  const S2t=[0,1,2].map(i=>[0,1,2].map(j=>S2[j][i]));
  const Tm=mul3(S3i,S2t).map(r=>r.map(v=>-v));
  const S2T=mul3(S2,Tm),M=S1.map((r,i)=>r.map((v,j)=>v+S2T[i][j]));
  const N=[M[2].map(v=>v/2),M[1].map(v=>-v),M[0].map(v=>v/2)];
  const tr=N[0][0]+N[1][1]+N[2][2],c1=N[0][0]*N[1][1]-N[0][1]*N[1][0]+N[0][0]*N[2][2]-N[0][2]*N[2][0]+N[1][1]*N[2][2]-N[1][2]*N[2][1],dt=det3(N);
  let best=null;
  for(const lam of cubicRoots(-tr,c1,-dt)){
    const R=N.map((r,i)=>r.map((v,j)=>v-(i===j?lam:0)));
    let v=null,vn=0;for(const [i,j] of [[0,1],[0,2],[1,2]]){const c=cross3(R[i],R[j]),m=Math.hypot(c[0],c[1],c[2]);if(m>vn){vn=m;v=c}}
    if(!v||vn<1e-14)continue;v=v.map(x=>x/vn);
    const cond=4*v[0]*v[2]-v[1]*v[1];if(cond>0&&(!best||cond>best.cond))best={v,cond};
  }
  if(!best)return null;
  const [A,B,C]=best.v,[D,Ee,F]=[0,1,2].map(i=>Tm[i][0]*A+Tm[i][1]*B+Tm[i][2]*C);
  const den=4*A*C-B*B;if(!(Math.abs(den)>1e-12))return null;
  const x0=(B*Ee-2*C*D)/den,y0=(B*D-2*A*Ee)/den,f0=F+(D*x0+Ee*y0)/2;
  const h=(A+C)/2,g=Math.hypot((A-C)/2,B/2),mu1=h-g,mu2=h+g;
  if(!(-f0/mu1>0&&-f0/mu2>0))return null;
  const ra=Math.sqrt(-f0/mu1)*sc,rb=Math.sqrt(-f0/mu2)*sc;
  let ex=B/2,ey=mu1-A;if(Math.hypot(ex,ey)<1e-12){ex=mu1-C;ey=B/2}if(Math.hypot(ex,ey)<1e-12){ex=A<=C?1:0;ey=A<=C?0:1}
  let ang=Math.atan2(ey,ex);if(ang>Math.PI/2)ang-=Math.PI;else if(ang<=-Math.PI/2)ang+=Math.PI;
  const cx=x0*sc+mx,cy=y0*sc+my;
  let bx0=Infinity,by0=Infinity,bx1=-Infinity,by1=-Infinity;for(const q of Q){bx0=Math.min(bx0,q.x);bx1=Math.max(bx1,q.x);by0=Math.min(by0,q.y);by1=Math.max(by1,q.y)}
  const diag=Math.hypot(bx1-bx0,by1-by0);
  if(!isFinite(ra+rb+cx+cy)||ra>diag||Math.hypot(cx-(bx0+bx1)/2,cy-(by0+by1)/2)>diag*.25)return null;
  return{cx,cy,ra,rb,ang};
}
function inv3(m){const d=det3(m);if(!(Math.abs(d)>1e-12))return null;const[a,b,c]=m[0],[e,f,g]=m[1],[h,i,j]=m[2];return[[(f*j-g*i)/d,(c*i-b*j)/d,(b*g-c*f)/d],[(g*h-e*j)/d,(a*j-c*h)/d,(c*e-a*g)/d],[(e*i-f*h)/d,(b*h-a*i)/d,(a*f-b*e)/d]]}
function det3(m){return m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0])}
function mul3(a,b){return[0,1,2].map(i=>[0,1,2].map(j=>a[i][0]*b[0][j]+a[i][1]*b[1][j]+a[i][2]*b[2][j]))}
function cross3(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function cubicRoots(A,B,C){const Q=(A*A-3*B)/9,R=(2*A*A*A-9*A*B+27*C)/54,Q3=Q*Q*Q;
  if(R*R<Q3){const th=Math.acos(clamp(R/Math.sqrt(Q3),-1,1)),s=-2*Math.sqrt(Q);return[s*Math.cos(th/3)-A/3,s*Math.cos((th+2*Math.PI)/3)-A/3,s*Math.cos((th-2*Math.PI)/3)-A/3]}
  const a=-Math.sign(R||1)*Math.cbrt(Math.abs(R)+Math.sqrt(R*R-Q3)),b=a?Q/a:0;return[a+b-A/3]}
/* Arco: círculo que pasa exactamente por el inicio y el final y se ajusta al resto del trazo */
function arcFit(Q,a,b){
  const bx=b.x-a.x,by=b.y-a.y,L=Math.hypot(bx,by);if(L<1e-6)return null;
  const mx=bx/2,my=by/2,nx=-by/L,ny=bx/L;let num=0,den=0;
  for(const q of Q){const px=q.x-a.x,py=q.y-a.y,K=px*px+py*py-2*(px*mx+py*my),g=2*(px*nx+py*ny);num+=K*g;den+=g*g}
  if(den<1e-9)return null;const u=num/den,cx=a.x+mx+u*nx,cy=a.y+my+u*ny;
  return{x:cx,y:cy,r:Math.hypot(a.x-cx,a.y-cy)};
}

/* Vista previa de un pincel en una tira pequeña (usa el motor real) */
function brushPreview(cv,B,col){
  const w=cv.width,h=cv.height,c=cv.getContext('2d');c.clearRect(0,0,w,h);
  const tmp=mkCanvas(w,h),tc=tmp.getContext('2d');
  const fake={target:{dab:(box,fn)=>fn(tc)},B,size:Math.min(B.size,h*.42)*(B.tip==='soft'&&B.hard===0?.9:1),opacity:1,taper:B.taper,erase:false,color:col,pts:[],residual:Infinity,bbox:null,frame:null,sym:false,final:true,T:0,clipR:null};
  if(B.id==='aero')fake.size=h*.8;
  const pts=[];for(let i=0;i<=40;i++){const t=i/40;pts.push({x:w*.08+t*w*.84,y:h/2+Math.sin(t*Math.PI*2)*h*.22,p:Math.sin(t*Math.PI)*.8+.2,tl:0})}
  let len=0;pts.forEach((p,i)=>{if(i)len+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);p.len=len});fake.pts=pts;fake.T=len;
  for(let i=0;i<pts.length-1;i++)drawSeg(fake,i);
  if(B.grain){tc.globalCompositeOperation='destination-in';tc.fillStyle=grainPattern(tc,B.grain);tc.fillRect(0,0,w,h);tc.globalCompositeOperation='source-over'}
  c.globalAlpha=B.opacity;c.drawImage(tmp,0,0);c.globalAlpha=1;
}
