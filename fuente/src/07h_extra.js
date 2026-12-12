/* ===== Piezas propias, guías ajustables, simetría ampliada, referencia flotante y exportación con capas ===== */

/* --- Piezas propias: cualquier selección o capa se guarda como pieza reutilizable --- */
const UParts={
  list:null,
  async load(){if(!this.list)this.list=await DB.kget('parts',[])||[];return this.list},
  async add(src,name){
    const l=await this.load();if(l.length>=40){toast('Puedes guardar hasta 40 piezas propias');return null}
    const k=Math.min(1,1024/Math.max(src.width,src.height)),c=mkCanvas(Math.round(src.width*k),Math.round(src.height*k)),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(src,0,0,c.width,c.height);
    const p={id:'p'+uid(),name:String(name).slice(0,30),w:c.width,h:c.height,px:await Enc.raw(c,{x:0,y:0,w:c.width,h:c.height})};
    l.push(p);await DB.kset('parts',l);return p;
  },
  async del(id){const l=await this.load(),i=l.findIndex(p=>p.id===id);if(i<0)return false;l.splice(i,1);await DB.kset('parts',l);return true},
  async canvas(p){const c=mkCanvas(p.w,p.h);await drawStored(p.px,c.getContext('2d'),0,0);return c}
};
async function saveUserPart(){
  let src=null;
  if(Float.cur){const b=rClip(Float.box(),doc.w,doc.h);if(b){src=mkCanvas(b.w,b.h);const x=src.getContext('2d');x.translate(-b.x,-b.y);drawFloat(x,Float.cur)}}
  else{const L=activeLayer(),b=contentBox(L);if(b){src=mkCanvas(b.w,b.h);src.getContext('2d').drawImage(L.canvas,b.x,b.y,b.w,b.h,0,0,b.w,b.h)}}
  if(!src){toast('No hay nada en esta capa para guardar como pieza');return null}
  const keep=Float.cur;const n=await dialog({title:'Nombre de la pieza',input:'Mi pieza',ok:'Guardar'});
  if(!n)return null;
  const p=await UParts.add(src,n);if(p)toast('Pieza guardada en «Mis piezas»');if(keep&&Float.cur===keep)renderOpts();return p;
}
async function placeUserPart(id){
  const l=await UParts.load(),p=l.find(x=>x.id===id);if(!p)return false;
  const L=activeLayer();if(isLocked(L))return false;
  const cv=await UParts.canvas(p),vis=Math.min(V.w-180,V.h-180)/V.s,target=clamp(vis*.35,40,Math.min(doc.w,doc.h)*.7),k=Math.min(1,target/Math.max(p.w,p.h)),c=toDoc(V.w/2,V.h/2);
  const px=clamp(c.x,0,doc.w),py=clamp(c.y,0,doc.h);
  Float.place(L,cv,k===1?Math.round(px-p.w/2)+p.w/2:px,k===1?Math.round(py-p.h/2)+p.h/2:py,k,p.name.toLowerCase());Pop.close();return true;
}
async function renderMyParts(){
  const el=$('#p-mine');if(!el)return;const l=await UParts.load();
  el.innerHTML=l.length?l.map(p=>`<div class="mp"><button type="button" data-up="${p.id}"><canvas width="168" height="112" data-pc="${p.id}"></canvas>${esc(p.name)}</button><button class="ib sm" type="button" data-updel="${p.id}" aria-label="Eliminar ${esc(p.name)}">${ic('trash')}</button></div>`).join(''):'<p class="hint" style="grid-column:1/-1">Guarda aquí ojos, bocas, accesorios o cualquier cosa que quieras reutilizar.</p>';
  for(const p of l){const cv=$(`canvas[data-pc="${p.id}"]`,el);if(!cv)continue;try{const src=await UParts.canvas(p),c=cv.getContext('2d'),k=Math.min(150/p.w,96/p.h);c.drawImage(src,(168-p.w*k)/2,(112-p.h*k)/2,p.w*k,p.h*k);freeCanvas(src)}catch(e){}}
}
RENDER.parts=()=>{renderParts();renderMyParts()};

/* --- Guías ajustables: cada forma de la plantilla se mueve y se escala --- */
const guideS2=()=>Math.min(doc.w,doc.h);
const GEdit={
  on:false,
  begin(){
    if(doc.guide.tpl==='libre'){toast('Elige primero una plantilla de guías');return false}
    if(!doc.guide.custom)doc.guide.custom=JSON.parse(JSON.stringify(GUIDES[doc.guide.tpl].s));
    doc.guide.visible=true;this.on=true;Pop.close();renderOpts();V.guideDirty=true;toast('Arrastra los puntos para mover y escalar cada forma',2600);return true;
  },
  handles(){
    const S2=guideS2(),ox=(doc.w-S2)/2,oy=(doc.h-S2)/2,X=v=>ox+v*S2,Y=v=>oy+v*S2,H=[];
    (doc.guide.custom||[]).forEach((s,si)=>{
      if(s[0]==='c'){H.push({si,hi:0,x:X(s[1]),y:Y(s[2])},{si,hi:1,x:X(s[1]+s[3]),y:Y(s[2])})}
      else if(s[0]==='e'){const co=Math.cos(s[5]),sn=Math.sin(s[5]);H.push({si,hi:0,x:X(s[1]),y:Y(s[2])},{si,hi:1,x:X(s[1]+s[3]*co),y:Y(s[2]+s[3]*sn)},{si,hi:2,x:X(s[1]-s[4]*sn),y:Y(s[2]+s[4]*co)})}
      else if(s[0]==='l'){H.push({si,hi:0,x:X(s[1]),y:Y(s[2])},{si,hi:1,x:X(s[3]),y:Y(s[4])})}
      else if(s[0]==='q'){H.push({si,hi:0,x:X(s[1]),y:Y(s[2])},{si,hi:1,x:X(s[3]),y:Y(s[4])},{si,hi:2,x:X(s[5]),y:Y(s[6])})}
      else if(s[0]==='t'){H.push({si,hi:0,x:X(s[1]),y:Y(s[2])})}
    });
    return H;
  },
  hit(x,y){let best=null,bd=28;for(const h of this.handles()){const sc=toScr(h.x,h.y),d=Math.hypot(sc.x-x,sc.y-y);if(d<bd||(d===bd&&best&&h.hi===0)){bd=d;best=h}}return best},
  drag(h,q){
    const S2=guideS2(),ox=(doc.w-S2)/2,oy=(doc.h-S2)/2,nx=(q.x-ox)/S2,ny=(q.y-oy)/S2,s=doc.guide.custom[h.si];if(!s)return;
    if(s[0]==='c'){if(h.hi===0){s[1]=nx;s[2]=ny}else s[3]=Math.max(.01,Math.hypot(nx-s[1],ny-s[2]))}
    else if(s[0]==='e'){if(h.hi===0){s[1]=nx;s[2]=ny}else if(h.hi===1){s[3]=Math.max(.01,Math.hypot(nx-s[1],ny-s[2]));s[5]=Math.atan2(ny-s[2],nx-s[1]);if(Math.abs(s[5])<.05)s[5]=0}else s[4]=Math.max(.01,Math.hypot(nx-s[1],ny-s[2]))}
    else if(s[0]==='l'){if(h.hi===0){s[1]=nx;s[2]=ny}else{s[3]=nx;s[4]=ny}}
    else if(s[0]==='q'){s[1+h.hi*2]=nx;s[2+h.hi*2]=ny}
    else if(s[0]==='t'){s[1]=nx;s[2]=ny}
    V.guideDirty=true;
  },
  done(){if(!this.on)return;this.on=false;V.guideDirty=true;docChanged();renderOpts()},
  reset(){doc.guide.custom=null;V.guideDirty=true;docChanged();if(this.on)doc.guide.custom=JSON.parse(JSON.stringify(GUIDES[doc.guide.tpl].s))}
};

/* --- Simetría: vertical, horizontal, cuatro lados o radial, con el eje donde tú lo pongas --- */
const SYMN={v:'Vertical',h:'Horizontal',q:'Cuatro lados',r:'Radial'};
function symCenter(){return{x:S.symC.x*doc.w,y:S.symC.y*doc.h}}
function symMats(){
  if(!S.sym||!doc)return[];
  const c=symCenter(),A=S.symA||0,exact=A===0;
  const refl=t=>{const c2=Math.cos(2*t),s2=Math.sin(2*t);return{a:c2,b:s2,c:s2,d:-c2,e:c.x-c2*c.x-s2*c.y,f:c.y-s2*c.x+c2*c.y}};
  const rot=t=>{const co=Math.cos(t),si=Math.sin(t);return{a:co,b:si,c:-si,d:co,e:c.x-co*c.x+si*c.y,f:c.y-si*c.x-co*c.y}};
  const RV=exact?{a:-1,b:0,c:0,d:1,e:2*c.x,f:0}:refl(Math.PI/2+A),RH=exact?{a:1,b:0,c:0,d:-1,e:0,f:2*c.y}:refl(A),R180={a:-1,b:0,c:0,d:-1,e:2*c.x,f:2*c.y};
  if(S.symMode==='h')return[RH];
  if(S.symMode==='q')return[RV,RH,R180];
  if(S.symMode==='r'){const n=clamp(S.symN|0,2,16),o=[];for(let k=1;k<n;k++)o.push(rot(2*Math.PI*k/n));return o}
  return[RV];
}
function drawSymAxis(c,px){
  const o=symCenter(),A=S.symA||0,R=Math.hypot(doc.w,doc.h),line=t=>{c.moveTo(o.x-Math.cos(t)*R,o.y-Math.sin(t)*R);c.lineTo(o.x+Math.cos(t)*R,o.y+Math.sin(t)*R)};
  c.save();c.beginPath();c.rect(-20*px,-20*px,doc.w+40*px,doc.h+40*px);c.clip();
  c.strokeStyle='rgba(94,200,242,.9)';c.lineWidth=1.5*px;c.setLineDash([10*px,8*px]);c.beginPath();
  if(S.symMode==='h')line(A);else if(S.symMode==='q'){line(A);line(Math.PI/2+A)}
  else if(S.symMode==='r'){const n=clamp(S.symN|0,2,16);for(let k=0;k<n;k++){const t=A-Math.PI/2+2*Math.PI*k/n;c.moveTo(o.x,o.y);c.lineTo(o.x+Math.cos(t)*R,o.y+Math.sin(t)*R)}}
  else line(Math.PI/2+A);
  c.stroke();
  if(SymEdit.on||S.symC.x!==.5||S.symC.y!==.5||S.symMode==='r'){c.setLineDash([]);c.beginPath();c.arc(o.x,o.y,6*px,0,Math.PI*2);c.fillStyle='#5ec8f2';c.fill()}
  c.restore();
}
const SymEdit={on:false,move(p){S.symC={x:clamp(p.x/doc.w,0,1),y:clamp(p.y/doc.h,0,1)};V.guideDirty=true},end(){this.on=false;lsSet('symC',S.symC);V.guideDirty=true;toast('Eje de simetría colocado',1400)}};
function symChip(){return S.sym?`<button class="ob" type="button" id="o-sym">${ic('sym')}${SYMN[S.symMode]}${S.symMode==='r'?' ×'+S.symN:''}${ic('down')}</button>`:''}
function renderSym(){
  $('#sy-on').classList.toggle('on',S.sym);
  $$('#sy-mode button').forEach(b=>b.classList.toggle('on',b.dataset.v===S.symMode));
  $('#sy-n-row').hidden=S.symMode!=='r';$('#sy-n').value=S.symN;$('#sy-n-o').textContent=S.symN;
  const deg=Math.round((S.symA||0)*180/Math.PI);$('#sy-a').value=deg;$('#sy-a-o').textContent=deg+'°';
}
RENDER.sym=renderSym;
function setSym(k,v){S[k]=v;lsSet(k,v);V.guideDirty=true;renderSym();renderOpts()}
function bindSym(){
  $('#sy-on').onclick=()=>{toggleSym();renderSym();renderOpts()};
  segBind($('#sy-mode'),v=>{if(!S.sym)toggleSym();setSym('symMode',v)});
  $('#sy-n').oninput=e=>{S.symN=+e.target.value;lsSet('symN',S.symN);$('#sy-n-o').textContent=e.target.value;V.guideDirty=true};
  $('#sy-n').onchange=()=>renderOpts();
  $('#sy-a').oninput=e=>{S.symA=+e.target.value*Math.PI/180;lsSet('symA',S.symA);$('#sy-a-o').textContent=e.target.value+'°';V.guideDirty=true};
  $('#sy-move').onclick=()=>{if(!S.sym)toggleSym();SymEdit.on=true;Pop.close();V.guideDirty=true;toast('Arrastra sobre el lienzo para colocar el centro de la simetría',2600)};
  $('#sy-center').onclick=()=>{S.symC={x:.5,y:.5};lsSet('symC',S.symC);S.symA=0;lsSet('symA',0);V.guideDirty=true;renderSym()};
}

/* --- Referencia flotante: una imagen en una ventana movible, con cuentagotas directo --- */
const RefWin={
  el:null,cv:null,img:null,st:{x:90,y:130,w:260,show:true},docId:null,
  init(){
    const el=this.el=$('#refwin');this.cv=$('#rw-cv');
    const drag=(h,fn)=>{let d=null;h.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();try{h.setPointerCapture(e.pointerId)}catch(_){}d={x:e.clientX,y:e.clientY,s:{...this.st}}});h.addEventListener('pointermove',e=>{if(d){fn(d,e);this.place()}});const up=()=>{if(d){d=null;this.persist()}};h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up)};
    drag($('.rw-h',el),(d,e)=>{this.st.x=clamp(d.s.x+e.clientX-d.x,0,innerWidth-80);this.st.y=clamp(d.s.y+e.clientY-d.y,0,innerHeight-60)});
    drag($('.rw-r',el),(d,e)=>{this.st.w=clamp(d.s.w+e.clientX-d.x,140,Math.min(innerWidth-20,900))});
    $('#rw-x').onclick=()=>{this.st.show=false;this.place();this.persist()};
    $('#rw-chg').onclick=()=>$('#f-refw').click();
    let pk=null;const pick=e=>{const r=this.cv.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*this.cv.width/r.width),y=Math.floor((e.clientY-r.top)*this.cv.height/r.height);if(x<0||y<0||x>=this.cv.width||y>=this.cv.height)return;const d=this.cv.getContext('2d').getImageData(x,y,1,1).data;if(d[3]<8)return;pk=rgbToHex(d[0],d[1],d[2]);$('#rw-col').style.background=pk};
    this.cv.addEventListener('pointerdown',e=>{e.preventDefault();try{this.cv.setPointerCapture(e.pointerId)}catch(_){}pk=null;pick(e)});
    this.cv.addEventListener('pointermove',e=>{if(e.buttons||e.pressure>0)pick(e)});
    this.cv.addEventListener('pointerup',()=>{if(pk){setColor(pk);toast('Color tomado de la referencia',1200);pk=null}});
  },
  place(){const el=this.el,on=!!this.img&&this.st.show&&!!doc&&!$('#studio').hidden;el.hidden=!on;if(!on)return;el.style.left=this.st.x+'px';el.style.top=this.st.y+'px';el.style.width=this.st.w+'px'},
  async setImage(file){
    try{
      const url=URL.createObjectURL(file),im=await loadImg(url);URL.revokeObjectURL(url);
      const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=this.cv;c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
      const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
      this.img=true;this.st.show=true;this.docId=doc.id;this.place();await this.persist(true);return true;
    }catch(e){toast('No se pudo abrir esa imagen');return false}
  },
  async persist(withImage){
    if(!doc||this.docId!==doc.id||!this.img)return;
    try{let v=await DB.kget('ref:'+doc.id,null)||{};v.st={...this.st};if(withImage||!v.img)v.img=await packBlob(await Enc.encode(this.cv,{type:'image/png'}));await DB.kset('ref:'+doc.id,v)}catch(e){console.warn(e)}
  },
  async load(){
    this.img=null;this.docId=doc?doc.id:null;this.place();if(!doc)return;
    try{const v=await DB.kget('ref:'+doc.id,null);if(!v||!v.img||this.docId!==doc.id)return;const b=unpackBlob(v.img),c=this.cv;
      const bm=await createImageBitmap(b);c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);if(bm.close)bm.close();
      Object.assign(this.st,v.st||{});this.img=true;this.place()}catch(e){console.warn(e)}
  },
  toggle(){if(!this.img){$('#f-refw').click();return}this.st.show=!this.st.show;this.place();this.persist()}
};
MENU_ACT.refwin=()=>RefWin.toggle();

/* --- Exportar: tamaño, recorte, PSD con capas y ZIP con una imagen por capa --- */
const PSD_BLEND={'source-over':'norm','multiply':'mul ','screen':'scrn','overlay':'over','soft-light':'sLit','color-dodge':'div ','lighter':'lddg','color':'colr'};
function packBitsRow(src,o,n,out,p){
  let i=0;
  while(i<n){
    let j=i+1;const v=src[o+i];while(j<n&&j-i<128&&src[o+j]===v)j++;
    if(j-i>=3){out[p++]=257-(j-i);out[p++]=v;i=j}
    else{let k=i;while(k<n&&k-i<128){if(k+2<n&&src[o+k]===src[o+k+1]&&src[o+k]===src[o+k+2])break;k++}out[p++]=k-i-1;for(let q=i;q<k;q++)out[p++]=src[o+q];i=k}
  }
  return p;
}
/* Un canal (0 rojo, 1 verde, 2 azul, 3 alfa) de datos RGBA comprimido por filas: {counts, data} */
function psdChannel(rgba,w,h,ch){
  const row=new Uint8Array(w),out=new Uint8Array(h*(w+Math.ceil(w/128)+2)),counts=new Uint8Array(h*2);let p=0;
  for(let y=0;y<h;y++){const b=y*w*4+ch;for(let x=0;x<w;x++)row[x]=rgba[b+x*4];const p0=p;p=packBitsRow(row,0,w,out,p);const n=p-p0;counts[y*2]=n>>8;counts[y*2+1]=n&255}
  return{counts,data:out.subarray(0,p)};
}
function psdBlob(){
  const parts=[],u8=v=>new Uint8Array([v&255]),u16=v=>new Uint8Array([(v>>8)&255,v&255]),u32=v=>new Uint8Array([(v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255]),str=s=>new Uint8Array([...s].map(c=>c.charCodeAt(0)&255));
  const cat=a=>{let n=0;for(const x of a)n+=x.length;const o=new Uint8Array(n);let p=0;for(const x of a){o.set(x,p);p+=x.length}return o};
  const w=doc.w,h=doc.h,recs=[],chans=[];
  for(const L of doc.layers){
    const b=contentBox(L),r=[];let cd=[];
    if(b){const d=L.ctx.getImageData(b.x,b.y,b.w,b.h).data;cd=[3,0,1,2].map(ch=>psdChannel(d,b.w,b.h,ch))}
    r.push(u32(b?b.y:0),u32(b?b.x:0),u32(b?b.y+b.h:0),u32(b?b.x+b.w:0),u16(4));
    [-1,0,1,2].forEach((id,i)=>{r.push(u16(id&0xffff),u32(b?2+cd[i].counts.length+cd[i].data.length:2))});
    r.push(str('8BIM'),str(PSD_BLEND[L.blend]||'norm'),u8(Math.round(L.opacity*255)),u8(L.clip?1:0),u8(L.visible?0:2),u8(0));
    const nm=[...L.name].map(c=>c.charCodeAt(0)<256?c:'?').join('').slice(0,255),pas=cat([u8(nm.length),str(nm)]),pad=(4-pas.length%4)%4;
    const uni=[...L.name].slice(0,255),ub=new Uint8Array(4+uni.length*2+((uni.length*2)%4?2:0));ub.set(u32(uni.length),0);uni.forEach((c,i)=>{const cc=c.charCodeAt(0);ub[4+i*2]=cc>>8;ub[5+i*2]=cc&255});
    const extra=cat([u32(0),u32(0),pas,new Uint8Array(pad),str('8BIM'),str('luni'),u32(ub.length),ub]);
    r.push(u32(extra.length),extra);recs.push(cat(r));
    if(b)for(const c of cd)chans.push(u16(1),c.counts,c.data);else for(let i=0;i<4;i++)chans.push(u16(0));
  }
  let info=cat([u16((-doc.layers.length)&0xffff),...recs,...chans]);if(info.length%2)info=cat([info,new Uint8Array(1)]);
  const flat=flatten(doc.paperVisible),fd=flat.getContext('2d').getImageData(0,0,w,h).data;freeCanvas(flat);
  const cc=[0,1,2,3].map(ch=>psdChannel(fd,w,h,ch));
  parts.push(str('8BPS'),u16(1),new Uint8Array(6),u16(4),u32(h),u32(w),u16(8),u16(3),u32(0),u32(0),u32(4+info.length+4),u32(info.length),info,u32(0),u16(1),...cc.map(c=>c.counts),...cc.map(c=>c.data));
  return new Blob(parts,{type:'image/vnd.adobe.photoshop'});
}
let CRCT=null;
function crc32(u){if(!CRCT){CRCT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;CRCT[n]=c>>>0}}let c=0xffffffff;for(let i=0;i<u.length;i++)c=CRCT[(c^u[i])&255]^(c>>>8);return(c^0xffffffff)>>>0}
/* ZIP sin compresión (las imágenes PNG ya van comprimidas) */
function zipBlob(files){
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const le=(v,n)=>{const o=new Uint8Array(n);for(let i=0;i<n;i++)o[i]=(v>>>(8*i))&255;return o};
  const dt=new Date(),time=(dt.getHours()<<11)|(dt.getMinutes()<<5)|(dt.getSeconds()>>1),date=((dt.getFullYear()-1980)<<9)|((dt.getMonth()+1)<<5)|dt.getDate();
  for(const f of files){
    const nm=enc.encode(f.name),crc=crc32(f.data),head=[le(0x04034b50,4),le(20,2),le(0x0800,2),le(0,2),le(time,2),le(date,2),le(crc,4),le(f.data.length,4),le(f.data.length,4),le(nm.length,2),le(0,2),nm];
    parts.push(...head,f.data);
    cen.push(le(0x02014b50,4),le(20,2),le(20,2),le(0x0800,2),le(0,2),le(time,2),le(date,2),le(crc,4),le(f.data.length,4),le(f.data.length,4),le(nm.length,2),le(0,2),le(0,2),le(0,2),le(0,2),le(0,4),le(off,4),nm);
    off+=head.reduce((s,x)=>s+x.length,0)+f.data.length;
  }
  const cs=cen.reduce((s,x)=>s+x.length,0);
  return new Blob([...parts,...cen,le(0x06054b50,4),le(0,2),le(0,2),le(files.length,2),le(files.length,2),le(cs,4),le(off,4),le(0,2)],{type:'application/zip'});
}
async function exportBuild(o){
  if(Float.cur)Float.commit();if(ShapeEdit.on)ShapeEdit.done();
  const base=safeName(doc.name);
  if(o.fmt==='psd')return{blob:psdBlob(),name:base+'.psd'};
  if(o.fmt==='zip'){
    const files=[];let i=1;
    for(const L of doc.layers){const b=await Enc.encode(L.canvas);files.push({name:String(i++).padStart(2,'0')+' '+safeName(L.name)+'.png',data:new Uint8Array(await b.arrayBuffer())})}
    const fl=flatten(doc.paperVisible),fb=await Enc.encode(fl);freeCanvas(fl);files.push({name:'Combinado.png',data:new Uint8Array(await fb.arrayBuffer())});
    return{blob:zipBlob(files),name:base+' capas.zip'};
  }
  const paper=o.fmt!=='pngt';let c=flatten(paper),r={x:0,y:0,w:doc.w,h:doc.h};
  if(o.crop){let b=null;for(const L of doc.layers)if(L.visible)b=rUnion(b,contentBox(L));if(b)r=rClip(rGrow(b,o.margin==null?8:o.margin),doc.w,doc.h)}
  let k=o.scale||1;k=Math.min(k,8192/Math.max(r.w,r.h),Math.sqrt(48e6/(r.w*r.h)));
  const ow=Math.max(1,Math.round(r.w*k)),oh=Math.max(1,Math.round(r.h*k));
  if(k!==1||r.w!==doc.w||r.h!==doc.h){const c2=mkCanvas(ow,oh),x=c2.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(c,r.x,r.y,r.w,r.h,0,0,ow,oh);freeCanvas(c);c=c2}
  const jpg=o.fmt==='jpg',blob=await Enc.encode(c,jpg?{type:'image/jpeg',q:.92,tw:c.width,th:c.height,bg:doc.paperVisible?doc.paper:'#ffffff'}:{});
  const out={blob,name:base+(o.fmt==='pngt'?' sin papel':'')+(k!==1?' '+Math.round(k*100)+'%':'')+(jpg?'.jpg':'.png'),w:c.width,h:c.height};freeCanvas(c);return out;
}
function openExport(){
  const st={fmt:'png',scale:1,crop:false};
  const sh=sheet('Exportar',`<div class="lab">Formato</div><div class="chips" id="ex-fmt">${[['png','PNG'],['pngt','PNG sin papel'],['jpg','JPG'],['psd','PSD con capas'],['zip','ZIP: una imagen por capa']].map(([k,n],i)=>`<button type="button" data-v="${k}" class="${i?'':'on'}">${n}</button>`).join('')}</div>
  <div id="ex-img"><div class="lab">Tamaño</div><div class="chips" id="ex-scale">${[[.5,'50 %'],[1,'100 %'],[2,'200 %']].map(([k,n])=>`<button type="button" data-v="${k}" class="${k===1?'on':''}">${n}</button>`).join('')}</div>
  <div class="row" style="margin-top:8px"><span>Recortar al contenido del dibujo</span><button class="tog" type="button" id="ex-crop" aria-label="Recortar al contenido"></button></div></div>
  <p class="hint" id="ex-note" style="margin-top:12px"></p>`,{foot:'<button class="btn acc" type="button" id="ex-go">Exportar</button>'});
  const note=()=>{$('#ex-img',sh.el).hidden=st.fmt==='psd'||st.fmt==='zip';$('#ex-note',sh.el).textContent=st.fmt==='psd'?'El archivo PSD conserva las capas, sus nombres, opacidad, modos de fusión y recortes. Se abre en Photoshop, Procreate, Clip Studio y otras apps.':st.fmt==='zip'?'Un archivo ZIP con una imagen PNG por capa, todas del tamaño del lienzo, más la imagen combinada.':'Tamaño final: '+Math.round(doc.w*st.scale)+' × '+Math.round(doc.h*st.scale)+' px'+(st.crop?' como máximo, recortado al dibujo.':'.')};
  const pick=(id,key,num)=>$('#'+id,sh.el).addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;st[key]=num?+b.dataset.v:b.dataset.v;$$('#'+id+' button',sh.el).forEach(x=>x.classList.toggle('on',x===b));note()});
  pick('ex-fmt','fmt');pick('ex-scale','scale',true);note();
  $('#ex-crop',sh.el).onclick=e=>{st.crop=!st.crop;e.currentTarget.classList.toggle('on',st.crop);note()};
  $('#ex-go',sh.el).onclick=async()=>{sh.close();toast('Preparando el archivo…',1500);try{const r=await exportBuild(st);if(await saveFile(r.blob,r.name))toast('Archivo listo')}catch(e){console.warn(e);toast('No se pudo exportar')}};
}
MENU_ACT.export=openExport;
function bindExtra(){
  bindSym();RefWin.init();
  $('#p-save').onclick=async()=>{await saveUserPart();if(Pop.open==='parts')renderMyParts()};
  $('#p-mine').addEventListener('click',async e=>{const d=e.target.closest('[data-updel]');if(d){await UParts.del(d.dataset.updel);renderMyParts();return}const b=e.target.closest('[data-up]');if(b)placeUserPart(b.dataset.up)});
  $('#g-edit').onclick=()=>GEdit.begin();
  $('#f-refw').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)RefWin.setImage(f)};
}
