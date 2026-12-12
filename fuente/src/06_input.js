/* ===== Estado de la app ===== */
const S={
  tool:'brush',prevTool:'brush',brush:lsGet('brush','boceto'),eraserBrush:lsGet('ebrush','pincel'),
  color:lsGet('color','#2a2230'),recent:lsGet('recent',[]),sym:false,lasso:'fill',
  fill:Object.assign({sample:'ref',gap:3,expand:2,tol:12},lsGet('fill',{})),
  pen:lsGet('pen','auto'),curve:lsGet('curve',1),minPress:lsGet('minPress',0),cursor:lsGet('cursor',true),qs:lsGet('qs',true),
  predict:lsGet('predict',true),palm:lsGet('palm',true),fingerPick:lsGet('fingerPick',true),
  cal:lsGet('cal',null),calOn:lsGet('calOn',false),vstab:lsGet('vstab',true),palmLearn:lsGet('palmLearn',true),adapt:lsGet('adapt',true),
  magicTarget:'layer',palette:lsGet('palette',0),symMode:lsGet('symMode','v'),symN:lsGet('symN',6),symC:lsGet('symC',{x:.5,y:.5}),symA:lsGet('symA',0),harm:lsGet('harm','comp'),behind:false,selOp:'new',lassoPoly:false,memTier:lsGet('memTier','normal'),fillBg:'auto',
  lefty:lsGet('lefty',false),uiScale:lsGet('uiScale',1),keys:lsGet('keys',{}),gest:Object.assign({tap2:'undo',tap3:'redo',dbl:'none',pinchFit:true},lsGet('gest',{}))
};

/* ===== Entrada: Apple Pencil, dedos, ratón y teclado ===== */
const P={ptr:new Map(),act:null,nav:null,navMouse:false,gest:null,penSeen:lsGet('penSeen',false),space:false,penT:-1e9,penDown:false,el:null};
const penOnly=()=>S.pen==='on'||(S.pen==='auto'&&P.penSeen);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const nowMs=()=>performance.now();
const touchList=()=>[...P.ptr.values()].filter(p=>p.type==='touch'&&!p.swallow);
function navPointers(){if(P.navMouse)return[...P.ptr.values()].filter(p=>p.type==='mouse');return touchList().slice(0,2)}
function minScale(){return Math.min(.05,fitScale()*.2)}
const viewSnap=()=>({x:V.x,y:V.y,s:V.s,r:V.r});
const midOf=ps=>ps.length>1?{x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2}:{x:ps[0].x,y:ps[0].y};
function zoomText(){const d=Math.round(((V.r*180/Math.PI)%360+540)%360-180);return Math.round(V.s*100)+' %'+(d?'   '+d+'°':'')}

function navInit(){
  const ps=navPointers();if(!ps.length){P.nav=null;return}
  const m=midOf(ps),prev=P.nav;
  P.nav={n:ps.length,d0:ps.length>1?Math.max(1,dist(ps[0],ps[1])):1,a0:ps.length>1?Math.atan2(ps[1].y-ps[0].y,ps[1].x-ps[0].x):0,s0:V.s,r0:V.r,q:toDoc(m.x,m.y),t0:prev?prev.t0:nowMs(),pinch:!!(prev&&prev.pinch)||ps.length>1,view0:prev?prev.view0:viewSnap()};
}
function navMove(){
  const ps=navPointers();if(!P.nav||ps.length!==P.nav.n){navInit();return}
  const m=midOf(ps);
  if(ps.length>1){
    V.s=clamp(P.nav.s0*dist(ps[0],ps[1])/P.nav.d0,minScale(),64);
    let r=P.nav.r0+(Math.atan2(ps[1].y-ps[0].y,ps[1].x-ps[0].x)-P.nav.a0);
    const q=Math.PI/2,sn=Math.round(r/q)*q;if(Math.abs(r-sn)<.08)r=sn;V.r=r;
    showHud(zoomText());
  }
  const q=P.nav.q,x=q.x*vm(),c=Math.cos(V.r),s=Math.sin(V.r);
  V.x=m.x-V.s*(x*c-q.y*s);V.y=m.y-V.s*(x*s+q.y*c);V.viewDirty=true;
}
/* Pellizco rápido hacia dentro: el lienzo se encaja en la pantalla */
function navEnd(){const n=P.nav;P.nav=null;P.navMouse=false;if(S.gest.pinchFit&&n&&n.pinch&&nowMs()-n.t0<450&&V.s<fitScale()*.8){fitView();showHud('Lienzo encajado')}}
function zoomAt(x,y,k){const q=toDoc(x,y);V.s=clamp(V.s*k,minScale(),64);const px=q.x*vm(),c=Math.cos(V.r),s=Math.sin(V.r);V.x=x-V.s*(px*c-q.y*s);V.y=y-V.s*(px*s+q.y*c);V.viewDirty=true;showHud(zoomText())}

function onDown(e){
  if(!doc)return;if(e.cancelable)e.preventDefault();if(Rec.on)Rec.event(e,'d');
  const t=nowMs(),info={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t,t0:t,speed:0,swallow:false,hold:0};
  P.ptr.set(e.pointerId,info);
  try{P.el.setPointerCapture(e.pointerId)}catch(_){}
  if(Pop.open){Pop.close();info.swallow=true;return}
  if(e.pointerType==='pen'){
    if(!P.penSeen){P.penSeen=true;lsSet('penSeen',true)}
    P.penT=t;P.penDown=true;P.penXY={x:e.clientX,y:e.clientY};
    if(P.nav&&!P.navMouse){ // la mano movió el lienzo justo antes del lápiz: la vista vuelve a su sitio
      if(S.palm&&t-P.nav.t0<600&&P.nav.view0){Object.assign(V,P.nav.view0);V.viewDirty=true}
      P.nav=null;
    }
    for(const p of P.ptr.values())if(p.type==='touch'){p.swallow=true;clearTimeout(p.hold)}
    P.gest=null;
    if(P.act&&P.act.type==='touch')cancelAction();
    if(P.act)return;
    beginAction(info,e);return;
  }
  if(e.pointerType==='touch'){
    const big=Math.max(e.width||0,e.height||0);
    // mano apoyada: toques durante el trazo, justo después, o contactos muy anchos poco después de usar el lápiz
    if(S.palm&&(P.penDown||t-P.penT<350||(big>=100&&t-P.penT<10000))){
      info.swallow=true;
      if(S.palmLearn&&P.penXY&&(P.penDown||big>=100))Palm.learn(e.clientX-P.penXY.x,e.clientY-P.penXY.y);
      return;
    }
    // zona aprendida: un toque donde suele caer tu mano, poco después de usar el lápiz, también se ignora
    if(S.palm&&S.palmLearn&&t-P.penT<2500&&Palm.inZone(e.clientX,e.clientY,P.penXY)){info.swallow=true;return}
    const tl=touchList();
    if(tl.length===1)P.gest={t0:t,max:1,moved:false};else if(P.gest)P.gest.max=Math.max(P.gest.max,tl.length);
    if(tl.length>=2)tl.forEach(p=>clearTimeout(p.hold));
    if(tl.length>=2||penOnly()){
      if(P.act&&P.act.type==='touch')cancelAction();
      if(!P.act){P.navMouse=false;navInit();if(tl.length===1&&S.fingerPick&&penOnly()&&t-P.penT>3000)info.hold=setTimeout(()=>fingerPick(info),550)}
      return;
    }
  }
  if(P.act)return;
  if(e.pointerType==='mouse'&&(e.button===1||e.button===2||P.space)){P.navMouse=true;navInit();return}
  beginAction(info,e);
}
/* Mantener un dedo quieto: cuentagotas (el lápiz nunca activa el cuentagotas por accidente) */
function fingerPick(info){
  if(!P.ptr.has(info.id)||info.swallow||P.act||touchList().length!==1)return;
  if(Math.hypot(info.x-info.x0,info.y-info.y0)>10)return;
  if(P.nav&&P.nav.view0){Object.assign(V,P.nav.view0);V.viewDirty=true}
  P.nav=null;P.gest=null;
  P.act={type:'touch',id:info.id,tool:'picker',picking:true,finger:true};
  pickUpdate(info);
}
function beginAction(info,e){
  if(Magic.on){if(Magic.scope==='one'){const q=toDoc(info.x,info.y);Magic.pick(q.x,q.y)}return}
  const p=toDoc(info.x,info.y),tool=S.tool;
  if(SymEdit.on){P.act={type:info.type,id:info.id,tool:'symc'};SymEdit.move(p);return}
  if(GEdit.on){const h=GEdit.hit(info.x,info.y);if(h)P.act={type:info.type,id:info.id,tool:'guide',h};return}
  if(ShapeEdit.on){const i=ShapeEdit.hit(info.x,info.y);if(i<0){ShapeEdit.done();return}P.act={type:info.type,id:info.id,tool:'shape',h:i};return}
  P.act={type:info.type,id:info.id,tool,p0:p};
  if(tool==='brush'||tool==='eraser'){
    const L=activeLayer();if(!L.visible){toast('La capa «'+L.name+'» está oculta');P.act=null;return}
    if(isLocked(L)){P.act=null;return}
    strokeBegin({x:p.x,y:p.y,p:pressureOf(e,0),tl:tiltOf(e)},tool==='eraser');
    P.act.still={x:info.x,y:info.y};placeCursor();
    if(Diag.on)Diag.sample(e,1);
  }else if(tool==='lasso'&&S.lassoPoly){
    P.act.poly=true;Lasso.select=S.lasso==='select';
    if(!Lasso.polyOn||!Lasso.pts){Lasso.pts=[p];Lasso.polyOn=true}
    else{const f=toScr(Lasso.pts[0].x,Lasso.pts[0].y);if(Lasso.pts.length>=3&&Math.hypot(f.x-info.x,f.y-info.y)<22){Lasso.polyOn=false;P.act=null;lassoEnd();renderOpts();return}Lasso.pts.push(p)}
    V.uiDirty=true;renderOpts();
  }else if(tool==='lasso'){Lasso.polyOn=false;Lasso.pts=[p];Lasso.select=S.lasso==='select';V.uiDirty=true}
  else if(tool==='transform'){if(!Float.cur&&!Float.begin(activeLayer())){P.act=null;return}xformDown(p,info)}
  else if(tool==='picker'){P.act.picking=true;pickUpdate(info)}
}
function onMove(e){
  if(!doc)return;if(Rec.on)Rec.event(e,'m');
  const info=P.ptr.get(e.pointerId);
  if(!info){if(e.pointerType!=='touch'){V.hover={x:e.clientX,y:e.clientY};placeCursor();if(Diag.on&&e.pointerType==='pen')Diag.sample(e,0)}return}
  if(info.swallow)return;
  if(e.pointerType==='pen'&&e.buttons===0&&P.act&&P.act.id===e.pointerId){onUp(e);return} // se perdió el final del trazo
  const t=nowMs(),dt=Math.max(1,t-info.t),sp=Math.hypot(e.clientX-info.x,e.clientY-info.y)/dt;
  info.speed=lerp(info.speed,sp,.3);info.x=e.clientX;info.y=e.clientY;info.t=t;
  if(info.type==='pen')P.penXY={x:info.x,y:info.y};
  if(info.type==='touch'&&Math.hypot(info.x-info.x0,info.y-info.y0)>10){if(P.gest)P.gest.moved=true;clearTimeout(info.hold)}
  if(P.nav){if(navPointers().some(p=>p.id===info.id))navMove();return}
  const a=P.act;if(!a||a.id!==e.pointerId)return;
  if(e.pointerType!=='touch')V.hover={x:info.x,y:info.y};
  if(a.picking){pickUpdate(info);return}
  if(a.tool==='brush'||a.tool==='eraser'){
    let evs=e.getCoalescedEvents?e.getCoalescedEvents():null;if(!evs||!evs.length)evs=[e];
    for(const ev of evs){const q=toDoc(ev.clientX,ev.clientY);strokeMove({x:q.x,y:q.y,p:pressureOf(ev,info.speed),tl:tiltOf(ev)})}
    const s=Stroke.live;
    if(s&&tailEligible(s)){const pr=e.getPredictedEvents?e.getPredictedEvents():null,last=pr&&pr.length?pr[pr.length-1]:e;s.tail=toDoc(last.clientX,last.clientY);V.uiDirty=true}
    strokeFlush();
    if(Diag.on)Diag.sample(e,evs.length);
    if(S.qs&&s&&!s.locked&&dist(info,a.still)>4){a.still={x:info.x,y:info.y};clearTimeout(a.qs);a.qs=setTimeout(()=>{if(P.act===a&&Stroke.live&&!Stroke.live.locked)quickShape()},650)}
  }else if(a.tool==='lasso'&&a.poly&&Lasso.pts){Lasso.pts[Lasso.pts.length-1]=toDoc(info.x,info.y);V.uiDirty=true}
  else if(a.tool==='lasso'&&Lasso.pts){const q=toDoc(info.x,info.y),l=Lasso.pts[Lasso.pts.length-1];if(dist(q,l)>1.5/V.s){Lasso.pts.push(q);V.uiDirty=true}}
  else if(a.tool==='transform')xformMove(toDoc(info.x,info.y));
  else if(a.tool==='shape')ShapeEdit.drag(a.h,toDoc(info.x,info.y));
  else if(a.tool==='guide')GEdit.drag(a.h,toDoc(info.x,info.y));
  else if(a.tool==='symc')SymEdit.move(toDoc(info.x,info.y));
  else if(a.tool==='fill'){
    if(!a.drag&&Math.hypot(info.x-info.x0,info.y-info.y0)>=12){a.drag=true;a.h0=Hist.pos;fillDragAt(a,toDoc(info.x0,info.y0))}
    if(a.drag&&(!a.lastF||Math.hypot(info.x-a.lastF.x,info.y-a.lastF.y)>6)){a.lastF={x:info.x,y:info.y};fillDragAt(a,toDoc(info.x,info.y))}
  }
}
function onUp(e){
  if(Rec.on)Rec.event(e,'u');
  const info=P.ptr.get(e.pointerId);if(!info)return;
  P.ptr.delete(e.pointerId);clearTimeout(info.hold);
  if(info.type==='pen'){P.penDown=[...P.ptr.values()].some(p=>p.type==='pen');P.penT=nowMs()}
  if(info.swallow)return;
  if(info.type==='touch'&&!touchList().length&&P.gest){
    const g=P.gest;P.gest=null;
    // toque de dos dedos: deshacer; de tres: rehacer (nunca justo después de usar el lápiz)
    if(!g.moved&&nowMs()-g.t0<400&&g.max>=2&&nowMs()-P.penT>500&&!(P.act&&P.act.type!=='touch')){
      if(P.act&&P.act.type==='touch')cancelAction();
      if(P.nav&&P.nav.view0){Object.assign(V,P.nav.view0);V.viewDirty=true}
      P.nav=null;runAction(g.max===2?S.gest.tap2:S.gest.tap3);return;
    }
    // doble toque con un dedo (solo cuando el dedo no dibuja)
    if(!g.moved&&g.max===1&&nowMs()-g.t0<250&&penOnly()&&S.gest.dbl!=='none'&&nowMs()-P.penT>500&&!P.act){
      const lt=P.lastTap;
      if(lt&&nowMs()-lt.t<350&&Math.hypot(info.x-lt.x,info.y-lt.y)<44){P.lastTap=null;if(P.nav&&P.nav.view0){Object.assign(V,P.nav.view0);V.viewDirty=true}P.nav=null;runAction(S.gest.dbl);return}
      P.lastTap={t:nowMs(),x:info.x,y:info.y};
    }
  }
  if(P.nav&&(info.type==='touch'||P.navMouse)){if(navPointers().length)navInit();else navEnd();return}
  const a=P.act;if(!a||a.id!==e.pointerId)return;
  finishAction(a,info,e.type==='pointercancel');
}
function finishAction(a,info,cancelled){
  clearTimeout(a.qs);P.act=null;
  if(a.picking){V.loupe=null;placeLoupe();if(a.col){setColor(a.col);if(a.tool==='picker'&&!a.finger&&S.prevTool!=='picker')setTool(S.prevTool)}return}
  if(a.tool==='brush'||a.tool==='eraser'){if(cancelled&&info.type==='touch')strokeAbort();else strokeEnd()}
  else if(a.tool==='fill'){if(a.drag){if(Hist.merge(a.h0,'relleno múltiple'))toast('Zonas rellenadas: '+(Hist.stack[Hist.pos-1].patches.length),1400)}else if(Math.hypot(info.x-info.x0,info.y-info.y0)<12){const q=toDoc(info.x0,info.y0);doFill(q.x,q.y)}}
  else if(a.tool==='lasso'){if(!a.poly)lassoEnd()}
  else if(a.tool==='transform')xformUp();
  else if(a.tool==='symc')SymEdit.end();
  else if(a.tool==='guide')docChanged();
}
function cancelAction(){
  const a=P.act;if(!a)return;clearTimeout(a.qs);P.act=null;
  if(a.picking){V.loupe=null;placeLoupe()}
  if(a.tool==='brush'||a.tool==='eraser')strokeAbort();
  else if(a.tool==='lasso'){if(!a.poly){Lasso.pts=null;V.uiDirty=true}}
  else if(a.tool==='transform')xformUp();
}
function pickUpdate(info){const q=toDoc(info.x,info.y),col=pickAt(q.x,q.y);if(col){V.loupe={x:info.x,y:info.y,col};if(P.act)P.act.col=col;placeLoupe()}}

function bindInput(){
  const el=P.el=V.el.stage;
  el.addEventListener('pointerdown',onDown);
  el.addEventListener('pointermove',onMove);
  el.addEventListener('pointerup',onUp);
  el.addEventListener('pointercancel',onUp);
  el.addEventListener('lostpointercapture',e=>{const a=P.act;if(a&&a.id===e.pointerId&&P.ptr.has(e.pointerId))onUp(e)});
  el.addEventListener('pointerleave',e=>{if(!P.ptr.has(e.pointerId)){V.hover=null;placeCursor()}});
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('wheel',e=>{e.preventDefault();const u=e.deltaMode===1?16:e.deltaMode===2?V.h:1,dx=e.deltaX*u,dy=e.deltaY*u;if(e.ctrlKey||e.metaKey)zoomAt(e.clientX,e.clientY,Math.exp(-clamp(dy,-120,120)*.01));else{V.x-=dx;V.y-=dy;V.viewDirty=true}},{passive:false});
  ['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(ShapeEdit.on)ShapeEdit.done();const a=P.act;if(a)finishAction(a,P.ptr.get(a.id)||{type:a.type,x:0,y:0,x0:0,y0:0},false);P.ptr.clear();P.nav=null;P.gest=null}});
  addEventListener('keydown',e=>{
    if($('#studio').hidden||!$('#modal').hidden)return;
    if(e.target.matches&&e.target.matches('input,textarea,select'))return;
    const k=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;
    if(mod&&k==='z'){e.preventDefault();e.shiftKey?Hist.redo():Hist.undo();return}
    if(mod&&k==='y'){e.preventDefault();Hist.redo();return}
    if(mod)return;
    if(k===' '){P.space=true;e.preventDefault();return}
    if(k==='enter'&&Float.cur){Float.commit();setTool(S.prevTool==='transform'?'brush':S.prevTool);return}
    if(k==='escape'){if(GEdit.on){GEdit.done();return}if(SymEdit.on){SymEdit.end();return}if(Lasso.polyOn){polyCancel();return}if(Sel.paths.length){Sel.clear();renderOpts();return}if(Float.cur){Float.cancel();return}if(document.body.classList.contains('clean')){toggleClean(false);return}Pop.close();return}
    const act=Object.keys(KEYDEF).find(a=>keyOf(a)===k);
    if(act){e.preventDefault();runAction(act);return}
  });
  addEventListener('keyup',e=>{if(e.key===' ')P.space=false});
}
