/* ===== Color: paletas propias, armonías, variantes de color del personaje y reemplazo de un solo color ===== */
const UP=lsGet('upals',[]);
const allPals=()=>PALETTES.concat(UP.map(p=>[p.name,p.colors,true]));
const saveUP=()=>lsSet('upals',UP);
const curPal=()=>{const A=allPals();if(!(S.palette>=0&&S.palette<A.length))S.palette=0;return A[S.palette]};
const curUP=()=>S.palette>=PALETTES.length?UP[S.palette-PALETTES.length]:null;
function palNew(name,colors){UP.push({name:String(name).slice(0,24),colors:[...new Set(colors.map(c=>c.toLowerCase()))].slice(0,32)});saveUP();S.palette=PALETTES.length+UP.length-1;lsSet('palette',S.palette);return UP[UP.length-1]}
/* Colores principales de una imagen: agrupación de los píxeles de una versión pequeña (k-medias) */
function extractColors(src,k=12){
  const n=72,c=mkCanvas(n,n),x=c.getContext('2d');x.drawImage(src,0,0,n,n);const d=x.getImageData(0,0,n,n).data,P=[];
  for(let i=0;i<d.length;i+=4)if(d[i+3]>140)P.push([d[i],d[i+1],d[i+2]]);
  if(P.length<k)return[...new Set(P.map(p=>rgbToHex(...p)))];
  let C=[];for(let i=0;i<k;i++)C.push(P[Math.floor((i+.5)*P.length/k)].slice());
  const cnt=new Array(k).fill(0);
  for(let it=0;it<10;it++){
    const sum=C.map(()=>[0,0,0,0]);
    for(const p of P){let b=0,bd=1e9;for(let j=0;j<k;j++){const q=C[j],dd=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(dd<bd){bd=dd;b=j}}const s=sum[b];s[0]+=p[0];s[1]+=p[1];s[2]+=p[2];s[3]++}
    for(let j=0;j<k;j++){cnt[j]=sum[j][3];if(sum[j][3])C[j]=[sum[j][0]/sum[j][3],sum[j][1]/sum[j][3],sum[j][2]/sum[j][3]]}
  }
  const out=[];C.map((q,j)=>({q,n:cnt[j]})).filter(o=>o.n>0).sort((a,b)=>b.n-a.n).forEach(o=>{if(out.every(p=>Math.abs(p[0]-o.q[0])+Math.abs(p[1]-o.q[1])+Math.abs(p[2]-o.q[2])>36))out.push(o.q)});
  return out.map(q=>rgbToHex(...q));
}
function palFromDrawing(){
  const L=doc.layers.find(l=>/^referencia/i.test(l.name)&&l.bounds);
  let src=W.comp,name='Del dibujo';
  if(L){const b=contentBox(L);if(b){src=mkCanvas(b.w,b.h);src.getContext('2d').drawImage(L.canvas,b.x,b.y,b.w,b.h,0,0,b.w,b.h);name='De la referencia'}}
  else if(V.pending){composeRect(V.pending);V.pending=null}
  const cols=extractColors(src);if(src!==W.comp)queueFree(src);
  if(cols.length<2){toast('No hay suficientes colores para armar una paleta');return null}
  let nm=name,i=2;while(UP.some(p=>p.name===nm))nm=name+' '+(i++);
  return palNew(nm,cols);
}
/* Armonías alrededor del color actual */
const HARM={comp:['Complementario',[0,180]],ana:['Análogos',[-30,0,30]],tri:['Tríada',[0,120,240]],split:['Dividido',[0,150,210]],tet:['Tétrada',[0,90,180,270]]};
function harmSet(hex,type){
  const[r,g,b]=hexToRgb(hex),[h,s,l]=rgbToHsl(r,g,b),rot=(HARM[type]||HARM.comp)[1],out=[];
  const mk=(hh,ss,ll)=>rgbToHex(...hslToRgb(((hh%360)+360)%360,clamp(ss,0,1),clamp(ll,0,1)));
  for(const a of rot)out.push(mk(h+a,s,l));
  for(const a of rot)out.push(mk(h+a,s*.85,l+(1-l)*.4));
  return[...new Set(out)].slice(0,8);
}
function renderColorExtra(){
  const up=curUP();
  $('#c-pedit').innerHTML=up?`<button class="btn ghost sm" type="button" data-pr>Renombrar</button><button class="btn ghost sm" type="button" data-pq>Quitar este color</button><button class="btn ghost sm" type="button" data-pd style="color:var(--danger)">Eliminar paleta</button>`:'';
  $('#c-harm').innerHTML=Object.entries(HARM).map(([k,v])=>`<button type="button" data-h="${k}" class="${k===S.harm?'on':''}">${v[0]}</button>`).join('');
  $('#c-harmsw').innerHTML=harmSet(S.toneBase,S.harm).map(t=>`<button type="button" data-c="${t}" class="${t===S.color?'on':''}" style="background:${t}" aria-label="${t}"></button>`).join('');
}
async function colorExtraClick(b){
  const d=b.dataset,up=curUP();
  if(d.h){S.harm=d.h;lsSet('harm',S.harm);renderColor(true);return true}
  if('pn'in d){const n=await dialog({title:'Nombre de la paleta',input:'Mi paleta',ok:'Crear'});if(n){palNew(n,S.recent.length?S.recent.slice(0,8):[S.color]);renderColor(true);toast('Paleta creada con tus colores recientes. Usa + para añadir más.',2800)}return true}
  if('pi'in d){const p=palFromDrawing();if(p){renderColor(true);toast('Paleta «'+p.name+'» creada con '+p.colors.length+' colores')}return true}
  if(!up)return false;
  if('padd'in d){if(!up.colors.includes(S.color)){if(up.colors.length>=32){toast('La paleta admite hasta 32 colores');return true}up.colors.push(S.color);saveUP()}renderColor(true);return true}
  if('pq'in d){const i=up.colors.indexOf(S.color);if(i<0)toast('Elige primero en la paleta el color que quieres quitar');else{up.colors.splice(i,1);saveUP();renderColor(true)}return true}
  if('pr'in d){const n=await dialog({title:'Nombre de la paleta',input:up.name,ok:'Guardar'});if(n){up.name=n.slice(0,24);saveUP();renderColor(true)}return true}
  if('pd'in d){const ok=await dialog({title:'Eliminar la paleta «'+up.name+'»',text:'Las paletas de la app no se tocan.',ok:'Eliminar',danger:true});if(ok){UP.splice(S.palette-PALETTES.length,1);saveUP();S.palette=0;lsSet('palette',0);renderColor(true)}return true}
  return false;
}

/* ===== Variantes de color: varias «pinturas» del mismo personaje. La línea (capa de referencia) se comparte ===== */
const Vars={
  d:null,id:null,
  async load(){if(this.id!==doc.id||!this.d){this.d=await DB.kget('var:'+doc.id,null)||{cur:0,list:[{name:'Original',layers:null}]};this.id=doc.id}return this.d},
  save(){return DB.kset('var:'+this.id,this.d)},
  layers(){return doc.layers.filter(l=>!l.ref)},
  async capture(){const o={};for(const L of this.layers()){const b=contentBox(L);o[L.id]=b?{box:b,px:await Enc.raw(L.canvas,b)}:{box:null,px:null}}return o},
  async add(name){
    const d=await this.load(),snap=await this.capture();
    d.list[d.cur].layers=snap;d.list.push({name:String(name).slice(0,30),layers:snap});d.cur=d.list.length-1;await this.save();return d.cur;
  },
  async go(i){
    const d=await this.load();if(i===d.cur||!d.list[i])return false;
    if(Float.cur)Float.commit();if(Magic.on){Magic.cancel();closeMagic()}
    d.list[d.cur].layers=await this.capture();
    const tgt=d.list[i].layers||{};
    for(const L of this.layers()){const e=tgt[L.id];if(!e)continue;L.ctx.clearRect(0,0,doc.w,doc.h);L.bounds=null;if(e.px){await drawStored(e.px,L.ctx,e.box.x,e.box.y);L.bounds={...e.box}}L.ver++}
    d.cur=i;await this.save();
    Hist.reset();Journal.needFull=true;fullRecompose();docChanged();if(Pop.open==='layers')renderLayers();
    return true;
  },
  async remove(i){const d=await this.load();if(i===d.cur||d.list.length<2||!d.list[i])return false;d.list.splice(i,1);if(d.cur>i)d.cur--;await this.save();return true},
  async rename(i,n){const d=await this.load();if(d.list[i]){d.list[i].name=String(n).slice(0,30);await this.save()}}
};
async function openVars(){
  const body=async()=>{const d=await Vars.load();return`<p>Cada variante guarda sus propios colores; la capa de línea se comparte entre todas. Crea una variante, cámbiale el color con la pintura mágica y alterna entre ellas cuando quieras.</p>
    ${d.list.map((v,i)=>`<div class="srow"><span><b>${esc(v.name)}</b><small>${i===d.cur?'Activa ahora':'Guardada'}</small></span>${i===d.cur?'':`<button class="btn ghost sm" type="button" data-vg="${i}">Activar</button>`}<button class="ib sm" type="button" data-vr="${i}" aria-label="Renombrar">${ic('pencil')}</button>${i===d.cur||d.list.length<2?'':`<button class="ib sm" type="button" data-vd="${i}" aria-label="Eliminar">${ic('trash')}</button>`}</div>`).join('')}
    <button class="btn acc" type="button" id="vr-new" style="margin-top:12px">${ic('plus')}Nueva variante con los colores actuales</button>`};
  const sh=sheet('Variantes de color',await body()),redraw=async()=>{$('.dbody',sh.el).innerHTML=await body()};
  sh.el.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;const d=await Vars.load();
    if(b.id==='vr-new'){const n=await dialog({title:'Nombre de la variante',input:'Variante '+(d.list.length+1),ok:'Crear'});if(n){await Vars.add(n);toast('Variante «'+n+'» creada y activa. Cambia sus colores con la pintura mágica.',3200)}openVars()}
    else if(b.dataset.vg){const i=+b.dataset.vg;if(await Vars.go(i))toast('Variante «'+d.list[i].name+'» activa');await redraw()}
    else if(b.dataset.vd){await Vars.remove(+b.dataset.vd);await redraw()}
    else if(b.dataset.vr){const i=+b.dataset.vr,n=await dialog({title:'Nombre de la variante',input:d.list[i].name,ok:'Guardar'});if(n)await Vars.rename(i,n);openVars()}
  });
}
MENU_ACT.vars=openVars;
