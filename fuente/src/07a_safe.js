/* ===== Seguridad del trabajo: diario de recuperación, guardado por zonas, respaldos, versiones y espacio ===== */
const jkey=(id,seq)=>id+'|'+String(seq).padStart(12,'0');

/* Diario: después de cada trazo se guarda solo la zona que cambió (rápido). Al abrir, se vuelve a aplicar
   sobre el último guardado completo; así no se pierde nada si iPadOS cierra la app entre dos guardados. */
const Journal={
  seq:0,pend:new Map(),busy:null,count:0,bytes:0,needFull:false,
  reset(seq=0,count=0,bytes=0){this.pend.clear();this.seq=seq;this.count=count;this.bytes=bytes;this.needFull=false},
  note(L,r){if(!doc||!Store.ok)return;const o=this.pend.get(L.id);this.pend.set(L.id,{L,r:rUnion(o&&o.r,r)})},
  canZone(){return!!(doc&&doc.base&&this.pend.size&&!this.needFull&&this.count<12&&this.bytes<6e6)},
  flush(){if(this.busy)return this.busy;return this.busy=this._flush().finally(()=>{this.busy=null})},
  async _flush(){
    if(!this.pend.size||!doc)return true;
    const d=doc,items=[...this.pend.values()];this.pend.clear();
    try{
      for(const it of items){
        const r=rClip(it.r,d.w,d.h);if(!r||!d.layers.includes(it.L))continue;
        const px=await Enc.raw(it.L.canvas,r),seq=++this.seq;
        await DB.put('journal',{k:jkey(d.id,seq),doc:d.id,seq,layer:it.L.id,x:r.x,y:r.y,w:r.w,h:r.h,px});
        this.count++;this.bytes+=packSize(px);
      }
      return true;
    }catch(e){console.warn(e);this.needFull=true;return false}
  },
  /* Al abrir un personaje: aplica las zonas guardadas después del último guardado completo */
  async replay(d){
    let js=[];try{js=await DB.range('journal',jkey(d.id,0),jkey(d.id,999999999999))}catch(e){return 0}
    let n=0,bytes=0,max=0;
    for(const j of js){
      max=Math.max(max,j.seq);bytes+=packSize(j.px);
      const L=d.layers.find(l=>l.id===j.layer);if(!L||j.x<0||j.y<0||j.x+j.w>d.w||j.y+j.h>d.h)continue;
      try{L.ctx.clearRect(j.x,j.y,j.w,j.h);await drawStored(j.px,L.ctx,j.x,j.y);growBounds(L,{x:j.x,y:j.y,w:j.w,h:j.h});L.ver++;n++}catch(e){console.warn(e)}
    }
    this.reset(max,js.length,bytes);return n;
  }
};

/* Almacenamiento protegido: se le pide al sistema que no borre los dibujos si falta espacio */
const Safe={
  persisted:null,
  async persist(){
    try{
      const st=navigator.storage;if(!st||!st.persisted){this.persisted=null;return null}
      this.persisted=await st.persisted();
      if(!this.persisted&&st.persist)this.persisted=await st.persist();
    }catch(e){this.persisted=null}
    return this.persisted;
  }
};

/* ===== Respaldo de toda la galería en un solo archivo (binario, sin pasar por texto) ===== */
const RESP_MAGIC='CRIATURA-RESPALDO-1 ';
async function galleryBackup(){
  if(doc&&!$('#studio').hidden)await Store.saveNow();
  const metas=await DB.all('meta'),parts=[];let off=0;
  const ref=async v=>{if(!v)return null;if(v instanceof Blob)v=await packBlob(v);if(!v.buf)return null;const o=off;parts.push(v.buf);off+=v.buf.byteLength;return v.kind==='rgba'?{kind:'rgba',w:v.w,h:v.h,o,l:v.buf.byteLength}:{type:v.type||'image/png',o,l:v.buf.byteLength}};
  const head={app:'criatura',kind:'respaldo',v:1,date:Date.now(),ver:APP_VER,projects:[]};
  for(const m of metas){
    const d=await DB.get('data',m.id);if(!d)continue;
    const p={meta:{...m},layers:[],journal:[]};delete p.meta.thumb;p.thumb=await ref(m.thumb);
    for(const l of d.layers){const q={...l};delete q.blob;q.px=await ref(l.blob);p.layers.push(q)}
    for(const j of await DB.range('journal',jkey(m.id,0),jkey(m.id,999999999999))){const q={...j};q.px=await ref(j.px);p.journal.push(q)}
    const vr=await DB.kget('var:'+m.id,null);
    if(vr&&Array.isArray(vr.list)){p.vars={cur:vr.cur,list:[]};for(const it of vr.list){const o={name:it.name,layers:null};if(it.layers){o.layers={};for(const id in it.layers){const e=it.layers[id];o.layers[id]={box:e.box,px:await ref(e.px)}}}p.vars.list.push(o)}}
    head.projects.push(p);
  }
  const enc=new TextEncoder(),hb=enc.encode(JSON.stringify(head));
  return{blob:new Blob([enc.encode(RESP_MAGIC+String(hb.byteLength).padStart(12,'0')+'\n'),hb,...parts],{type:'application/octet-stream'}),n:head.projects.length};
}
async function galleryRestore(file){
  const H=RESP_MAGIC.length+13,mg=await file.slice(0,H).text();
  if(!mg.startsWith(RESP_MAGIC))throw new Error('formato');
  const n=parseInt(mg.slice(RESP_MAGIC.length),10);if(!(n>0&&n<5e7))throw new Error('formato');
  const head=JSON.parse(await file.slice(H,H+n).text());if(head.app!=='criatura'||head.kind!=='respaldo'||!Array.isArray(head.projects))throw new Error('formato');
  const base=H+n,get=async r=>{if(!r)return null;if(!(r.o>=0&&r.l>0&&base+r.o+r.l<=file.size))throw new Error('dañado');const buf=await file.slice(base+r.o,base+r.o+r.l).arrayBuffer();return r.kind==='rgba'?{kind:'rgba',w:r.w,h:r.h,buf}:{type:r.type,buf}};
  let added=0,skipped=0;
  for(const p of head.projects){
    const m=p.meta;if(!m||!m.id||!(m.w>0&&m.h>0&&m.w*m.h<=4096*4096)||!Array.isArray(p.layers))continue;
    let id=String(m.id),name=String(m.name||'Personaje');
    const ex=await DB.get('meta',id);
    if(ex){if(ex.updated===m.updated){skipped++;continue}id=uid();name+=' (respaldo)'}
    const layers=[];for(const l of p.layers){const q={...l};delete q.px;q.blob=await get(l.px);layers.push(q)}
    await DB.put('data',{id,layers});
    for(const j of p.journal||[])await DB.put('journal',{...j,k:jkey(id,j.seq),doc:id,px:await get(j.px)});
    if(p.vars&&Array.isArray(p.vars.list)){const v={cur:p.vars.cur|0,list:[]};for(const it of p.vars.list){const o={name:String(it.name||'Variante'),layers:null};if(it.layers){o.layers={};for(const lid in it.layers){const e=it.layers[lid];o.layers[lid]={box:e.box,px:await get(e.px)}}}v.list.push(o)}await DB.kset('var:'+id,v)}
    await DB.put('meta',{...m,id,name,thumb:await get(p.thumb)});
    added++;
  }
  return{added,skipped};
}

/* ===== Instantáneas: cómo estaba el personaje al abrirlo (hasta 5 por personaje) ===== */
const Snaps={
  MAX:5,
  async list(id){try{return(await DB.range('snaps',id+'|',id+'|￿')).sort((a,b)=>b.t-a.t)}catch(e){return[]}},
  async take(id,why){
    const m=await DB.get('meta',id),d=await DB.get('data',id);if(!m||!d)return null;
    const t=Date.now();await DB.put('snaps',{k:id+'|'+String(t).padStart(15,'0'),doc:id,t,why:why||'manual',meta:m,layers:d.layers});
    const all=await this.list(id);for(const s of all.slice(this.MAX))await DB.del('snaps',s.k);
    return t;
  },
  /* Automática: al abrir, si la última instantánea tiene más de 12 horas y el personaje cambió desde entonces */
  async auto(id){
    try{
      const l=await this.list(id),m=await DB.get('meta',id);if(!m)return false;
      if(l.length&&(Date.now()-l[0].t<12*3600e3||l[0].meta.updated===m.updated))return false;
      await this.take(id,'auto');return true;
    }catch(e){console.warn(e);return false}
  },
  async restore(k){
    const s=await DB.get('snaps',k);if(!s)return null;const nid=uid(),f=new Date(s.t).toLocaleDateString('es-MX',{day:'numeric',month:'short'});
    await DB.put('data',{id:nid,layers:s.layers});
    await DB.put('meta',{...s.meta,id:nid,name:s.meta.name+' (versión del '+f+')',created:Date.now(),updated:Date.now()});
    return nid;
  }
};
async function snapsDialog(id){
  const m=await DB.get('meta',id);if(!m)return;
  const draw=async()=>{
    const l=await Snaps.list(id);
    const rows=l.length?l.map(s=>`<div class="srow"><span><b>${esc(new Date(s.t).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))}</b><small>${s.why==='auto'?'Automática al abrir':'Creada a mano'} · ${fmtBytes(s.layers.reduce((a,x)=>a+packSize(x.blob),0))}</small></span><button class="btn ghost sm" type="button" data-rs="${esc(s.k)}">Restaurar como copia</button><button class="ib sm" type="button" data-ds="${esc(s.k)}" aria-label="Eliminar versión">${ic('trash')}</button></div>`).join(''):'<p class="hint">Todavía no hay versiones guardadas de este personaje.</p>';
    return`<p>Cada vez que abres el personaje (como máximo cada 12 horas) se guarda una versión de cómo estaba. Se conservan las ${Snaps.MAX} más recientes.</p>${rows}<button class="btn ghost" type="button" id="sn-now" style="margin-top:10px">${ic('plus')}Guardar una versión ahora</button>`;
  };
  const sh=sheet('Versiones de «'+m.name+'»',await draw());
  sh.el.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.rs){await Snaps.restore(b.dataset.rs);sh.close();toast('Versión restaurada como un personaje nuevo');renderGallery()}
    else if(b.dataset.ds){await DB.del('snaps',b.dataset.ds);$('.dbody',sh.el).innerHTML=await draw()}
    else if(b.id==='sn-now'){if(doc&&doc.id===id&&!$('#studio').hidden)await Store.saveNow();await Snaps.take(id,'manual');$('.dbody',sh.el).innerHTML=await draw()}
  });
}

/* ===== Espacio ocupado ===== */
async function spaceReport(){
  const metas=await DB.all('meta'),rows=[];let total=0;
  for(const m of metas){
    let b=packSize(m.thumb),sb=0;
    const d=await DB.get('data',m.id);if(d)for(const l of d.layers)b+=packSize(l.blob);
    for(const j of await DB.range('journal',jkey(m.id,0),jkey(m.id,999999999999)))b+=packSize(j.px);
    for(const s of await Snaps.list(m.id))for(const l of s.layers)sb+=packSize(l.blob);
    rows.push({id:m.id,name:m.name,bytes:b,snaps:sb});total+=b+sb;
  }
  rows.sort((a,b)=>(b.bytes+b.snaps)-(a.bytes+a.snaps));
  let usage=null,quota=null;try{const e=await navigator.storage.estimate();usage=e.usage;quota=e.quota}catch(e){}
  return{rows,total,usage,quota};
}
const daysSince=t=>t?Math.floor((Date.now()-t)/864e5):null;
async function openSafe(){
  const body=async()=>{
    await Safe.persist();const sp=await spaceReport(),lb=lsGet('lastBackup',0),dd=daysSince(lb);
    const pst=Safe.persisted===true?['Sí','El sistema no borrará tus dibujos para liberar espacio.']:Safe.persisted===false?['No','El sistema todavía no lo concede. Suele concederlo cuando la app está en la pantalla de inicio y se usa seguido. Mientras tanto, haz un respaldo cada cierto tiempo.']:['No disponible','Este navegador no ofrece esta protección. Haz un respaldo cada cierto tiempo.'];
    const free=sp.quota?`<div class="kv"><span>Espacio libre para Criatura</span><b>${fmtBytes(Math.max(0,sp.quota-(sp.usage||0)))}</b></div>`:'';
    return`<div class="lab">Almacenamiento protegido</div><div class="kv"><span>${pst[1]}</span><b id="sf-per">${pst[0]}</b></div>
    <div class="lab">Respaldo de toda la galería</div><div class="kv"><span>Último respaldo</span><b id="sf-last">${lb?(dd===0?'Hoy':dd===1?'Ayer':'Hace '+dd+' días'):'Nunca'}</b></div>
    <div class="btnrow"><button class="btn acc" type="button" id="sf-bk">${ic('save')}Respaldar todo</button><button class="btn ghost" type="button" id="sf-rs">${ic('upload')}Restaurar un respaldo</button></div>
    <p class="hint" style="margin-top:8px">El respaldo es un solo archivo con todos tus personajes. Guárdalo en Archivos o en iCloud. Al restaurar no se reemplaza nada: lo que ya tienes se queda.</p>
    <div class="lab">Espacio ocupado</div><div class="kv"><span>Todos los personajes y sus versiones</span><b id="sf-total">${fmtBytes(sp.total)}</b></div>${free}
    <div id="sf-rows">${sp.rows.map(r=>`<div class="kv sm"><span>${esc(r.name)}</span><b>${fmtBytes(r.bytes)}${r.snaps?' + '+fmtBytes(r.snaps)+' en versiones':''}</b></div>`).join('')}</div>`;
  };
  const sh=sheet('Respaldo y espacio',await body());
  sh.el.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='sf-bk'){
      toast('Preparando respaldo…',1500);
      try{const r=await galleryBackup();if(!r.n){toast('Todavía no hay personajes que respaldar');return}
        const ok=await saveFile(r.blob,'Criatura respaldo '+new Date().toISOString().slice(0,10)+'.criatura-respaldo');
        if(ok){lsSet('lastBackup',Date.now());toast('Respaldo listo: '+r.n+(r.n===1?' personaje':' personajes'));$('.dbody',sh.el).innerHTML=await body();renderGalleryNote()}
      }catch(err){console.warn(err);toast('No se pudo crear el respaldo')}
    }else if(b.id==='sf-rs'){sh.close();$('#f-resp').click()}
  });
}
async function restoreFromFile(file){
  try{const r=await galleryRestore(file);toast(r.added?('Se restauraron '+r.added+(r.added===1?' personaje':' personajes')+(r.skipped?' ('+r.skipped+' ya estaban)':'')):(r.skipped?'Todos los personajes del respaldo ya estaban aquí':'El respaldo no contiene personajes'),3600);if(!$('#gallery').hidden)renderGallery()}
  catch(e){console.warn(e);toast('No se pudo restaurar: el archivo no es un respaldo de Criatura válido',3600)}
}
/* Recordatorio en la galería cuando llevas tiempo sin respaldo */
async function renderGalleryNote(){
  const el=$('#g-note');if(!el)return;
  let n=0;try{n=(await DB.all('meta')).length}catch(e){}
  const lb=lsGet('lastBackup',0),dd=daysSince(lb);
  if(!n||(lb&&dd<14)){el.hidden=true;return}
  el.hidden=false;el.innerHTML=`<span>${lb?'Hace '+dd+' días que no haces un respaldo de tus personajes.':'Todavía no has hecho un respaldo de tus personajes.'}</span><button class="btn ghost sm" type="button" id="g-note-go">Respaldar ahora</button>`;
  $('#g-note-go').onclick=openSafe;
}
