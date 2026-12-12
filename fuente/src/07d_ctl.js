/* ===== Controles: modo zurdo, tamaño de interfaz, gestos configurables, atajos editables e historial de pasos ===== */
const GACT={none:'Nada',undo:'Deshacer',redo:'Rehacer',fit:'Encajar el lienzo',swap:'Alternar pincel y borrador',ui:'Ocultar o mostrar la interfaz',picker:'Cuentagotas',gray:'Ver en grises'};
const KEYDEF={brush:['Pincel','b'],eraser:['Borrador','e'],fill:['Relleno','g'],lasso:['Lazo','l'],transform:['Transformar','v'],picker:['Cuentagotas','i'],swap:['Alternar pincel y borrador','x'],bigger:['Pincel más grande',']'],smaller:['Pincel más pequeño','['],sym:['Simetría','s'],fit:['Encajar el lienzo','0'],gray:['Ver en grises','k'],ui:['Ocultar o mostrar la interfaz','tab'],layers:['Abrir capas','f'],color:['Abrir color','c'],hist:['Historial de pasos','h']};
const keyOf=a=>S.keys[a]!=null?S.keys[a]:KEYDEF[a][1];
const keyName=k=>!k?'—':k==='tab'?'Tab':k===' '?'Espacio':k.length===1?k.toUpperCase():k;
function runAction(a){
  if(!a||a==='none')return;
  if(a==='undo')Hist.undo();else if(a==='redo')Hist.redo();else if(a==='fit'){fitView();showHud('Lienzo encajado')}
  else if(a==='swap')setTool(S.tool==='eraser'?'brush':'eraser');
  else if(a==='ui')toggleClean();
  else if(a==='gray')toggleGray();
  else if(a==='sym')toggleSym();
  else if(a==='bigger'||a==='smaller'){const st=curBrushState();st.size=clamp(a==='bigger'?Math.max(st.size+1,Math.round(st.size*1.15)):Math.min(st.size-1,Math.round(st.size/1.15)),1,500);saveBS();syncSliders();placeCursor()}
  else if(a==='layers')Pop.toggle('layers',$('#t-layers'));
  else if(a==='color')Pop.toggle('color',$('#t-color'));
  else if(a==='hist')Pop.toggle('hist',$('#t-undo'));
  else setTool(a);
}
function toggleClean(v){const on=v==null?!document.body.classList.contains('clean'):v;document.body.classList.toggle('clean',on);Pop.close();if(on)showHud('Interfaz oculta: toca el botón de la esquina para mostrarla')}
function toggleGray(v){const st=$('#studio'),on=v==null?!st.classList.contains('gray'):v;st.classList.toggle('gray',on);$('#q-gray').classList.toggle('on',on);showHud(on?'Vista en grises: revisa luces y sombras. El dibujo no cambia.':'Vista en color')}
MENU_ACT.gray=()=>toggleGray();

function applyUiPrefs(){
  document.body.classList.toggle('zurdo',!!S.lefty);
  document.documentElement.style.setProperty('--uiz',String(S.uiScale));
}
function openCtl(){
  const seg=(id,opts,cur)=>`<div class="seg" id="${id}">${opts.map(([v,n])=>`<button type="button" data-v="${v}" class="${String(v)===String(cur)?'on':''}">${n}</button>`).join('')}</div>`;
  const sel=(id,cur)=>`<select id="${id}" class="sel">${Object.entries(GACT).map(([k,n])=>`<option value="${k}"${k===cur?' selected':''}>${n}</option>`).join('')}</select>`;
  const keys=()=>Object.entries(KEYDEF).map(([a,[n]])=>`<div class="kv sm"><span>${n}</span><button class="keycap" type="button" data-key="${a}">${esc(keyName(keyOf(a)))}</button></div>`).join('');
  const sh=sheet('Controles, gestos y atajos',`
    <div class="lab">Interfaz</div>
    <div class="kv"><span>Mano con la que dibujas</span>${seg('ct-hand',[[0,'Diestra'],[1,'Zurda']],S.lefty?1:0)}</div>
    <div class="kv"><span>Tamaño de botones y paneles</span>${seg('ct-size',[[.88,'Compacto'],[1,'Normal'],[1.15,'Grande']],S.uiScale)}</div>
    <div class="kv"><span>Memoria para capas<small>«Alta» permite más capas en iPad con chip M</small></span>${seg('ct-mem',[['normal','Normal'],['alta','Alta']],S.memTier)}</div>
    <div class="lab">Gestos con los dedos</div>
    <div class="kv"><span>Toque con dos dedos</span>${sel('ct-tap2',S.gest.tap2)}</div>
    <div class="kv"><span>Toque con tres dedos</span>${sel('ct-tap3',S.gest.tap3)}</div>
    <div class="kv"><span>Doble toque con un dedo<small>Solo cuando dibujas con el Pencil</small></span>${sel('ct-dbl',S.gest.dbl)}</div>
    <div class="kv"><span>Pellizco rápido encaja el lienzo</span><button class="tog${S.gest.pinchFit?' on':''}" type="button" id="ct-pf" aria-label="Pellizco rápido encaja el lienzo"></button></div>
    <div class="lab">Atajos de teclado</div><p class="hint">Toca una tecla y pulsa la nueva. Fijos: Ctrl o ⌘ + Z deshace, con Mayús rehace, Ctrl o ⌘ + C y V copian y pegan, Espacio mueve el lienzo, Intro aplica y Esc cancela.</p>
    <div id="ct-keys">${keys()}</div>`,{foot:'<button class="btn ghost" type="button" id="ct-reset">Restablecer atajos</button>',onClose:()=>{removeEventListener('keydown',cap,true)}});
  let waiting=null;
  const cap=e=>{
    if(!waiting)return;e.preventDefault();e.stopPropagation();
    const k=e.key.toLowerCase();if(['shift','control','meta','alt'].includes(k))return;
    if(k!=='escape'){if([' ','enter'].includes(k)||e.metaKey||e.ctrlKey){toast('Esa tecla está reservada');}else{for(const a in KEYDEF)if(a!==waiting&&keyOf(a)===k)S.keys[a]='';S.keys[waiting]=k;lsSet('keys',S.keys)}}
    waiting=null;$('#ct-keys',sh.el).innerHTML=keys();
  };
  addEventListener('keydown',cap,true);
  segBind($('#ct-hand',sh.el),v=>{S.lefty=v==='1';lsSet('lefty',S.lefty);applyUiPrefs()});
  segBind($('#ct-size',sh.el),v=>{S.uiScale=+v;lsSet('uiScale',S.uiScale);applyUiPrefs();onResize();syncSliders()});
  segBind($('#ct-mem',sh.el),v=>{S.memTier=v;lsSet('memTier',v)});
  for(const k of['tap2','tap3','dbl'])$('#ct-'+k,sh.el).onchange=e=>{S.gest[k]=e.target.value;lsSet('gest',S.gest)};
  $('#ct-pf',sh.el).onclick=e=>{S.gest.pinchFit=!S.gest.pinchFit;lsSet('gest',S.gest);e.currentTarget.classList.toggle('on',S.gest.pinchFit)};
  $('#ct-keys',sh.el).addEventListener('click',e=>{const b=e.target.closest('[data-key]');if(!b)return;waiting=b.dataset.key;b.textContent='Pulsa una tecla…';b.classList.add('on')});
  $('#ct-reset',sh.el).onclick=()=>{S.keys={};lsSet('keys',{});$('#ct-keys',sh.el).innerHTML=keys();toast('Atajos restablecidos')};
}
MENU_ACT.ctl=openCtl;

/* ===== Historial de pasos: ver la lista y saltar a cualquiera ===== */
const cap1=s=>s?s.charAt(0).toUpperCase()+s.slice(1):'Cambio';
function renderHist(){
  const el=$('#h-list');if(!el)return;const n=Hist.stack.length;
  let h=`<button type="button" data-h="0" class="hrow${Hist.pos===0?' on':''}"><i>0</i><span>Estado inicial</span></button>`;
  Hist.stack.forEach((e,i)=>{h+=`<button type="button" data-h="${i+1}" class="hrow${Hist.pos===i+1?' on':''}${i+1>Hist.pos?' fut':''}"><i>${i+1}</i><span>${esc(cap1(e.label))}</span></button>`});
  el.innerHTML=h;$('#h-count').textContent=n?('Paso '+Hist.pos+' de '+n):'';
  const cur=$('.hrow.on',el);if(cur&&cur.scrollIntoView)cur.scrollIntoView({block:'nearest'});
}
RENDER.hist=renderHist;
Hist.go=async function(pos){
  pos=clamp(pos|0,0,this.stack.length);if(this.going||Float.cur||Magic.on||Stroke.live||P.act)return false;
  this.going=true;this.quiet=true;
  try{
    let guard=0;
    while(this.pos!==pos&&guard++<1000){const p=this.pos;if(p>pos)this.undo();else this.redo();if(this.inflating)await this.inflating;else if(this.pos===p)break}
  }finally{this.going=false;this.quiet=false}
  if(Pop.open==='hist')renderHist();
  showHud('Paso '+this.pos+' de '+this.stack.length);return this.pos===pos;
};
MENU_ACT.hist=()=>Pop.show('hist',$('#t-undo'));
function bindCtl(){
  applyUiPrefs();
  $('#h-list').addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(b)Hist.go(+b.dataset.h)});
  $('#ui-back').onclick=()=>toggleClean(false);
  $('#q-gray').onclick=()=>toggleGray();
  /* mantener pulsado Deshacer abre el historial */
  const u=$('#t-undo');let ht=0,held=false;
  u.addEventListener('pointerdown',()=>{held=false;ht=setTimeout(()=>{held=true;Pop.show('hist',u)},500)});
  for(const t of['pointerup','pointerleave','pointercancel'])u.addEventListener(t,()=>clearTimeout(ht));
  u.addEventListener('click',e=>{if(held){e.stopImmediatePropagation();held=false}},true);
}
