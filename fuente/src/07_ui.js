/* ===== Ventanas emergentes ===== */
const Pop={
  open:null,btn:null,
  show(name,btn){this.close();const el=$('#pop-'+name);if(!el)return;el.hidden=false;this.open=name;this.btn=btn||null;if(btn)btn.classList.add('on');(RENDER[name]||(()=>{}))()},
  toggle(name,btn){if(this.open===name){this.close();return}this.show(name,btn)},
  close(){if(!this.open)return;$('#pop-'+this.open).hidden=true;if(this.btn&&!this.btn.dataset.tool)this.btn.classList.remove('on');if(this.btn&&this.btn.id==='b-sym')this.btn.classList.toggle('on',S.sym);this.open=null;this.btn=null;S.layerOpts=false}
};
const RENDER={layers:()=>renderLayers(),color:()=>renderColor(),brush:()=>renderBrushes(),parts:()=>renderParts(),guides:()=>renderGuides(),menu:()=>renderMenu()};

/* ===== Herramientas ===== */
function setTool(t,keep){
  if(ShapeEdit.on)ShapeEdit.done();
  if(GEdit.on)GEdit.done();
  if(t!=='lasso'){if(Lasso.polyOn){Lasso.polyOn=false;Lasso.pts=null}if(t!=='transform')Sel.clear()}
  if(t!=='transform'&&Float.cur)Float.commit();
  if(t==='transform'&&!keep&&!Float.cur){Float.begin(activeLayer());return}
  if(S.tool!==t&&S.tool!=='picker'&&S.tool!=='transform')S.prevTool=S.tool;
  S.tool=t;
  $$('#tools [data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));
  if(Pop.open==='brush')Pop.close();
  renderOpts();syncSliders();updateUndoUI();V.uiDirty=true;placeCursor();
}
function toggleSym(){S.sym=!S.sym;$('#b-sym').classList.toggle('on',S.sym);V.guideDirty=true;if(doc)renderOpts();toast(S.sym?'Simetría activada: lo que dibujas se refleja en el eje central':'Simetría desactivada',1800)}
const updateLayerHint=()=>renderOpts();
function layerChip(){const L=activeLayer();return`<button class="ob" type="button" id="o-layer" title="Capa actual">${ic('layers')}${esc(L.name)}</button>`}

function renderOpts(){
  const o=$('#opts');if(!doc){o.innerHTML='';return}
  const t=S.tool;let h='';
  Last.shown='';
  if(GEdit.on){
    h=`<span class="olbl">Arrastra los puntos para mover y escalar las guías</span><button class="ob" type="button" data-ge="reset">${ic('reset')}Restablecer</button><button class="ob pri" type="button" data-ge="ok">${ic('check')}Listo</button>`;
  }else if(ShapeEdit.on){
    h=`<span class="olbl">Mueve los puntos para ajustar la forma</span><button class="ob" type="button" data-se="cancel">${ic('x')}Cancelar</button><button class="ob pri" type="button" data-se="ok">${ic('check')}Listo</button>`;Last.shown='edit';
  }else if(t==='brush'||t==='eraser'){
    const B=brushById(curBrushId());let ex='';
    if(t==='brush')ex+=`<button class="ob${S.behind?' on':''}" type="button" id="o-behind" title="Pinta solo donde todavía no hay nada">Detrás</button>`;
    if(lastValid()){
      if(Last.shape){ex+=`<button class="ob" type="button" id="o-shape">${ic('pencil')}Editar forma</button>`;Last.shown='shape'}
      else{ex+=`<label class="mini"><span class="olbl">Suavizar trazo</span><input type="range" id="o-sm" min="0" max="100" value="0"><output>0</output></label>`;Last.shown='smooth'}
    }
    h=`<button class="ob brushchip" type="button" id="o-brush"><canvas width="108" height="44"></canvas>${esc(B.name)}${ic('down')}</button>${ex?'<span class="sep"></span>'+ex:''}${symChip()}<span class="sep"></span>${layerChip()}`;
  }else if(t==='fill'){
    const f=S.fill;
    h=`<span class="olbl">Bordes de</span><div class="seg" id="o-sample"><button type="button" data-v="ref" class="${f.sample==='ref'?'on':''}">Línea</button><button type="button" data-v="layer" class="${f.sample==='layer'?'on':''}">Esta capa</button><button type="button" data-v="all" class="${f.sample==='all'?'on':''}">Todo</button></div>
    <label class="mini"><span class="olbl">Huecos</span><input type="range" id="o-gap" min="0" max="12" value="${f.gap}"><output>${f.gap}</output></label>
    <label class="mini"><span class="olbl">Bajo la línea</span><input type="range" id="o-exp" min="0" max="6" value="${f.expand}"><output>${f.expand}</output></label>
    ${f.sample!=='ref'?`<label class="mini"><span class="olbl">Tolerancia</span><input type="range" id="o-tol" min="0" max="60" value="${f.tol}"><output>${f.tol}</output></label>`:''}<button class="ob" type="button" id="o-base" title="Rellena todas las zonas cerradas sin color">Base automática</button>${symChip()}<span class="sep"></span>${layerChip()}`;
  }else if(t==='lasso'){
    h=`<div class="seg" id="o-lasso"><button type="button" data-v="fill" class="${S.lasso==='fill'?'on':''}">Rellenar</button><button type="button" data-v="erase" class="${S.lasso==='erase'?'on':''}">Borrar</button><button type="button" data-v="select" class="${S.lasso==='select'?'on':''}">Seleccionar y mover</button></div>
    <button class="ob${S.lassoPoly?' on':''}" type="button" id="o-poly" title="Marca el contorno con toques, punto por punto">Por puntos</button>
    ${Lasso.polyOn&&Lasso.pts&&Lasso.pts.length>=3?`<button class="ob pri" type="button" id="o-polyok">${ic('check')}Cerrar</button>`:''}
    ${S.lasso==='select'?`<div class="seg" id="o-selop"><button type="button" data-v="new" class="${S.selOp==='new'?'on':''}">Nueva</button><button type="button" data-v="add" class="${S.selOp==='add'?'on':''}">Sumar</button><button type="button" data-v="sub" class="${S.selOp==='sub'?'on':''}">Restar</button></div>`:''}
    ${Sel.paths.length?`<button class="ob pri" type="button" id="o-selgo">${ic('move')}Mover selección</button><button class="ob" type="button" id="o-selx">${ic('x')}Quitar</button>`:''}
    <button class="ob" type="button" id="o-paste">Pegar</button>${symChip()}<span class="sep"></span>${layerChip()}`;
  }else if(t==='transform'){
    h=Float.cur?`<button class="ob" type="button" data-x="fh">${ic('fliph')}Voltear</button><button class="ob" type="button" data-x="fv">${ic('flipv')}Voltear vertical</button><button class="ob" type="button" data-x="r90">${ic('rotate')}Girar 90°</button><button class="ob${Float.cur.quad?' on':''}" type="button" data-x="quad">Distorsionar</button><button class="ob" type="button" data-x="copy">${ic('copy')}Copiar</button><button class="ob" type="button" data-x="part">Guardar como pieza</button><button class="ob" type="button" data-x="reset">${ic('reset')}Restablecer</button><span class="sep"></span><button class="ob" type="button" data-x="cancel">${ic('x')}Cancelar</button><button class="ob pri" type="button" data-x="ok">${ic('check')}Aplicar</button>`:`<span class="olbl">Toca el lienzo para transformar la capa ${esc(activeLayer().name)}</span>`;
  }else if(t==='picker'){
    h=`<span class="olbl">Toca el lienzo para tomar un color. Con cualquier herramienta también puedes mantener un dedo quieto sobre el lienzo.</span>`;
  }
  o.innerHTML=h;
  const bc=$('#o-brush canvas',o);if(bc)brushPreview(bc,brushById(curBrushId()),'#f5f1f8');
  const ob=$('#o-brush',o);if(ob)ob.onclick=()=>Pop.toggle('brush',ob);
  const ol=$('#o-layer',o);if(ol)ol.onclick=()=>Pop.show('layers',$('#t-layers'));
  $$('[data-ge]',o).forEach(b=>b.onclick=()=>{if(b.dataset.ge==='ok')GEdit.done();else{GEdit.reset();toast('Guías restablecidas')}});
  $$('[data-se]',o).forEach(b=>b.onclick=()=>{if(b.dataset.se==='ok')ShapeEdit.done();else ShapeEdit.cancel()});
  const obh=$('#o-behind',o);if(obh)obh.onclick=()=>{S.behind=!S.behind;obh.classList.toggle('on',S.behind);toast(S.behind?'Pintar detrás: el color entra solo donde aún no hay nada':'Pintar normal',1800)};
  const osh=$('#o-shape',o);if(osh)osh.onclick=()=>ShapeEdit.begin();
  const osm=$('#o-sm',o);if(osm){let rq=0;osm.oninput=()=>{osm.nextElementSibling.textContent=osm.value;cancelAnimationFrame(rq);rq=requestAnimationFrame(()=>smoothLast(osm.value/100))}}
  const oba=$('#o-base',o);if(oba)oba.onclick=()=>autoBase();
  const osy=$('#o-sym',o);if(osy)osy.onclick=()=>Pop.toggle('sym',osy);
  segBind($('#o-sample',o),v=>{S.fill.sample=v;lsSet('fill',S.fill);renderOpts()});
  segBind($('#o-lasso',o),v=>{S.lasso=v;if(v!=='select')Sel.clear();renderOpts()});
  segBind($('#o-selop',o),v=>{S.selOp=v});
  const opo=$('#o-poly',o);if(opo)opo.onclick=()=>{S.lassoPoly=!S.lassoPoly;if(!S.lassoPoly&&Lasso.polyOn){Lasso.polyOn=false;Lasso.pts=null;V.uiDirty=true}renderOpts();toast(S.lassoPoly?'Lazo por puntos: toca para marcar cada punto y vuelve al primero para cerrar':'Lazo a mano alzada',2600)};
  const opk=$('#o-polyok',o);if(opk)opk.onclick=()=>{Lasso.polyOn=false;lassoEnd();renderOpts()};
  const osg=$('#o-selgo',o);if(osg)osg.onclick=()=>Sel.go();
  const osx=$('#o-selx',o);if(osx)osx.onclick=()=>{Sel.clear();renderOpts()};
  const ops=$('#o-paste',o);if(ops)ops.onclick=()=>Clip.paste();
  [['o-gap','gap'],['o-exp','expand'],['o-tol','tol']].forEach(([id,k])=>{const i=$('#'+id,o);if(i)i.oninput=()=>{S.fill[k]=+i.value;i.nextElementSibling.textContent=i.value;lsSet('fill',S.fill)}});
  $$('[data-x]',o).forEach(b=>b.onclick=()=>{
    const f=Float.cur;if(!f)return;const a=b.dataset.x;
    if(a==='quad'){toggleDistort();return}
    if(a==='copy'){Clip.copy();return}
    if(a==='part'){saveUserPart();return}
    if(f.quad&&(a==='fh'||a==='fv'||a==='r90')){const q=f.quad,m={x:(q[0].x+q[1].x+q[2].x+q[3].x)/4,y:(q[0].y+q[1].y+q[2].y+q[3].y)/4};f.quad=a==='fh'?[q[1],q[0],q[3],q[2]]:a==='fv'?[q[3],q[2],q[1],q[0]]:q.map(p=>({x:m.x-(p.y-m.y),y:m.y+(p.x-m.x)}));Float.changed();return}
    if(a==='fh')f.fh*=-1;else if(a==='fv')f.fv*=-1;else if(a==='r90')f.rot+=Math.PI/2;
    else if(a==='reset'){f.quad=null;f.sx=f.sy=f.isNew?f.sx:1;f.rot=0;f.fh=f.fv=1;if(f.orig){f.cx=f.orig.x+f.orig.w/2;f.cy=f.orig.y+f.orig.h/2}}
    else if(a==='cancel'){Float.cancel();setTool(S.prevTool==='transform'?'brush':S.prevTool);return}
    else if(a==='ok'){Float.commit();setTool(S.prevTool==='transform'?'brush':S.prevTool);return}
    Float.changed();
  });
}
function segBind(el,fn){if(!el)return;$$('button',el).forEach(b=>b.onclick=()=>{$$('button',el).forEach(x=>x.classList.toggle('on',x===b));fn(b.dataset.v)})}

/* ===== Deslizadores verticales de tamaño y opacidad ===== */
function vslider(el,{get,set,toT,fromT,fmt,dot}){
  const fl=$('.fl',el),th=$('.th',el),bub=$('.bub',el),lbl=$('.bub span',el),dt=$('.bub i',el);
  const show=()=>{const t=clamp(toT(get()),0,1),y=`calc(${(1-t)*100}% + ${10-(1-t)*20}px)`;th.style.top=y;bub.style.top=y;fl.style.height=(t*100)+'%';lbl.textContent=fmt(get());if(dt&&dot){const d=dot();dt.style.width=dt.style.height=d+'px'}el.setAttribute('aria-valuetext',fmt(get()))};
  const at=e=>{const r=el.getBoundingClientRect(),z=S.uiScale||1;set(fromT(clamp(1-(e.clientY-r.top-10*z)/(r.height-20*z),0,1)));show();placeCursor()};
  el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}el.classList.add('drag');at(e)});
  el.addEventListener('pointermove',e=>{if(el.classList.contains('drag'))at(e)});
  const end=()=>{if(el.classList.contains('drag')){el.classList.remove('drag');saveBS()}};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  el.addEventListener('keydown',e=>{const d=e.key==='ArrowUp'?.03:e.key==='ArrowDown'?-.03:0;if(!d)return;e.preventDefault();set(fromT(clamp(toT(get())+d,0,1)));show();saveBS()});
  return{show};
}
let SZ,OP;
const LN500=Math.log(500);
function syncSliders(){if(SZ){SZ.show();OP.show()}}

/* ===== Color ===== */
const PALETTES=[
  ['Caricatura',['#2a2230','#ffffff','#f25f5c','#ff9f43','#ffd166','#8ac926','#2ec4b6','#3a86ff','#6a4c93','#ff6fb5','#a0522d','#f4d6b0','#7ad9c4','#5ec8f2','#c77dff','#8d99ae']],
  ['Mascotas',['#7ad9c4','#4fb3a5','#ffb3c7','#ff8fab','#fff1d6','#f1d9ae','#9bd0ff','#5d9cec','#ffd97a','#f5a623','#c3a6ff','#8e6bd8','#b6e388','#6fbf73','#e8e1ef','#2a2230']],
  ['Sombras cel',['#c9b8e8','#b9a6dc','#a996d0','#9c8bc4','#b3c2e6','#a3b4df','#c7b3d9','#d2b8cf','#fff4c9','#ffeaa8','#fff9e6','#ffffff','#e6f7ff','#ffe3ef','#d8f5e9','#f3e9ff']],
  ['Pastel',['#ffd6e0','#ffc8a2','#fff1b8','#d4f5c9','#c6f1ef','#cfe3ff','#e2d4ff','#f7d6f7','#ffffff','#f3ead8','#e4dccf','#c9c2d6','#a7c7e7','#b8e0d2','#f6c6c6','#5a4e6a']],
  ['Fuego',['#2b0f0e','#5c1a1b','#9e2a2b','#d1462f','#f26b38','#f7a325','#ffd23f','#fff3b0','#ffe8d6','#ffb4a2','#e5989b','#6d2e46','#a26769','#3d1308','#7b2d26','#ffffff']],
  ['Bosque',['#1b2d1f','#2d4a32','#3f6b45','#5a8f5b','#86b36b','#b5d67a','#e2eeb0','#6b4f3a','#8c6a4f','#b08968','#ddb892','#ede0d4','#4a5d23','#a3b18a','#588157','#344e41']],
  ['Océano',['#0b1d3a','#12355b','#1b4f8c','#2a77c9','#4ea8de','#80ccef','#b8e6f7','#e8f7fc','#0f766e','#14b8a6','#5eead4','#ccfbf1','#264653','#2a9d8f','#e9c46a','#f4a261']],
  ['Noche',['#0d0b1a','#1d1838','#2e2659','#433580','#6247aa','#8a6fd1','#b39ddb','#e0d4fb','#0f2c4c','#1f4e79','#ffd166','#fff1c1','#ef476f','#ff99ac','#c0c0d8','#ffffff']],
  ['Pieles',['#fde5d4','#f8d0b0','#eab38f','#d9966c','#c27c52','#a4633d','#7f4a2c','#5b331e','#ffdbe6','#f2b8c6','#e7a0a8','#ffe0b8','#e8c39e','#b07d62','#6e4b3a','#3b2a22']]
];
S.toneBase=lsGet('toneBase',S.color);
function setColor(hex,opt={}){
  hex=String(hex).toLowerCase();S.color=hex;lsSet('color',hex);
  if(!opt.tone){S.toneBase=hex;lsSet('toneBase',hex)}
  if(opt.recent!==false){S.recent=[hex,...S.recent.filter(c=>c!==hex)].slice(0,16);lsSet('recent',S.recent)}
  updateSwatches();if(Pop.open==='color')renderColor(opt.keepHSV);
}
function updateSwatches(){
  $('#t-swatch').style.background=S.color;
  const T=toneSet(S.toneBase);$('#q-light').style.background=T[3];$('#q-shadow').style.background=T[1];
}
const CH={h:0,s:0,v:0};
function renderColor(keepHSV){
  if(!keepHSV){const[h,s,v]=rgbToHsv(...hexToRgb(S.color));if(s>0.001)CH.h=h;CH.s=s;CH.v=v}
  const cv=$('#c-sv canvas'),c=cv.getContext('2d'),w=cv.width,h=cv.height;
  c.fillStyle=rgbToHex(...hsvToRgb(CH.h,1,1));c.fillRect(0,0,w,h);
  let g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
  g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,w,h);
  const k=$('#c-sv .knob');k.style.left=(CH.s*100)+'%';k.style.top=((1-CH.v)*100)+'%';k.style.background=S.color;
  const hk=$('#c-hue .knob');hk.style.left=(CH.h/360*100)+'%';hk.style.background=rgbToHex(...hsvToRgb(CH.h,1,1));
  $('#c-cur').style.background=S.color;
  if(document.activeElement!==$('#c-hex'))$('#c-hex').value=S.color.toUpperCase();
  const T=toneSet(S.toneBase);
  $('#c-tones').innerHTML=T.map((t,i)=>`<button type="button" data-t="${t}" class="${t===S.color?'on':''}" style="background:${t}" aria-label="Tono ${i+1}"></button>`).join('');
  const pal=curPal();
  $('#c-pals').innerHTML=allPals().map((p,i)=>`<button type="button" data-p="${i}" class="${i===S.palette?'on':''}">${esc(p[0])}</button>`).join('')+`<button type="button" data-pn>+ Nueva</button><button type="button" data-pi>Desde el dibujo</button>`;
  $('#c-sw').innerHTML=pal[1].map(t=>`<button type="button" data-c="${t}" class="${t===S.color?'on':''}" style="background:${t}" aria-label="${t}"></button>`).join('')+(pal[2]?`<button type="button" data-padd class="padd" aria-label="Añadir el color actual a la paleta">+</button>`:'');
  renderColorExtra();
  $('#c-recent').innerHTML=S.recent.length?S.recent.map(t=>`<button type="button" data-c="${t}" style="background:${t}" aria-label="${t}"></button>`).join(''):'<span class="hint" style="grid-column:1/-1">Los colores que uses aparecerán aquí.</span>';
}
function bindColor(){
  const sv=$('#c-sv'),hue=$('#c-hue');
  const svAt=e=>{const r=sv.getBoundingClientRect();CH.s=clamp((e.clientX-r.left)/r.width,0,1);CH.v=clamp(1-(e.clientY-r.top)/r.height,0,1);setColor(rgbToHex(...hsvToRgb(CH.h,CH.s,CH.v)),{keepHSV:true,recent:false})};
  const hueAt=e=>{const r=hue.getBoundingClientRect();CH.h=clamp((e.clientX-r.left)/r.width,0,.9999)*360;setColor(rgbToHex(...hsvToRgb(CH.h,CH.s,CH.v)),{keepHSV:true,recent:false})};
  [[sv,svAt],[hue,hueAt]].forEach(([el,fn])=>{
    el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}el._d=1;fn(e)});
    el.addEventListener('pointermove',e=>{if(el._d)fn(e)});
    const up=()=>{if(el._d){el._d=0;setColor(S.color,{keepHSV:true})}};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  });
  $('#c-hex').addEventListener('change',e=>{let v=e.target.value.trim();if(!v.startsWith('#'))v='#'+v;if(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v))setColor(rgbToHex(...hexToRgb(v)));else{toast('Escribe un código como #7AD9C4');e.target.value=S.color.toUpperCase()}});
  $('#pop-color').addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(await colorExtraClick(b))return;
    if(b.dataset.t)setColor(b.dataset.t,{tone:true});
    else if(b.dataset.c)setColor(b.dataset.c);
    else if(b.dataset.p!=null){S.palette=+b.dataset.p;lsSet('palette',S.palette);renderColor(true)}
  });
}

/* ===== Capas ===== */
let thumbT=0;
function renderLayersSoon(){clearTimeout(thumbT);thumbT=setTimeout(drawThumbs,300)}
/* Miniatura por capa en caché: solo se rehace si la capa cambió */
function layerThumb(L){
  if(!L.thumbC)L.thumbC=mkCanvas(104,104);
  if(L.thumbVer!==L.ver){const c=L.thumbC.getContext('2d'),s=104,k=Math.min(s/doc.w,s/doc.h),w=doc.w*k,h=doc.h*k;c.clearRect(0,0,s,s);c.imageSmoothingQuality='high';c.drawImage(L.canvas,(s-w)/2,(s-h)/2,w,h);L.thumbVer=L.ver}
  return L.thumbC;
}
function drawThumbs(){
  if(!doc)return;
  $$('#l-list canvas[data-th]').forEach(cv=>{
    const L=doc.layers[+cv.dataset.th];if(!L)return;const c=cv.getContext('2d'),s=cv.width;
    c.clearRect(0,0,s,s);c.fillStyle=doc.paperVisible?doc.paper:'#f2f0f4';c.fillRect(0,0,s,s);c.drawImage(layerThumb(L),0,0,s,s);
  });
}
const PAPERS=[['#fbf6ea','Crema'],['#f3e6cf','Arena'],['#ece9ee','Gris suave'],['#e8f4fb','Cielo'],['#ffffff','Blanco']];
function renderLayers(){
  if(Pop.open!=='layers'||!doc)return;
  const Ls=doc.layers;let h='';
  for(let i=Ls.length-1;i>=0;i--){
    const L=Ls[i],act=i===doc.active;
    const tags=[L.locked?'Bloqueada':'',L.blend!=='source-over'?blendName(L.blend):'',L.opacity<1?Math.round(L.opacity*100)+'%':'',L.ref?'Referencia de relleno':'',L.lockAlpha?'Alfa bloqueado':''].filter(Boolean).join(', ')||'Normal';
    h+=`<div class="lr${act?' act':''}${L.clip&&i>0?' clip':''}${L.visible?'':' hid'}"><canvas width="104" height="104" data-th="${i}"></canvas><button class="lm" type="button" data-sel="${i}"><span class="ln">${L.locked?ic('lock'):''}${esc(L.name)}</span><span class="lt">${esc(tags)}</span></button><button class="ib" type="button" data-vis="${i}" aria-label="${L.visible?'Ocultar':'Mostrar'} ${esc(L.name)}">${ic(L.visible?'eye':'eyeoff')}</button></div>`;
    if(act&&S.layerOpts)h+=layerOptsHTML(L,i);
  }
  h+=`<div class="paper-row"><div class="pw" style="background:${doc.paperVisible?doc.paper:'repeating-conic-gradient(#dcd8e0 0 25%,#f2f0f4 0 50%) 0 0/12px 12px'}"></div><span>Papel</span><button class="ib" type="button" id="l-paper-vis" aria-label="${doc.paperVisible?'Ocultar':'Mostrar'} papel">${ic(doc.paperVisible?'eye':'eyeoff')}</button></div>
  <div class="chips" style="padding:0 6px 4px">${PAPERS.map(([c,n])=>`<button type="button" data-paper="${c}" class="${doc.paper===c&&doc.paperVisible?'on':''}">${n}</button>`).join('')}</div>`;
  const list=$('#l-list');list.innerHTML=h;drawThumbs();
  $('#l-add').disabled=doc.layers.length>=maxLayers();$('#l-count').textContent=doc.layers.length+' de '+maxLayers();
}
function layerOptsHTML(L,i){
  const tg=(id,on,lbl,dis)=>`<div class="row"${dis?' style="opacity:.4;pointer-events:none"':''}><span>${lbl}</span><button class="tog${on?' on':''}" type="button" id="${id}" aria-label="${lbl}"></button></div>`;
  return`<div class="lopt">
    <input type="text" id="lo-name" value="${esc(L.name)}" maxlength="40" aria-label="Nombre de la capa">
    <div class="slider"><span>Opacidad</span><input type="range" id="lo-opa" min="0" max="100" value="${Math.round(L.opacity*100)}"><output>${Math.round(L.opacity*100)}%</output></div>
    <div class="lab" style="margin-top:6px">Modo de fusión</div>
    <div class="chips" id="lo-blend">${BLENDS.map(([k,n])=>`<button type="button" data-b="${k}" class="${L.blend===k?'on':''}">${n}</button>`).join('')}</div>
    ${tg('lo-clip',L.clip,'Recortar a la capa de abajo',i===0)}
    ${tg('lo-lock',L.lockAlpha,'Bloquear transparencia')}
    ${tg('lo-ref',L.ref,'Referencia para el relleno')}
    ${tg('lo-locked',L.locked,'Candado: no se puede dibujar ni borrar')}
    <div class="acts">
      <button type="button" data-la="copy">${ic('copy')}Copiar</button>
      <button type="button" data-la="paste">${ic('save')}Pegar</button>
      <button type="button" data-la="dup">${ic('layers')}Duplicar</button>
      <button type="button" data-la="merge">${ic('merge')}Combinar abajo</button>
      <button type="button" data-la="clear">${ic('erase2')}Vaciar</button>
      <button type="button" data-la="up">${ic('up')}Subir</button>
      <button type="button" data-la="down">${ic('down')}Bajar</button>
      <button type="button" data-la="del" class="dz">${ic('trash')}Eliminar</button>
    </div></div>`;
}
let opaSnap=null;
function bindLayers(){
  const list=$('#l-list');
  list.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.sel!=null){const i=+b.dataset.sel;if(i===doc.active){S.layerOpts=!S.layerOpts}else{Layers.select(i);S.layerOpts=false}renderLayers();return}
    if(b.dataset.vis!=null){const L=doc.layers[+b.dataset.vis];L.visible=!L.visible;fullRecompose();renderLayers();docChanged();return}
    if(b.id==='l-paper-vis'){doc.paperVisible=!doc.paperVisible;fullRecompose();renderLayers();docChanged();return}
    if(b.dataset.paper){const c=b.dataset.paper;if(!doc.paperVisible){doc.paperVisible=true}metaOp('color de papel',()=>{doc.paper=c});return}
    if(b.dataset.b){Layers.set('blend',b.dataset.b,'modo de fusión');return}
    if(b.id==='lo-clip'){Layers.set('clip',!activeLayer().clip,'recorte');return}
    if(b.id==='lo-lock'){Layers.set('lockAlpha',!activeLayer().lockAlpha,'bloquear transparencia');return}
    if(b.id==='lo-ref'){Layers.set('ref',!activeLayer().ref,'referencia');return}
    if(b.id==='lo-locked'){Layers.set('locked',!activeLayer().locked,'candado de capa');renderOpts();return}
    const a=b.dataset.la;if(!a)return;
    if(a==='copy'){Clip.copy();return}
    if(a==='paste'){Pop.close();Clip.paste();return}
    if(a==='dup'){if(doc.layers.length>=maxLayers()){toast(layersMsg());return}Layers.dup()}
    else if(a==='merge')Layers.mergeDown();
    else if(a==='clear')Layers.clear();
    else if(a==='up')Layers.move(1);
    else if(a==='down')Layers.move(-1);
    else if(a==='del'){const L=activeLayer();if(isLocked(L))return;dialog({title:'Eliminar «'+L.name+'»',text:'Puedes recuperarla con Deshacer.',ok:'Eliminar',danger:true}).then(ok=>{if(ok){Layers.del();S.layerOpts=false;renderLayers()}})}
  });
  list.addEventListener('input',e=>{
    if(e.target.id==='lo-opa'){if(!opaSnap)opaSnap=snapMeta();activeLayer().opacity=e.target.value/100;e.target.nextElementSibling.textContent=e.target.value+'%';fullRecompose()}
  });
  list.addEventListener('change',e=>{
    if(e.target.id==='lo-opa'&&opaSnap){Hist.push({label:'opacidad',metaBefore:opaSnap,metaAfter:snapMeta()});opaSnap=null;renderLayers()}
    if(e.target.id==='lo-name'){const v=e.target.value.trim();if(v&&v!==activeLayer().name)Layers.set('name',v,'nombre de capa');renderOpts()}
  });
  $('#l-add').onclick=()=>{if(doc.layers.length>=maxLayers()){toast(layersMsg());return}Layers.add();renderOpts()};
}

/* ===== Pinceles ===== */
function renderBrushes(){
  const er=S.tool==='eraser';
  $('#b-title').textContent=er?'Punta del borrador':'Pinceles';
  const cur=curBrushId(),col=isDark(S.color)?S.color:'#2a2230';
  $('#b-list').innerHTML=BRUSHES.map(B=>`<button class="bl${B.id===cur?' on':''}" type="button" data-id="${B.id}"><canvas width="240" height="80"></canvas><span><b>${esc(B.name)}</b><small>${esc(B.desc)}</small></span></button>`).join('');
  $$('#b-list canvas').forEach((cv,i)=>brushPreview(cv,BRUSHES[i],er?'#9a93a3':col));
  const st=curBrushState();
  $('#b-stream').value=Math.round(st.stream*100);$('#b-stream-o').textContent=Math.round(st.stream*100);
  $('#b-taper').classList.toggle('on',!!st.taper);$('#b-taper').parentElement.hidden=er;
  $('#b-qs').classList.toggle('on',S.qs);$('#b-vstab').classList.toggle('on',S.vstab);
  renderBrushExtra();
}
function bindBrushes(){
  $('#b-list').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(!b)return;if(S.tool==='eraser'){S.eraserBrush=b.dataset.id;lsSet('ebrush',S.eraserBrush)}else{S.brush=b.dataset.id;lsSet('brush',S.brush)}renderBrushes();renderOpts();syncSliders()});
  $('#b-stream').oninput=e=>{curBrushState().stream=e.target.value/100;$('#b-stream-o').textContent=e.target.value;saveBS()};
  $('#b-taper').onclick=()=>{const st=curBrushState();st.taper=!st.taper;saveBS();renderBrushes();renderOpts()};
  $('#b-qs').onclick=()=>{S.qs=!S.qs;lsSet('qs',S.qs);renderBrushes()};
  $('#b-vstab').onclick=()=>{S.vstab=!S.vstab;lsSet('vstab',S.vstab);renderBrushes()};
  bindBrushExtra();
}

/* ===== Piezas y guías ===== */
function renderParts(){
  const g=$('#p-grid');if(g.childElementCount)return;
  g.innerHTML=PARTS.map(p=>`<button type="button" data-part="${p.id}"><canvas width="168" height="112"></canvas>${esc(p.name)}</button>`).join('');
  $$('canvas',g).forEach((cv,i)=>{const P=PARTS[i],c=cv.getContext('2d'),k=Math.min(140/P.w,86/P.h),pc=partCanvas(P,k,Math.max(2.2,k*5),'#2a2230');c.drawImage(pc,(cv.width-pc.width)/2,(cv.height-pc.height)/2)});
}
function renderGuides(){
  const g=$('#gd-grid');
  if(!g.childElementCount){
    g.innerHTML=Object.entries(GUIDES).map(([k,v])=>`<button type="button" data-g="${k}"><canvas width="168" height="112"></canvas>${esc(v.name)}</button>`).join('');
    $$('canvas',g).forEach(cv=>{const k=cv.parentElement.dataset.g,c=cv.getContext('2d');c.strokeStyle='#2f9fd6';c.fillStyle='#2f9fd6';c.lineWidth=2;c.setLineDash([5,4]);drawGuideShapes(c,k,cv.width,cv.height,false)});
  }
  $$('button',g).forEach(b=>b.style.boxShadow=b.dataset.g===doc.guide.tpl?'inset 0 0 0 2px var(--acc)':'');
  $('#g-vis').classList.toggle('on',!!doc.guide.visible);
  $('#g-opa').value=Math.round(doc.guide.opacity*100);$('#g-opa-o').textContent=Math.round(doc.guide.opacity*100)+'%';
}
function bindPartsGuides(){
  $('#p-grid').addEventListener('click',e=>{const b=e.target.closest('[data-part]');if(b)placePart(b.dataset.part)});
  $('#gd-grid').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;doc.guide.custom=null;doc.guide.tpl=b.dataset.g;doc.guide.visible=b.dataset.g!=='libre';renderGuides();V.guideDirty=true;docChanged()});
  $('#g-vis').onclick=()=>{doc.guide.visible=!doc.guide.visible;if(doc.guide.visible&&doc.guide.tpl==='libre')doc.guide.tpl='chibi';renderGuides();V.guideDirty=true;docChanged()};
  $('#g-opa').oninput=e=>{doc.guide.opacity=e.target.value/100;$('#g-opa-o').textContent=e.target.value+'%';V.guideDirty=true};
  $('#g-opa').onchange=()=>docChanged();
  $('#g-stamp').onclick=()=>{stampGuides();Pop.close()};
}

/* ===== Menú del proyecto ===== */
function renderMenu(){
  $$('#m-pen button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.pen));
  $$('#m-curve button').forEach(b=>b.classList.toggle('on',b.dataset.v==='cal'?(S.calOn&&!!S.cal):(!(S.calOn&&S.cal)&&+b.dataset.v===+S.curve)));
  $('#m-plearn').classList.toggle('on',S.palmLearn);$('#m-plearn-l').textContent=Palm.label();$('#m-adapt').classList.toggle('on',S.adapt);
  $('#m-cursor').classList.toggle('on',S.cursor);$('#m-predict').classList.toggle('on',S.predict);$('#m-palm').classList.toggle('on',S.palm);$('#m-fpick').classList.toggle('on',S.fingerPick);$('#m-diag').classList.toggle('on',Diag.on);
  $('#m-minp').value=Math.round(S.minPress*100);$('#m-minp-o').textContent=Math.round(S.minPress*100)+' %';
}
const safeName=n=>(String(n).replace(/[^\p{L}\p{N} ._-]/gu,'').trim()||'personaje');
function bindMenu(){
  segBind($('#m-pen'),v=>{S.pen=v;lsSet('pen',v)});
  segBind($('#m-curve'),v=>{if(v==='cal'){if(S.cal){S.calOn=true;lsSet('calOn',true)}else{Pop.close();openCalibration()}}else{S.curve=+v;lsSet('curve',+v);S.calOn=false;lsSet('calOn',false)}renderMenu()});
  $('#m-plearn').onclick=()=>{S.palmLearn=!S.palmLearn;lsSet('palmLearn',S.palmLearn);if(!S.palmLearn)Palm.reset();renderMenu()};
  $('#m-adapt').onclick=()=>{S.adapt=!S.adapt;lsSet('adapt',S.adapt);if(!S.adapt&&Perf.lite)Perf.set(false);renderMenu()};
  $('#m-cursor').onclick=()=>{S.cursor=!S.cursor;lsSet('cursor',S.cursor);renderMenu();placeCursor()};
  $('#m-predict').onclick=()=>{S.predict=!S.predict;lsSet('predict',S.predict);renderMenu()};
  $('#m-palm').onclick=()=>{S.palm=!S.palm;lsSet('palm',S.palm);renderMenu()};
  $('#m-fpick').onclick=()=>{S.fingerPick=!S.fingerPick;lsSet('fingerPick',S.fingerPick);renderMenu()};
  $('#m-diag').onclick=()=>{Diag.toggle(!Diag.on);renderMenu()};
  $('#m-minp').oninput=e=>{S.minPress=e.target.value/100;$('#m-minp-o').textContent=e.target.value+' %';lsSet('minPress',S.minPress)};
  $('#pop-menu').addEventListener('click',async e=>{
    const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;Pop.close();
    if(Float.cur)Float.commit();
    if(a==='png'||a==='pngt'){toast('Preparando imagen…',1200);const blob=await Enc.encode(flatten(a==='png'));const ok=await saveFile(blob,safeName(doc.name)+(a==='pngt'?' sin papel':'')+'.png');if(ok)toast('Imagen lista')}
    else if(a==='backup'){toast('Preparando copia…',1200);const blob=await projectBackup();const ok=await saveFile(blob,safeName(doc.name)+'.criatura.json');if(ok)toast('Copia del proyecto lista')}
    else if(a==='ref')$('#f-img').click();
    else if(a==='flip'){V.mirror=!V.mirror;fitView();toast(V.mirror?'Vista en espejo: revisa proporciones. El dibujo no cambia.':'Vista normal',2400)}
    else if(MENU_ACT[a])MENU_ACT[a]();
  });
}
async function projectBackup(){
  const layers=[];
  for(const L of doc.layers){
    const o={name:L.name,visible:L.visible,opacity:L.opacity,blend:L.blend,clip:L.clip,lockAlpha:L.lockAlpha,ref:L.ref,locked:!!L.locked},B=L.bounds;
    if(B){const v=await Enc.raw(L.canvas,B);if(v.kind==='rgba')o.rgba={x:B.x,y:B.y,w:v.w,h:v.h,data:await blobToDataURL(new Blob([v.buf]))};else o.png=await blobToDataURL(await Enc.encode(L.canvas))}
    layers.push(o);
  }
  return new Blob([JSON.stringify({app:'criatura',v:2,name:doc.name,w:doc.w,h:doc.h,paper:doc.paper,paperVisible:doc.paperVisible,guide:doc.guide,active:doc.active,layers})],{type:'application/json'});
}
async function importProject(file){
  try{
    const j=JSON.parse(await file.text());if(j.app!=='criatura'||!j.layers||!j.w)throw new Error('formato');
    if(j.w*j.h>4096*4096*1.01)throw new Error('tamaño');
    doc={id:uid(),name:(j.name||'Personaje')+' (importado)',w:j.w,h:j.h,paper:j.paper||'#fbf6ea',paperVisible:j.paperVisible!==false,guide:j.guide||{tpl:'libre',opacity:.6,visible:false},layers:[],active:0,created:Date.now(),updated:Date.now()};
    allocWork();
    for(const l of j.layers.slice(0,maxLayers())){const L=newLayer(String(l.name||'Capa').slice(0,40),{visible:l.visible!==false,opacity:clamp(+l.opacity||1,0,1),blend:BLENDS.some(b=>b[0]===l.blend)?l.blend:'source-over',clip:!!l.clip,lockAlpha:!!l.lockAlpha,ref:!!l.ref,locked:!!l.locked});const q=l.rgba;if(q&&typeof q.data==='string'&&q.data.startsWith('data:')&&q.w>0&&q.h>0&&q.x>=0&&q.y>=0&&q.x+q.w<=doc.w&&q.y+q.h<=doc.h){if(await drawStored({kind:'rgba',w:q.w,h:q.h,buf:await(await dataURLToBlob(q.data)).arrayBuffer()},L.ctx,q.x,q.y))L.bounds={x:q.x,y:q.y,w:q.w,h:q.h}}else if(typeof l.png==='string'&&l.png.startsWith('data:image/')){await blobToCanvasDraw(await dataURLToBlob(l.png),L.ctx);L.bounds={x:0,y:0,w:doc.w,h:doc.h}}doc.layers.push(L)}
    if(!doc.layers.length)throw new Error('vacío');
    doc.active=clamp(j.active|0,0,doc.layers.length-1);Journal.reset();Hist.reset();enterStudio();Store.saveNow();toast('Proyecto importado');
  }catch(e){console.warn(e);toast('No se pudo importar: el archivo no es una copia de Criatura válida',3600)}
}
async function importRefImage(file){
  try{
    const url=URL.createObjectURL(file);const im=await loadImg(url);URL.revokeObjectURL(url);
    if(doc.layers.length>=maxLayers()){toast(layersMsg());return}
    const k=Math.min(doc.w*.8/im.naturalWidth,doc.h*.8/im.naturalHeight,4);
    const cw=Math.max(1,Math.round(im.naturalWidth*Math.min(k,1))),ch=Math.max(1,Math.round(im.naturalHeight*Math.min(k,1)));
    const cv=mkCanvas(cw,ch);cv.getContext('2d').drawImage(im,0,0,cw,ch);
    metaOp('nueva capa de referencia',()=>{const L=newLayer('Referencia',{opacity:.5});doc.layers.splice(doc.active+1,0,L);doc.active++});
    Float.place(activeLayer(),cv,doc.w/2,doc.h/2,k>1?k:1,'imagen de referencia');
    toast('Ajusta la imagen y toca Aplicar',2600);
  }catch(e){toast('No se pudo abrir esa imagen')}
}

/* ===== Pintura mágica ===== */
const magicValues=()=>({h:+$('#mg-h').value,s:+$('#mg-s').value,b:+$('#mg-b').value});
function openMagic(){
  Pop.close();
  if(!Magic.open())return;
  ['h','s','b'].forEach(k=>{$('#mg-'+k).value=0;$('#mg-'+k+'-o').textContent='0'});
  Magic.scope='all';Magic.sel={col:null,tol:30,to:false};renderMagicScope();
  $$('#mg-target button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.magicTarget));
  $('#mg-pre').innerHTML=MAGIC_PRESETS.map((p,i)=>`<button type="button" data-i="${i}" class="${i?'':'on'}">${p[0]}</button>`).join('');
  $('#sheet-magic').hidden=false;$('#t-magic').classList.add('on');document.body.classList.add('sheet');
}
function renderMagicScope(){
  $$('#mg-scope button').forEach(b=>b.classList.toggle('on',b.dataset.v===Magic.scope));
  const one=Magic.scope==='one',sh=$('#sheet-magic');$('#mg-one').hidden=!one;sh.classList.toggle('one',one);sh.classList.toggle('picked',one&&!!Magic.sel.col);if(!one)return;
  const c=Magic.sel.col;$('#mg-pick').style.background=c?rgbToHex(...c):'transparent';$('#mg-pick-l').textContent=c?'Color elegido. Toca otro para cambiarlo.':'Toca en el dibujo el color que quieres cambiar';
  $('#mg-to').classList.toggle('on',Magic.sel.to);$('#mg-tol').value=Magic.sel.tol;$('#mg-tol-o').textContent=Magic.sel.tol;
}
function closeMagic(){$('#sheet-magic').hidden=true;$('#t-magic').classList.remove('on');document.body.classList.remove('sheet')}
function bindMagic(){
  const upd=()=>{const v=magicValues();['h','s','b'].forEach(k=>$('#mg-'+k+'-o').textContent=(v[k]>0?'+':'')+v[k]);Magic.preview(v.h,v.s,v.b)};
  ['h','s','b'].forEach(k=>$('#mg-'+k).addEventListener('input',()=>{$$('#mg-pre button').forEach(b=>b.classList.remove('on'));upd()}));
  $('#mg-pre').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;const p=MAGIC_PRESETS[+b.dataset.i];$('#mg-h').value=p[1];$('#mg-s').value=p[2];$('#mg-b').value=p[3];$$('#mg-pre button').forEach(x=>x.classList.toggle('on',x===b));upd()});
  segBind($('#mg-target'),v=>{S.magicTarget=v;const val=magicValues();Magic.cancel();if(Magic.open()){$('#sheet-magic').hidden=false;Magic.preview(val.h,val.s,val.b)}else closeMagic()});
  segBind($('#mg-scope'),v=>{Magic.scope=v;renderMagicScope();upd()});
  $('#mg-tol').oninput=e=>{Magic.sel.tol=+e.target.value;$('#mg-tol-o').textContent=e.target.value;upd()};
  $('#mg-to').onclick=()=>{Magic.sel.to=!Magic.sel.to;renderMagicScope();upd()};
  Magic.refresh=upd;
  $('#mg-ok').onclick=()=>{Magic.apply();closeMagic();toast('Color aplicado')};
  $('#mg-cancel').onclick=()=>{Magic.cancel();closeMagic()};
  $('#t-magic').onclick=()=>{if(Magic.on){Magic.cancel();closeMagic()}else openMagic()};
}

/* ===== Barra superior y estado ===== */
function updateUndoUI(){const u=$('#t-undo'),r=$('#t-redo');if(!u)return;u.disabled=!(Hist.pos>0||Float.cur||ShapeEdit.on);r.disabled=Hist.pos>=Hist.stack.length||!!Float.cur;lastUI()}
function setSave(t){const el=$('#t-save');if(el)el.textContent=t}
function docChanged(){if(!doc)return;doc.updated=Date.now();Store.schedule()}

/* ===== Codificación de imágenes en segundo plano (el lápiz nunca espera a un PNG) ===== */
const Enc={
  w:null,ok:null,seq:0,cb:new Map(),
  init(){
    try{
      const src="onmessage=async e=>{const d=e.data;try{if(d.op==='raw'){const bm=d.bm,o=new OffscreenCanvas(bm.width,bm.height),x=o.getContext('2d');x.drawImage(bm,0,0);bm.close&&bm.close();const px=x.getImageData(0,0,o.width,o.height).data;if(typeof CompressionStream==='undefined'){const b=await o.convertToBlob({type:'image/png'});postMessage({id:d.id,b});return}const buf=await new Response(new Blob([px]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();postMessage({id:d.id,b:{kind:'rgba',w:o.width,h:o.height,buf}},[buf]);return}const bm=d.bm,w=d.tw||bm.width,h=d.th||bm.height,o=new OffscreenCanvas(w,h),x=o.getContext('2d');if(d.bg){x.fillStyle=d.bg;x.fillRect(0,0,w,h)}x.imageSmoothingQuality='high';x.drawImage(bm,0,0,w,h);bm.close&&bm.close();const b=await o.convertToBlob({type:d.type||'image/png',quality:d.q});postMessage({id:d.id,b})}catch(err){postMessage({id:d.id,err:String(err)})}}";
      if(typeof OffscreenCanvas==='undefined'||!window.Worker||!window.createImageBitmap)throw new Error('sin OffscreenCanvas');
      this.w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
      this.w.onmessage=e=>{const f=this.cb.get(e.data.id);if(f){this.cb.delete(e.data.id);f(e.data)}};
      this.w.onerror=()=>{this.ok=false;this.cb.forEach(f=>f({err:'worker'}));this.cb.clear()};
    }catch(e){this.ok=false}
  },
  /* Copia exacta de una zona de la capa: píxeles sin pérdida comprimidos con deflate (PNG solo como respaldo) */
  async raw(canvas,r){
    if(this.w&&this.ok!==false){
      try{
        const bm=await createImageBitmap(canvas,r.x,r.y,r.w,r.h),id=++this.seq;
        const m=await new Promise(res=>{this.cb.set(id,res);this.w.postMessage({id,op:'raw',bm},[bm])});
        if(m.b){this.ok=true;return m.b instanceof Blob?packBlob(m.b):m.b}
        throw new Error(m.err||'worker');
      }catch(e){console.warn('copia en segundo plano no disponible:',e);this.ok=false}
    }
    if(typeof CompressionStream!=='undefined'){
      const px=canvas.getContext('2d').getImageData(r.x,r.y,r.w,r.h).data;
      const buf=await new Response(new Blob([px]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
      return{kind:'rgba',w:r.w,h:r.h,buf};
    }
    return packBlob(await this.encode(canvas,{sx:r.x,sy:r.y,sw:r.w,sh:r.h}));
  },
  async encode(canvas,o={}){
    if(this.w&&this.ok!==false){
      try{
        const bm=await(o.sw?createImageBitmap(canvas,o.sx,o.sy,o.sw,o.sh):createImageBitmap(canvas)),id=++this.seq;
        const r=await new Promise(res=>{this.cb.set(id,res);this.w.postMessage({id,bm,type:o.type,q:o.q,tw:o.tw,th:o.th,bg:o.bg},[bm])});
        if(r.b){this.ok=true;return r.b}
        throw new Error(r.err||'worker');
      }catch(e){console.warn('codificación en segundo plano no disponible:',e);this.ok=false}
    }
    let c=canvas;
    if(o.sw){c=mkCanvas(o.sw,o.sh);c.getContext('2d').drawImage(canvas,o.sx,o.sy,o.sw,o.sh,0,0,o.sw,o.sh);canvas=c}
    if(o.tw){c=mkCanvas(o.tw,o.th);const x=c.getContext('2d');if(o.bg){x.fillStyle=o.bg;x.fillRect(0,0,o.tw,o.th)}x.imageSmoothingQuality='high';x.drawImage(canvas,0,0,o.tw,o.th)}
    return canvasToBlob(c,o.type||'image/png',o.q);
  }
};

/* ===== Guardado automático ===== */
const Store={
  ok:true,t:0,busy:false,again:false,
  delay(){return Enc.ok===false?4000:1800},
  schedule(){if(!this.ok)return;clearTimeout(this.t);setSave('Sin guardar');this.t=setTimeout(()=>this.tick(),Journal.canZone()?450:this.delay())},
  /* Primero lo rápido: guardar solo las zonas que cambiaron. El guardado completo llega al acumularse zonas, al cambiar capas o tras un rato sin dibujar */
  async tick(){
    if(!doc||!this.ok)return;
    if(Stroke.live||Magic.on||P.act||Float.cur){this.schedule();return}
    if(Journal.canZone()){
      const d=doc;
      if(await Journal.flush()&&d===doc){
        if(Journal.pend.size){this.schedule();return} // se dibujó mientras se guardaba: otra pasada rápida
        setSave('Guardado');clearTimeout(this.lz);this.lz=setTimeout(()=>{if(doc===d&&!this.busy)this.save()},15000);return;
      }
    }
    this.save();
  },
  /* Guardar ya: si hay un guardado en curso, lo espera y vuelve a guardar (nunca se pierden los últimos cambios) */
  async saveNow(){clearTimeout(this.t);clearTimeout(this.lz);if(this.busy&&this.cur)await this.cur;clearTimeout(this.t);this.again=false;await this.save(true)},
  save(force){
    if(!doc||!this.ok)return Promise.resolve();
    if(this.busy){this.again=true;return this.cur}
    return this.cur=this._save(force);
  },
  async _save(force){
    if(!force&&(Stroke.live||Magic.on||P.act||Float.cur)){this.schedule();return}
    this.busy=true;setSave('Guardando…');const d=doc;clearTimeout(this.lz);
    try{
      if(Journal.busy)await Journal.busy;
      /* Todo lo anotado hasta aquí queda dentro de este guardado completo */
      const jseq=Journal.seq;Journal.pend.clear();Journal.count=0;Journal.bytes=0;Journal.needFull=false;
      const layers=[];
      for(const L of d.layers){
        if(!force&&Enc.ok===false&&(P.act||Stroke.live)){this.busy=false;this.schedule();return} // sin segundo plano: nunca codificar mientras dibujas
        /* Solo se guarda la zona con contenido (las capas vacías no ocupan nada): guardar y abrir es más rápido */
        if(L.saved!==L.ver){const v=L.ver,B=L.bounds?{...L.bounds}:null;if(!B){L.box=null;L.pack=null}else{L.pack=await Enc.raw(L.canvas,B);L.box=B}L.saved=v}
        layers.push({id:L.id,name:L.name,visible:L.visible,opacity:L.opacity,blend:L.blend,clip:L.clip,lockAlpha:L.lockAlpha,ref:L.ref,locked:!!L.locked,blob:L.pack||null,box:L.box||null});
      }
      const k=360/Math.max(d.w,d.h),tw=Math.round(d.w*k),th=Math.round(d.h*k);
      const thumb=d===doc?await Enc.encode(W.comp,{type:'image/jpeg',q:.86,tw,th,bg:d.paperVisible?d.paper:'#f2f0f4'}):null;
      await DB.put('data',{id:d.id,layers});
      try{await DB.delRange('journal',jkey(d.id,0),jkey(d.id,jseq))}catch(e){console.warn(e)}
      d.base=true;
      const meta={id:d.id,name:d.name,w:d.w,h:d.h,paper:d.paper,paperVisible:d.paperVisible,guide:d.guide,active:d.active,created:d.created,updated:d.updated};
      if(thumb)meta.thumb=await packBlob(thumb);else{const old=await DB.get('meta',d.id);if(old&&old.thumb)meta.thumb=old.thumb}
      await DB.put('meta',meta);
      if(d===doc)setSave('Guardado');
      if(Safe.persisted===null&&!this.asked){this.asked=true;Safe.persist()}
    }catch(e){console.warn(e);this.ok=false;setSave('Sin guardado automático');toast('Este navegador no permite guardar aquí. Usa «Guardar copia del proyecto».',4200)}
    this.busy=false;if(this.again){this.again=false;this.schedule()}
  }
};

/* ===== Diagnóstico del lápiz: lo que de verdad recibe la app ===== */
const Diag={
  on:false,last:0,n:0,ev:0,t0:0,p:0,tl:0,wd:0,type:'',hz:0,ppe:0,
  toggle(v){this.on=v;$('#diag').hidden=!v;lsSet('diag',v);if(v){this.t0=performance.now();this.n=this.ev=0}},
  sample(e,n){this.n+=n;if(n)this.ev++;this.type=e.pointerType;this.p=e.pressure||0;this.tl=tiltOf(e);this.wd=Math.max(e.width||0,e.height||0)},
  tick(t){
    if(t-this.last<300)return;const dt=(t-this.last)/1000;this.last=t;
    if(this.ev){this.hz=Math.round(this.n/dt);this.ppe=(this.n/this.ev).toFixed(1)}else{this.hz=0}
    this.n=this.ev=0;
    const ce=typeof PointerEvent!=='undefined'&&'getCoalescedEvents' in PointerEvent.prototype,pe=typeof PointerEvent!=='undefined'&&'getPredictedEvents' in PointerEvent.prototype;
    const rows=[['Entrada',this.type==='pen'?'Apple Pencil':this.type==='touch'?'Dedo':this.type==='mouse'?'Ratón':'Sin datos'],['Muestras',this.hz+' por segundo'],['Puntos por evento',this.ppe||'0'],['Presión',this.p.toFixed(2)],['Inclinación',Math.round(this.tl*90)+'°'],['Ancho del toque',Math.round(this.wd)+' px'],['Cuadros',V.fps+' por segundo'],['Composición',V.composeMs.toFixed(1)+' ms'],['Muestras agrupadas',ce?'sí':'no'],['Predicción',pe?'sí':'no'],['Guardado en segundo plano',Enc.ok===false?'no':'sí'],['Modo ligero',Perf.lite?'sí':'no'],['Solo lápiz',penOnly()?'sí':'no']];
    $('#diag').innerHTML='<b>Diagnóstico del lápiz</b>'+rows.map(([a,b])=>`<div><span>${a}</span><span>${esc(String(b))}</span></div>`).join('');
  }
};

/* ===== Galería ===== */
let thumbURLs=[],thumbOld=[];
const SIZES=[['sq','Cuadrado',2048,2048],['v','Vertical',1536,2048],['h','Horizontal',2048,1536],['s','Ligero',1200,1200],['g','Grande',3072,3072],['x','Máximo',4096,4096]];
function fmtDate(t){const d=new Date(t),now=new Date(),diff=(now-d)/60000;if(diff<1)return'Hace un momento';if(diff<60)return'Hace '+Math.round(diff)+' min';if(d.toDateString()===now.toDateString())return'Hoy, '+d.toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'});return d.toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric'})}
let gallerySeq=0;
async function renderGallery(){
  const seq=++gallerySeq;let metas=[];try{metas=await DB.all('meta')}catch(e){Store.ok=false}
  if(seq!==gallerySeq)return; // una lectura más reciente ya está en camino: no pintar datos viejos
  metas.sort((a,b)=>b.updated-a.updated);
  /* Las direcciones de la pasada anterior se liberan una pasada después: así ninguna imagen se queda a medio cargar */
  thumbOld.forEach(u=>URL.revokeObjectURL(u));thumbOld=thumbURLs;thumbURLs=[];renderGalleryNote();
  $('#g-count').textContent=metas.length?(metas.length===1?'1 personaje':metas.length+' personajes'):'';
  const g=$('#g-grid');
  g.innerHTML=`<button class="card new" type="button" id="g-new2"><span class="plus">${ic('plus')}</span>Nuevo personaje</button>`+metas.map(m=>{const tb=unpackBlob(m.thumb),u=tb?URL.createObjectURL(tb):'';if(u)thumbURLs.push(u);return`<div class="card" data-id="${esc(m.id)}" role="button" tabindex="0"><div class="th">${u?`<img src="${u}" alt="">`:''}</div><div class="nm">${esc(m.name)}</div><div class="dt">${esc(fmtDate(m.updated))}</div><button class="more" type="button" data-more="${esc(m.id)}" aria-label="Opciones de ${esc(m.name)}">${ic('more')}</button></div>`}).join('')+(Store.ok?'':`<p class="hint" style="grid-column:1/-1">Este navegador no permite guardar personajes. Exporta una copia del proyecto desde el estudio para conservarlos.</p>`);
}
function bindGallery(){
  $('#g-new').onclick=()=>newProjectDialog();
  $('#g-import').onclick=()=>$('#f-proj').click();
  $('#g-safe').onclick=openSafe;
  $('#g-grid').addEventListener('click',async e=>{
    if(e.target.closest('#g-new2')){newProjectDialog();return}
    const mb=e.target.closest('[data-more]');
    if(mb){e.stopPropagation();cardMenu(mb.dataset.more);return}
    const c=e.target.closest('.card[data-id]');if(c)openProject(c.dataset.id);
  });
}
async function cardMenu(id){
  const m=await DB.get('meta',id);if(!m)return;
  const modal=$('#modal');
  modal.innerHTML=`<div class="dlg"><h2></h2><div class="menu" style="margin-top:8px"><button type="button" data-a="ren">${ic('pencil')}Cambiar nombre</button><button type="button" data-a="dup">${ic('copy')}Duplicar</button><button type="button" data-a="ver">${ic('reset')}Versiones anteriores</button><button type="button" data-a="del" style="color:var(--danger)">${ic('trash')}Eliminar</button></div><div class="foot"><button class="btn ghost" type="button" data-a="x">Cerrar</button></div></div>`;
  $('h2',modal).textContent=m.name;modal.hidden=false;
  modal.onpointerdown=e=>{if(e.target===modal){modal.hidden=true}};
  modal.onclick=async e=>{
    const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;modal.hidden=true;
    if(a==='ren'){const v=await dialog({title:'Cambiar nombre',input:m.name,ok:'Guardar'});if(v){m.name=v.slice(0,60);await DB.put('meta',m);renderGallery()}}
    else if(a==='dup'){const d=await DB.get('data',id);const nid=uid();await DB.put('data',{...d,id:nid});for(const j of await DB.range('journal',jkey(id,0),jkey(id,999999999999)))await DB.put('journal',{...j,k:jkey(nid,j.seq),doc:nid});await DB.put('meta',{...m,id:nid,name:m.name+' copia',updated:Date.now(),created:Date.now()});renderGallery()}
    else if(a==='ver')snapsDialog(id);
    else if(a==='del'){const ok=await dialog({title:'Eliminar «'+m.name+'»',text:'Este personaje se borrará de este iPad. No se puede deshacer.',ok:'Eliminar',danger:true});if(ok){await DB.del('meta',id);await DB.del('data',id);try{await DB.delRange('journal',jkey(id,0),jkey(id,999999999999));await DB.delRange('snaps',id+'|',id+'|\uffff');await DB.del('kv','var:'+id);await DB.del('kv','ref:'+id)}catch(e){}renderGallery()}}
  };
}
async function openProject(id){
  try{
    const m=await DB.get('meta',id),d=await DB.get('data',id);if(!m||!d)throw new Error('falta');
    doc={id:m.id,name:m.name,w:m.w,h:m.h,paper:m.paper,paperVisible:m.paperVisible,guide:m.guide||{tpl:'libre',opacity:.6,visible:false},layers:[],active:0,created:m.created,updated:m.updated};
    allocWork();
    for(const l of d.layers){const L=newLayer(l.name,{id:l.id,visible:l.visible,opacity:l.opacity,blend:l.blend,clip:l.clip,lockAlpha:l.lockAlpha,ref:l.ref,locked:!!l.locked});const b=l.box;if(await drawStored(l.blob,L.ctx,b?b.x:0,b?b.y:0))L.bounds=b?{...b}:{x:0,y:0,w:doc.w,h:doc.h};L.pack=l.blob instanceof Blob?null:l.blob||null;L.box=b||null;L.saved=l.blob instanceof Blob?0:L.ver;doc.layers.push(L)}
    doc.active=clamp(m.active==null?doc.layers.length-1:m.active,0,doc.layers.length-1);
    doc.base=true;
    const rec=await Journal.replay(doc);
    Hist.reset();enterStudio();setSave('Guardado');
    const d0=doc;(async()=>{try{if(rec&&doc===d0)await Store.saveNow();await Snaps.auto(d0.id)}catch(e){console.warn(e)}})();
  }catch(e){console.warn(e);toast('No se pudo abrir este personaje')}
}
function enterStudio(){
  $('#gallery').hidden=true;$('#studio').hidden=false;Pop.close();
  attachDoc();viewResize();fitView();fullRecompose();RefWin.load();
  $('#t-name').textContent=doc.name;$('#b-sym').classList.toggle('on',S.sym);
  setTool(S.tool==='transform'||S.tool==='picker'?'brush':S.tool);updateSwatches();updateUndoUI();setSave('');
}
async function showGallery(){
  if(doc){if(ShapeEdit.on)ShapeEdit.done();if(Float.cur)Float.commit();if(Magic.on){Magic.cancel();closeMagic()}await Store.saveNow()}
  Pop.close();$('#studio').hidden=true;$('#gallery').hidden=false;RefWin.place();await renderGallery();
}
function tplPreview(cv,k){const c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);c.strokeStyle='#2f9fd6';c.fillStyle='#2f9fd6';c.lineWidth=2;c.setLineDash([5,4]);drawGuideShapes(c,k,cv.width,cv.height,false)}
function newProjectDialog(){
  const st={tpl:'chibi',size:'sq',paper:'#fbf6ea'};
  const m=$('#modal');
  m.innerHTML=`<div class="dlg wide" role="dialog" aria-modal="true"><h2>Nuevo personaje</h2><p>Elige una plantilla de construcción. Las guías no se imprimen y puedes cambiarlas después.</p>
  <div class="tpls" id="np-tpl">${Object.entries(GUIDES).map(([k,v])=>`<button class="tpl${k===st.tpl?' on':''}" type="button" data-k="${k}"><canvas width="240" height="180"></canvas><span>${esc(v.name)}<small>${esc(v.sub)}</small></span></button>`).join('')}</div>
  <div class="lab">Tamaño del lienzo</div><div class="chips" id="np-size">${SIZES.map(s=>`<button type="button" data-k="${s[0]}" class="${s[0]===st.size?'on':''}">${s[1]} ${s[2]}×${s[3]}${s[2]>2048?' (experimental)':''}</button>`).join('')}</div>
  <div class="lab">Papel</div><div class="chips" id="np-paper">${PAPERS.map(([c,n])=>`<button type="button" data-k="${c}" class="${c===st.paper?'on':''}">${n}</button>`).join('')}<button type="button" data-k="none">Transparente</button></div>
  <div class="lab">Nombre</div><input type="text" id="np-name" maxlength="60" autocomplete="off">
  <div class="foot"><button class="btn ghost" type="button" id="np-no">Cancelar</button><button class="btn acc" type="button" id="np-ok">Crear personaje</button></div></div>`;
  $('#np-name').value='Personaje '+new Date().toLocaleDateString('es-MX',{day:'numeric',month:'short'});
  $$('#np-tpl canvas',m).forEach(cv=>tplPreview(cv,cv.parentElement.dataset.k));
  const pick=(id,key)=>$('#'+id).addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;st[key]=b.dataset.k;$$('#'+id+' [data-k]').forEach(x=>x.classList.toggle('on',x===b))});
  pick('np-tpl','tpl');pick('np-size','size');pick('np-paper','paper');
  m.hidden=false;
  $('#np-no').onclick=()=>{m.hidden=true};
  m.onpointerdown=e=>{if(e.target===m)m.hidden=true};
  $('#np-ok').onclick=()=>{
    let sz=SIZES.find(s=>s[0]===st.size);
    if(sz[2]*sz[3]>2048*2048&&!canAlloc(sz[2],sz[3],7)){toast('Este equipo no pudo reservar un lienzo de '+sz[2]+' × '+sz[3]+'. Se usará 2048 × 2048.',4200);sz=SIZES[0]}
    m.hidden=true;
    makeDoc({name:$('#np-name').value.trim()||'Personaje',w:sz[2],h:sz[3],paper:st.paper==='none'?'#fbf6ea':st.paper,paperVisible:st.paper!=='none',tpl:st.tpl});
    S.brush=S.brush||'boceto';enterStudio();Store.saveNow();
  };
}

/* ===== Conexión de la interfaz ===== */
function bindUI(){
  bindColor();bindLayers();bindLayerDrag();bindBrushes();bindPartsGuides();bindMenu();bindMagic();bindGallery();bindCtl();bindExtra();
  document.addEventListener('pointerdown',e=>{if(!Pop.open)return;const el=$('#pop-'+Pop.open);if(el.contains(e.target)||(Pop.btn&&Pop.btn.contains(e.target))||V.el.stage.contains(e.target))return;if(e.target.closest('#modal'))return;Pop.close()},true);
  $$('#tools [data-tool]').forEach(b=>b.onclick=()=>{const t=b.dataset.tool;if(t===S.tool&&(t==='brush'||t==='eraser')){Pop.toggle('brush',$('#o-brush')||b);return}setTool(t)});
  $('#b-parts').onclick=e=>Pop.toggle('parts',e.currentTarget);
  $('#b-guides').onclick=e=>Pop.toggle('guides',e.currentTarget);
  $('#b-sym').onclick=toggleSym;
  $('#t-gallery').onclick=showGallery;
  $('#t-name').onclick=async()=>{const v=await dialog({title:'Nombre del personaje',input:doc.name,ok:'Guardar'});if(v){doc.name=v.slice(0,60);$('#t-name').textContent=doc.name;docChanged()}};
  $('#t-undo').onclick=()=>Hist.undo();$('#t-redo').onclick=()=>Hist.redo();
  $('#t-menu').onclick=e=>Pop.toggle('menu',e.currentTarget);
  $('#t-layers').onclick=e=>Pop.toggle('layers',e.currentTarget);
  $('#t-color').onclick=e=>Pop.toggle('color',e.currentTarget);
  $('#q-light').onclick=()=>setColor(toneSet(S.toneBase)[3],{tone:true});
  $('#q-shadow').onclick=()=>setColor(toneSet(S.toneBase)[1],{tone:true});
  $('#q-fit').onclick=fitView;
  $('#coach-ok').onclick=()=>{$('#coach').hidden=true;lsSet('coach',true)};
  $('#f-img').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importRefImage(f)};
  $('#f-proj').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importProject(f)};
  $('#f-resp').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)restoreFromFile(f)};
  SZ=vslider($('#s-size'),{get:()=>curBrushState().size,set:v=>{curBrushState().size=v},toT:v=>Math.log(v)/LN500,fromT:t=>Math.max(1,Math.round(Math.exp(t*LN500))),fmt:v=>v+' px',dot:()=>clamp(curBrushState().size*V.s,2,40)});
  OP=vslider($('#s-opa'),{get:()=>curBrushState().opacity,set:v=>{curBrushState().opacity=v},toT:v=>v,fromT:t=>Math.max(.01,Math.round(t*100)/100),fmt:v=>Math.round(v*100)+'%'});
  const leave=()=>{if(!doc||$('#studio').hidden)return;if(ShapeEdit.on)ShapeEdit.done();if(Float.cur)Float.commit();if(Journal.canZone())Journal.flush();Store.saveNow()};
  addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
  addEventListener('pagehide',leave);addEventListener('freeze',leave);
}
