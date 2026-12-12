/* ===== Estado de la app ===== */
const S={
  tool:'brush',prevTool:'brush',brush:lsGet('brush','boceto'),eraserBrush:lsGet('ebrush','pincel'),
  color:lsGet('color','#2a2230'),recent:lsGet('recent',[]),sym:false,lasso:'fill',
  fill:Object.assign({sample:'ref',gap:3,expand:2,tol:12},lsGet('fill',{})),
  pen:lsGet('pen','auto'),curve:lsGet('curve',1),cursor:lsGet('cursor',true),qs:lsGet('qs',true),
  magicTarget:'layer',palette:lsGet('palette',0)
};

/* ===== Entrada: Apple Pencil, dedos, ratón y teclado ===== */
const P={ptr:new Map(),act:null,nav:null,navMouse:false,gest:null,penSeen:lsGet('penSeen',false),space:false};
const penOnly=()=>S.pen==='on'||(S.pen==='auto'&&P.penSeen);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const touchList=()=>[...P.ptr.values()].filter(p=>p.type==='touch'&&!p.swallow);
function navPointers(){if(P.navMouse)return[...P.ptr.values()].filter(p=>p.type==='mouse');return touchList().slice(0,2)}
function minScale(){return Math.min(.05,Math.min((V.w-120)/doc.w,(V.h-140)/doc.h)*.2)}

function navInit(){
  const ps=navPointers();if(!ps.length){P.nav=null;return}
  const m=ps.length>1?{x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2}:{x:ps[0].x,y:ps[0].y};
  P.nav={n:ps.length,d0:ps.length>1?Math.max(1,dist(ps[0],ps[1])):1,a0:ps.length>1?Math.atan2(ps[1].y-ps[0].y,ps[1].x-ps[0].x):0,s0:V.s,r0:V.r,q:toDoc(m.x,m.y)};
}
function navMove(){
  const ps=navPointers();if(!P.nav||ps.length!==P.nav.n){navInit();return}
  const m=ps.length>1?{x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2}:{x:ps[0].x,y:ps[0].y};
  if(ps.length>1){
    V.s=clamp(P.nav.s0*dist(ps[0],ps[1])/P.nav.d0,minScale(),64);
    let r=P.nav.r0+(Math.atan2(ps[1].y-ps[0].y,ps[1].x-ps[0].x)-P.nav.a0);
    const q=Math.PI/2,sn=Math.round(r/q)*q;if(Math.abs(r-sn)<.08)r=sn;V.r=r;
  }
  const q=P.nav.q,x=q.x*vm(),c=Math.cos(V.r),s=Math.sin(V.r);
  V.x=m.x-V.s*(x*c-q.y*s);V.y=m.y-V.s*(x*s+q.y*c);V.dirty=true;
}
function zoomAt(x,y,k){const q=toDoc(x,y);V.s=clamp(V.s*k,minScale(),64);const px=q.x*vm(),c=Math.cos(V.r),s=Math.sin(V.r);V.x=x-V.s*(px*c-q.y*s);V.y=y-V.s*(px*s+q.y*c);V.dirty=true}

function onDown(e){
  if(!doc)return;e.preventDefault();
  const info={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),speed:0,swallow:false};
  if(Pop.open){Pop.close();info.swallow=true;P.ptr.set(e.pointerId,info);return}
  try{V.el.setPointerCapture(e.pointerId)}catch(err){}
  if(e.pointerType==='pen'&&!P.penSeen){P.penSeen=true;lsSet('penSeen',true)}
  P.ptr.set(e.pointerId,info);
  if(e.pointerType==='touch'){
    const t=touchList();
    if(t.length===1)P.gest={t0:info.t,max:1,moved:false};else if(P.gest)P.gest.max=Math.max(P.gest.max,t.length);
    if(t.length>=2||penOnly()){
      if(P.act&&P.act.type==='touch')cancelAction();
      if(!P.act){P.navMouse=false;navInit()}
      return;
    }
  }
  if(P.act)return;
  if(e.pointerType==='mouse'&&(e.button===1||e.button===2||P.space)){P.navMouse=true;navInit();return}
  beginAction(info,e);
}
function beginAction(info,e){
  if(Magic.on)return;
  const p=toDoc(info.x,info.y),tool=S.tool;
  P.act={type:info.type,id:info.id,tool,p0:p};
  if(tool==='brush'||tool==='eraser'){
    const L=activeLayer();if(!L.visible){toast('La capa «'+L.name+'» está oculta');P.act=null;return}
    strokeBegin({x:p.x,y:p.y,p:pressureOf(e,0)},tool==='eraser');strokeFlush();
    if(tool==='brush')P.act.lp=setTimeout(longPress,500);
    P.act.still={x:info.x,y:info.y};
  }else if(tool==='lasso'){Lasso.pts=[p];Lasso.select=S.lasso==='select';V.dirty=true}
  else if(tool==='transform'){if(!Float.cur&&!Float.begin(activeLayer())){P.act=null;return}xformDown(p,info)}
  else if(tool==='picker'){P.act.picking=true;pickUpdate(info)}
}
function onMove(e){
  if(!doc)return;
  const info=P.ptr.get(e.pointerId);
  if(!info){if(e.pointerType!=='touch'){V.hover={x:e.clientX,y:e.clientY};V.dirty=true}return}
  if(info.swallow)return;
  const now=performance.now(),dt=Math.max(1,now-info.t);
  const sp=Math.hypot(e.clientX-info.x,e.clientY-info.y)/dt;info.speed=lerp(info.speed,sp,.3);
  info.x=e.clientX;info.y=e.clientY;info.t=now;
  if(P.gest&&info.type==='touch'&&Math.hypot(info.x-info.x0,info.y-info.y0)>10)P.gest.moved=true;
  if(P.nav){if(navPointers().some(p=>p.id===info.id))navMove();return}
  const a=P.act;if(!a||a.id!==e.pointerId)return;
  if(e.pointerType!=='touch')V.hover={x:info.x,y:info.y};
  if(a.picking){pickUpdate(info);return}
  if(a.tool==='brush'||a.tool==='eraser'){
    let evs=e.getCoalescedEvents?e.getCoalescedEvents():null;if(!evs||!evs.length)evs=[e];
    for(const ev of evs){const q=toDoc(ev.clientX,ev.clientY);strokeMove({x:q.x,y:q.y,p:pressureOf(ev,info.speed)})}
    strokeFlush();
    if(a.lp&&Math.hypot(info.x-info.x0,info.y-info.y0)>8){clearTimeout(a.lp);a.lp=0}
    if(S.qs&&Stroke.live&&!Stroke.live.locked&&dist(info,a.still)>4){a.still={x:info.x,y:info.y};clearTimeout(a.qs);a.qs=setTimeout(()=>{if(P.act===a)quickShape()},520)}
  }else if(a.tool==='lasso'&&Lasso.pts){const q=toDoc(info.x,info.y),l=Lasso.pts[Lasso.pts.length-1];if(dist(q,l)>1.5/V.s){Lasso.pts.push(q);V.dirty=true}}
  else if(a.tool==='transform')xformMove(toDoc(info.x,info.y));
}
function onUp(e){
  const info=P.ptr.get(e.pointerId);if(!info)return;P.ptr.delete(e.pointerId);
  if(info.swallow)return;
  if(info.type==='touch'&&!touchList().length&&P.gest){const g=P.gest;P.gest=null;if(!g.moved&&performance.now()-g.t0<380&&g.max>=2){if(P.act&&P.act.type==='touch')cancelAction();P.nav=null;if(g.max===2)Hist.undo();else Hist.redo();return}}
  if(P.nav&&(info.type==='touch'||P.navMouse)){if(navPointers().length)navInit();else{P.nav=null;P.navMouse=false}return}
  const a=P.act;if(!a||a.id!==e.pointerId)return;
  finishAction(a,info,e.type==='pointercancel');
}
function finishAction(a,info,cancelled){
  clearTimeout(a.lp);clearTimeout(a.qs);P.act=null;
  if(a.picking){V.loupe=null;V.dirty=true;if(a.col){setColor(a.col);if(a.tool==='picker'&&S.prevTool!=='picker')setTool(S.prevTool)}return}
  if(a.tool==='brush'||a.tool==='eraser'){if(cancelled&&info.type==='touch')strokeAbort();else strokeEnd()}
  else if(a.tool==='fill'){if(Math.hypot(info.x-info.x0,info.y-info.y0)<12){const q=toDoc(info.x0,info.y0);doFill(q.x,q.y)}}
  else if(a.tool==='lasso')lassoEnd();
  else if(a.tool==='transform')xformUp();
}
function cancelAction(){
  const a=P.act;if(!a)return;clearTimeout(a.lp);clearTimeout(a.qs);P.act=null;
  if(a.picking){V.loupe=null}
  if(a.tool==='brush'||a.tool==='eraser')strokeAbort();
  else if(a.tool==='lasso'){Lasso.pts=null}
  else if(a.tool==='transform')xformUp();
  V.dirty=true;
}
function longPress(){
  const a=P.act;if(!a||!Stroke.live)return;
  const s=Stroke.live,P2=s.pts;if(P2.length>1&&P2[P2.length-1].len*V.s>10)return;
  strokeAbort();a.picking=true;const info=P.ptr.get(a.id);if(info)pickUpdate(info);
}
function pickUpdate(info){const q=toDoc(info.x,info.y),col=pickAt(q.x,q.y);if(col){V.loupe={x:info.x,y:info.y,col};P.act.col=col}V.dirty=true}

function bindInput(){
  const el=V.el;
  el.addEventListener('pointerdown',onDown);
  el.addEventListener('pointermove',onMove);
  el.addEventListener('pointerup',onUp);
  el.addEventListener('pointercancel',onUp);
  el.addEventListener('pointerleave',e=>{if(!P.ptr.has(e.pointerId)){V.hover=null;V.dirty=true}});
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey)zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*.01));else{V.x-=e.deltaX;V.y-=e.deltaY;V.dirty=true}},{passive:false});
  ['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
  document.addEventListener('touchmove',e=>{if(e.target===el)e.preventDefault()},{passive:false});
  addEventListener('keydown',e=>{
    if($('#studio').hidden||!$('#modal').hidden)return;
    if(e.target.matches&&e.target.matches('input,textarea,select'))return;
    const k=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;
    if(mod&&k==='z'){e.preventDefault();e.shiftKey?Hist.redo():Hist.undo();return}
    if(mod&&k==='y'){e.preventDefault();Hist.redo();return}
    if(mod)return;
    const map={b:'brush',e:'eraser',g:'fill',l:'lasso',v:'transform',i:'picker'};
    if(map[k]){setTool(map[k]);return}
    if(k===' '){P.space=true;e.preventDefault();return}
    if(k==='['||k===']'){const st=curBrushState();st.size=clamp(Math.round(st.size*(k===']'?1.15:1/1.15)),1,500);saveBS();syncSliders();V.dirty=true;return}
    if(k==='enter'&&Float.cur){Float.commit();setTool(S.prevTool==='transform'?'brush':S.prevTool);return}
    if(k==='escape'){if(Float.cur){Float.cancel();return}Pop.close();return}
    if(k==='0'){fitView();return}
    if(k==='s'){toggleSym();return}
  });
  addEventListener('keyup',e=>{if(e.key===' ')P.space=false});
}
