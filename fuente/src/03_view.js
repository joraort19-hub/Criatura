/* ===== Vista: el lienzo del documento se muestra con transformación CSS (la GPU hace zoom, giro y desplazamiento).
   Solo se recompone la zona que cambia; las guías, el lazo y las asas van en capas aparte; el cursor es un elemento. ===== */
const V={x:0,y:0,s:1,r:0,mirror:false,w:0,h:0,dpr:1,pending:null,viewDirty:true,guideDirty:true,uiDirty:true,hover:null,loupe:null,el:{},gX:null,uX:null,hudT:0,fps:0,fc:0,ft:0,composeMs:0,uiDrawn:false};
function viewInit(){
  V.el={stage:$('#stage'),paper:$('#paper'),guides:$('#ov-guides'),ui:$('#ov-ui'),cursor:$('#cursor'),loupe:$('#loupe'),hud:$('#hud')};
  V.gX=V.el.guides.getContext('2d');V.uX=V.el.ui.getContext('2d');
}
function viewResize(){
  V.dpr=Perf.lite?1:Math.min(window.devicePixelRatio||1,2);
  const w=V.el.stage.clientWidth||window.innerWidth,h=V.el.stage.clientHeight||window.innerHeight;
  const first=!V.w;V.w=w;V.h=h;
  for(const c of [V.el.guides,V.el.ui]){c.width=Math.round(w*V.dpr);c.height=Math.round(h*V.dpr)}
  if(first&&doc)fitView();
  V.viewDirty=V.guideDirty=V.uiDirty=true;V.uiDrawn=true;
}
function attachDoc(){const st=V.el.stage;if(W.comp.parentNode!==st)st.insertBefore(W.comp,V.el.guides);W.comp.style.width=doc.w+'px';W.comp.style.height=doc.h+'px';V.viewDirty=true}
function fitScale(){const z=S.uiScale||1,top=118*z,bot=28,side=Math.min(96*z,V.w*.1);return Math.min(Math.max(80,V.w-side*2)/doc.w,Math.max(80,V.h-top-bot)/doc.h)}
function fitView(){
  if(!doc)return;
  const z=S.uiScale||1,top=118*z,bot=28,side=Math.min(96*z,V.w*.1);
  const aw=Math.max(80,V.w-side*2),ah=Math.max(80,V.h-top-bot);
  V.s=Math.min(aw/doc.w,ah/doc.h);V.r=0;
  const cx=side+aw/2,cy=top+ah/2;
  V.x=cx-doc.w*V.s/2;V.y=cy-doc.h*V.s/2;
  if(V.mirror)V.x=cx+doc.w*V.s/2;
  V.viewDirty=true;
}
const vm=()=>V.mirror?-1:1;
function toDoc(sx,sy){const c=Math.cos(V.r),s=Math.sin(V.r),dx=sx-V.x,dy=sy-V.y;return{x:(dx*c+dy*s)/V.s*vm(),y:(-dx*s+dy*c)/V.s}}
function toScr(px,py){px*=vm();const c=Math.cos(V.r),s=Math.sin(V.r);return{x:V.x+V.s*(px*c-py*s),y:V.y+V.s*(px*s+py*c)}}
function setDocTransform(c){const d=V.dpr,co=Math.cos(V.r),si=Math.sin(V.r),m=vm();c.setTransform(d*V.s*co*m,d*V.s*si*m,-d*V.s*si,d*V.s*co,d*V.x,d*V.y)}
function applyView(){
  const co=Math.cos(V.r),si=Math.sin(V.r),m=vm(),s=V.s;
  W.comp.style.transform=`matrix(${s*co*m},${s*si*m},${-s*si},${s*co},${V.x},${V.y})`;
  W.comp.classList.toggle('px',s*V.dpr>=3);
  const p=V.el.paper;p.style.width=doc.w*s+'px';p.style.height=doc.h*s+'px';
  p.style.transform=`translate(${V.x}px,${V.y}px) rotate(${V.r}rad)${m<0?' scaleX(-1)':''}`;
  p.style.background=doc.paperVisible?doc.paper:'';p.classList.toggle('clear',!doc.paperVisible);
}

/* Un solo bucle por cuadro: compone lo pendiente y actualiza lo que haya cambiado */
function frame(t){
  requestAnimationFrame(frame);
  if(!doc||$('#studio').hidden){flushFree();return}
  V.fc++;if(t-V.ft>=1000){V.fps=Math.round(V.fc*1000/(t-V.ft));V.fc=0;V.ft=t}
  Perf.frame(t);
  if(Stroke.live)strokeCatchUp(t);
  if(V.pending){const t0=performance.now();composeRect(V.pending);V.pending=null;V.composeMs=performance.now()-t0}
  if(V.viewDirty){V.viewDirty=false;applyView();V.guideDirty=V.uiDirty=true;placeCursor()}
  if(V.guideDirty){V.guideDirty=false;drawGuides()}
  if(V.uiDirty){V.uiDirty=false;drawUi()}
  flushFree();
  if(Diag.on)Diag.tick(t);
  if(Rec.on)Rec.frame(t);
}

/* Guías de construcción y eje de simetría (solo se redibujan al cambiar la vista o las guías) */
function drawGuides(){
  const c=V.gX,cv=V.el.guides;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);
  const g=doc.guide.visible&&doc.guide.tpl!=='libre';if(!g&&!S.sym)return;
  setDocTransform(c);const px=1/V.s;
  if(g){c.save();c.globalAlpha=doc.guide.opacity;c.strokeStyle='#2f9fd6';c.fillStyle='#2f9fd6';c.lineWidth=2*px;c.setLineDash([9*px,7*px]);drawGuideShapes(c,doc.guide.tpl,doc.w,doc.h,true,doc.guide.custom);c.restore();if(GEdit.on){c.save();for(const hd of GEdit.handles()){c.beginPath();c.arc(hd.x,hd.y,(hd.hi?6:8)*px,0,Math.PI*2);c.fillStyle=hd.hi?'#fff':'#2f9fd6';c.fill();c.lineWidth=1.5*px;c.strokeStyle='#1c1921';c.stroke()}c.restore()}}
  if(S.sym)drawSymAxis(c,px);
}
/* Lazo, asas de transformar y punta predicha del trazo */
function drawUi(){
  const c=V.uX,cv=V.el.ui;
  const lasso=Lasso.pts&&(Lasso.pts.length>1||Lasso.polyOn),tail=Stroke.live&&Stroke.live.tail;
  if(!Sel.paths.length&&!lasso&&!Float.cur&&!tail&&!GapMark.pts&&!ShapeEdit.on){if(V.uiDrawn){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);V.uiDrawn=false}return}
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);V.uiDrawn=true;
  setDocTransform(c);const px=1/V.s;
  for(const sp of Sel.paths){const pa=lassoPathM(sp.pts);c.save();c.lineWidth=1.6*px;c.strokeStyle='#fff';c.stroke(pa);c.strokeStyle=sp.sub?'#ff5a6e':'#1c1921';c.setLineDash([6*px,6*px]);c.stroke(pa);c.restore()}
  if(lasso){
    const p=Lasso.pts,pa=new Path2D();pa.moveTo(p[0].x,p[0].y);for(let i=1;i<p.length;i++)pa.lineTo(p[i].x,p[i].y);
    c.save();
    if(S.lasso==='fill'&&!Lasso.select&&p.length>2){const pf=new Path2D(pa);pf.closePath();c.globalAlpha=.35;c.fillStyle=S.color;c.fill(pf);c.globalAlpha=1}
    c.lineWidth=1.6*px;c.strokeStyle='#fff';c.stroke(pa);c.strokeStyle='#1c1921';c.setLineDash([6*px,6*px]);c.stroke(pa);
    if(!Lasso.select)for(const M of symMats()){c.save();c.transform(M.a,M.b,M.c,M.d,M.e,M.f);c.globalAlpha=.6;c.stroke(pa);c.restore()}
    if(Lasso.polyOn){c.setLineDash([]);p.forEach((q,i)=>{c.beginPath();c.arc(q.x,q.y,(i?5:9)*px,0,Math.PI*2);c.fillStyle=i?'#fff':'#5ec8f2';c.fill();c.lineWidth=1.5*px;c.strokeStyle='#1c1921';c.stroke()})}
    c.restore();
  }
  if(Float.cur)drawHandles(c);
  if(ShapeEdit.on)drawShapeHandles(c);
  if(GapMark.pts){c.save();c.lineWidth=3*px;for(const p of GapMark.pts){c.strokeStyle='#fff';c.beginPath();c.arc(p.x,p.y,26*px,0,Math.PI*2);c.stroke();c.strokeStyle='#ff5a6e';c.setLineDash([7*px,5*px]);c.beginPath();c.arc(p.x,p.y,26*px,0,Math.PI*2);c.stroke();c.setLineDash([])}c.restore()}
  if(tail)drawTail(c,Stroke.live);
}
/* Cursor del pincel (contorno al acercar el lápiz o con el ratón) */
function placeCursor(){
  const el=V.el.cursor,h=V.hover;
  const show=h&&S.cursor&&doc&&!Stroke.live&&!Magic.on&&(S.tool==='brush'||S.tool==='eraser');
  if(!show){if(el.style.display!=='none')el.style.display='none';return}
  const d=Math.max(4,curBrushState().size*V.s);
  el.style.display='block';el.style.width=el.style.height=d+'px';el.style.transform=`translate(${h.x-d/2}px,${h.y-d/2}px)`;
}
function placeLoupe(){const el=V.el.loupe,l=V.loupe;if(!l){el.style.display='none';return}el.style.display='block';el.style.borderColor=l.col;el.style.transform=`translate(${l.x}px,${l.y}px)`}
function showHud(t){const el=V.el.hud;el.textContent=t;el.classList.add('on');clearTimeout(V.hudT);V.hudT=setTimeout(()=>el.classList.remove('on'),700)}

/* ===== Plantillas de construcción (coordenadas 0..1 de un cuadrado centrado) ===== */
const GUIDES={
  libre:{name:'Sin guías',sub:'Lienzo libre',s:[]},
  chibi:{name:'Cabeza grande',sub:'Mascota tierna',s:[['c',.5,.36,.2],['e',.5,.4,.2,.055,0],['l',.5,.1,.5,.93],['e',.5,.73,.15,.15,0],['l',.31,.9,.69,.9],['e',.37,.32,.05,.075,0],['e',.63,.32,.05,.075,0]]},
  cuadrupedo:{name:'Cuadrúpedo',sub:'Cuatro patas',s:[['c',.31,.34,.13],['e',.31,.37,.13,.04,0],['e',.58,.58,.24,.13,0],['l',.38,.44,.44,.5],['l',.42,.66,.42,.85],['l',.51,.69,.51,.86],['l',.68,.69,.68,.86],['l',.77,.66,.77,.85],['q',.81,.52,.95,.48,.9,.34],['l',.12,.86,.92,.86]]},
  bipedo:{name:'Bípedo',sub:'De pie, dos patas',s:[['c',.5,.22,.13],['e',.5,.245,.13,.035,0],['l',.5,.05,.5,.95],['e',.5,.5,.13,.17,0],['e',.5,.66,.11,.06,0],['l',.44,.68,.41,.91],['l',.56,.68,.59,.91],['l',.39,.41,.29,.58],['l',.61,.41,.71,.58],['l',.25,.92,.75,.92]]},
  volador:{name:'Volador',sub:'Con alas',s:[['c',.5,.36,.15],['e',.5,.39,.15,.04,0],['e',.5,.62,.12,.13,0],['e',.26,.47,.17,.075,-.5],['e',.74,.47,.17,.075,.5],['q',.5,.75,.56,.85,.66,.84],['l',.5,.14,.5,.88]]},
  giro:{name:'Hoja de giro',sub:'Frente, 3/4 y perfil',s:[['c',.18,.3,.105],['c',.5,.3,.105],['c',.82,.3,.105],['e',.18,.58,.085,.13,0],['e',.5,.58,.085,.13,0],['e',.82,.58,.085,.13,0],['l',.18,.16,.18,.86],['q',.54,.2,.56,.3,.54,.41],['l',.03,.195,.97,.195],['l',.03,.31,.97,.31],['l',.03,.405,.97,.405],['l',.03,.6,.97,.6],['l',.03,.82,.97,.82],['t',.18,.1,'Frente'],['t',.5,.1,'Tres cuartos'],['t',.82,.1,'Perfil']]},
  expresiones:{name:'Expresiones',sub:'Seis caras',s:[].concat(...[[.2,.3],[.5,.3],[.8,.3],[.2,.72],[.5,.72],[.8,.72]].map(([x,y])=>[['c',x,y,.12],['l',x,y-.12,x,y+.12],['e',x,y+.015,.12,.035,0]]))}
};
function drawGuideShapes(c,tpl,w,h,labels,shapes){
  const g=shapes?{s:shapes}:GUIDES[tpl];if(!g)return;
  const S2=Math.min(w,h),ox=(w-S2)/2,oy=(h-S2)/2,X=v=>ox+v*S2,Y=v=>oy+v*S2;
  for(const s of g.s){
    c.beginPath();
    if(s[0]==='c'){c.arc(X(s[1]),Y(s[2]),s[3]*S2,0,Math.PI*2);c.stroke()}
    else if(s[0]==='e'){c.ellipse(X(s[1]),Y(s[2]),s[3]*S2,s[4]*S2,s[5],0,Math.PI*2);c.stroke()}
    else if(s[0]==='l'){c.moveTo(X(s[1]),Y(s[2]));c.lineTo(X(s[3]),Y(s[4]));c.stroke()}
    else if(s[0]==='q'){c.moveTo(X(s[1]),Y(s[2]));c.quadraticCurveTo(X(s[3]),Y(s[4]),X(s[5]),Y(s[6]));c.stroke()}
    else if(s[0]==='t'&&labels){c.save();c.setLineDash([]);c.font=`600 ${Math.round(S2*.03)}px -apple-system,system-ui,sans-serif`;c.textAlign='center';c.fillText(s[3],X(s[1]),Y(s[2]));c.restore()}
  }
}
