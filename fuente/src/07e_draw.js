/* ===== Dibujo: pinceles propios, formas rápidas ampliadas, ajuste del último trazo y relleno múltiple ===== */

/* --- Pinceles: ajustes finos por pincel y pinceles propios --- */
const BOPT=['hard','spacing','pSize','pOpa','tilt'];
function effBrush(B,st){
  let o=null;for(const k of BOPT)if(st[k]!=null&&st[k]!==B[k]){o=o||{...B};o[k]=st[k]}
  if(st.uniform){o=o||{...B};o.pSize=0;o.min=1}
  return o||B;
}
const UB=lsGet('ubrushes',[]);
for(const b of UB)if(b&&b.id&&!BRUSHES.some(x=>x.id===b.id))BRUSHES.push(b);
function saveBrushAs(name){
  const st=curBrushState(),B=effBrush(brushById(curBrushId()),st);
  const nb={...B,id:'u'+uid(),name:name.slice(0,40),desc:'Pincel propio',custom:true,size:st.size,opacity:st.opacity,stream:st.stream,taper:!!st.taper};
  BRUSHES.push(nb);UB.push(nb);lsSet('ubrushes',UB);
  const ns=bstate(toolMode(),nb.id);ns.uniform=!!st.uniform;saveBS();
  if(S.tool==='eraser'){S.eraserBrush=nb.id;lsSet('ebrush',nb.id)}else{S.brush=nb.id;lsSet('brush',nb.id)}
  return nb;
}
function deleteBrush(id){
  const i=BRUSHES.findIndex(b=>b.id===id&&b.custom);if(i<0)return false;
  BRUSHES.splice(i,1);const j=UB.findIndex(b=>b.id===id);if(j>=0)UB.splice(j,1);lsSet('ubrushes',UB);
  if(S.brush===id){S.brush='tinta';lsSet('brush','tinta')}if(S.eraserBrush===id){S.eraserBrush='pincel';lsSet('ebrush','pincel')}
  return true;
}
function renderBrushExtra(){
  const el=$('#b-extra');if(!el)return;
  const B=brushById(curBrushId()),st=curBrushState(),v=k=>st[k]!=null?st[k]:(B[k]||0),soft=B.tip!=='round';
  const sl=(id,lbl,val,min,max)=>`<div class="slider"><span>${lbl}</span><input type="range" id="${id}" min="${min}" max="${max}" value="${Math.round(val)}"><output>${Math.round(val)}</output></div>`;
  el.innerHTML=`<div class="row"><span>Grosor uniforme (ignora la presión)</span><button class="tog${st.uniform?' on':''}" type="button" id="b-uni" aria-label="Grosor uniforme"></button></div>
    ${st.uniform?'':sl('b-psize','Presión en el grosor',v('pSize')*100,0,100)}
    ${sl('b-popa','Presión en la opacidad',v('pOpa')*100,0,100)}
    ${soft?sl('b-hard','Dureza del borde',v('hard')*100,0,95):''}
    ${sl('b-space','Espaciado',v('spacing')*100,2,40)}
    ${sl('b-tilt','Inclinación del lápiz',v('tilt')*100,0,100)}
    <div class="btnrow"><button class="btn ghost sm" type="button" id="b-saveas">${ic('plus')}Guardar como pincel nuevo</button><button class="btn ghost sm" type="button" id="b-reset">${ic('reset')}Restablecer</button>${B.custom?`<button class="btn ghost sm" type="button" id="b-del" style="color:var(--danger)">${ic('trash')}Eliminar pincel</button>`:''}</div>`;
}
function bindBrushExtra(){
  const el=$('#b-extra');if(!el)return;
  const map={'b-psize':['pSize',100],'b-popa':['pOpa',100],'b-hard':['hard',100],'b-space':['spacing',100],'b-tilt':['tilt',100]};
  el.addEventListener('input',e=>{const m=map[e.target.id];if(!m)return;curBrushState()[m[0]]=e.target.value/m[1];e.target.nextElementSibling.textContent=e.target.value;saveBS()});
  el.addEventListener('change',e=>{if(map[e.target.id]){renderBrushes();renderOpts()}});
  el.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;const st=curBrushState();
    if(b.id==='b-uni'){st.uniform=!st.uniform;saveBS();renderBrushes();renderOpts()}
    else if(b.id==='b-reset'){for(const k of BOPT)delete st[k];delete st.uniform;const B=brushById(curBrushId());st.stream=B.stream;st.taper=B.taper;saveBS();renderBrushes();renderOpts();toast('Pincel restablecido')}
    else if(b.id==='b-saveas'){const base=brushById(curBrushId());const n=await dialog({title:'Nombre del pincel nuevo',input:'Mi '+base.name.toLowerCase(),ok:'Guardar'});if(n){saveBrushAs(n);renderBrushes();renderOpts();syncSliders();toast('Pincel guardado en tu lista')}}
    else if(b.id==='b-del'){const B=brushById(curBrushId());const ok=await dialog({title:'Eliminar «'+B.name+'»',text:'Los pinceles de la app no se tocan; solo se borra este pincel propio.',ok:'Eliminar',danger:true});if(ok){deleteBrush(B.id);renderBrushes();renderOpts();syncSliders()}}
  });
}

/* --- Formas rápidas: modelo de forma, puntos y asas --- */
const SHAPE_NAME={line:'Línea',arc:'Arco',circle:'Círculo',ellipse:'Elipse',rect:'Rectángulo',tri:'Triángulo',curve:'Curva'};
const closedShape=sh=>sh.kind==='circle'||sh.kind==='ellipse'||sh.kind==='rect'||sh.kind==='tri';
function circum(a,b,c){const d=2*(a.x*(b.y-c.y)+b.x*(c.y-a.y)+c.x*(a.y-b.y));if(Math.abs(d)<1e-6)return null;const a2=a.x*a.x+a.y*a.y,b2=b.x*b.x+b.y*b.y,c2=c.x*c.x+c.y*c.y;const x=(a2*(b.y-c.y)+b2*(c.y-a.y)+c2*(a.y-b.y))/d,y=(a2*(c.x-b.x)+b2*(a.x-c.x)+c2*(b.x-a.x))/d;return{x,y,r:Math.hypot(a.x-x,a.y-y)}}
function shapePts(sh,pr){
  const o=[],add=(x,y)=>o.push({x,y,p:pr,tl:0});
  const seg=(a,b)=>{const k=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2));for(let i=0;i<=k;i++)add(lerp(a.x,b.x,i/k),lerp(a.y,b.y,i/k))};
  const poly=P=>{for(let i=0;i<P.length;i++)seg(P[i],P[(i+1)%P.length])};
  if(sh.kind==='line')seg(sh.a,sh.b);
  else if(sh.kind==='arc'){
    const c=circum(sh.a,sh.m,sh.b);
    if(!c||c.r>Math.hypot(sh.b.x-sh.a.x,sh.b.y-sh.a.y)*40)seg(sh.a,sh.b);
    else{const t0=Math.atan2(sh.a.y-c.y,sh.a.x-c.x),tm=Math.atan2(sh.m.y-c.y,sh.m.x-c.x),t1=Math.atan2(sh.b.y-c.y,sh.b.x-c.x),nm=v=>((v%(2*Math.PI))+2*Math.PI)%(2*Math.PI);let sw=nm(t1-t0);if(nm(tm-t0)>sw)sw-=2*Math.PI;const k=Math.max(12,Math.ceil(Math.abs(sw)*c.r/2));for(let i=0;i<=k;i++){const t=t0+sw*i/k;add(c.x+c.r*Math.cos(t),c.y+c.r*Math.sin(t))}}
  }else if(sh.kind==='circle'||sh.kind==='ellipse'){
    const ra=sh.kind==='circle'?sh.r:sh.ra,rb=sh.kind==='circle'?sh.r:sh.rb,ang=sh.ang||0,co=Math.cos(ang),si=Math.sin(ang);
    const per=Math.PI*(3*(ra+rb)-Math.sqrt((3*ra+rb)*(ra+3*rb))),m=Math.max(24,Math.ceil(per/2)),a0=sh.a0||0;
    for(let i=0;i<=m;i++){const t=a0+i/m*Math.PI*2,ex=ra*Math.cos(t),ey=rb*Math.sin(t);add(sh.c.x+ex*co-ey*si,sh.c.y+ex*si+ey*co)}
  }else if(sh.kind==='rect'){const co=Math.cos(sh.ang),si=Math.sin(sh.ang),pt=(x,y)=>({x:sh.c.x+x*co-y*si,y:sh.c.y+x*si+y*co});poly([pt(-sh.hw,-sh.hh),pt(sh.hw,-sh.hh),pt(sh.hw,sh.hh),pt(-sh.hw,sh.hh)])}
  else if(sh.kind==='tri')poly(sh.p);
  else if(sh.kind==='curve'){const[p0,p1,p2,p3]=sh.p,L=Math.hypot(p1.x-p0.x,p1.y-p0.y)+Math.hypot(p2.x-p1.x,p2.y-p1.y)+Math.hypot(p3.x-p2.x,p3.y-p2.y),k=Math.max(16,Math.ceil(L/2));for(let i=0;i<=k;i++){const t=i/k,u=1-t,b0=u*u*u,b1=3*u*u*t,b2=3*u*t*t,b3=t*t*t;add(b0*p0.x+b1*p1.x+b2*p2.x+b3*p3.x,b0*p0.y+b1*p1.y+b2*p2.y+b3*p3.y)}}
  let len=0;o.forEach((p,i)=>{if(i)len+=Math.hypot(p.x-o[i-1].x,p.y-o[i-1].y);p.len=len});
  return o;
}
function shapeHandles(sh){
  if(sh.kind==='line')return[sh.a,sh.b];
  if(sh.kind==='arc')return[sh.a,sh.b,sh.m];
  if(sh.kind==='circle')return[sh.c,{x:sh.c.x+sh.r,y:sh.c.y}];
  const co=Math.cos(sh.ang||0),si=Math.sin(sh.ang||0);
  if(sh.kind==='ellipse')return[sh.c,{x:sh.c.x+sh.ra*co,y:sh.c.y+sh.ra*si},{x:sh.c.x-sh.rb*si,y:sh.c.y+sh.rb*co}];
  if(sh.kind==='rect')return[sh.c,{x:sh.c.x+sh.hw*co-sh.hh*si,y:sh.c.y+sh.hw*si+sh.hh*co},{x:sh.c.x+sh.hw*co,y:sh.c.y+sh.hw*si}];
  return sh.p;
}
function shapeDrag(sh,i,q){
  const snapA=a=>{const st=Math.PI/12,n=Math.round(a/st);return Math.abs(a-n*st)<.04?n*st:a};
  if(sh.kind==='line'){if(i)sh.b={x:q.x,y:q.y};else sh.a={x:q.x,y:q.y}}
  else if(sh.kind==='arc'){sh[['a','b','m'][i]]={x:q.x,y:q.y}}
  else if(sh.kind==='circle'){if(i===0)sh.c={x:q.x,y:q.y};else sh.r=Math.max(2,Math.hypot(q.x-sh.c.x,q.y-sh.c.y))}
  else if(sh.kind==='ellipse'){if(i===0)sh.c={x:q.x,y:q.y};else if(i===1){sh.ra=Math.max(2,Math.hypot(q.x-sh.c.x,q.y-sh.c.y));sh.ang=snapA(Math.atan2(q.y-sh.c.y,q.x-sh.c.x))}else sh.rb=Math.max(2,Math.hypot(q.x-sh.c.x,q.y-sh.c.y))}
  else if(sh.kind==='rect'){
    if(i===0)sh.c={x:q.x,y:q.y};
    else if(i===1){const co=Math.cos(sh.ang),si=Math.sin(sh.ang),dx=q.x-sh.c.x,dy=q.y-sh.c.y;sh.hw=Math.max(2,Math.abs(dx*co+dy*si));sh.hh=Math.max(2,Math.abs(-dx*si+dy*co))}
    else{sh.hw=Math.max(2,Math.hypot(q.x-sh.c.x,q.y-sh.c.y));sh.ang=snapA(Math.atan2(q.y-sh.c.y,q.x-sh.c.x))}
  }else sh.p[i]={x:q.x,y:q.y};
}
/* Polígono simplificado de un trazo cerrado (para reconocer triángulos y rectángulos) */
function rdp(P,eps){
  if(P.length<3)return P.slice();const a=P[0],b=P[P.length-1],L=Math.hypot(b.x-a.x,b.y-a.y)||1e-9;let md=0,mi=0;
  for(let i=1;i<P.length-1;i++){const d=Math.abs((b.x-a.x)*(a.y-P[i].y)-(a.x-P[i].x)*(b.y-a.y))/L;if(d>md){md=d;mi=i}}
  if(md<=eps)return[a,b];return rdp(P.slice(0,mi+1),eps).slice(0,-1).concat(rdp(P.slice(mi),eps));
}
function polyFit(Q,diag){
  let far=0,fd=0;Q.forEach((q,i)=>{const d=Math.hypot(q.x-Q[0].x,q.y-Q[0].y);if(d>fd){fd=d;far=i}});
  let V=rdp(Q.slice(0,far+1),diag*.045).slice(0,-1).concat(rdp(Q.slice(far).concat([Q[0]]),diag*.045).slice(0,-1));
  for(let pass=0;pass<8&&V.length>3;pass++){
    let rm=-1,worst=0;
    for(let i=0;i<V.length;i++){const a=V[(i+V.length-1)%V.length],b=V[i],c=V[(i+1)%V.length];
      if(Math.hypot(c.x-b.x,c.y-b.y)<diag*.1){rm=i;worst=9;break}
      const ang=Math.abs(Math.atan2((a.x-b.x)*(c.y-b.y)-(a.y-b.y)*(c.x-b.x),(a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y)));if(ang>2.62&&ang>worst){worst=ang;rm=i}}
    if(rm<0)break;V.splice(rm,1);
  }
  return V;
}
const segDist=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/((dx*dx+dy*dy)||1e-9),0,1);return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)};
function fitClosed(Q){
  const E=fitEllipse(Q)||momentEllipse(Q);let{cx,cy,ra,rb,ang}=E;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const q of Q){x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y)}
  const diag=Math.hypot(x1-x0,y1-y0),V=polyFit(Q,diag);
  if(V.length===3||V.length===4){
    const co=Math.cos(ang),si=Math.sin(ang);let pe=0,ee=0;
    for(const q of Q){let d=1e9;for(let i=0;i<V.length;i++)d=Math.min(d,segDist(q,V[i],V[(i+1)%V.length]));pe+=d;
      const dx=q.x-cx,dy=q.y-cy,lx=dx*co+dy*si,ly=-dx*si+dy*co,t=Math.atan2(ly/rb,lx/ra);ee+=Math.hypot(lx-ra*Math.cos(t),ly-rb*Math.sin(t))}
    if(pe<ee*.6){
      if(V.length===3)return{kind:'tri',p:V.map(v=>({x:v.x,y:v.y}))};
      const c={x:(V[0].x+V[1].x+V[2].x+V[3].x)/4,y:(V[0].y+V[1].y+V[2].y+V[3].y)/4};
      let bi=0,bl=0;for(let i=0;i<4;i++){const l=Math.hypot(V[(i+1)%4].x-V[i].x,V[(i+1)%4].y-V[i].y);if(l>bl){bl=l;bi=i}}
      let a=Math.atan2(V[(bi+1)%4].y-V[bi].y,V[(bi+1)%4].x-V[bi].x);
      a=((a+Math.PI/4)%(Math.PI/2)+Math.PI/2)%(Math.PI/2)-Math.PI/4; // entre -45° y 45°
      if(Math.abs(a)<7*Math.PI/180)a=0;
      const ca=Math.cos(a),sa=Math.sin(a);let hw=0,hh=0;for(const v of V){const dx=v.x-c.x,dy=v.y-c.y;hw+=Math.abs(dx*ca+dy*sa);hh+=Math.abs(-dx*sa+dy*ca)}hw/=4;hh/=4;
      if(Math.abs(hw-hh)<Math.max(hw,hh)*.07)hw=hh=(hw+hh)/2;
      return{kind:'rect',c,hw,hh,ang:a};
    }
  }
  if(ra/rb<1.13){let r=0;for(const q of Q)r+=Math.hypot(q.x-cx,q.y-cy);return{kind:'circle',c:{x:cx,y:cy},r:r/Q.length}}
  const k=Math.round(ang/(Math.PI/2));if(Math.abs(ang-k*Math.PI/2)<3*Math.PI/180)ang=k*Math.PI/2;
  return{kind:'ellipse',c:{x:cx,y:cy},ra,rb,ang};
}
function fitOpen(Q,a,b){
  const L=Math.hypot(b.x-a.x,b.y-a.y)||1;let maxd=0,pos=0,neg=0;
  for(const p of Q){const d=((b.x-a.x)*(a.y-p.y)-(a.x-p.x)*(b.y-a.y))/L;if(Math.abs(d)>maxd)maxd=Math.abs(d);if(d>pos)pos=d;if(-d>neg)neg=-d}
  const A={x:a.x,y:a.y},B={x:b.x,y:b.y},circ=arcFit(Q,a,b);
  if(maxd<L*.1+3/V.s)return{kind:'line',a:A,b:B};
  const th=Math.max(L*.045,4/V.s);
  if(pos>th&&neg>th){ // cambia de lado: curva en S (Bézier cúbica por mínimos cuadrados con los extremos fijos)
    const n=Q.length;let c11=0,c12=0,c22=0,x1=0,y1=0,x2=0,y2=0;
    for(let i=0;i<n;i++){const t=i/(n-1),u=1-t,b0=u*u*u,b1=3*u*u*t,b2=3*u*t*t,b3=t*t*t,rx=Q[i].x-b0*a.x-b3*b.x,ry=Q[i].y-b0*a.y-b3*b.y;c11+=b1*b1;c12+=b1*b2;c22+=b2*b2;x1+=b1*rx;y1+=b1*ry;x2+=b2*rx;y2+=b2*ry}
    const det=c11*c22-c12*c12;
    if(Math.abs(det)>1e-9)return{kind:'curve',p:[A,{x:(x1*c22-x2*c12)/det,y:(y1*c22-y2*c12)/det},{x:(c11*x2-c12*x1)/det,y:(c11*y2-c12*y1)/det},B]};
  }
  if(!circ||circ.r>L*4)return{kind:'line',a:A,b:B};
  const m=Q[Q.length>>1],d=Math.hypot(m.x-circ.x,m.y-circ.y)||1;
  return{kind:'arc',a:A,b:B,m:{x:circ.x+(m.x-circ.x)*circ.r/d,y:circ.y+(m.y-circ.y)*circ.r/d}};
}
function setShape(s,shape,pr){
  s.shape=shape;s.shapeP=pr;s.pts=shapePts(shape,pr);s.locked=true;s.tail=null;V.uiDirty=true;
  s.taper=!!s.taper0&&!closedShape(shape);s.final=s.taper;s.T=s.pts[s.pts.length-1].len;
  strokeRender(s);
}

/* --- Último trazo: se puede suavizar o, si fue una forma, ajustar con asas --- */
const Last={entry:null,layer:null,s:null,base:null,shape:null,pr:.7,re:false,shown:''};
function lastValid(){return!!(Last.entry&&doc&&Hist.pos>0&&Hist.stack[Hist.pos-1]===Last.entry&&doc.layers.includes(Last.layer)&&!Float.cur&&!Magic.on&&!Stroke.live&&!Last.layer.locked)}
function lastKeep(s){
  Last.entry=Hist.stack[Hist.pos-1];Last.shape=s.shape?JSON.parse(JSON.stringify(s.shape)):null;
  if(Last.re)return;
  Last.layer=s.layer;Last.pr=s.shapeP||.7;
  Last.s={B:s.B,size:s.size,opacity:s.opacity,stream:s.stream,taper0:s.taper0,erase:s.erase,color:s.color,sym:s.sym,mats:s.mats,behind:s.behind};
  Last.base=s.pts.map(p=>({x:p.x,y:p.y,p:p.p,tl:p.tl||0}));
  lastUI(true);
}
function lastUI(fresh){
  if(Last.re)return;
  const st=!doc?'':ShapeEdit.on?'edit':lastValid()&&(S.tool==='brush'||S.tool==='eraser')?(Last.shape?'shape':'smooth'):'';
  if(st!==Last.shown)renderOpts();else if(fresh&&st==='smooth'){const i=$('#o-sm');if(i){i.value=0;i.nextElementSibling.textContent='0'}}
}
function reStroke(pts,shape){
  if(!lastValid())return null;const l=Last;
  Hist.quiet=true;try{Hist.undo()}finally{Hist.quiet=false}
  if(Hist.stack[Hist.pos]!==l.entry)return null;
  const x=Hist.stack.pop();Hist.bytes-=x.bytes;freeEntry(x);
  let len=0;const P=pts.map((p,i)=>{if(i)len+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);return{x:p.x,y:p.y,p:p.p,tl:p.tl||0,len}});
  const e=P[P.length-1],taper=!!l.s.taper0&&!(shape&&closedShape(shape));
  const s=Stroke.live={layer:l.layer,...l.s,taper,pts:P,sm:{x:e.x,y:e.y,p:e.p,tl:0},raw:{x:e.x,y:e.y,p:e.p,tl:0},rawT:0,maxP:1,residual:Infinity,bbox:null,frame:null,final:taper,T:len,locked:true,clipR:null,tail:null,shape:shape||null,shapeP:l.pr};
  strokeRender(s);return s;
}
/* Suavizado: remuestreo por longitud y tres pasadas de promedio (aproxima una campana); los extremos no se mueven */
function smoothPts(base,k){
  if(k<=0||base.length<4)return base.map(p=>({...p}));
  let T=0;const L=[0];for(let i=1;i<base.length;i++){T+=Math.hypot(base[i].x-base[i-1].x,base[i].y-base[i-1].y);L.push(T)}
  if(T<8)return base.map(p=>({...p}));
  const step=Math.max(1.5,T/1500),n=Math.max(4,Math.round(T/step)+1),R=[];let j=1;
  for(let i=0;i<n;i++){const d=T*i/(n-1);while(j<base.length-1&&L[j]<d)j++;const a=base[j-1],b=base[j],t=clamp((d-L[j-1])/((L[j]-L[j-1])||1),0,1);R.push({x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),p:lerp(a.p,b.p,t),tl:lerp(a.tl||0,b.tl||0,t)})}
  const sigma=k*k*Math.min(60/V.s,T*.12)/step,w=Math.max(1,Math.round((Math.sqrt(4*sigma*sigma+1)-1)/2));
  const box=key=>{for(let pass=0;pass<3;pass++){const src=R.map(p=>p[key]),pre=[0];for(let i=0;i<n;i++)pre.push(pre[i]+src[i]);
    for(let i=0;i<n;i++){const ww=Math.min(w,i,n-1-i),a=i-ww,b=i+ww;R[i][key]=(pre[b+1]-pre[a])/(b-a+1)}}};
  box('x');box('y');box('p');
  return R;
}
function smoothLast(k){
  if(!lastValid()||Last.shape)return false;
  Last.re=true;try{const s=reStroke(smoothPts(Last.base,k),null);if(s)strokeEnd()}finally{Last.re=false}
  return true;
}
const ShapeEdit={
  _on:false,orig:null,
  get on(){return this._on&&!!Stroke.live&&Stroke.live.locked&&!!Stroke.live.shape},
  begin(){
    if(!lastValid()||!Last.shape)return false;
    const sh=JSON.parse(JSON.stringify(Last.shape));this.orig=JSON.parse(JSON.stringify(sh));
    Last.re=true;let s;try{s=reStroke(shapePts(sh,Last.pr),sh)}finally{Last.re=false}if(!s)return false;
    this._on=true;lastUI();V.uiDirty=true;toast('Mueve los puntos para ajustar la forma',2200);return true;
  },
  hit(x,y){const H=shapeHandles(Stroke.live.shape);let best=-1,bd=30;H.forEach((h,i)=>{const sc=toScr(h.x,h.y),d=Math.hypot(sc.x-x,sc.y-y);if(d<bd){bd=d;best=i}});return best},
  drag(i,q){const s=Stroke.live;if(!this.on)return;shapeDrag(s.shape,i,q);setShape(s,s.shape,s.shapeP)},
  done(){if(!this.on){this._on=false;return}this._on=false;Last.re=true;try{strokeEnd()}finally{Last.re=false}lastUI()},
  cancel(){if(this.on){const s=Stroke.live;setShape(s,JSON.parse(JSON.stringify(this.orig)),s.shapeP)}this.done()},
  abort(){this._on=false;strokeAbort();Last.entry=null;lastUI()}
};
function drawShapeHandles(c){
  const s=Stroke.live,sh=s.shape,H=shapeHandles(sh),px=1/V.s;
  c.save();c.setLineDash([5*px,5*px]);c.lineWidth=1.5*px;c.strokeStyle='#5ec8f2';
  if(sh.kind==='curve'){c.beginPath();c.moveTo(H[0].x,H[0].y);c.lineTo(H[1].x,H[1].y);c.moveTo(H[3].x,H[3].y);c.lineTo(H[2].x,H[2].y);c.stroke()}
  else if(sh.kind==='ellipse'||sh.kind==='rect'||sh.kind==='circle'){c.beginPath();for(let i=1;i<H.length;i++){c.moveTo(H[0].x,H[0].y);c.lineTo(H[i].x,H[i].y)}c.stroke()}
  c.setLineDash([]);
  H.forEach((h,i)=>{c.beginPath();c.arc(h.x,h.y,9*px,0,Math.PI*2);c.fillStyle=i===0&&closedShape(sh)&&sh.kind!=='tri'?'#5ec8f2':'#fff';c.fill();c.lineWidth=2*px;c.strokeStyle='#5ec8f2';c.stroke()});
  c.restore();
}

/* --- Relleno arrastrando: cada zona que toca el lápiz se rellena; todo queda como un solo paso --- */
function fillDragAt(a,q){
  const L=activeLayer(),x=Math.floor(q.x),y=Math.floor(q.y);if(x<0||y<0||x>=doc.w||y>=doc.h)return;
  const d=L.ctx.getImageData(x,y,1,1).data,[r,g,b]=hexToRgb(S.color);
  if(d[3]===255&&d[0]===r&&d[1]===g&&d[2]===b)return; // esta zona ya tiene el color
  if(FillBg.use()&&FillBg.busy)return;
  doFill(x,y,true,true);
}
Hist.merge=function(from,label){
  if(this.pos!==this.stack.length||this.pos-from<2)return false;
  const es=this.stack.splice(from),e={label,patches:[].concat(...es.map(x=>x.patches||[])),bytes:es.reduce((s,x)=>s+x.bytes,0)};
  this.stack.push(e);this.pos=this.stack.length;updateUndoUI();if(Pop.open==='hist')renderHist();return true;
};
/* --- Base automática: rellena de una vez todas las zonas cerradas que aún no tienen color --- */
function autoBase(){
  const L=activeLayer();if(!L.visible){toast('La capa está oculta');return 0}if(L.locked){toast('La capa «'+L.name+'» está bloqueada');return 0}
  const ref=refLayer();if(!ref){toast('Marca primero la capa de línea como «Referencia para el relleno»');return 0}
  if(ref===L){toast('Elige una capa de color: la capa de línea es la referencia');return 0}
  const w=doc.w,h=doc.h,N=w*h,gap=S.fill.gap|0,bar=fillBarrier('ref',L,ref,0),use=dilatedFor(bar,gap);
  const al=L.bounds?L.ctx.getImageData(0,0,w,h).data:null,lab=new Uint16Array(N),cnt=[0],emp=[0],bor=[0],st=[];let id=0;
  for(let s0=0;s0<N;s0++){
    if(use[s0]||lab[s0])continue;if(id>=65000)break;id++;cnt.push(0);emp.push(0);bor.push(0);st.push(s0);
    while(st.length){
      const s=st.pop();if(lab[s]||use[s])continue;const y=(s/w)|0,x=s-y*w,row=y*w;let l=x,r=x;
      while(l>0&&!use[row+l-1]&&!lab[row+l-1])l--;while(r<w-1&&!use[row+r+1]&&!lab[row+r+1])r++;
      if(l===0||r===w-1||y===0||y===h-1)bor[id]=1;
      let up=false,dn=false;
      for(let i=l;i<=r;i++){const k=row+i;lab[k]=id;cnt[id]++;if(!al||al[k*4+3]===0)emp[id]++;
        if(y>0){const u=k-w,ok=!use[u]&&!lab[u];if(ok&&!up)st.push(u);up=ok}
        if(y<h-1){const d=k+w,ok=!use[d]&&!lab[d];if(ok&&!dn)st.push(d);dn=ok}}
    }
  }
  const good=new Uint8Array(id+1);let zones=0;for(let i=1;i<=id;i++)if(!bor[i]&&cnt[i]>=40&&emp[i]>cnt[i]*.9){good[i]=1;zones++}
  if(!zones){toast('No hay zonas cerradas sin color. Revisa que la línea esté cerrada o sube «Huecos».',3600);return 0}
  const m=new Uint8Array(N);let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++){const o=y*w;for(let x=0;x<w;x++)if(good[lab[o+x]]){m[o+x]=1;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  const grow=gap+(S.fill.expand|0),box=rClip({x:x0-grow-1,y:y0-grow-1,w:x1-x0+2*grow+3,h:y1-y0+2*grow+3},w,h);
  if(grow>0){const g=dilate(m,w,h,grow);for(let y=box.y;y<box.y+box.h;y++){const o=y*w;for(let x=box.x;x<box.x+box.w;x++){const i=o+x;if(g[i]&&!m[i]&&(use[i]||bar[i]))m[i]=1}}}
  const mb=new Uint8Array(box.w*box.h);for(let y=0;y<box.h;y++){const so=(y+box.y)*w+box.x,dO=y*box.w;for(let x=0;x<box.w;x++)mb[dO+x]=m[so+x]}
  fillPaint(L,box,mb,S.color,'base automática',true);
  toast(zones===1?'Se rellenó 1 zona cerrada':'Se rellenaron '+zones+' zonas cerradas',2600);
  return zones;
}

function symChip(){return''}
