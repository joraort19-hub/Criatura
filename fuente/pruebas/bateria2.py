#!/usr/bin/env python3
"""Segunda batería: las 50 mejoras de la versión 3.0 (Chrome sin pantalla y WebKit)."""
import json, math, os, sys, time, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bateria as B
from bateria import App, rec, R
from playwright.sync_api import sync_playwright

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

GROUPS = [('seguridad', g_seguridad), ('mantenimiento', g_mantenimiento)]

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
