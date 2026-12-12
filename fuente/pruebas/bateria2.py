#!/usr/bin/env python3
"""Segunda batería: las 50 mejoras de la versión 3.0 (Chrome sin pantalla y WebKit)."""
import json, math, os, sys, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bateria as B
from bateria import App, rec, R
from playwright.sync_api import sync_playwright
MEDIDAS = {}

# ---------------------------------------------------------------- Tanda 1
def g_seguridad(a, tag=''):
    G = 'Seguridad del trabajo' + tag
    print('\n' + G)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,id=c.doc.id;await c.Store.saveNow();
      T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});await T.sleep(1100);
      const js=await c.DB.range('journal',id+'|',id+'|\\uffff');const d=await c.DB.get('data',id);
      return{n:js.length,bytes:js.reduce((s,j)=>s+j.px.buf.byteLength,0),vacia:!d.layers[4].blob,save:document.querySelector('#t-save').textContent,base:c.doc.base}}""")
    rec(G, '8. Después de un trazo se guarda solo la zona que cambió (diario)', r['n'] == 1 and r['vacia'] and r['save'] == 'Guardado', r)
    rec(G, '15. Guardar la zona de un trazo ocupa mucho menos que la capa entera', 0 < r['bytes'] < 1024 * 1024 * 4 * .05, f"{r['bytes']} bytes")
    r = a.E("""async()=>{const c=T.c,id=c.doc.id,h=T.hashLayer(T.L(4));await c.openProject(id);await T.settle(1);return{igual:T.hashLayer(T.L(4))===h}}""")
    rec(G, '8. Si la app se cierra antes del guardado completo, el trazo se recupera al abrir', r['igual'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,id=c.doc.id;await c.Store.saveNow();
      T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});T.outline(4,300,500,300,300,8);c.doc.active=0;c.doFill(450,650);
      c.S.lasso='erase';c.Lasso.pts=[{x:320,y:520},{x:420,y:520},{x:420,y:600},{x:320,y:600}];c.lassoEnd();
      T.stroke(T.line(100,800,900,800),{brush:'pincel',layer:0});c.Hist.undo();
      await T.sleep(1100);const hs=c.doc.layers.map(T.hashLayer);await c.openProject(id);await T.settle(1);
      return{igual:c.doc.layers.map(T.hashLayer).every((h,i)=>h===hs[i]||i===4)}}""")
    rec(G, '8. Se recuperan relleno, lazo y deshacer hechos después del último guardado', r['igual'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,id=c.doc.id;await c.Store.saveNow();
      c.doc.active=4;c.Layers.add();T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:5});const h=T.hashLayer(T.L(5));
      await T.sleep(2600);const d=await c.DB.get('data',id);await c.openProject(id);await T.settle(1);
      return{capas:d.layers.length,igual:c.doc.layers.length===6&&T.hashLayer(T.L(5))===h}}""")
    rec(G, '8. Un cambio de capas provoca un guardado completo y la capa nueva se conserva', r['capas'] == 6 and r['igual'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,id=c.doc.id;await c.Store.saveNow();
      for(let i=0;i<3;i++){T.stroke(T.line(100,200+i*100,900,200+i*100),{brush:'tinta',layer:4});await T.sleep(700)}
      const antes=(await c.DB.range('journal',id+'|',id+'|\\uffff')).length;await c.Store.saveNow();
      const despues=(await c.DB.range('journal',id+'|',id+'|\\uffff')).length;const d=await c.DB.get('data',id);
      return{antes,despues,capa:!!d.layers[4].blob}}""")
    rec(G, '15. El guardado completo reúne las zonas y vacía el diario', r['antes'] >= 2 and r['despues'] == 0 and r['capa'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,id=c.doc.id;await c.Store.saveNow();
      T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});const h=T.hashLayer(T.L(4));
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));delete document.hidden;
      await T.sleep(900);await c.openProject(id);await T.settle(1);return T.hashLayer(T.L(4))===h}""")
    rec(G, '11. Al pasar a segundo plano se guarda de inmediato', r, r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,id=c.doc.id;T.fillRect(0,400,400,100,100,'#3366ff');await c.Store.saveNow();
      c.doc.active=0;c.Float.begin(T.L(0));c.Float.cur.cx+=200;c.Float.changed();
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));delete document.hidden;
      await T.sleep(900);await c.openProject(id);await T.settle(1);return{b:T.box(0),a:T.alpha(0,650,450)}}""")
    rec(G, '11. Una transformación a medias se aplica antes de guardar al salir (no se pierde el contenido)', r['a'] == 255 and r['b'] and r['b']['x'] == 600, r)
    # respaldo de toda la galería
    r = a.E("""async()=>{const c=T.c;for(const m of await c.DB.all('meta')){await c.DB.del('meta',m.id);await c.DB.del('data',m.id)}
      const H={};for(let k=0;k<2;k++){await T.reset(1024,1024);c.doc.name='Resp '+k;T.stroke(T.zig(100,300+k*200,900,80),{brush:k?'pincel':'tinta',layer:4,color:k?'#e0527a':'#2a2230'});T.fillRect(0,200,200,300+k*50,300,'#7ad9c4');await c.Store.saveNow();
        if(k){T.stroke(T.line(100,900,900,900),{brush:'tinta',layer:4});await T.sleep(1000)}H[c.doc.id]=c.doc.layers.map(T.hashLayer)}
      await c.showGallery();const bk=await c.galleryBackup();window.__bk=new File([bk.blob],'r.criatura-respaldo');
      for(const m of await c.DB.all('meta')){await c.DB.del('meta',m.id);await c.DB.del('data',m.id);await c.DB.delRange('journal',m.id+'|',m.id+'|\\uffff')}
      const res=await c.galleryRestore(window.__bk);let ok=true;
      for(const id in H){await c.openProject(id);await T.settle(1);const hs=c.doc.layers.map(T.hashLayer);if(!hs.every((h,i)=>h===H[id][i]))ok=false}
      await c.showGallery();const again=await c.galleryRestore(window.__bk);
      return{n:bk.n,size:bk.blob.size,res,ok,again,metas:(await c.DB.all('meta')).length}}""")
    rec(G, '9. El respaldo reúne todos los personajes en un solo archivo', r['n'] == 2 and r['size'] > 1000, r)
    rec(G, '9. Restaurar el respaldo devuelve cada personaje idéntico (incluido el diario pendiente)', r['res'] == {'added': 2, 'skipped': 0} and r['ok'], r)
    rec(G, '9. Restaurar dos veces no duplica personajes', r['again'] == {'added': 0, 'skipped': 2} and r['metas'] == 2, r)
    r = a.E("""async()=>{const c=T.c;const m=(await c.DB.all('meta'))[0];await c.openProject(m.id);await T.settle(1);T.stroke(T.line(50,50,500,50),{brush:'tinta',layer:4});await c.showGallery();
      const res=await c.galleryRestore(window.__bk);const ms=await c.DB.all('meta');return{res,n:ms.length,copia:ms.some(x=>x.name.endsWith('(respaldo)'))}}""")
    rec(G, '9. Si un personaje cambió desde el respaldo, se restaura como copia y no reemplaza nada', r['res']['added'] == 1 and r['n'] == 3 and r['copia'], r)
    r = a.E("""async()=>{const c=T.c;document.querySelector('#toast').textContent='';await c.restoreFromFile(new File(['hola mundo esto no es un respaldo'],'x.bin'));return{t:T.toast(),n:(await c.DB.all('meta')).length}}""")
    rec(G, '9. Un archivo que no es un respaldo se rechaza con aviso', 'No se pudo restaurar' in r['t'] and r['n'] == 3, r)
    # instantáneas
    r = a.E("""async()=>{const c=T.c;await T.reset(1024,1024);c.doc.name='Con versiones';T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});await c.Store.saveNow();const id=c.doc.id,h=c.doc.layers.map(T.hashLayer);
      await c.Snaps.take(id,'manual');T.fillRect(0,100,100,800,800,'#ff0000');await c.Store.saveNow();
      const l=await c.Snaps.list(id);const nid=await c.Snaps.restore(l[0].k);await c.openProject(nid);await T.settle(1);
      return{n:l.length,igual:c.doc.layers.map(T.hashLayer).every((x,i)=>x===h[i]),name:c.doc.name,id,nid}}""")
    rec(G, '10. Una versión guardada se restaura como personaje nuevo, idéntica a como estaba', r['n'] == 1 and r['igual'] and 'versión del' in r['name'], r)
    r = a.E("""async([id])=>{const c=T.c;for(let i=0;i<7;i++){await c.Snaps.take(id,'manual');await T.sleep(5)}const l=await c.Snaps.list(id);const orig=await c.DB.get('meta',id);return{n:l.length,ok:!!orig}}""", [r['id']])
    rec(G, '10. Se conservan como máximo 5 versiones por personaje', r['n'] == 5 and r['ok'], r)
    r = a.E("""async()=>{const c=T.c;await T.reset(1024,1024);T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});await c.Store.saveNow();const id=c.doc.id;await c.showGallery();
      await c.openProject(id);await T.sleep(500);const n1=(await c.Snaps.list(id)).length;await c.showGallery();await c.openProject(id);await T.sleep(500);const n2=(await c.Snaps.list(id)).length;return{n1,n2}}""")
    rec(G, '10. Al abrir un personaje se guarda sola una versión, y no se repite antes de 12 horas', r['n1'] == 1 and r['n2'] == 1, r)
    # espacio y almacenamiento protegido
    r = a.E("""async()=>{const c=T.c;const sp=await c.spaceReport();const p=await c.Safe.persist();return{rows:sp.rows.length,total:sp.total,suma:sp.rows.reduce((s,x)=>s+x.bytes+x.snaps,0),conVers:sp.rows.some(x=>x.snaps>0),p,quota:sp.quota}}""")
    rec(G, '12. El indicador de espacio suma cada personaje y sus versiones', r['rows'] >= 4 and r['total'] == r['suma'] and r['total'] > 0 and r['conVers'], r)
    rec(G, '7. Se pide al sistema almacenamiento protegido y se conoce la respuesta', r['p'] in (True, False, None) and 'p' in r, r['p'])
    a.E("async()=>{await T.c.showGallery();await T.settle(2)}"); a.wait(300)
    note = a.E("()=>({v:!document.querySelector('#g-note').hidden,t:document.querySelector('#g-note').innerText})")
    rec(G, '9. La galería recuerda hacer un respaldo cuando nunca se ha hecho', note['v'] and 'respaldo' in note['t'], note)
    a.pg.click('#g-safe'); a.wait(900)
    d = a.E("()=>({t:document.querySelector('#modal').innerText,vis:!document.querySelector('#modal').hidden})")
    rec(G, '12. La ventana «Respaldo y espacio» muestra protección, último respaldo y espacio por personaje', d['vis'] and 'Almacenamiento protegido' in d['t'] and 'Último respaldo' in d['t'] and 'Con versiones' in d['t'], d['t'][:120])
    if a.eng != 'webkit':
        with a.pg.expect_download() as dl:
            a.pg.click('#sf-bk')
        a.wait(800)
        fn = dl.value.suggested_filename
        st = a.E("()=>({last:JSON.parse(localStorage.getItem('criatura.lastBackup')||'0')>0,note:document.querySelector('#g-note').hidden})")
        rec(G, '9. «Respaldar todo» entrega el archivo y anota la fecha del respaldo', fn.endswith('.criatura-respaldo') and st['last'] and st['note'], (fn, st))
    a.E("()=>{const b=document.querySelector('#modal [data-close]');if(b)b.click()}")
    a.pg.click('#g-grid .card[data-id] .more'); a.wait(200); a.pg.click('[data-a="ver"]'); a.wait(500)
    d = a.E("()=>document.querySelector('#modal').innerText")
    rec(G, '10. El menú de cada personaje abre sus versiones anteriores', 'Versiones de' in d and 'Guardar una versión ahora' in d, d[:100])
    a.E("()=>{const b=document.querySelector('#modal [data-close]');if(b)b.click()}")

def g_mantenimiento(a, tag=''):
    G = 'Autoprueba y mantenimiento' + tag
    print('\n' + G)
    r = a.E("""async()=>{await T.reset(1024,1024);T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});const h=T.hashAll();const R=await T.c.SelfTest.run();
      return{n:R.length,bad:R.filter(x=>x.ok===false).map(x=>x.name+': '+(x.d||'')),ok:R.filter(x=>x.ok===true).length,igual:T.hashAll()===h,kv:await T.c.DB.kget('selftest',null),txt:T.c.SelfTest.text().slice(0,60)}}""")
    rec(G, '18. La autoprueba ejecuta al menos 30 comprobaciones en el equipo', r['n'] >= 30, r['n'])
    rec(G, '18. La autoprueba no encuentra fallas en este equipo', not r['bad'] and r['ok'] >= 18, r)
    rec(G, '18. La autoprueba no toca el dibujo ni deja datos de prueba', r['igual'] and r['kv'] is None, r)
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="maint"]'); a.wait(200); a.pg.click('#mt-test'); a.wait(3500)
    d = a.E("()=>({s:document.querySelector('#st-sum').textContent,rows:document.querySelectorAll('#st-list .kv').length,dis:document.querySelector('#st-copy').disabled})")
    rec(G, '18. La ventana de autoprueba muestra el resultado de cada comprobación', 'comprobaciones correctas' in d['s'] and d['rows'] >= 30 and not d['dis'], d)
    a.E("()=>{const b=document.querySelector('#modal [data-close]');if(b)b.click()}")
    if a.cdp:
        a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta');T.c.P.penSeen=true;T.c.Rec.start(3)}")
        a.pen([(200 + i * 12, 400, .3 + i * .01) for i in range(40)], tilt=(30, 0)); a.wait(2600)
        r = a.E("()=>{const s=T.c.Rec.last&&T.c.Rec.last.resumen;return{s,dlg:document.querySelector('#modal').innerText.slice(0,40),ev:T.c.Rec.last?T.c.Rec.last.eventos.length:0}}")
        s = r['s'] or {}
        rec(G, '6. La grabación de 10 segundos registra los eventos del lápiz con su presión e inclinación', s.get('lapiz_eventos', 0) >= 40 and abs(s.get('presion_max', 0) - .69) < .05 and s.get('inclinacion_max') == 30, s)
        rec(G, '6. Al terminar muestra el resumen y permite guardar el archivo', 'Grabación del lápiz' in r['dlg'] and r['ev'] >= 40 and s.get('cuadros', 0) > 10, r['dlg'])
        with a.pg.expect_download() as dl:
            a.pg.click('#rc-save')
        rec(G, '6. El archivo de la grabación se entrega en formato JSON', dl.value.suggested_filename.endswith('.json'), dl.value.suggested_filename)
        a.E("()=>{const b=document.querySelector('#modal [data-close]');if(b)b.click()}")
    r = a.E("""async()=>{const c=T.c;c.ErrLog.list=[];window.dispatchEvent(new ErrorEvent('error',{message:'fallo de prueba 123',filename:'x.js',lineno:7}));
      return{n:c.ErrLog.list.length,txt:c.ErrLog.text().includes('fallo de prueba 123'),ls:JSON.parse(localStorage.getItem('criatura.errlog')).length,ver:c.ErrLog.text().includes('Criatura Studio 3.')}}""")
    rec(G, '20. Un error queda anotado en el registro, con versión y equipo', r['n'] == 1 and r['txt'] and r['ls'] == 1 and r['ver'], r)
    a.E("()=>{T.c.ErrLog.list=[];localStorage.setItem('criatura.errlog','[]')}")
    r = a.E("""async()=>{const c=T.c;const l=document.createElement('link');l.rel='manifest';l.href='data:application/json,{}';document.head.appendChild(l);
      const f=window.fetch;window.fetch=async u=>String(u).includes('version.json')?new Response(JSON.stringify({v:'9.9'}),{headers:{'content-type':'application/json'}}):f(u);
      const hay=await c.Upd.check(false);window.fetch=async u=>new Response(JSON.stringify({v:'1.0'}));const no=await c.Upd.check(false);window.fetch=f;l.remove();
      const el=document.querySelector('#upd');const r={hay,no,vis:!el.hidden,t:el.innerText};el.hidden=true;return r}""")
    rec(G, '19. Si hay una versión más nueva aparece el aviso con el botón Actualizar', r['hay'] and not r['no'] and r['vis'] and '9.9' in r['t'] and 'Actualizar' in r['t'], r)
    r = a.E("""()=>{const c=T.c;c.Upd.news(true);const n=document.querySelectorAll('#modal .news li').length;const t=document.querySelector('#modal h2').textContent;document.querySelector('#modal [data-close]').click();return{n,t,seen:JSON.parse(localStorage.getItem('criatura.seenVer'))}}""")
    rec(G, '19. La lista de novedades de la versión se puede consultar', r['n'] >= 6 and '3.' in r['t'] and r['seen'].startswith('3.'), r)
    a.pg.click('#t-menu'); a.wait(150)
    v = a.E("()=>document.querySelector('#m-ver').textContent"); a.pg.keyboard.press('Escape')
    rec(G, 'El menú muestra la versión 3.0', '3.0' in v, v)

# ---------------------------------------------------------------- Tanda 2
def g_lapiz2(a, tag=''):
    G = 'Lápiz y respuesta' + tag
    print('\n' + G)
    r = a.E("""()=>{const c=T.c,ps=[];for(let i=0;i<400;i++)ps.push(.1+.5*(i/399));const cal=c.calFromSamples(ps);const o0=[c.S.cal,c.S.calOn];c.S.cal=cal;c.S.calOn=true;
      const f=p=>c.pressureOf({pointerType:'pen',pressure:p},0);const r={cal,bajo:f(cal.lo),alto:f(cal.hi),medio:f(.35),pocos:c.calFromSamples([.2,.3])};c.S.cal=o0[0];c.S.calOn=o0[1];return r}""")
    rec(G, '1. La calibración lleva tu presión más suave a 0, la más fuerte a 1 y la media al centro', r['bajo'] == 0 and abs(r['alto'] - 1) < 1e-6 and abs(r['medio'] - .5) < .06 and r['pocos'] is None, r)
    if a.cdp:
        a.E("async()=>{await T.reset(1024,1024);localStorage.removeItem('criatura.cal');T.c.S.cal=null;T.c.S.calOn=false;T.c.openCalibration()}"); a.wait(200)
        bb = a.E("()=>{const r=document.querySelector('#cal-cv').getBoundingClientRect();return[r.left,r.top,r.width,r.height]}")
        for k in range(5):
            f = .15 + k * .15
            def ev(t, x, y, buttons=1, force=f):
                a.cdp.send('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'button': 'left' if buttons or t == 'mouseReleased' else 'none', 'buttons': buttons, 'clickCount': 1, 'pointerType': 'pen', 'force': force})
            y = bb[1] + 30 + k * 35
            ev('mousePressed', bb[0] + 20, y)
            for i in range(1, 22): ev('mouseMoved', bb[0] + 20 + i * (bb[2] - 40) / 22, y)
            ev('mouseReleased', bb[0] + bb[2] - 20, y, 0, 0)
        a.wait(150)
        st = a.E("()=>({dis:document.querySelector('#cal-ok').disabled,t:document.querySelector('#cal-st').textContent})")
        a.pg.click('#cal-ok'); a.wait(100)
        r = a.E("()=>({on:T.c.S.calOn,cal:T.c.S.cal,ls:JSON.parse(localStorage.getItem('criatura.cal'))})")
        rec(G, '1. Cinco trazos en la ventana de calibración producen una curva personal y se guarda', (not st['dis']) and r['on'] and r['cal'] and abs(r['cal']['hi'] - .75) < .03 and r['ls'] is not None, (st, r))
        a.pg.click('#t-menu'); a.wait(150)
        on = a.E("()=>document.querySelector('#m-curve [data-v=cal]').classList.contains('on')")
        a.pg.click('#m-curve [data-v="1"]'); a.wait(60); off = a.E("()=>T.c.S.calOn")
        a.pg.click('#m-curve [data-v="cal"]'); a.wait(60); on2 = a.E("()=>T.c.S.calOn")
        a.pg.click('#m-curve [data-v="1"]'); a.pg.keyboard.press('Escape')
        rec(G, '1. En el menú se alterna entre la curva Personal y las curvas fijas', on and (not off) and on2, (on, off, on2))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;c.doc.active=4;T.setBrush('tinta',{stream:.5});
      const run=(dt,vs)=>{c.S.vstab=vs;let t=1000;c.strokeBegin({x:100,y:500,p:.7,tl:0},false);c.Stroke.live.rawT=t;let lag=0;for(let i=1;i<=60;i++){t+=dt;c.strokeMove({x:100+i*6,y:500,p:.7,tl:0,t});const s=c.Stroke.live;lag=Math.hypot(s.raw.x-s.sm.x,s.raw.y-s.sm.y)}c.strokeAbort();return lag*c.V.s};
      const r={lento:run(120,true),rapido:run(2,true),fijoL:run(120,false),fijoR:run(2,false)};c.S.vstab=true;return r}""")
    rec(G, '2. Al trazar despacio el estabilizador sujeta más; al trazar rápido casi suelta la tinta', r['lento'] > r['fijoL'] * 1.3 and r['rapido'] < r['fijoR'] * .5 and abs(r['fijoL'] - r['fijoR']) < .5, r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,o={};for(const b of ['tinta','boceto','crayon','aero','pincel']){T.setBrush(b);c.doc.active=b==='boceto'?3:4;c.doc.layers[3].opacity=1;c.strokeBegin({x:100,y:500,p:.7,tl:0},false);o[b]=c.tailEligible(c.Stroke.live);c.strokeAbort()}return o}""")
    rec(G, '3. La punta predicha funciona también en el lápiz de boceto y el crayón (el aerógrafo no se puede anticipar)', r == {'tinta': True, 'boceto': True, 'crayon': True, 'aero': False, 'pincel': True}, r)
    if a.cdp:
        a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('crayon');T.c.S.predict=true;T.c.P.penSeen=true}")
        a.pen([(200 + i * 25, 500, .8) for i in range(14)], release=False); a.wait(60)
        ink = a.E("()=>T.uiInk()"); a.pen([(560, 500, .8)], press=False)
        rec(G, '3. Con el crayón se dibuja la punta predicha mientras trazas', ink > 0, ink)
        # mano que aprende
        a.E("async()=>{await T.reset(1024,1024);const c=T.c;c.doc.active=4;T.setBrush('tinta');c.S.pen='auto';c.S.palm=true;c.S.palmLearn=true;c.Palm.reset();c.P.penSeen=true;c.fitView();await T.settle(2)}")
        last = None
        for k in range(9):
            pts = [(300 + i * 15, 300 + k * 20, .7) for i in range(6)]
            a.pen(pts[:3], release=False)
            sx, sy = a.scr(*pts[2][:2]); a.touch('touchStart', [(sx + 240, sy + 170)], r=30); a.touch('touchEnd', [], r=30)
            a.pen(pts[3:], press=False); last = pts[-1]
        st = a.E("()=>({n:T.c.Palm.st.n,l:T.c.Palm.label(),z:T.c.Palm.zone()})")
        rec(G, '4. Tras varios trazos la app aprende de qué lado apoyas la mano', st['n'] >= 8 and 'derecha' in st['l'] and 'abajo' in st['l'], st)
        a.wait(600); sx, sy = a.scr(*last[:2]); v0 = a.E("()=>[T.c.V.x,T.c.V.y]")
        a.touch('touchStart', [(sx + 230, sy + 160)])
        for k in range(1, 6): a.touch('touchMove', [(sx + 230 + k * 12, sy + 160)])
        a.touch('touchEnd', []); a.wait(60); v1 = a.E("()=>[T.c.V.x,T.c.V.y]")
        a.touch('touchStart', [(sx - 260, sy - 190)])
        for k in range(1, 6): a.touch('touchMove', [(sx - 260 + k * 12, sy - 190)])
        a.touch('touchEnd', []); a.wait(60); v2 = a.E("()=>[T.c.V.x,T.c.V.y]")
        rec(G, '4. Un toque donde suele caer tu mano se ignora aunque sea pequeño', v0 == v1, (v0, v1))
        rec(G, '4. Un toque del otro lado sí mueve el lienzo', abs(v2[0] - v0[0] - 60) < 3, (v0, v2))
        a.pg.click('#t-menu'); a.wait(150); lbl = a.E("()=>document.querySelector('#m-plearn-l').textContent"); a.pg.click('#m-plearn'); a.wait(60)
        n0 = a.E("()=>T.c.Palm.st.n"); a.pg.click('#m-plearn'); a.pg.keyboard.press('Escape')
        rec(G, '4. El menú muestra lo aprendido y al apagarlo se olvida', 'Mano aprendida' in lbl and n0 == 0, (lbl, n0))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;c.doc.active=4;T.setBrush('tinta');c.S.adapt=true;c.Perf.set(false);
      const cuenta=()=>{let n=0;const d=c.W.st.dab.bind(c.W.st);c.W.st.dab=(b,f,cl)=>{n++;return d(b,f,cl)};T.stroke(T.line(100,500,900,500,40,.8),{brush:'tinta',layer:4,taper:false});c.W.st.dab=d;c.Hist.undo();return n};
      const normal=cuenta();for(let i=0;i<40;i++)c.Perf.feed(40);const lite=c.Perf.lite,dpr=c.V.dpr;c.strokeBegin({x:100,y:500,p:.7,tl:0},false);const cola=c.tailEligible(c.Stroke.live);c.strokeAbort();const ligero=cuenta();
      for(let i=0;i<150;i++)c.Perf.feed(10);const vuelve=!c.Perf.lite;c.S.adapt=false;for(let i=0;i<60;i++)c.Perf.feed(40);const apagado=!c.Perf.lite;c.S.adapt=true;return{normal,ligero,lite,dpr,cola,vuelve,apagado,dpr2:c.V.dpr}}""")
    rec(G, '5. Si los cuadros se alargan al dibujar, se activa el modo ligero (vista previa más simple)', r['lite'] and r['dpr'] == 1 and r['cola'] is False and r['ligero'] < r['normal'] * .8, r)
    rec(G, '5. Cuando la fluidez vuelve, regresa la calidad completa; y se puede desactivar', r['vuelve'] and r['apagado'] and r['dpr2'] == 2, r)

# ---------------------------------------------------------------- Tanda 3
def g_memoria(a, tag=''):
    G = 'Memoria y velocidad' + tag
    print('\n' + G)
    wk = a.eng == 'webkit'
    r = a.E("""async()=>{await T.reset(2048,2048);const c=T.c;const o={m2048:c.maxLayers(2048,2048),m1200:c.maxLayers(1200,1200),m4096:c.maxLayers(4096,4096)};c.S.memTier='alta';o.alta=c.maxLayers(2048,2048);c.S.memTier='normal';
      document.querySelector('#t-layers').click();await T.settle(1);o.txt=document.querySelector('#l-count').textContent;c.Pop.close();return o}""")
    rec(G, '13. El máximo de capas depende del tamaño del lienzo (14 en 2048 px, 40 en 1200 px) y del ajuste de memoria', r['m2048'] == 14 and r['m1200'] == 40 and r['m4096'] == 5 and r['alta'] == 25 and r['txt'] == '5 de 14', r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c,h0=T.hashAll(false);for(let i=0;i<20;i++)T.stroke(T.zig(60,40+i*46,960,30),{brush:i%2?'pincel':'tinta',layer:i%2?0:4,color:'#'+((i*1234567)%0xffffff).toString(16).padStart(6,'0')});
      const h1=T.hashAll(false),b0=c.Hist.bytes;let t=0;while(c.Hist.stack.slice(0,8).some(e=>e.patches.some(p=>p.c&&p.z!==false))&&t++<200)await T.sleep(100);
      const b1=c.Hist.bytes,z=c.Hist.stack.filter(e=>e.patches.some(p=>p.z)).length,rec12=c.Hist.stack.slice(-12).every(e=>e.patches.every(p=>p.c));
      while(c.Hist.pos>0){c.Hist.undo();while(c.Hist.inflating)await c.Hist.inflating}const hu=T.hashAll(false);
      while(c.Hist.pos<c.Hist.stack.length){c.Hist.redo();while(c.Hist.inflating)await c.Hist.inflating}
      return{b0,b1,z,rec12,u:hu===h0,r:T.hashAll(false)===h1,max:c.Hist.MAX}}""")
    rec(G, '14. Los pasos antiguos del historial se comprimen sin pérdida y ocupan menos memoria', r['z'] >= 8 and r['b1'] < r['b0'] * .75 and r['rec12'] and r['max'] == 300, r)
    rec(G, '14. Deshacer y rehacer a través de pasos comprimidos devuelve el dibujo exacto', r['u'] and r['r'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.outline(4,300,300,400,400,8);T.clearR(4,690,500,20,6);Object.assign(c.S.fill,{sample:'ref',gap:4,expand:2,tol:12});c.doc.active=0;c.S.color='#ff8800';
      c.S.fillBg='never';c.doFill(500,500);const hs=T.hashLayer(T.L(0));c.Hist.undo();
      c.S.fillBg='always';const usa=c.FillBg.use();c.doFill(500,500);const inmediato=T.alpha(0,500,500);await c.FillBg.done;const hb=T.hashLayer(T.L(0));
      c.Hist.undo();const hu=T.alpha(0,500,500);c.S.fill.sample='layer';T.fillRect(0,100,100,200,200,'#204060');c.doFill(150,150);await c.FillBg.done;const capa=T.px(0,150,150);
      document.querySelector('#toast').textContent='';c.S.fill.sample='ref';c.doFill(300,500);await c.FillBg.done;const t=T.toast();c.S.fillBg='auto';return{usa,inmediato,igual:hs===hb,hu,capa,t,auto:c.FillBg.use()}}""")
    rec(G, '16. El relleno en segundo plano da exactamente el mismo resultado que el normal', r['usa'] and r['inmediato'] == 0 and r['igual'] and r['hu'] == 0, r)
    rec(G, '16. En segundo plano también funcionan los bordes de «Esta capa» y el aviso al tocar la línea', r['capa'][:3] == [255, 136, 0] and 'no sobre la línea' in r['t'] and r['auto'] is False, r)
    r = a.E("""async()=>{const c=T.c;if(!c.canAlloc(4096,4096,7))return{no:true};
      c.makeDoc({name:'Grande',w:4096,h:4096,paper:'#fbf6ea',paperVisible:true,tpl:'libre'});c.enterStudio();await T.settle(2);
      c.doc.active=4;T.setBrush('tinta');const ts=[];c.strokeBegin({x:300,y:600,p:.8,tl:0},false);T.flush();
      for(let i=0;i<120;i++){const t=performance.now();c.strokeMove({x:300+i*28,y:600+Math.sin(i/10)*900,p:.8,tl:0});c.strokeFlush();T.flush();c.W.c.getImageData(0,0,1,1);ts.push(performance.now()-t)}
      c.strokeEnd();T.flush();ts.sort((x,y)=>x-y);
      T.outline(4,1000,2000,2000,1500,10);Object.assign(c.S.fill,{sample:'ref',gap:3,expand:2});c.doc.active=0;c.S.color='#7ad9c4';const bg=c.FillBg.use();
      let lag=0,last=performance.now();const iv=setInterval(()=>{const n=performance.now();lag=Math.max(lag,n-last-8);last=n},8);c.doFill(2000,2700);await c.FillBg.done;clearInterval(iv);
      const dentro=T.alpha(0,2000,2700),fuera=T.alpha(0,3500,3800);const hs=[T.hashLayer(T.L(0)),T.hashLayer(T.L(4))],id=c.doc.id;await c.Store.saveNow();await c.showGallery();await c.openProject(id);await T.settle(1);
      const r={med:ts[60],p95:ts[114],bg,lag,dentro,fuera,igual:T.hashLayer(T.L(0))===hs[0]&&T.hashLayer(T.L(4))===hs[1],max:c.maxLayers(),w:c.doc.w};await c.showGallery();return r}""")
    if r.get('no'):
        rec(G, '17. Lienzo de 4096 px (este equipo de pruebas no puede reservarlo)', True, 'omitida')
    else:
        if wk:
            print(f"  (medido, sin contar como prueba) Trazo en 4096 px con el WebKit de Linux: {r['med']:.0f} ms por paso; este motor dibuja por software y no representa al iPad")
            MEDIDAS['trazo_4096_webkit_ms'] = r['med']
        else:
            rec(G, '17. En un lienzo de 4096 px el trazo sigue siendo fluido', r['med'] < 6 and r['p95'] < 14, f"{r['med']:.1f} / {r['p95']:.1f} ms")
        rec(G, '17. En 4096 px el relleno va en segundo plano y respeta la línea', r['bg'] and r['dentro'] == 255 and r['fuera'] == 0, r)
        rec(G, '17. Un personaje de 4096 px se guarda y se reabre idéntico', r['igual'] and r['w'] == 4096 and r['max'] == 5, r)
    a.E("async()=>{await T.c.showGallery();await T.settle(1)}"); a.pg.click('#g-new'); a.wait(250)
    n = a.E("()=>[...document.querySelectorAll('#np-size button')].map(b=>b.textContent)"); a.pg.click('#np-no')
    rec(G, '17. Al crear un personaje se ofrecen los tamaños 3072 y 4096, marcados como experimentales', any('4096' in x and 'experimental' in x for x in n) and any('3072' in x for x in n), n)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.outline(4,300,300,400,400,8);T.clearR(4,690,500,20,30);Object.assign(c.S.fill,{sample:'ref',gap:2,expand:2});c.doc.active=0;document.querySelector('#toast').textContent='';
      c.doFill(500,500);await T.settle(2);return{pts:c.GapMark.pts,t:T.toast(),ink:T.uiInk()}}""")
    ok = r['pts'] and any(abs(p['x'] - 700) < 40 and abs(p['y'] - 515) < 40 for p in r['pts'])
    rec(G, '34. Si el color se sale, un círculo marca dónde está abierta la línea', bool(ok) and 'se salió' in r['t'] and r['ink'] > 0, r)

# ---------------------------------------------------------------- Tanda 4
def g_controles(a, tag=''):
    G = 'Controles' + tag
    print('\n' + G)
    a.E("async()=>{await T.reset(1024,1024);T.c.fitView();await T.settle(2)}")
    inside = """()=>{const ok=s=>{const e=document.querySelector(s);if(!e||e.hidden)return true;const r=e.getBoundingClientRect();return r.width===0||(r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1)};return['#top','#left','#tools','#opts'].every(ok)}"""
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="ctl"]'); a.wait(200)
    a.pg.click('#ct-hand [data-v="1"]'); a.wait(80)
    r = a.E("()=>{const l=document.querySelector('#left').getBoundingClientRect(),t=document.querySelector('#tools').getBoundingClientRect();return{l:l.left>innerWidth/2,t:t.right<innerWidth/2,ls:JSON.parse(localStorage.getItem('criatura.lefty'))}}")
    rec(G, '21. Modo zurdo: los deslizadores pasan a la derecha y las herramientas a la izquierda, y se recuerda', r['l'] and r['t'] and r['ls'] is True, r)
    a.pg.click('#ct-hand [data-v="0"]')
    for z, name in [(1.15, 'Grande'), (.88, 'Compacto')]:
        a.pg.click(f'#ct-size [data-v="{z}"]'); a.wait(120)
        a.E("()=>document.querySelector('#modal [data-close]').click()"); a.wait(120)
        r = a.E("()=>{const t=document.querySelector('#top').getBoundingClientRect(),d=document.querySelector('#doc').getBoundingClientRect(),b=document.querySelector('[data-tool=brush]').getBoundingClientRect();return{h:t.height,w:t.width,iw:innerWidth,doc:d.top>=t.bottom-1&&d.bottom<=innerHeight+1,b:b.width}}")
        ok_in = a.E(inside)
        rec(G, f'23. Tamaño de interfaz «{name}»: la barra y los botones cambian de tamaño y todo cabe en pantalla', abs(r['h'] - 54 * z) < 1.5 and abs(r['b'] - 44 * z) < 1.5 and abs(r['w'] - r['iw']) < 2 and ok_in and r['doc'], r)
        pops_ok = True
        for btn, pid in [('#t-layers', 'pop-layers'), ('#t-color', 'pop-color'), ('#t-menu', 'pop-menu')]:
            a.pg.click(btn); a.wait(120)
            pops_ok &= a.E("([p])=>{const r=document.getElementById(p).getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}", [pid])
            a.pg.keyboard.press('Escape'); a.wait(60)
        bb = a.E("()=>{const r=document.querySelector('#s-size').getBoundingClientRect();return[r.left+r.width/2,r.top,r.height]}")
        a.pg.mouse.click(bb[0], bb[1] + bb[2] * .5); a.wait(60)
        mid = a.E("()=>T.c.bstate('brush',T.c.S.brush).size")
        rec(G, f'23. Con tamaño «{name}» los paneles caben y el deslizador de tamaño responde donde tocas', pops_ok and 15 <= mid <= 32, (pops_ok, mid))
        a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="ctl"]'); a.wait(200)
    a.pg.click('#ct-size [data-v="1"]'); a.wait(80)
    # atajos
    a.pg.click('#ct-keys [data-key="brush"]'); a.pg.keyboard.press('q'); a.wait(60)
    a.pg.click('#ct-keys [data-key="eraser"]'); a.pg.keyboard.press('g'); a.wait(60)
    k = a.E("()=>({brush:T.c.keyOf('brush'),eraser:T.c.keyOf('eraser'),fill:T.c.keyOf('fill'),txt:document.querySelector('#ct-keys [data-key=brush]').textContent})")
    a.E("()=>document.querySelector('#modal [data-close]').click()"); a.wait(80)
    a.E("()=>T.c.setTool('lasso')"); a.pg.keyboard.press('q'); t1 = a.E("()=>T.c.S.tool"); a.pg.keyboard.press('g'); t2 = a.E("()=>T.c.S.tool"); a.pg.keyboard.press('b'); t3 = a.E("()=>T.c.S.tool")
    rec(G, '24. Un atajo se puede cambiar por otra tecla; si la tecla ya se usaba, la otra acción queda libre', k['brush'] == 'q' and k['eraser'] == 'g' and k['fill'] == '' and k['txt'] == 'Q' and t1 == 'brush' and t2 == 'eraser' and t3 == 'eraser', (k, t1, t2, t3))
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="ctl"]'); a.wait(200); a.pg.click('#ct-reset'); a.wait(60)
    a.E("()=>document.querySelector('#modal [data-close]').click()"); a.pg.keyboard.press('b'); t = a.E("()=>T.c.S.tool")
    rec(G, '24. «Restablecer atajos» devuelve las teclas originales', t == 'brush' and a.E("()=>T.c.keyOf('fill')") == 'g', t)
    a.pg.keyboard.press('x'); t1 = a.E("()=>T.c.S.tool"); a.pg.keyboard.press('x'); t2 = a.E("()=>T.c.S.tool")
    a.pg.keyboard.press('k'); g1 = a.E("()=>document.querySelector('#studio').classList.contains('gray')"); a.pg.keyboard.press('k')
    a.pg.keyboard.press('Tab'); c1 = a.E("()=>getComputedStyle(document.querySelector('#top')).display"); a.pg.click('#ui-back'); c2 = a.E("()=>getComputedStyle(document.querySelector('#top')).display")
    rec(G, '24. Atajos nuevos: X alterna pincel y borrador, K muestra los grises y Tab oculta la interfaz', t1 == 'eraser' and t2 == 'brush' and g1 and c1 == 'none' and c2 != 'none', (t1, t2, g1, c1, c2))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(0,100,100,800,800,'#e0527a');const h=T.hashAll(),p0=T.comp(500,500);c.toggleGray(true);await T.settle(2);
      const f=getComputedStyle(document.querySelector('#doc')).filter,b=document.querySelector('#q-gray').classList.contains('on');const igual=T.hashAll()===h&&String(T.comp(500,500))===String(p0);c.toggleGray(false);return{f,b,igual}}""")
    rec(G, '43. La vista en grises se aplica solo en pantalla: los píxeles del dibujo no cambian', 'grayscale(1)' in r['f'] and r['b'] and r['igual'], r)
    # historial de pasos
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.outline(4,300,300,300,300,8);const H=[T.hashAll(false)];for(let i=0;i<5;i++){T.stroke(T.line(100,150+i*120,900,150+i*120),{brush:'tinta',layer:4});H.push(T.hashAll(false))}
      c.doc.active=0;c.doFill(450,450);H.push(T.hashAll(false));window.__H=H;return H.length}""")
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="hist"]'); a.wait(200)
    rows = a.E("()=>[...document.querySelectorAll('#h-list .hrow')].map(b=>b.innerText.replace(/[ \\n\\t]+/g,' ').trim())")
    a.pg.click('#h-list [data-h="2"]'); a.wait(200)
    s2 = a.E("()=>({pos:T.c.Hist.pos,igual:T.hashAll(false)===window.__H[2],on:document.querySelector('#h-list .hrow.on').dataset.h,cnt:document.querySelector('#h-count').textContent})")
    a.pg.click('#h-list [data-h="6"]'); a.wait(200)
    s6 = a.E("()=>({pos:T.c.Hist.pos,igual:T.hashAll(false)===window.__H[6]})")
    a.pg.click('#h-list [data-h="0"]'); a.wait(200)
    s0 = a.E("()=>({pos:T.c.Hist.pos,igual:T.hashAll(false)===window.__H[0]})"); a.pg.keyboard.press('Escape')
    rec(G, '25. El historial lista cada paso con su nombre', len(rows) == 7 and rows[0] == '0 Estado inicial' and rows[1] == '1 Trazo' and rows[6] == '6 Relleno', rows)
    rec(G, '25. Tocar un paso salta a ese estado exacto, hacia atrás y hacia adelante', s2['pos'] == 2 and s2['igual'] and s2['on'] == '2' and s2['cnt'] == 'Paso 2 de 6' and s6['pos'] == 6 and s6['igual'] and s0['pos'] == 0 and s0['igual'], (s2, s6, s0))
    x, y = a.E("()=>{const r=document.querySelector('#t-undo').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}")
    a.E("()=>{T.c.Hist.go(3)}"); a.wait(150)
    a.pg.mouse.move(x, y); a.pg.mouse.down(); a.wait(650); a.pg.mouse.up(); a.wait(100)
    r = a.E("()=>({open:!document.querySelector('#pop-hist').hidden,pos:T.c.Hist.pos})"); a.pg.keyboard.press('Escape')
    rec(G, '25. Mantener pulsado Deshacer abre el historial sin deshacer nada', r['open'] and r['pos'] == 3, r)
    if a.cdp:
        def setup(g):
            a.E("async([g])=>{await T.reset(1024,1024);const c=T.c;c.doc.active=4;T.setBrush('tinta');c.S.pen='auto';c.S.palm=true;c.Palm.reset();c.P.penSeen=true;c.P.penT=-1e9;c.P.lastTap=null;Object.assign(c.S.gest,{tap2:'undo',tap3:'redo',dbl:'none',pinchFit:true},g);T.stroke(T.line(100,100,900,100),{brush:'tinta',layer:4});c.fitView();c.V.s*=2;c.V.viewDirty=true;await T.settle(2)}", [g])
        setup({'tap2': 'fit', 'tap3': 'none'})
        a.touch('touchStart', [(500, 500), (600, 500)]); a.wait(40); a.touch('touchEnd', []); a.wait(100)
        r1 = a.E("()=>({fit:Math.abs(T.c.V.s-T.c.fitScale())<1e-6,h:T.c.Hist.pos})")
        a.touch('touchStart', [(500, 500), (600, 500), (700, 500)]); a.wait(40); a.touch('touchEnd', []); a.wait(100)
        r2 = a.E("()=>T.c.Hist.pos")
        rec(G, '22. El toque con dos dedos se puede cambiar (aquí, encajar el lienzo) y el de tres dedos se puede desactivar', r1['fit'] and r1['h'] == 1 and r2 == 1, (r1, r2))
        setup({'dbl': 'swap'})
        for _ in range(2):
            a.touch('touchStart', [(500, 500)]); a.wait(40); a.touch('touchEnd', []); a.wait(90)
        t = a.E("()=>T.c.S.tool")
        a.touch('touchStart', [(500, 500)]); a.wait(40); a.touch('touchEnd', []); a.wait(600)
        t_single = a.E("()=>T.c.S.tool")
        rec(G, '22. El doble toque con un dedo ejecuta la acción elegida (alternar pincel y borrador); un solo toque no hace nada', t == 'eraser' and t_single == 'eraser', (t, t_single))
        setup({'pinchFit': False}); s0 = a.E("()=>T.c.V.s")
        a.touch('touchStart', [(400, 400), (800, 400)])
        for k in range(1, 6): a.touch('touchMove', [(400 + k * 30, 400), (800 - k * 30, 400)])
        a.touch('touchEnd', []); a.wait(100)
        r = a.E("()=>({s:T.c.V.s,fit:T.c.fitScale()})")
        rec(G, '22. Con el pellizco rápido desactivado, pellizcar solo aleja', abs(r['s'] - r['fit']) > 1e-3 and r['s'] < s0, r)
        a.E("()=>{Object.assign(T.c.S.gest,{tap2:'undo',tap3:'redo',dbl:'none',pinchFit:true})}")
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="ctl"]'); a.wait(200)
    a.pg.select_option('#ct-dbl', 'gray'); a.pg.click('#ct-pf'); a.pg.click('#ct-mem [data-v="alta"]'); a.wait(60)
    r = a.E("()=>({g:JSON.parse(localStorage.getItem('criatura.gest')),m:JSON.parse(localStorage.getItem('criatura.memTier')),max:T.c.maxLayers(2048,2048)})")
    a.pg.select_option('#ct-dbl', 'none'); a.pg.click('#ct-pf'); a.pg.click('#ct-mem [data-v="normal"]'); a.E("()=>document.querySelector('#modal [data-close]').click()")
    rec(G, '22. Los gestos y la memoria para capas se eligen en la ventana de controles y se recuerdan', r['g']['dbl'] == 'gray' and r['g']['pinchFit'] is False and r['m'] == 'alta' and r['max'] == 25, r)

# ---------------------------------------------------------------- Tanda 5
def g_dibujo(a, tag=''):
    G = 'Pinceles, formas y relleno' + tag
    print('\n' + G)
    ext = "const ext=(l,x,y0,y1)=>{const d=T.L(l).ctx.getImageData(x,y0,1,y1-y0).data;let a=-1,b=-1;for(let y=0;y<y1-y0;y++)if(d[y*4+3]>20){if(a<0)a=y;b=y}return a<0?0:b-a+1};"
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;""" + ext + """T.setBrush('boceto');const st=c.bstate('brush','boceto');st.hard=.9;st.spacing=.2;st.pSize=.1;
      const nb=c.saveBrushAs('Lápiz duro');const o={id:nb.id,custom:nb.custom,hard:nb.hard,sel:c.S.brush===nb.id,ls:JSON.parse(localStorage.getItem('criatura.ubrushes')).length,n:c.BRUSHES.length};
      T.stroke(T.line(100,500,900,500,40,.8),{brush:nb.id,layer:4});o.pinta=ext(4,500,400,600)>2;delete st.hard;delete st.spacing;delete st.pSize;return o}""")
    rec(G, '26. Los ajustes de un pincel se guardan como pincel propio y se puede pintar con él', r['custom'] and abs(r['hard'] - .9) < 1e-9 and r['sel'] and r['ls'] >= 1 and r['pinta'], r)
    a.open(); a.wait(200)
    r2 = a.E("""async([id])=>{await T.reset(1024,1024);const c=T.c;const esta=c.BRUSHES.some(b=>b.id===id&&b.name==='Lápiz duro');const del=c.deleteBrush(id);return{esta,del,ya:!c.BRUSHES.some(b=>b.id===id),tinta:!c.deleteBrush('tinta'),brush:c.S.brush}}""", [r['id']])
    rec(G, '26. El pincel propio sigue en la lista al volver a abrir la app y se puede eliminar (los de la app no)', r2['esta'] and r2['del'] and r2['ya'] and r2['tinta'] and r2['brush'] == 'tinta', r2)
    a.E("()=>{T.c.setTool('brush')}"); a.pg.click('[data-tool="brush"]'); a.wait(200)
    ui = a.E("()=>({n:document.querySelectorAll('#b-extra input[type=range]').length,uni:!!document.querySelector('#b-uni'),save:!!document.querySelector('#b-saveas')})")
    a.pg.click('#b-uni'); a.wait(80); u1 = a.E("()=>T.c.bstate('brush',T.c.S.brush).uniform"); a.pg.click('#b-reset'); a.wait(80); u2 = a.E("()=>!!T.c.bstate('brush',T.c.S.brush).uniform"); a.pg.keyboard.press('Escape')
    rec(G, '26. El panel de pinceles muestra los ajustes finos, «Guardar como pincel nuevo» y «Restablecer»', ui['n'] >= 4 and ui['uni'] and ui['save'] and u1 is True and u2 is False, (ui, u1, u2))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;""" + ext + """const o={};for(const b of ['pincel','aero','tinta']){T.stroke(T.line(100,300,900,300,40,.7).map(p=>[p[0],p[1],p[2],0]),{brush:b,layer:4});const v=ext(4,500,100,500);c.Hist.undo();
        T.stroke(T.line(100,300,900,300,40,.7).map(p=>[p[0],p[1],p[2],.8]),{brush:b,layer:4});o[b]=[v,ext(4,500,100,500)];c.Hist.undo()}return o}""")
    rec(G, '27. Inclinar el lápiz ensancha también el pincel de color y el aerógrafo (la tinta no cambia)', r['pincel'][1] > r['pincel'][0] * 1.3 and r['aero'][1] > r['aero'][0] * 1.2 and r['tinta'][1] == r['tinta'][0], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;""" + ext + """const st=c.bstate('brush','tinta');const m=(p,y)=>{T.stroke(T.line(100,y,900,y,40,p),{brush:'tinta',layer:4,taper:false});return ext(4,500,y-40,y+40)};
      const o={suave:m(.2,200),fuerte:m(1,300)};st.uniform=true;c.S.brush='tinta';c.S.tool='brush';
      const u=(p,y)=>{c.doc.active=4;c.strokeBegin({x:100,y,p,tl:0},false);for(let i=1;i<=40;i++)c.strokeMove({x:100+i*20,y,p,tl:0});c.strokeEnd();return ext(4,500,y-40,y+40)};
      o.uSuave=u(.2,500);o.uFuerte=u(1,600);st.uniform=false;return o}""")
    rec(G, '28. Con «Grosor uniforme» la línea mide lo mismo con poca o mucha presión', r['fuerte'] > r['suave'] + 3 and r['uSuave'] == r['uFuerte'] and r['uFuerte'] >= r['fuerte'] - 1, r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;""" + ext + """const R=T.rng(9),h0=T.hashLayer(T.L(4));c.S.brush='rotulador';c.S.tool='brush';c.doc.active=4;T.setBrush('rotulador',{stream:0});
      c.strokeBegin({x:100,y:500,p:.7,tl:0},false);for(let i=1;i<=80;i++)c.strokeMove({x:100+i*10,y:500+(R()-.5)*36,p:.7,tl:0});c.strokeEnd();
      const alto=()=>{const d=T.L(4).ctx.getImageData(300,380,400,240).data;let a=-1,b=-1;for(let y=0;y<240;y++)for(let x=0;x<400;x++)if(d[(y*400+x)*4+3]>60){if(a<0)a=y;b=y;break}return b-a+1};
      const pos=c.Hist.pos,h1=T.hashLayer(T.L(4)),e0=alto(),val=c.lastValid();const ok=c.smoothLast(.9);
      const o={val,ok,pos,pos2:c.Hist.pos,cambio:T.hashLayer(T.L(4))!==h1,e0,e1:alto(),ini:T.maxAlpha(4,100,500,14),fin:T.maxAlpha(4,900,500,20)};
      c.smoothLast(0);o.vuelve=T.hashLayer(T.L(4))===h1;c.smoothLast(.9);c.Hist.undo();o.undo=T.hashLayer(T.L(4))===h0;o.pos3=c.Hist.pos;return o}""")
    rec(G, '29. «Suavizar trazo» alisa el último trazo sin mover sus extremos y sin añadir pasos al historial', r['val'] and r['ok'] and r['pos2'] == r['pos'] and r['cambio'] and r['e1'] < r['e0'] * .7 and r['ini'] > 100 and r['fin'] > 100, r)
    rec(G, '29. Con el suavizado en 0 vuelve el trazo original, y un solo Deshacer lo quita entero', r['vuelve'] and r['undo'] and r['pos3'] == r['pos'] - 1, r)
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('rotulador');T.c.setTool('brush')}")
    a.mouse_stroke([(200, 500), (400, 470), (600, 530), (800, 500)], steps=6); a.wait(120)
    has = a.E("()=>!!document.querySelector('#o-sm')")
    h1 = a.E("()=>T.hashLayer(T.L(4))"); a.pg.fill('#o-sm', '80'); a.pg.dispatch_event('#o-sm', 'input'); a.wait(150)
    r = a.E("()=>({h:T.hashLayer(T.L(4)),still:!!document.querySelector('#o-sm'),pos:T.c.Hist.pos})")
    a.E("()=>{T.c.setColor('#3366ff');T.c.doFill(100,100)}"); a.wait(80); gone = a.E("()=>!document.querySelector('#o-sm')")
    rec(G, '29. El deslizador «Suavizar trazo» aparece tras dibujar, actúa al moverlo y desaparece al hacer otra cosa', has and r['h'] != h1 and r['still'] and r['pos'] == 1 and gone, (has, r, gone))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(4,300,300,400,400,'#ff0000');c.S.behind=true;c.S.tool='brush';T.setBrush('pincel',{stream:0});c.doc.active=4;c.S.color='#0000ff';
      c.strokeBegin({x:100,y:500,p:.9,tl:0},false);for(let i=1;i<=40;i++)c.strokeMove({x:100+i*20,y:500,p:.9,tl:0});c.strokeFlush();T.flush();const prev=T.hashComp();c.strokeEnd();T.flush();c.fullRecompose();const fin=T.hashComp();
      const o={dentro:T.px(4,500,500),fuera:T.px(4,200,500),igual:prev===fin};c.S.behind=false;return o}""")
    rec(G, '30. «Pintar detrás» deja intacto lo ya pintado y colorea solo lo vacío, y se ve así mientras trazas', r['dentro'] == [255, 0, 0, 255] and r['fuera'][2] == 255 and r['fuera'][0] == 0 and r['igual'], r)
    shape = """const draw=(pts)=>{c.doc.active=4;c.S.tool='brush';T.setBrush('rotulador',{stream:0});c.strokeBegin({x:pts[0][0],y:pts[0][1],p:.7,tl:0},false);for(const p of pts.slice(1))c.strokeMove({x:p[0],y:p[1],p:.7,tl:0});const ok=c.quickShape();const sh=c.Stroke.live.shape;c.strokeEnd();return ok?sh:null};const R=T.rng(4),j=()=>(R()-.5)*8;
      const path=(V,n)=>{const o=[];for(let k=0;k<V.length;k++){const a=V[k],b=V[(k+1)%V.length];for(let i=0;i<n;i++)o.push([a[0]+(b[0]-a[0])*i/n+j(),a[1]+(b[1]-a[1])*i/n+j()])}o.push([V[0][0]+j(),V[0][1]+j()]);return o};"""
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;""" + shape + """
      const o={};o.rect=draw(path([[300,350],[720,350],[720,640],[300,640]],16));
      const rot=(x,y)=>[512+x*Math.cos(.5)-y*Math.sin(.5),512+x*Math.sin(.5)+y*Math.cos(.5)];o.rot=draw(path([rot(-220,-120),rot(220,-120),rot(220,120),rot(-220,120)],16));
      o.cuad=draw(path([[300,300],[600,300],[600,596],[300,596]],16));
      o.tri=draw(path([[512,250],[780,700],[240,700]],18));
      const cir=[];for(let i=0;i<=48;i++){const t=i/48*Math.PI*2;cir.push([512+(200+j()/2)*Math.cos(t),512+(200+j()/2)*Math.sin(t)])}o.cir=draw(cir);
      const ell=[];for(let i=0;i<=52;i++){const t=i/52*Math.PI*2;ell.push([512+260*Math.cos(t)+j()/2,512+110*Math.sin(t)+j()/2])}o.ell=draw(ell);
      const sc=[];for(let i=0;i<=50;i++){const t=i/50;sc.push([200+t*600+j()/2,500+Math.sin(t*Math.PI*2)*140+j()/2])}o.curva=draw(sc);
      const ar=[];for(let i=0;i<=40;i++){const t=Math.PI*(1.15+.7*i/40);ar.push([512+300*Math.cos(t)+j()/2,700+300*Math.sin(t)+j()/2])}o.arco=draw(ar);
      o.linea=draw(Array.from({length:30},(_,i)=>[200+i*20+j()/2,300+i*10+j()/2]));return o}""")
    k = {n: (v or {}).get('kind') for n, v in r.items()}
    rc = r['rect'] or {}; rt = r['rot'] or {}; cu = r['cuad'] or {}
    rec(G, '31. Un rectángulo trazado a mano se vuelve rectángulo recto, con su tamaño', k['rect'] == 'rect' and abs(rc.get('ang', 9)) < 1e-9 and abs(rc['hw'] - 210) < 12 and abs(rc['hh'] - 145) < 12 and abs(rc['c']['x'] - 510) < 8, rc)
    rec(G, '31. Un rectángulo inclinado conserva su inclinación, y un casi cuadrado queda cuadrado', k['rot'] == 'rect' and abs(abs(rt.get('ang', 9)) - .5) < .06 and k['cuad'] == 'rect' and cu['hw'] == cu['hh'], (rt, cu))
    rec(G, '31. Un triángulo trazado a mano se vuelve triángulo', k['tri'] == 'tri' and len(r['tri']['p']) == 3, r['tri'])
    rec(G, '31. Una S trazada a mano se vuelve una curva limpia', k['curva'] == 'curve', k)
    rec(G, '31. Círculos, elipses, arcos y líneas se siguen reconociendo igual', k['cir'] == 'circle' and k['ell'] == 'ellipse' and k['arco'] == 'arc' and k['linea'] == 'line', k)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;""" + shape + """const h0=T.hashLayer(T.L(4));
      const cir=[];for(let i=0;i<=48;i++){const t=i/48*Math.PI*2;cir.push([512+150*Math.cos(t),512+150*Math.sin(t)])}draw(cir);
      const pos=c.Hist.pos,h1=T.hashLayer(T.L(4)),val=c.lastValid()&&c.Last.shape.kind==='circle';
      c.ShapeEdit.begin();const on=c.ShapeEdit.on;c.ShapeEdit.drag(1,{x:512+300,y:512});c.ShapeEdit.cancel();const cancela=T.hashLayer(T.L(4))===h1&&c.Hist.pos===pos;
      c.ShapeEdit.begin();c.ShapeEdit.drag(1,{x:512+300,y:512});c.ShapeEdit.drag(0,{x:500,y:520});c.ShapeEdit.done();
      const o={val,on,cancela,nuevo:T.maxAlpha(4,800,520,4),viejo:T.maxAlpha(4,662,512,3),pos:c.Hist.pos===pos,off:!c.ShapeEdit.on};
      c.ShapeEdit.begin();c.Hist.undo();o.undoQuita=T.hashLayer(T.L(4))===h0&&!c.ShapeEdit.on&&!c.Stroke.live;return o}""")
    rec(G, '32. «Editar forma» permite mover y cambiar el tamaño de la forma con asas; «Cancelar» la deja como estaba', r['val'] and r['on'] and r['cancela'] and r['nuevo'] > 100 and r['viejo'] == 0 and r['pos'] and r['off'], r)
    rec(G, '32. Deshacer mientras editas quita la forma completa', r['undoQuita'], r)
    a.E("""async()=>{await T.reset(1024,1024);const c=T.c;c.fitView();await T.settle(1);""" + shape + """draw(Array.from({length:30},(_,i)=>[300+i*15,400]));c.setTool('brush');c.renderOpts&&c.renderOpts()}""")
    a.wait(100); has = a.E("()=>!!document.querySelector('#o-shape')")
    if has:
        a.pg.click('#o-shape'); a.wait(120)
        x, y = a.scr(735, 400); x2, y2 = a.scr(735, 700)
        a.pg.mouse.move(x, y); a.pg.mouse.down(); a.pg.mouse.move(x2, y2, steps=6); a.pg.mouse.up(); a.wait(80)
        listo = a.E("()=>!!document.querySelector('#opts [data-se=ok]')"); a.pg.click('#opts [data-se="ok"]'); a.wait(100)
        r = a.E("()=>({fin:T.maxAlpha(4,735,700,6),antes:T.maxAlpha(4,735,400,3),mid:T.maxAlpha(4,517,550,8),pos:T.c.Hist.pos})")
        rec(G, '32. Con el lápiz o el ratón se arrastra un asa de la forma y «Listo» la fija', listo and r['fin'] > 100 and r['antes'] == 0 and r['mid'] > 100 and r['pos'] == 1, r)
    else:
        rec(G, '32. Con el lápiz o el ratón se arrastra un asa de la forma y «Listo» la fija', False, 'no aparece el botón Editar forma')
    a.E("""async()=>{await T.reset(1024,1024);const c=T.c;for(let k=0;k<3;k++)T.outline(4,150+k*250,400,200,200,8);Object.assign(c.S.fill,{sample:'ref',gap:3,expand:2});c.doc.active=0;c.setTool('fill');c.setColor('#ff8800');c.fitView();await T.settle(2)}""")
    a.mouse_stroke([(250, 500), (500, 500), (750, 500)], steps=10); a.wait(120)
    r = a.E("()=>{const c=T.c,o={a:[T.alpha(0,250,500),T.alpha(0,500,500),T.alpha(0,750,500)],fuera:T.alpha(0,80,80),pos:c.Hist.pos,label:c.Hist.stack[0]&&c.Hist.stack[0].label};c.Hist.undo();o.undo=T.box(0)===null;return o}")
    rec(G, '33. Arrastrar el relleno por varias zonas las rellena todas, sin tocar lo de fuera', r['a'] == [255, 255, 255] and r['fuera'] == 0, r)
    rec(G, '33. Todas las zonas rellenadas al arrastrar cuentan como un solo paso de deshacer', r['pos'] == 1 and r['label'] == 'relleno múltiple' and r['undo'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;for(let k=0;k<3;k++)T.outline(4,150+k*250,200,200,200,8);T.outline(4,300,600,300,300,8);T.clearR(4,590,700,20,60);
      Object.assign(c.S.fill,{sample:'ref',gap:3,expand:2});c.doc.active=0;c.S.color='#7ad9c4';const n=c.autoBase();
      const o={n,a:[T.alpha(0,250,300),T.alpha(0,500,300),T.alpha(0,750,300)],abierta:T.alpha(0,450,750),fuera:T.alpha(0,60,60),bajoLinea:T.alpha(0,152,300),pos:c.Hist.pos};c.Hist.undo();o.undo=T.box(0)===null;
      T.fillRect(0,170,220,160,160,'#ff0000');const n2=c.autoBase();o.n2=n2;o.respeta=T.px(0,250,300)[0]===255&&T.px(0,250,300)[1]===0;
      c.doc.active=4;document.querySelector('#toast').textContent='';o.n3=c.autoBase();o.t=T.toast();return o}""")
    rec(G, '35. «Base automática» rellena de una vez todas las zonas cerradas y deja fuera lo abierto y el exterior', r['n'] == 3 and r['a'] == [255, 255, 255] and r['abierta'] == 0 and r['fuera'] == 0 and r['bajoLinea'] == 255 and r['pos'] == 1 and r['undo'], r)
    rec(G, '35. La base automática no pisa las zonas que ya tienen color, y avisa si eliges la capa de línea', r['n2'] == 2 and r['respeta'] and r['n3'] == 0 and 'capa de color' in r['t'], r)
    a.E("()=>{T.c.setTool('fill')}"); a.wait(60); rec(G, '35. El botón «Base automática» está en las opciones del relleno', a.E("()=>!!document.querySelector('#o-base')"))

# ---------------------------------------------------------------- Tanda 6a
def g_seleccion(a, tag=''):
    G = 'Lazo, transformar y capas' + tag
    print('\n' + G)
    a.E("async()=>{await T.reset(1024,1024);const c=T.c;c.doc.active=0;c.setTool('lasso');c.S.lasso='fill';c.S.lassoPoly=true;c.S.selOp='new';c.setColor('#00aa00');c.fitView();c.renderOpts();await T.settle(2)}")
    pts = [(300, 300), (700, 300), (700, 700), (300, 700)]
    for q in pts:
        x, y = a.scr(*q); a.pg.mouse.click(x, y); a.wait(50)
    mid = a.E("()=>({a:T.alpha(0,500,500),on:T.c.Lasso.polyOn,n:T.c.Lasso.pts.length,ink:T.uiInk(),btn:!!document.querySelector('#o-polyok')})")
    x, y = a.scr(*pts[0]); a.pg.mouse.click(x, y); a.wait(100)
    r = a.E("()=>({a:T.alpha(0,500,500),f:T.alpha(0,800,800),on:T.c.Lasso.polyOn,h:T.c.Hist.pos})")
    rec(G, '36. Lazo por puntos: cada toque marca un punto y al volver al primero se cierra y rellena', mid['a'] == 0 and mid['on'] and mid['n'] == 4 and mid['ink'] > 0 and mid['btn'] and r['a'] == 255 and r['f'] == 0 and not r['on'] and r['h'] == 1, (mid, r))
    for q in [(100, 100), (250, 100), (250, 250)]:
        x, y = a.scr(*q); a.pg.mouse.click(x, y); a.wait(50)
    a.pg.click('#o-polyok'); a.wait(100)
    r = a.E("()=>({a:T.alpha(0,220,140),h:T.c.Hist.pos})")
    a.pg.keyboard.press('l'); x, y = a.scr(900, 900); a.pg.mouse.click(x, y); a.pg.keyboard.press('Escape'); a.wait(60)
    esc_ok = a.E("()=>!T.c.Lasso.polyOn&&!T.c.Lasso.pts")
    rec(G, '36. El botón «Cerrar» termina el lazo por puntos y Esc lo cancela', r['a'] == 255 and r['h'] == 2 and esc_ok, (r, esc_ok))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(0,100,100,800,800,'#3366ff');const h0=T.hashLayer(T.L(0));c.doc.active=0;c.S.lassoPoly=false;c.S.lasso='select';c.S.selOp='add';
      const sq=(x,y,s)=>[{x,y},{x:x+s,y},{x:x+s,y:y+s},{x,y:y+s}];
      c.Lasso.pts=sq(200,200,200);c.lassoEnd();const sinFlotar=!c.Float.cur&&c.Sel.paths.length===1;c.Lasso.pts=sq(600,600,200);c.lassoEnd();c.S.selOp='sub';c.Lasso.pts=sq(250,250,100);c.lassoEnd();
      await T.settle(2);const ink=T.uiInk();const ok=c.Sel.go();const f=c.Float.cur;f.cx+=0;f.cy-=0;const agujero=[T.alpha(0,220,220),T.alpha(0,300,300),T.alpha(0,700,700),T.alpha(0,500,500)];
      f.cy+=0;f.cx+=0;c.Float.cur.cx+=1000;c.Float.changed();c.Float.commit();
      const o={sinFlotar,ink,ok,agujero,queda:[T.alpha(0,220,220),T.alpha(0,300,300),T.alpha(0,700,700),T.alpha(0,500,500)],pos:c.Hist.pos};c.Hist.undo();o.undo=T.hashLayer(T.L(0))===h0;c.S.selOp='new';return o}""")
    rec(G, '36. Con «Sumar» y «Restar» se arma una selección de varios trozos antes de moverla', r['sinFlotar'] and r['ink'] > 0 and r['ok'] and r['agujero'] == [0, 255, 0, 255] and r['queda'] == [0, 255, 0, 255], r)
    rec(G, '36. Mover la selección combinada es un solo paso y Deshacer la devuelve exacta', r['pos'] == 1 and r['undo'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(0,300,350,200,100,'#ff0000');const h0=T.hashLayer(T.L(0));c.doc.active=0;c.Float.begin(T.L(0));c.toggleDistort();const q=c.Float.cur.quad.map(p=>[p.x,p.y]);
      c.Float.cur.quad=[{x:300,y:300},{x:500,y:340},{x:500,y:460},{x:300,y:500}];c.Float.changed();c.Float.commit();
      const fila=T.L(0).ctx.getImageData(310,400,180,1).data;let huecos=0;for(let i=3;i<fila.length;i+=4)if(fila[i]<250)huecos++;
      const o={q,dentro:[T.alpha(0,320,320),T.alpha(0,480,440),T.alpha(0,400,400)],fuera:[T.alpha(0,480,320),T.alpha(0,480,480),T.alpha(0,290,400)],huecos,color:T.px(0,400,400)};c.Hist.undo();o.undo=T.hashLayer(T.L(0))===h0;return o}""")
    rec(G, '37. «Distorsionar» deforma la imagen moviendo cada esquina por separado, sin costuras', r['q'] == [[300, 350], [500, 350], [500, 450], [300, 450]] and r['dentro'] == [255, 255, 255] and r['fuera'] == [0, 0, 0] and r['huecos'] == 0 and r['color'][0] > 250 and r['color'][1] < 5 and r['undo'], r)
    a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,300,350,200,100,'#ff0000');T.c.doc.active=0;T.c.fitView();await T.settle(1);T.c.setTool('transform')}"); a.wait(100)
    a.pg.click('[data-x="quad"]'); a.wait(100)
    x, y = a.scr(500, 350); x2, y2 = a.scr(600, 250); a.pg.mouse.move(x, y); a.pg.mouse.down(); a.pg.mouse.move(x2, y2, steps=5); a.pg.mouse.up(); a.wait(80)
    q1 = a.E("()=>({q:T.c.Float.cur.quad.map(p=>[Math.round(p.x),Math.round(p.y)]),on:document.querySelector('[data-x=quad]').classList.contains('on')})")
    a.pg.click('[data-x="reset"]'); a.wait(60); q2 = a.E("()=>T.c.Float.cur.quad"); a.pg.click('[data-x="cancel"]')
    rec(G, '37. En pantalla se arrastra una esquina para distorsionar y «Restablecer» quita la distorsión', q1['on'] and abs(q1['q'][1][0] - 600) <= 2 and abs(q1['q'][1][1] - 250) <= 2 and q1['q'][0] == [300, 350] and q2 is None, (q1, q2))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(0,300,350,200,100,'#ff0000');c.doc.active=0;await c.Clip.copy();const dims=[c.Clip.c.width,c.Clip.c.height];
      c.doc.active=3;await c.Clip.paste();const fl=!!c.Float.cur;c.Float.commit();const b=T.box(3);c.Clip.c=null;
      await T.reset(1024,1024);c.doc.active=4;await c.Clip.paste();c.Float.commit();const b2=T.box(4),col=b2?T.px(4,b2.x+b2.w/2,b2.y+b2.h/2):null;return{dims,fl,b,b2,col}}""")
    rec(G, '38. Lo copiado de una capa se pega en otra capa con el mismo tamaño', r['dims'] == [200, 100] and r['fl'] and r['b'] and r['b']['w'] == 200 and r['b']['h'] == 100, r)
    rec(G, '38. Lo copiado se conserva y se puede pegar en otro personaje', r['b2'] and r['b2']['w'] == 200 and r['col'][0] > 250 and r['col'][3] == 255, r)
    a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,300,350,200,100,'#00aa00');T.c.doc.active=0;T.c.setTool('brush')}")
    a.pg.keyboard.press('Control+c'); a.wait(250); a.E("()=>{T.c.doc.active=3}"); a.pg.keyboard.press('Control+v'); a.wait(250)
    fl = a.E("()=>!!T.c.Float.cur"); a.pg.keyboard.press('Enter'); a.wait(80)
    rec(G, '38. Ctrl o ⌘ + C y V copian y pegan', fl and a.E("()=>!!T.box(3)"), fl)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;for(let i=0;i<5;i++)T.fillRect(i,100+i*120,100+i*120,300,300,['#f00','#0f0','#00f','#ff0','#0ff'][i]);c.doc.layers.forEach(l=>{l.clip=false;l.blend='source-over';l.opacity=1});c.fullRecompose();
      const ids=c.doc.layers.map(l=>l.id);c.Layers.moveTo(4,1);const o={orden:c.doc.layers.map(l=>ids.indexOf(l.id)),act:c.doc.active,dif:T.diffComp().max};c.Hist.undo();o.undo=c.doc.layers.map(l=>ids.indexOf(l.id)).join('')==='01234';return o}""")
    rec(G, '39. Una capa se puede mover varios puestos de una vez y el dibujo se recompone bien', r['orden'] == [0, 4, 1, 2, 3] and r['act'] == 1 and r['dif'] <= 2 and r['undo'], r)
    a.E("async()=>{await T.reset(1024,1024);window.__ids=T.c.doc.layers.map(l=>l.id)}")
    a.pg.click('#t-layers'); a.wait(200)
    bb = a.E("()=>{const r=document.querySelector('canvas[data-th=\"4\"]').getBoundingClientRect(),r2=document.querySelector('canvas[data-th=\"2\"]').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r2.top+r2.height/2]}")
    a.pg.mouse.move(bb[0], bb[1]); a.pg.mouse.down(); a.pg.mouse.move(bb[0], (bb[1] + bb[2]) / 2, steps=4); a.pg.mouse.move(bb[0], bb[2] + 4, steps=4); a.wait(60)
    drag = a.E("()=>!!document.querySelector('.lr.dragging')"); a.pg.mouse.up(); a.wait(150)
    r = a.E("()=>({orden:T.c.doc.layers.map(l=>window.__ids.indexOf(l.id)),h:T.c.Hist.pos})"); a.pg.keyboard.press('Escape')
    rec(G, '39. En el panel de capas se arrastra la miniatura para cambiar el orden', drag and r['orden'] == [0, 1, 4, 2, 3] and r['h'] == 1, (drag, r))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(4,300,300,200,200,'#3366ff');c.doc.active=4;c.Layers.set('locked',true,'candado de capa');const h0=T.hashLayer(T.L(4)),p0=c.Hist.pos;document.querySelector('#toast').textContent='';
      c.setTool('fill');c.doFill(100,100);const t=T.toast();c.S.lasso='fill';c.Lasso.pts=[{x:50,y:50},{x:400,y:50},{x:400,y:400}];c.lassoEnd();const fl=c.Float.begin(T.L(4));c.Layers.clear();c.Layers.mergeDown();const mg=c.Magic.open();c.Layers.del();c.placePart('ojos');await c.Clip.paste();
      const o={t,igual:T.hashLayer(T.L(4))===h0,pos:c.Hist.pos===p0,fl,mg,n:c.doc.layers.length,flota:!!c.Float.cur};
      await c.Store.saveNow();const id=c.doc.id;await c.showGallery();await c.openProject(id);await T.settle(1);o.guardado=c.doc.layers[4].locked===true;
      c.doc.active=4;c.Layers.set('locked',false,'candado de capa');c.doFill(100,100);o.libre=T.alpha(4,100,100)===255;c.Hist.undo();c.Hist.undo();o.undoCandado=c.doc.layers[4].locked===true;return o}""")
    rec(G, '40. Una capa con candado no admite relleno, lazo, transformar, vaciar, combinar, eliminar ni pegar', 'bloqueada' in r['t'] and r['igual'] and r['pos'] and r['fl'] is False and r['mg'] is False and r['n'] == 5 and not r['flota'], r)
    rec(G, '40. El candado se guarda con el personaje, se puede quitar y también deshacer', r['guardado'] and r['libre'] and r['undoCandado'], r)
    a.E("async()=>{await T.reset(1024,1024);const c=T.c;c.doc.active=4;c.Layers.set('locked',true,'candado');c.setTool('brush');T.setBrush('tinta');c.fitView();await T.settle(1)}")
    a.mouse_stroke([(300, 300), (600, 600)]); a.wait(80)
    r = a.E("()=>({b:T.box(4),t:T.toast()})")
    a.pg.click('#t-layers'); a.wait(200); icon = a.E("()=>!!document.querySelector('.lr.act .ln svg')&&document.querySelector('.lr.act .lt').textContent.includes('Bloqueada')"); a.pg.keyboard.press('Escape')
    rec(G, '40. Al intentar dibujar en una capa con candado no pasa nada y la app lo avisa; la capa muestra el candado', r['b'] is None and 'bloqueada' in r['t'] and icon, (r, icon))

# ---------------------------------------------------------------- Tanda 6b
def g_color(a, tag=''):
    G = 'Color y pintura mágica' + tag
    def abrir_color():
        a.E("()=>{if(T.c.Pop.open!=='color')T.c.Pop.show('color',document.querySelector('#t-color'))}"); a.wait(200)
    print('\n' + G)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;c.UP.length=0;localStorage.removeItem('criatura.upals');const n0=c.allPals().length;c.S.recent=['#112233','#445566'];
      const p=c.palNew('Mi paleta',c.S.recent);const o={n:c.allPals().length-n0,sel:c.S.palette===n0,cols:p.colors,ls:JSON.parse(localStorage.getItem('criatura.upals')).length};
      T.fillRect(0,0,0,1024,512,'#e0527a');T.fillRect(0,0,512,1024,512,'#3a86ff');c.fullRecompose();const q=c.palFromDrawing();
      const near=(h,t)=>{const a=parseInt(h.slice(1),16),b=parseInt(t.slice(1),16);return Math.abs((a>>16)-(b>>16))+Math.abs(((a>>8)&255)-((b>>8)&255))+Math.abs((a&255)-(b&255))<24};
      o.dib={n:q.colors.length,rosa:q.colors.some(h=>near(h,'#e0527a')),azul:q.colors.some(h=>near(h,'#3a86ff')),name:q.name};return o}""")
    rec(G, '41. Se crea una paleta propia con los colores recientes y queda guardada', r['n'] == 1 and r['sel'] and r['cols'] == ['#112233', '#445566'] and r['ls'] == 1, r)
    rec(G, '41. «Desde el dibujo» arma una paleta con los colores principales de la imagen', r['dib']['n'] >= 2 and r['dib']['rosa'] and r['dib']['azul'], r['dib'])
    a.E("()=>{const c=T.c;c.S.palette=c.allPals().length-2;c.setColor('#abcdef')}")
    abrir_color()
    a.pg.click('#c-sw [data-padd]'); a.wait(80); n1 = a.E("()=>T.c.UP[0].colors.length")
    a.pg.click('#c-pedit [data-pq]'); a.wait(80); n2 = a.E("()=>T.c.UP[0].colors.length")
    a.pg.click('#c-pals [data-pn]'); a.wait(150); a.pg.fill('#dlg-in', 'Otra'); a.pg.click('#dlg-ok'); a.wait(150)
    n3 = a.E("()=>T.c.UP.map(p=>p.name)")
    a.E("()=>{if(T.c.Pop.open!=='color')T.c.Pop.show('color',document.querySelector('#t-color'))}"); a.wait(200); a.pg.click('#c-pedit [data-pd]'); a.wait(150); a.pg.click('#dlg-ok'); a.wait(150)
    n4 = a.E("()=>({n:T.c.UP.map(p=>p.name),fijas:T.c.allPals().length-T.c.UP.length})")
    rec(G, '41. En el panel de color se añaden y quitan colores de la paleta, se crean paletas y se eliminan', n1 == 3 and n2 == 2 and 'Otra' in n3 and 'Otra' not in n4['n'] and n4['fijas'] == 9, (n1, n2, n3, n4))
    r = a.E("""()=>{const c=T.c,hue=h=>{const n=parseInt(h.slice(1),16),r=(n>>16)/255,g=((n>>8)&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let x=0;if(d){if(mx===r)x=((g-b)/d)%6;else if(mx===g)x=(b-r)/d+2;else x=(r-g)/d+4;x*=60;if(x<0)x+=360}return x};
      const base='#e0527a',h0=hue(base),df=(a,b)=>Math.abs(((a-b+540)%360)-180);const cp=c.harmSet(base,'comp'),tr=c.harmSet(base,'tri'),an=c.harmSet(base,'ana'),te=c.harmSet(base,'tet');
      return{comp:df(hue(cp[1]),h0+180)<3&&cp[0]===base,tri:df(hue(tr[1]),h0+120)<3&&df(hue(tr[2]),h0+240)<3,ana:df(hue(an[0]),h0-30)<3&&df(hue(an[2]),h0+30)<3,tet:te.length===8}}""")
    rec(G, '42. Las armonías calculan el complementario, los análogos, la tríada y la tétrada del color', r['comp'] and r['tri'] and r['ana'] and r['tet'], r)
    a.E("()=>{T.c.setColor('#e0527a')}"); abrir_color(); a.pg.click('#c-harm [data-h="tri"]'); a.wait(80)
    sw = a.E("()=>[...document.querySelectorAll('#c-harmsw button')].map(b=>b.dataset.c)")
    a.pg.click('#c-harmsw button >> nth=1'); a.wait(80)
    col = a.E("()=>({c:T.c.S.color,h:JSON.parse(localStorage.getItem('criatura.harm'))})"); a.pg.keyboard.press('Escape')
    rec(G, '42. En el panel de color se elige el tipo de armonía y tocar un tono lo usa', len(sw) == 6 and col['c'] == sw[1] and col['h'] == 'tri', (sw, col))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(0,200,200,400,400,'#ff0000');T.stroke(T.line(100,100,900,100),{brush:'tinta',layer:4});await c.Store.saveNow();
      const i=await c.Vars.add('Azul');T.L(0).ctx.fillStyle='#0000ff';T.L(0).ctx.fillRect(200,200,400,400);T.L(0).ver++;c.fullRecompose();T.stroke(T.line(100,900,900,900),{brush:'tinta',layer:4});
      await c.Vars.go(0);const o={i,rojo:T.px(0,400,400),linea:T.maxAlpha(4,500,900,6),hist:c.Hist.pos};await c.Vars.go(1);o.azul=T.px(0,400,400);
      await c.Store.saveNow();const id=c.doc.id;await c.showGallery();await c.openProject(id);await T.settle(1);const d=await c.Vars.load();o.guardadas=d.list.map(v=>v.name);o.cur=d.cur;o.abre=T.px(0,400,400);
      const bk=await c.galleryBackup();await c.DB.del('meta',id);await c.DB.del('data',id);await c.DB.del('kv','var:'+id);await c.galleryRestore(new File([bk.blob],'r'));const v=await c.DB.kget('var:'+id,null);o.resp=v&&v.list.length;return o}""")
    rec(G, '44. Cada variante de color guarda sus propios colores y se alterna entre ellas sin perder ninguna', r['i'] == 1 and r['rojo'] == [255, 0, 0, 255] and r['azul'] == [0, 0, 255, 255], r)
    rec(G, '44. La línea se comparte entre variantes; las variantes se guardan con el personaje y entran en el respaldo', r['linea'] > 100 and r['guardadas'] == ['Original', 'Azul'] and r['cur'] == 1 and r['abre'] == [0, 0, 255, 255] and r['resp'] == 2, r)
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="vars"]'); a.wait(400)
    t = a.E("()=>document.querySelector('#modal').innerText"); a.pg.click('#modal [data-vg="0"]'); a.wait(500)
    r = a.E("()=>({px:T.px(0,400,400),t:document.querySelector('#modal').innerText})"); a.E("()=>document.querySelector('#modal [data-close]').click()")
    rec(G, '44. La ventana de variantes lista cada una y «Activar» cambia los colores del personaje', 'Azul' in t and 'Original' in t and r['px'] == [255, 0, 0, 255], (t[:60], r['px']))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;T.fillRect(0,100,100,300,300,'#ff0000');T.fillRect(0,500,100,300,300,'#0000ff');T.fillRect(0,100,500,300,300,'#f01010');const h0=T.hashLayer(T.L(0));c.doc.active=0;c.S.magicTarget='layer';
      c.openMagic();c.Magic.scope='one';const sin=()=>{c.Magic.apply.length;return 0};document.querySelector('#mg-h').value=120;c.Magic.preview(120,0,0);await T.settle(3);const antes=T.hashLayer(T.L(0))===h0;
      c.Magic.pick(250,250);await T.settle(3);const o={antes,rojo:T.px(0,250,250),parecido:T.px(0,250,650),azul:T.px(0,650,250)};
      c.S.color='#22cc88';c.Magic.sel.to=true;c.Magic.sel.tol=4;c.Magic.refresh();await T.settle(3);o.fijo=T.px(0,250,250);o.fueraTol=T.px(0,250,650);
      c.Magic.apply();c.closeMagic();o.pos=c.Hist.pos;o.final=[T.px(0,250,250),T.px(0,650,250)];c.Hist.undo();o.undo=T.hashLayer(T.L(0))===h0;return o}""")
    rec(G, '45. «Solo un color» cambia el color que tocas (y los muy parecidos) y deja intactos los demás', r['antes'] and r['rojo'][1] > 90 and r['rojo'][0] < 40 and r['parecido'][1] > 90 and r['parecido'][0] < 40 and r['azul'] == [0, 0, 255, 255], r)
    rec(G, '45. Se puede llevar ese color exactamente al color actual, con el parecido que elijas, y deshacer', r['fijo'] == [34, 204, 136, 255] and r['fueraTol'] == [240, 16, 16, 255] and r['pos'] == 1 and r['final'] == [[34, 204, 136, 255], [0, 0, 255, 255]] and r['undo'], r)
    a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,100,100,300,300,'#ff0000');T.fillRect(0,500,100,300,300,'#0000ff');T.c.doc.active=0;T.c.fitView();await T.settle(1)}")
    a.pg.click('#t-magic'); a.wait(200); a.pg.click('#mg-scope [data-v="one"]'); a.wait(80)
    libre = a.E("()=>{const r=document.querySelector('#sheet-magic').getBoundingClientRect(),d=document.querySelector('#doc').getBoundingClientRect();return(r.top-d.top)/(d.bottom-d.top)}")
    rec(G, '45. Mientras eliges el color, la ventana se encoge y deja ver la mayor parte del dibujo', libre > .6, f'{libre:.2f} del lienzo visible')
    x, y = a.scr(650, 250); a.pg.mouse.click(x, y); a.wait(120)
    a.E("()=>{const i=document.querySelector('#mg-h');i.value=-120;i.dispatchEvent(new Event('input',{bubbles:true}))}"); a.wait(250)
    r = a.E("()=>({sw:document.querySelector('#mg-pick').style.background,azul:T.px(0,650,250),rojo:T.px(0,250,250),vis:!document.querySelector('#mg-one').hidden})")
    a.pg.click('#mg-cancel')
    rec(G, '45. En la ventana de pintura mágica se toca el color en el dibujo y solo ese cambia', r['vis'] and r['sw'] != 'transparent' and r['rojo'] == [255, 0, 0, 255] and r['azul'][2] < 100, r)

def g_extra(a, tag=''):
    G = 'Piezas, guías, simetría, referencia y exportación' + tag
    print('\n' + G)
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;await c.DB.kset('parts',[]);c.UParts.list=null;T.fillEllipse(0,300,300,80,50,'#ff8fab');c.doc.active=0;
      const b=c.contentBox(T.L(0)),src=document.createElement('canvas');src.width=b.w;src.height=b.h;src.getContext('2d').drawImage(T.L(0).canvas,b.x,b.y,b.w,b.h,0,0,b.w,b.h);
      const p=await c.UParts.add(src,'Mejilla');c.UParts.list=null;const l=await c.UParts.load();c.doc.active=4;const ok=await c.placeUserPart(p.id);const fl=!!c.Float.cur;c.Float.commit();const bx=T.box(4);
      const o={n:l.length,name:l[0].name,w:l[0].w,ok,fl,bx,col:bx?T.px(4,bx.x+bx.w/2,bx.y+bx.h/2):null};return o}""")
    rec(G, '46. Una parte del dibujo se guarda como pieza propia y se coloca en otra capa lista para mover', r['n'] == 1 and r['name'] == 'Mejilla' and r['w'] == 160 and r['ok'] and r['fl'] and r['bx'] and r['bx']['w'] == 160 and r['bx']['h'] == 100 and r['col'][0] == 255, r)
    a.pg.click('#b-parts'); a.wait(400)
    ui = a.E("()=>({mine:document.querySelectorAll('#p-mine [data-up]').length,save:!!document.querySelector('#p-save')})")
    a.pg.click('#p-mine [data-updel]'); a.wait(300); n = a.E("async()=>{T.c.UParts.list=null;return(await T.c.UParts.load()).length}"); a.pg.keyboard.press('Escape')
    rec(G, '46. «Mis piezas» aparece en el panel de piezas y se pueden eliminar', ui['mine'] == 1 and ui['save'] and n == 0, (ui, n))
    r = a.E("""async()=>{await T.reset(1024,1024,'chibi');const c=T.c;const ok=c.GEdit.begin();const H=c.GEdit.handles();const h0=H.find(h=>h.si===0&&h.hi===0),h1=H.find(h=>h.si===0&&h.hi===1);
      c.GEdit.drag(h0,{x:h0.x+200,y:h0.y+100});const H2=c.GEdit.handles(),h1b=H2.find(h=>h.si===0&&h.hi===1);c.GEdit.drag(h1b,{x:h1b.x+60,y:h1b.y});
      const s=c.doc.guide.custom[0],orig=c.GUIDES.chibi.s[0];c.GEdit.done();await c.Store.saveNow();const id=c.doc.id;
      c.stampGuides();const cx=s[1]*1024,cy=s[2]*1024,rr=s[3]*1024;const tinta=T.maxAlpha(3,cx+rr,cy,4),vieja=T.maxAlpha(3,orig[1]*1024+orig[3]*1024,orig[2]*1024,2);
      await c.showGallery();await c.openProject(id);await T.settle(1);const guard=c.doc.guide.custom&&Math.abs(c.doc.guide.custom[0][1]-s[1])<1e-9;
      c.GEdit.reset();return{ok,movido:Math.abs(s[1]-orig[1]-200/1024)<1e-6&&Math.abs(s[2]-orig[2]-100/1024)<1e-6,radio:Math.abs(s[3]-orig[3]-60/1024)<1e-6,tinta,vieja,guard,reset:c.doc.guide.custom===null,intacta:c.GUIDES.chibi.s[0][1]===orig[1]}}""")
    rec(G, '47. Cada forma de las guías se mueve y se escala con sus puntos, sin alterar la plantilla original', r['ok'] and r['movido'] and r['radio'] and r['intacta'], r)
    rec(G, '47. Las guías ajustadas se guardan con el personaje, se copian así al Boceto y se pueden restablecer', r['tinta'] > 60 and r['vieja'] == 0 and r['guard'] and r['reset'], r)
    a.E("async()=>{await T.reset(1024,1024,'chibi');T.c.fitView();await T.settle(1)}")
    a.pg.click('#b-guides'); a.wait(200); a.pg.click('#g-edit'); a.wait(200)
    bar = a.E("()=>({listo:!!document.querySelector('#opts [data-ge=ok]'),ink:T.guideInk().n})")
    h = a.E("()=>{const h=T.c.GEdit.handles().find(h=>h.si===3&&h.hi===0);const s=T.c.toScr(h.x,h.y);return[s.x,s.y,h.x,h.y]}")
    a.pg.mouse.move(h[0], h[1]); a.pg.mouse.down(); a.pg.mouse.move(h[0] + 40, h[1] + 30, steps=4); a.pg.mouse.up(); a.wait(80)
    mv = a.E("()=>{const h=T.c.GEdit.handles().find(h=>h.si===3&&h.hi===0);return[h.x,h.y]}"); a.pg.click('#opts [data-ge="ok"]'); a.wait(80)
    rec(G, '47. En pantalla se arrastra un punto de la guía y «Listo» termina la edición', bar['listo'] and bar['ink'] > 50 and mv[0] > h[2] + 10 and mv[1] > h[3] + 10 and not a.E("()=>T.c.GEdit.on"), (bar, h, mv))
    r = a.E("""async()=>{const c=T.c,o={};const run=async(mode,extra)=>{await T.reset(1024,1024);c.S.sym=true;c.S.symMode=mode;c.S.symN=6;c.S.symC={x:.5,y:.5};c.S.symA=0;if(extra)extra();T.stroke([[300,200,.8],[340,240,.8]],{brush:'rotulador',layer:4});return(x,y)=>T.maxAlpha(4,x,y,6)};
      let a=await run('v');o.v=[a(320,220),a(704,220),a(320,804)];
      a=await run('h');o.h=[a(320,220),a(320,804),a(704,220)];
      a=await run('q');o.q=[a(320,220),a(704,220),a(320,804),a(704,804)];
      a=await run('r');const rot=k=>{const t=2*Math.PI*k/6,dx=320-512,dy=220-512;return[512+dx*Math.cos(t)-dy*Math.sin(t),512+dx*Math.sin(t)+dy*Math.cos(t)]};o.r=[0,1,2,3,4,5].map(k=>a(...rot(k)));
      a=await run('v',()=>{c.S.symC={x:.4,y:.5}});o.centro=[a(320,220),a(2*409.6-320,220),a(704,220)];
      await T.reset(1024,1024);c.S.sym=true;c.S.symMode='h';c.doc.active=0;c.S.lasso='fill';c.Lasso.pts=[{x:300,y:100},{x:500,y:100},{x:500,y:250}];c.lassoEnd();o.lazo=[T.alpha(0,450,150),T.alpha(0,450,1024-150)];
      T.outline(4,100,600,200,200,8);T.outline(4,100,224,200,200,8);Object.assign(c.S.fill,{sample:'ref',gap:2,expand:1});c.doFill(200,700);o.rell=[T.alpha(0,200,700),T.alpha(0,200,324)];
      c.S.sym=true;c.S.symMode='v';c.S.symA=0;c.S.symC={x:.5,y:.5};const M=c.symMats()[0];o.exacta=M.a===-1&&M.b===0&&M.d===1&&M.e===1024;c.S.sym=false;return o}""")
    rec(G, '48. Simetría horizontal y de cuatro lados: el trazo se repite donde corresponde', r['v'][1] > 100 and r['v'][2] == 0 and r['h'][1] > 100 and r['h'][2] == 0 and min(r['q']) > 100, r)
    rec(G, '48. Simetría radial de 6 sectores y eje movido de lugar', min(r['r']) > 100 and r['centro'][1] > 100 and r['centro'][2] == 0 and r['exacta'], r)
    rec(G, '48. El lazo y el relleno también siguen la simetría elegida', r['lazo'] == [255, 255] and r['rell'] == [255, 255], r)
    a.E("async()=>{await T.reset(1024,1024);const c=T.c;c.S.symMode='v';c.S.symC={x:.5,y:.5};c.S.symA=0;c.setTool('brush');c.fitView();await T.settle(1)}")
    a.pg.click('#b-sym'); a.wait(120); chip = a.E("()=>!!document.querySelector('#o-sym')")
    a.pg.click('#o-sym'); a.wait(150); a.pg.click('#sy-mode [data-v="r"]'); a.wait(80); a.pg.fill('#sy-n', '8'); a.pg.dispatch_event('#sy-n', 'input'); a.pg.dispatch_event('#sy-n', 'change'); a.wait(80)
    st = a.E("()=>({m:T.c.S.symMode,n:T.c.S.symN,mats:T.c.symMats().length,chip:document.querySelector('#o-sym').innerText,ink:T.guideInk().n})")
    a.pg.click('#o-sym'); a.wait(120); a.pg.click('#sy-move'); a.wait(100)
    x, y = a.scr(300, 400); a.pg.mouse.move(x, y); a.pg.mouse.down(); x2, y2 = a.scr(350, 450); a.pg.mouse.move(x2, y2, steps=3); a.pg.mouse.up(); a.wait(100)
    cc = a.E("()=>({c:T.c.S.symC,on:T.c.SymEdit.on,h:T.c.Hist.pos})")
    a.pg.click('#b-sym'); a.E("()=>{const c=T.c;c.S.symMode='v';c.S.symC={x:.5,y:.5};c.S.symA=0;['symMode','symC','symA','symN'].forEach(k=>localStorage.removeItem('criatura.'+k))}")
    rec(G, '48. El panel de simetría cambia el tipo y los sectores, y «Mover el centro» coloca el eje arrastrando', chip and st['m'] == 'r' and st['n'] == 8 and st['mats'] == 7 and '×8' in st['chip'] and st['ink'] > 0 and abs(cc['c']['x'] - 350 / 1024) < .004 and abs(cc['c']['y'] - 450 / 1024) < .004 and not cc['on'] and cc['h'] == 0, (st, cc))
    r = a.E("""async()=>{await T.reset(1024,1024);const c=T.c;await c.Store.saveNow();const cv=document.createElement('canvas');cv.width=400;cv.height=300;const x=cv.getContext('2d');x.fillStyle='#22aa66';x.fillRect(0,0,200,300);x.fillStyle='#aa2266';x.fillRect(200,0,200,300);
      const blob=await new Promise(r=>cv.toBlob(r,'image/png'));const ok=await c.RefWin.setImage(new File([blob],'ref.png',{type:'image/png'}));await T.settle(2);
      const el=document.querySelector('#refwin'),r0=el.getBoundingClientRect();return{ok,vis:!el.hidden,w:r0.width,cw:document.querySelector('#rw-cv').width}}""")
    bb = a.E("()=>{const r=document.querySelector('#rw-cv').getBoundingClientRect();return[r.left,r.top,r.width,r.height]}")
    a.pg.mouse.click(bb[0] + bb[2] * .75, bb[1] + bb[3] * .5); a.wait(100); c1 = a.E("()=>T.c.S.color")
    a.pg.mouse.click(bb[0] + bb[2] * .25, bb[1] + bb[3] * .5); a.wait(100); c2 = a.E("()=>T.c.S.color")
    hb = a.E("()=>{const r=document.querySelector('#refwin .rw-h').getBoundingClientRect();return[r.left+40,r.top+r.height/2]}")
    a.pg.mouse.move(hb[0], hb[1]); a.pg.mouse.down(); a.pg.mouse.move(hb[0] + 120, hb[1] + 60, steps=3); a.pg.mouse.up(); a.wait(300)
    p2 = a.E("()=>{const r=document.querySelector('#refwin').getBoundingClientRect();return[r.left,r.top]}")
    rec(G, '49. La referencia flotante muestra la imagen y tocarla toma el color de ese punto', r['ok'] and r['vis'] and r['cw'] == 400 and c1 == '#aa2266' and c2 == '#22aa66', (r, c1, c2))
    r2 = a.E("""async()=>{const c=T.c,id=c.doc.id;await c.showGallery();const oculta=document.querySelector('#refwin').hidden;await c.openProject(id);await T.sleep(400);const el=document.querySelector('#refwin'),rr=el.getBoundingClientRect();
      const o={oculta,vuelve:!el.hidden,x:rr.left,y:rr.top,px:Array.from(document.querySelector('#rw-cv').getContext('2d').getImageData(300,150,1,1).data)};document.querySelector('#rw-x').click();o.cerrada=el.hidden;c.RefWin.toggle();o.reabre=!el.hidden;return o}""")
    rec(G, '49. La ventana se mueve, se oculta en la galería y vuelve con su imagen y su lugar al reabrir el personaje', abs(p2[0] - 210) < 3 and r2['oculta'] and r2['vuelve'] and abs(r2['x'] - p2[0]) < 2 and r2['px'][:3] == [170, 34, 102] and r2['cerrada'] and r2['reabre'], (p2, r2))
    a.E("()=>{document.querySelector('#rw-x').click()}")
    r = a.E("""async()=>{await T.reset(1024,768);const c=T.c;T.fillRect(0,200,100,400,300,'#ff0000');T.fillRect(1,300,200,400,300,'#8080ff');T.stroke(T.line(150,500,800,500),{brush:'tinta',layer:4});c.doc.layers[3].visible=false;c.doc.layers[2].name='Brillos ñ';c.fullRecompose();
      const b64=async b=>{const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
      const dims=async b=>{const bm=await createImageBitmap(b);return[bm.width,bm.height]};
      const o={};let e=await c.exportBuild({fmt:'png',scale:.5});o.mitad=[e.w,e.h,e.name,await dims(e.blob)];
      e=await c.exportBuild({fmt:'png',scale:2});o.doble=[e.w,e.h];
      e=await c.exportBuild({fmt:'pngt',scale:1,crop:true,margin:0});o.rec=[e.w,e.h];const bm=await createImageBitmap(e.blob),cv=document.createElement('canvas');cv.width=bm.width;cv.height=bm.height;cv.getContext('2d').drawImage(bm,0,0);o.esq=cv.getContext('2d').getImageData(bm.width-2,1,1,1).data[3];
      e=await c.exportBuild({fmt:'jpg',scale:1});o.jpg=[e.blob.type,e.name];
      e=await c.exportBuild({fmt:'psd'});o.psd=await b64(e.blob);o.psdName=e.name;
      e=await c.exportBuild({fmt:'zip'});o.zip=await b64(e.blob);
      let ub=null;for(const l of c.doc.layers)if(l.visible){const b=c.contentBox(l);if(b){if(!ub)ub={...b};else{const x=Math.min(ub.x,b.x),y=Math.min(ub.y,b.y);ub={x,y,w:Math.max(ub.x+ub.w,b.x+b.w)-x,h:Math.max(ub.y+ub.h,b.y+b.h)-y}}}}o.union=[ub.w,ub.h];
      o.capas=c.doc.layers.map(l=>({n:l.name,b:c.contentBox(l),op:l.opacity,bl:l.blend,cl:l.clip,v:l.visible}));o.px=Array.from(T.L(0).ctx.getImageData(400,250,1,1).data);
      const fl=c.flatten(true);o.comp=Array.from(fl.getContext('2d').getImageData(350,250,1,1).data);return o}""")
    rec(G, '50. Exportar al 50 % y al 200 % entrega la imagen con ese tamaño', r['mitad'][:2] == [512, 384] and r['mitad'][3] == [512, 384] and '50%' in r['mitad'][2] and r['doble'] == [2048, 1536], (r['mitad'], r['doble']))
    rec(G, '50. «Recortar al contenido» entrega solo la zona dibujada, y sin papel queda transparente', r['rec'] == r['union'] and r['rec'][0] < 1024 and r['rec'][1] < 768 and r['esq'] == 0, (r['rec'], r['union'], r['esq']))
    rec(G, '50. También se exporta en JPG', r['jpg'][0] == 'image/jpeg' and r['jpg'][1].endswith('.jpg'), r['jpg'])
    import base64, io, zipfile
    try:
        from psd_tools import PSDImage
        psd = PSDImage.open(io.BytesIO(base64.b64decode(r['psd'])))
        Ls = list(psd)
        names = [l.name for l in Ls]
        ok_names = names == [c['n'] for c in r['capas']]
        modes = [str(l.blend_mode).split('.')[-1].lower() for l in Ls]
        ok_meta = psd.width == 1024 and psd.height == 768 and modes == ['normal', 'multiply', 'screen', 'normal', 'normal'] and [l.opacity for l in Ls] == [round(c['op'] * 255) for c in r['capas']] and [bool(l.clipping) for l in Ls] == [c['cl'] for c in r['capas']] and [l.visible for l in Ls] == [c['v'] for c in r['capas']]
        b0 = r['capas'][0]['b']; bb0 = Ls[0].bbox
        ok_box = tuple(bb0) == (b0['x'], b0['y'], b0['x'] + b0['w'], b0['y'] + b0['h']) and Ls[2].bbox == (0, 0, 0, 0)
        arr = Ls[0].numpy(); px = [int(round(v * 255)) for v in arr[250 - b0['y'], 400 - b0['x']]]
        comp = psd.numpy(); cpx = [int(round(v * 255)) for v in comp[250, 350]]
        ln = Ls[4].numpy(); lb = r['capas'][4]['b']; mid = [int(round(v * 255)) for v in ln[500 - lb['y'], 500 - lb['x']]]
        rec(G, '50. El PSD se abre con un lector de Photoshop y conserva las 5 capas con sus nombres (también con ñ)', ok_names and r['psdName'].endswith('.psd'), names)
        rec(G, '50. El PSD conserva el modo de fusión, la opacidad, el recorte y la visibilidad de cada capa', ok_meta, (modes, [l.opacity for l in Ls]))
        rec(G, '50. En el PSD los píxeles de cada capa y de la imagen combinada son exactos', ok_box and px == r['px'] and cpx == r['comp'] and mid[3] == 255, (tuple(bb0), px, cpx, mid))
    except Exception as e:
        rec(G, '50. El PSD se abre con un lector de Photoshop', False, repr(e)[:200])
    try:
        z = zipfile.ZipFile(io.BytesIO(base64.b64decode(r['zip'])))
        bad = z.testzip(); nm = z.namelist()
        png_ok = all(z.read(n)[:8] == b'\x89PNG\r\n\x1a\n' for n in nm)
        rec(G, '50. El ZIP trae una imagen PNG por capa más la combinada, sin errores de archivo', bad is None and len(nm) == 6 and nm[0] == '01 Color base.png' and nm[-1] == 'Combinado.png' and png_ok and any('ñ' in n for n in nm), nm)
    except Exception as e:
        rec(G, '50. El ZIP trae una imagen PNG por capa más la combinada', False, repr(e)[:200])
    a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,200,100,400,300,'#ff0000')}")
    a.pg.click('#t-menu'); a.wait(150); a.pg.click('[data-act="export"]'); a.wait(200)
    a.pg.click('#ex-fmt [data-v="psd"]'); a.wait(60); hid = a.E("()=>document.querySelector('#ex-img').hidden")
    if a.eng != 'webkit':
        with a.pg.expect_download() as dl:
            a.pg.click('#ex-go')
        rec(G, '50. La ventana «Exportar» entrega el archivo en el formato elegido', hid and dl.value.suggested_filename.endswith('.psd'), dl.value.suggested_filename)
    else:
        a.E("()=>document.querySelector('#modal [data-close]').click()")

GROUPS = [('seguridad', g_seguridad), ('mantenimiento', g_mantenimiento), ('lapiz2', g_lapiz2), ('memoria', g_memoria), ('controles', g_controles), ('dibujo', g_dibujo), ('seleccion', g_seleccion), ('color', g_color), ('extra', g_extra)]

def main():
    t0 = time.time(); args = sys.argv[1:]
    engs = [e for e in ('chromium', 'webkit') if e in args] or ['chromium', 'webkit']
    only = [x for x in args if x not in ('chromium', 'webkit')]
    with sync_playwright() as pw:
        for eng in engs:
            a = App(pw, eng)
            for name, fn in GROUPS:
                if only and name not in only: continue
                if eng == 'webkit' and name in SOLO_CHROME: continue
                try: fn(a, ' (WebKit)' if eng == 'webkit' else '')
                except Exception: rec('Errores del arnés', f'{eng}: el grupo {name} terminó con una excepción', False, traceback.format_exc()[-500:])
            rec('Consola', f'{eng}: sin errores de JavaScript en la segunda batería', not a.errs, a.errs[:3])
            a.close()
    ok = sum(r['ok'] for r in R); n = len(R)
    print(f'\n=== {ok} de {n} pruebas correctas en {time.time() - t0:.0f} s ===')
    json.dump(R, open(os.environ.get('INFORME', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'resultados2.json')), 'w'), ensure_ascii=False, indent=0)
    return 0 if ok == n else 1

SOLO_CHROME = set()
if __name__ == '__main__':
    sys.exit(main())
