/* ===== Vista: zoom, desplazamiento, giro y dibujo en pantalla ===== */
const V={x:0,y:0,s:1,r:0,mirror:false,el:null,ctx:null,w:0,h:0,dpr:1,dirty:true,pending:null,hover:null,loupe:null,checker:null};
const DESK='#2a2531';
function viewResize(){
  V.dpr=Math.min(window.devicePixelRatio||1,2);
  const w=window.innerWidth,h=window.innerHeight;
  const first=!V.w;V.w=w;V.h=h;
  V.el.width=Math.round(w*V.dpr);V.el.height=Math.round(h*V.dpr);
  if(first&&doc)fitView();V.dirty=true;
}
function fitView(){
  if(!doc)return;
  const top=118,bot=28,side=Math.min(96,V.w*.1);
  const aw=Math.max(80,V.w-side*2),ah=Math.max(80,V.h-top-bot);
  V.s=Math.min(aw/doc.w,ah/doc.h);V.r=0;
  const cx=side+aw/2,cy=top+ah/2;
  V.x=cx-doc.w*V.s/2;V.y=cy-doc.h*V.s/2;
  if(V.mirror)V.x=cx+doc.w*V.s/2;
  V.dirty=true;
}
const vm=()=>V.mirror?-1:1;
function toDoc(sx,sy){const c=Math.cos(V.r),s=Math.sin(V.r),dx=sx-V.x,dy=sy-V.y;return{x:(dx*c+dy*s)/V.s*vm(),y:(-dx*s+dy*c)/V.s}}
function toScr(px,py){px*=vm();const c=Math.cos(V.r),s=Math.sin(V.r);return{x:V.x+V.s*(px*c-py*s),y:V.y+V.s*(px*s+py*c)}}
function setDocTransform(c){const d=V.dpr,co=Math.cos(V.r),si=Math.sin(V.r),m=vm();c.setTransform(d*V.s*co*m,d*V.s*si*m,-d*V.s*si,d*V.s*co,d*V.x,d*V.y)}

function frame(){
  requestAnimationFrame(frame);
  if(!doc||$('#studio').hidden)return;
  if(V.pending){composeRect(V.pending);V.pending=null;V.dirty=true}
  if(!V.dirty)return;V.dirty=false;draw();
}
function checkerPattern(c){
  if(!V.checker){const t=mkCanvas(16,16),x=t.getContext('2d');x.fillStyle='#f2f0f4';x.fillRect(0,0,16,16);x.fillStyle='#dcd8e0';x.fillRect(0,0,8,8);x.fillRect(8,8,8,8);V.checker=t}
  const p=c.createPattern(V.checker,'repeat');try{p.setTransform(new DOMMatrix().scale(1/V.s))}catch(e){}return p;
}
function draw(){
  const c=V.ctx,d=V.dpr;
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
  c.fillStyle=DESK;c.fillRect(0,0,V.el.width,V.el.height);
  setDocTransform(c);
  c.save();c.shadowColor='rgba(8,6,12,.45)';c.shadowBlur=34*d;c.shadowOffsetY=10*d;c.fillStyle=doc.paperVisible?doc.paper:'#eee';c.fillRect(0,0,doc.w,doc.h);c.restore();
  if(!doc.paperVisible){c.fillStyle=checkerPattern(c);c.fillRect(0,0,doc.w,doc.h)}
  c.imageSmoothingEnabled=V.s<2;c.imageSmoothingQuality='medium';
  c.drawImage(W.comp,0,0);
  drawOverlay(c);
}

/* ===== Capas de ayuda en pantalla ===== */
function drawOverlay(c){
  const px=1/V.s;
  // Guías de construcción
  if(doc.guide.visible&&doc.guide.tpl!=='libre'){
    c.save();c.globalAlpha=doc.guide.opacity;c.strokeStyle='#2f9fd6';c.fillStyle='#2f9fd6';c.lineWidth=2*px;c.setLineDash([9*px,7*px]);
    drawGuideShapes(c,doc.guide.tpl,doc.w,doc.h,true);
    c.restore();
  }
  // Eje de simetría
  if(S.sym){c.save();c.strokeStyle='rgba(94,200,242,.85)';c.lineWidth=1.5*px;c.setLineDash([10*px,8*px]);c.beginPath();c.moveTo(doc.w/2,-20*px);c.lineTo(doc.w/2,doc.h+20*px);c.stroke();c.restore()}
  // Lazo
  if(Lasso.pts&&Lasso.pts.length>1){
    const p=Lasso.pts;c.save();c.beginPath();c.moveTo(p[0].x,p[0].y);for(let i=1;i<p.length;i++)c.lineTo(p[i].x,p[i].y);
    if(S.lasso==='fill'&&!Lasso.select){c.closePath();c.globalAlpha=.35;c.fillStyle=S.color;c.fill();c.globalAlpha=1}
    c.lineWidth=1.6*px;c.strokeStyle='#fff';c.setLineDash([]);c.stroke();c.strokeStyle='#1c1921';c.setLineDash([6*px,6*px]);c.lineDashOffset=-(performance.now()/40)*px;c.stroke();
    if(S.sym){c.scale(-1,1);c.translate(-doc.w,0);c.globalAlpha=.6;c.stroke()}
    c.restore();V.dirty=true;
  }
  // Selección flotante
  if(Float.cur)drawHandles(c);
  // En coordenadas de pantalla
  const d=V.dpr;c.setTransform(d,0,0,d,0,0);
  if(V.hover&&S.cursor&&!Stroke.live&&(S.tool==='brush'||S.tool==='eraser')){
    const r=Math.max(2,curBrushState().size/2*V.s);c.save();c.lineWidth=1;c.strokeStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(V.hover.x,V.hover.y,r,0,Math.PI*2);c.stroke();c.strokeStyle='rgba(0,0,0,.6)';c.beginPath();c.arc(V.hover.x,V.hover.y,r+1,0,Math.PI*2);c.stroke();c.restore();
  }
  if(V.loupe){const{x,y,col}=V.loupe;c.save();c.lineWidth=14;c.strokeStyle=col;c.beginPath();c.arc(x,y-70,34,0,Math.PI*2);c.stroke();c.lineWidth=2;c.strokeStyle='rgba(255,255,255,.95)';c.beginPath();c.arc(x,y-70,42,0,Math.PI*2);c.stroke();c.beginPath();c.arc(x,y-70,26,0,Math.PI*2);c.stroke();c.restore()}
}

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
function drawGuideShapes(c,tpl,w,h,labels){
  const g=GUIDES[tpl];if(!g)return;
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
