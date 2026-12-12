/* ===== Mantenimiento: grabación del lápiz, autoprueba en el equipo, registro de errores y avisos de versión ===== */

/* Grabación de 10 segundos de lo que la app recibe del lápiz y de cada cuadro dibujado */
const Rec={
  on:false,ev:[],fr:[],t0:0,timer:0,last:null,
  start(sec=10){
    if(this.on)return;this.on=true;this.ev=[];this.fr=[];this.t0=performance.now();
    toast('Grabando '+sec+' segundos: dibuja como siempre',2200);
    this.timer=setTimeout(()=>this.stop(),sec*1000);
  },
  event(e,kind){
    if(this.ev.length>40000)return;
    let co=0,pr=0;try{if(kind==='m'){co=e.getCoalescedEvents?e.getCoalescedEvents().length:0;pr=e.getPredictedEvents?e.getPredictedEvents().length:0}}catch(_){}
    this.ev.push([+(performance.now()-this.t0).toFixed(1),kind,(e.pointerType||'?')[0],Math.round(e.clientX),Math.round(e.clientY),+(+e.pressure||0).toFixed(3),e.tiltX||0,e.tiltY||0,e.altitudeAngle==null?null:+e.altitudeAngle.toFixed(2),Math.round(Math.max(e.width||0,e.height||0)),co,pr,e.buttons||0]);
  },
  frame(t){if(this.fr.length<4000)this.fr.push([+(performance.now()-this.t0).toFixed(1),+V.composeMs.toFixed(1)])},
  summary(){
    const pen=this.ev.filter(x=>x[2]==='p'),mv=pen.filter(x=>x[1]==='m'&&x[12]),dur=(performance.now()-this.t0)/1000;
    let samples=0,maxGap=0,prev=null,active=0;
    for(const x of mv){samples+=Math.max(1,x[10]);if(prev!=null){const g=x[0]-prev;if(g<200){active+=g;if(g>maxGap)maxGap=g}}prev=x[0]}
    const ps=mv.map(x=>x[5]),gaps=[];for(let i=1;i<this.fr.length;i++)gaps.push(this.fr[i][0]-this.fr[i-1][0]);
    const comp=this.fr.map(f=>f[1]);
    return{
      version:APP_VER,segundos:+dur.toFixed(1),eventos:this.ev.length,
      lapiz_eventos:pen.length,lapiz_muestras_por_segundo:active?Math.round(samples/(active/1000)):0,lapiz_mayor_pausa_ms:+maxGap.toFixed(1),
      presion_min:ps.length?Math.min(...ps):0,presion_max:ps.length?Math.max(...ps):0,
      inclinacion_max:mv.reduce((m,x)=>Math.max(m,Math.abs(x[6]),Math.abs(x[7])),0),
      muestras_agrupadas:mv.some(x=>x[10]>1),prediccion:mv.some(x=>x[11]>0),
      toques_de_dedo:this.ev.filter(x=>x[2]==='t'&&x[1]==='d').length,toque_mas_ancho_px:this.ev.filter(x=>x[2]==='t').reduce((m,x)=>Math.max(m,x[9]),0),
      cuadros:this.fr.length,cuadros_por_segundo:dur?Math.round(this.fr.length/dur):0,
      cuadro_mas_lento_ms:gaps.length?+Math.max(...gaps).toFixed(1):0,cuadros_de_mas_de_25ms:gaps.filter(g=>g>25).length,
      composicion_max_ms:comp.length?Math.max(...comp):0,
      lienzo:doc?doc.w+'×'+doc.h:'',capas:doc?doc.layers.length:0,pantalla:innerWidth+'×'+innerHeight+' @'+devicePixelRatio,navegador:navigator.userAgent
    };
  },
  stop(){
    if(!this.on)return;clearTimeout(this.timer);this.on=false;
    const sm=this.summary();this.last={resumen:sm,eventos_columnas:['ms','tipo(d/m/u)','entrada','x','y','presion','tiltX','tiltY','altitud','ancho','agrupadas','predichas','botones'],eventos:this.ev,cuadros_columnas:['ms','composicion_ms'],cuadros:this.fr};
    const L=[['Muestras del lápiz',sm.lapiz_muestras_por_segundo+' por segundo'],['Mayor pausa entre muestras',sm.lapiz_mayor_pausa_ms+' ms'],['Presión',sm.presion_min.toFixed(2)+' a '+sm.presion_max.toFixed(2)],['Inclinación máxima',sm.inclinacion_max+'°'],['Cuadros',sm.cuadros_por_segundo+' por segundo'],['Cuadro más lento',sm.cuadro_mas_lento_ms+' ms'],['Cuadros de más de 25 ms',sm.cuadros_de_mas_de_25ms],['Toques de dedo o mano',sm.toques_de_dedo+(sm.toque_mas_ancho_px?' (el más ancho, '+sm.toque_mas_ancho_px+' px)':'')]];
    const sh=sheet('Grabación del lápiz',`<p>Estos son los datos de los últimos ${sm.segundos} segundos. Guarda el archivo y compártelo para revisar a fondo cualquier problema.</p>${L.map(([a,b])=>`<div class="kv"><span>${a}</span><b>${esc(String(b))}</b></div>`).join('')}`,{foot:`<button class="btn ghost" type="button" id="rc-copy">Copiar resumen</button><button class="btn acc" type="button" id="rc-save">Guardar archivo</button>`});
    $('#rc-copy',sh.el).onclick=async()=>{toast(await copyText(JSON.stringify(sm,null,1))?'Resumen copiado':'No se pudo copiar')};
    $('#rc-save',sh.el).onclick=async()=>{if(await saveFile(new Blob([JSON.stringify(this.last)],{type:'application/json'}),'Criatura grabacion del lapiz.json'))toast('Archivo listo')};
  }
};

/* ===== Registro de errores ===== */
const ErrLog={
  list:lsGet('errlog',[]),lastToast:0,
  add(msg,stack){
    msg=String(msg||'').slice(0,300);if(!msg||/ResizeObserver|^Script error/.test(msg))return;
    this.list.push({t:Date.now(),msg,stack:String(stack||'').slice(0,700),ver:APP_VER});
    while(this.list.length>30)this.list.shift();lsSet('errlog',this.list);
    const n=Date.now();if(n-this.lastToast>60000){this.lastToast=n;try{toast('Ocurrió un error y quedó anotado en Proyecto → Autoprueba y mantenimiento',3600)}catch(e){}}
  },
  text(){return'Criatura Studio '+APP_VER+'\n'+navigator.userAgent+'\nPantalla '+innerWidth+'×'+innerHeight+' @'+devicePixelRatio+(doc?'\nLienzo '+doc.w+'×'+doc.h+', '+doc.layers.length+' capas':'')+'\n\n'+(this.list.length?this.list.map(e=>new Date(e.t).toISOString()+' ['+e.ver+'] '+e.msg+(e.stack?'\n  '+e.stack.replace(/\n/g,'\n  '):'')).join('\n'):'Sin errores registrados.')}
};
addEventListener('error',e=>ErrLog.add(e.message,(e.error&&e.error.stack)||((e.filename||'')+':'+(e.lineno||''))));
addEventListener('unhandledrejection',e=>{const r=e.reason;ErrLog.add('Promesa sin atender: '+(r&&r.message||r),r&&r.stack)});

/* ===== Aviso de actualización y novedades ===== */
const NOVEDADES=[
  'Tu trabajo está más protegido: diario de recuperación, respaldo de toda la galería y versiones anteriores.',
  'Lápiz: calibración de presión con tu mano, estabilizador según la velocidad y mano apoyada que aprende.',
  'Pinceles propios, grosor uniforme, pintar detrás y suavizar el último trazo.',
  'Formas rápidas nuevas (rectángulo, triángulo, curva) y asas para ajustarlas.',
  'Relleno arrastrando, base automática y aviso de dónde está abierta la línea.',
  'Lazo por puntos, distorsionar, copiar y pegar, candado de capa y capas que se reordenan arrastrando.',
  'Paletas propias, armonías, vista en grises, variantes de color y reemplazo de un solo color.',
  'Piezas propias, guías ajustables, simetría horizontal y radial, referencia flotante y exportación con capas.'
];
const cmpVer=(a,b)=>{const A=String(a).split('.').map(Number),B=String(b).split('.').map(Number);for(let i=0;i<Math.max(A.length,B.length);i++){const d=(A[i]||0)-(B[i]||0);if(d)return d>0?1:-1}return 0};
const Upd={
  latest:null,lastCheck:0,
  installed(){return!!document.querySelector('link[rel=manifest]')},
  async check(manual){
    if(!this.installed()){if(manual)toast('Esta copia se actualiza desde Claude, no desde internet');return false}
    this.lastCheck=Date.now();
    try{
      const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('http');
      const j=await r.json();
      if(j&&j.v&&cmpVer(j.v,APP_VER)>0){this.latest=j;this.show();return true}
      if(manual)toast('Ya tienes la versión más reciente ('+APP_VER+')');
    }catch(e){if(manual)toast('No se pudo comprobar: revisa la conexión a internet')}
    return false;
  },
  show(){
    const el=$('#upd');if(!el||!this.latest)return;
    el.innerHTML=`<span>Hay una versión nueva de Criatura (${esc(this.latest.v)}).</span><button class="btn acc sm" type="button" id="upd-go">Actualizar</button><button class="ib sm" type="button" id="upd-x" aria-label="Cerrar aviso">${ic('x')}</button>`;
    el.hidden=false;$('#upd-go').onclick=()=>this.apply();$('#upd-x').onclick=()=>{el.hidden=true};
  },
  async apply(){
    try{if(doc&&!$('#studio').hidden)await Store.saveNow()}catch(e){}
    try{const reg=await navigator.serviceWorker.getRegistration();if(reg)await reg.update()}catch(e){}
    location.reload();
  },
  news(force){
    const seen=lsGet('seenVer',null);lsSet('seenVer',APP_VER);
    if(!force&&(seen===APP_VER))return false;
    sheet('Novedades de la versión '+APP_VER,'<ul class="news">'+NOVEDADES.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>');return true;
  }
};

/* ===== Autoprueba: comprobaciones que se ejecutan en este equipo, sin tocar tus dibujos ===== */
const SelfTest={
  running:false,results:[],
  async run(onStep){
    if(this.running)return this.results;this.running=true;const R=this.results=[];
    const add=async(name,fn)=>{let r;const t=performance.now();try{r=await fn()}catch(e){r={ok:false,d:'Error: '+(e&&e.message||e)}}if(typeof r==='boolean')r={ok:r};r.name=name;r.ms=performance.now()-t;R.push(r);if(onStep)onStep(r,R.length)};
    const cv=(w,h)=>{const c=mkCanvas(w,h);return{c,x:c.getContext('2d',{willReadFrequently:false})}};
    const PE=typeof PointerEvent!=='undefined'?PointerEvent.prototype:null;
    await add('Eventos de puntero (lápiz y dedos)',()=>({ok:!!PE,d:PE?'':'Este navegador no los ofrece'}));
    await add('Muestras agrupadas del lápiz',()=>({ok:PE&&'getCoalescedEvents'in PE?true:null,d:PE&&'getCoalescedEvents'in PE?'':'No disponible: el trazo usa una muestra por evento'}));
    await add('Predicción del trazo',()=>({ok:PE&&'getPredictedEvents'in PE?true:null,d:PE&&'getPredictedEvents'in PE?'':'No disponible: la punta predicha usa la última posición'}));
    await add('Apple Pencil detectado',()=>({ok:P.penSeen?true:null,d:P.penSeen?'':'Aún no has dibujado con el lápiz en esta app'}));
    await add('Varios dedos a la vez',()=>({ok:navigator.maxTouchPoints>1?true:null,d:navigator.maxTouchPoints+' puntos de contacto'}));
    await add('Trabajo en segundo plano (worker)',()=>({ok:!!window.Worker&&typeof OffscreenCanvas!=='undefined',d:Enc.ok===false?'El codificador en segundo plano falló antes':''}));
    await add('Compresión sin pérdida (deflate)',async()=>{if(typeof CompressionStream==='undefined')return{ok:null,d:'No disponible: se usa PNG'};const src=new Uint8Array(4096);for(let i=0;i<src.length;i++)src[i]=(i*31)&255;const z=await new Response(new Blob([src]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();const back=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());return{ok:back.length===src.length&&back.every((v,i)=>v===src[i])}});
    await add('Copia exacta de píxeles en segundo plano',async()=>{const a=cv(64,64);a.x.fillStyle='rgba(200,40,90,.6)';a.x.fillRect(5,5,40,30);a.x.fillStyle='#3a86ff';a.x.fillRect(20,20,30,30);const v=await Enc.raw(a.c,{x:0,y:0,w:64,h:64});const b=cv(64,64);await drawStored(v,b.x,0,0);const d1=a.x.getImageData(0,0,64,64).data,d2=b.x.getImageData(0,0,64,64).data;let m=0;for(let i=0;i<d1.length;i++)m=Math.max(m,Math.abs(d1[i]-d2[i]));return{ok:m===0,d:m?'Diferencia máxima '+m:''}});
    await add('Base de datos del navegador',async()=>{const k='selftest',buf=new Uint8Array([1,2,3,250]).buffer;await DB.kset(k,{buf});const v=await DB.kget(k,null);await DB.del('kv',k);return{ok:!!(v&&v.buf&&new Uint8Array(v.buf)[3]===250)}});
    await add('Ajustes recordados (almacenamiento local)',()=>{lsSet('selftest',7);const ok=lsGet('selftest',0)===7;try{localStorage.removeItem('criatura.selftest')}catch(e){}return{ok}});
    await add('Almacenamiento protegido',async()=>{const p=await Safe.persist();return{ok:p===true?true:null,d:p===true?'':p===false?'Aún no concedido: haz respaldos':'No disponible en este navegador'}});
    await add('Espacio libre',async()=>{const e=await navigator.storage.estimate();const free=(e.quota||0)-(e.usage||0);return{ok:free>3e8?true:free>5e7?null:false,d:fmtBytes(free)+' libres'}});
    await add('Lienzo de 2048 × 2048',()=>{const a=cv(2048,2048);a.x.fillStyle='#123456';a.x.fillRect(2040,2040,4,4);const d=a.x.getImageData(2042,2042,1,1).data;freeCanvas(a.c);return{ok:d[0]===0x12&&d[3]===255}});
    await add('Lienzo de 4096 × 4096',()=>{const a=cv(4096,4096);a.x.fillStyle='#123456';a.x.fillRect(4090,4090,4,4);const d=a.x.getImageData(4092,4092,1,1).data;freeCanvas(a.c);const ok=d[0]===0x12&&d[3]===255;return{ok:ok?true:null,d:ok?'':'No disponible: usa lienzos de hasta 2048'}});
    await add('Memoria para capas grandes',()=>{const list=[];let n=0;try{for(;n<8;n++){const a=cv(2048,2048);a.x.fillStyle='#fff';a.x.fillRect(n,n,2,2);if(a.x.getImageData(n,n,1,1).data[3]!==255)break;list.push(a.c)}}catch(e){}list.forEach(freeCanvas);return{ok:n>=8?true:n>=5?null:false,d:n+' de 8 lienzos de prueba'}});
    await add('Píxeles exactos al leer y escribir',()=>{const a=cv(16,16),im=a.x.createImageData(16,16);for(let i=0;i<im.data.length;i+=4){im.data[i]=i&255;im.data[i+1]=(i*3)&255;im.data[i+2]=(i*7)&255;im.data[i+3]=255}a.x.putImageData(im,0,0);const d=a.x.getImageData(0,0,16,16).data;return{ok:d.every((v,i)=>v===im.data[i])}});
    await add('Modos de fusión de capas',()=>{const a=cv(4,4),bad=BLENDS.filter(([k])=>{a.x.globalCompositeOperation=k;return a.x.globalCompositeOperation!==k}).map(b=>b[1]);return{ok:!bad.length,d:bad.length?'Faltan: '+bad.join(', '):''}});
    await add('Velocidad al pintar (2000 toques de pincel)',()=>{const a=cv(1024,1024);a.x.fillStyle='#000';const t=performance.now();for(let i=0;i<2000;i++){a.x.beginPath();a.x.arc(100+(i%800),100+((i*7)%800),12,0,6.283);a.x.fill()}a.x.getImageData(0,0,1,1);const ms=performance.now()-t;freeCanvas(a.c);return{ok:ms<60?true:ms<200?null:false,d:ms.toFixed(1)+' ms'}});
    await add('Velocidad al componer capas',()=>{const a=cv(512,512),b=cv(512,512);b.x.fillStyle='#39f';b.x.fillRect(0,0,512,512);const t=performance.now();for(let i=0;i<200;i++){a.x.globalCompositeOperation=i%2?'multiply':'source-over';a.x.drawImage(b.c,0,0)}a.x.getImageData(0,0,1,1);const ms=(performance.now()-t)/200;return{ok:ms<1?true:ms<4?null:false,d:ms.toFixed(2)+' ms por zona de 512 px'}});
    await add('Velocidad de la copia para deshacer',()=>{const a=cv(2048,2048);a.x.fillRect(0,0,10,10);const t=performance.now();for(let i=0;i<10;i++){const s=snapRegion(a.c,{x:0,y:0,w:1024,h:1024});freeCanvas(s)}a.x.getImageData(0,0,1,1);const ms=(performance.now()-t)/10;freeCanvas(a.c);return{ok:ms<8?true:ms<30?null:false,d:ms.toFixed(1)+' ms por copia de 1024 px'}});
    await add('Velocidad del relleno (1024 × 1024)',()=>{const n=1024,bar=new Uint8Array(n*n);for(let i=0;i<n;i++){bar[100*n+i]=bar[900*n+i]=bar[i*n+100]=bar[i*n+900]=1}const t=performance.now();const f=flood(dilate(bar,n,n,3),n,n,500,500);const ms=performance.now()-t;return{ok:f.count>5e5&&ms<400?true:ms<1500?null:false,d:ms.toFixed(0)+' ms'}});
    await add('Imagen PNG en segundo plano',async()=>{const a=cv(512,512);a.x.fillStyle='#7ad9c4';a.x.fillRect(0,0,512,512);const t=performance.now();const b=await Enc.encode(a.c);return{ok:b&&b.size>50,d:(performance.now()-t).toFixed(0)+' ms'}});
    await add('Cuadros por segundo de la pantalla',()=>new Promise(res=>{let n=0,t0=0,worst=0,last=0;const f=t=>{if(!t0){t0=last=t}else{worst=Math.max(worst,t-last);last=t}n++;if(t-t0<1000)requestAnimationFrame(f);else{const fps=Math.round((n-1)*1000/(t-t0));res({ok:fps>=50?true:fps>=30?null:false,d:fps+' por segundo; el cuadro más lento tardó '+worst.toFixed(0)+' ms',fps})}};requestAnimationFrame(f)}));
    await add('Precisión del reloj',()=>{let d=1e9,a=performance.now();for(let i=0;i<20000;i++){const b=performance.now();if(b>a){d=Math.min(d,b-a);a=b}}return{ok:d<=2?true:null,d:d===1e9?'sin cambios':d.toFixed(2)+' ms'}});
    await add('Funciona sin conexión',async()=>{if(!Upd.installed())return{ok:null,d:'Esta copia se abre desde Claude'};const reg=await navigator.serviceWorker.getRegistration();return{ok:reg&&navigator.serviceWorker.controller?true:null,d:reg?'':'Aún no se registra: abre la app una vez con internet'}});
    await add('Instalada en la pantalla de inicio',()=>{const st=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;return{ok:st?true:null,d:st?'':'Se está usando desde el navegador'}});
    await add('Compartir archivos',()=>{let ok=false;try{ok=!!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'x.png',{type:'image/png'})]}))}catch(e){}return{ok:ok?true:null,d:ok?'':'Se usará la descarga normal'}});
    await add('Portapapeles',()=>({ok:navigator.clipboard&&navigator.clipboard.writeText?true:null}));
    await add('Paneles con efecto de cristal',()=>({ok:CSS.supports('backdrop-filter','blur(2px)')||CSS.supports('-webkit-backdrop-filter','blur(2px)')?true:null,d:''}));
    await add('Pantalla',()=>({ok:true,d:innerWidth+' × '+innerHeight+' puntos, densidad '+devicePixelRatio}));
    await add('Registro de errores',()=>({ok:ErrLog.list.length?null:true,d:ErrLog.list.length?ErrLog.list.length+' errores anotados':'Sin errores'}));
    await add('Versión de Criatura',()=>({ok:true,d:APP_VER}));
    this.running=false;return R;
  },
  text(){const R=this.results;return'Autoprueba de Criatura Studio '+APP_VER+' · '+new Date().toLocaleString('es-MX')+'\n'+navigator.userAgent+'\n'+R.filter(r=>r.ok===true).length+' correctas, '+R.filter(r=>r.ok===null).length+' avisos, '+R.filter(r=>r.ok===false).length+' fallas\n\n'+R.map(r=>(r.ok===true?'[bien]  ':r.ok===false?'[FALLA] ':'[aviso] ')+r.name+(r.d?': '+r.d:'')).join('\n')}
};
function openSelfTest(){
  const sh=sheet('Autoprueba en este equipo','<p id="st-sum">Ejecutando comprobaciones… no cierres esta ventana.</p><div id="st-list"></div>',{foot:'<button class="btn ghost" type="button" id="st-copy" disabled>Copiar informe</button>'});
  const list=$('#st-list',sh.el);
  SelfTest.run((r,n)=>{if(!list.isConnected)return;list.insertAdjacentHTML('beforeend',`<div class="kv sm st-${r.ok===true?'ok':r.ok===false?'bad':'warn'}"><span>${esc(r.name)}${r.d?'<small>'+esc(r.d)+'</small>':''}</span><b>${r.ok===true?'Bien':r.ok===false?'Falla':'Aviso'}</b></div>`);$('#st-sum',sh.el).textContent='Ejecutando comprobaciones… '+n}).then(R=>{
    if(!list.isConnected)return;const ok=R.filter(r=>r.ok===true).length,bad=R.filter(r=>r.ok===false).length,w=R.length-ok-bad;
    $('#st-sum',sh.el).textContent=ok+' de '+R.length+' comprobaciones correctas'+(w?', '+w+(w===1?' aviso':' avisos'):'')+(bad?', '+bad+(bad===1?' falla':' fallas'):'')+'. Los avisos no impiden dibujar.';
    const b=$('#st-copy',sh.el);b.disabled=false;b.onclick=async()=>{toast(await copyText(SelfTest.text())?'Informe copiado':'No se pudo copiar')};
  });
}
function openMaint(){
  const sh=sheet('Autoprueba y mantenimiento',`<div class="kv"><span>Versión instalada</span><b>${APP_VER}</b></div>
  <div class="menu" style="margin-top:10px">
    <button type="button" id="mt-test">${ic('check')}Ejecutar la autoprueba en este equipo</button>
    <button type="button" id="mt-upd">${ic('reset')}Buscar una versión nueva</button>
    <button type="button" id="mt-news">${ic('wand')}Ver las novedades de esta versión</button>
    <button type="button" id="mt-err">${ic('copy')}Copiar el registro de errores (${ErrLog.list.length})</button>
    <button type="button" id="mt-clr">${ic('trash')}Vaciar el registro de errores</button>
  </div>`);
  $('#mt-test',sh.el).onclick=()=>openSelfTest();
  $('#mt-upd',sh.el).onclick=()=>Upd.check(true);
  $('#mt-news',sh.el).onclick=()=>Upd.news(true);
  $('#mt-err',sh.el).onclick=async()=>{toast(await copyText(ErrLog.text())?'Registro copiado':'No se pudo copiar')};
  $('#mt-clr',sh.el).onclick=()=>{ErrLog.list=[];lsSet('errlog',[]);toast('Registro vacío');sh.close()};
}
MENU_ACT.safe=openSafe;MENU_ACT.maint=openMaint;MENU_ACT.rec=()=>Rec.start(10);
