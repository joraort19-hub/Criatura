#!/usr/bin/env python3
"""Une los archivos de src/ en una sola página: dist/index.html"""
import pathlib, sys
R = pathlib.Path(__file__).parent
src = R / 'src'
shell = (src / 'shell.html').read_text()
css = (src / 'styles.css').read_text()
js = '\n'.join((src / f).read_text() for f in sorted(p.name for p in src.glob('0*.js')))
js = '(()=>{\n' + js + '\n})();'
assert '</script' not in js.lower()
out = shell.replace('/*STYLES*/', css).replace('/*SCRIPT*/', js)
pwa = len(sys.argv) > 1 and sys.argv[1] == 'pwa'
out = out.replace('<!--PWA-->', '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">' if pwa else '')
dst = R / ('dist-app' if pwa else 'dist')
dst.mkdir(exist_ok=True)
(dst / 'index.html').write_text(out)
if pwa:
    import shutil, json
    for f in ('icon-512.png', 'icon-192.png', 'icon-180.png'):
        shutil.copy(R / 'pwa' / f, dst / f)
    (dst / 'manifest.webmanifest').write_text(json.dumps({
        'name': 'Criatura Studio', 'short_name': 'Criatura', 'lang': 'es',
        'description': 'Estudio de dibujo para crear personajes de caricatura en el iPad',
        'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any',
        'background_color': '#1c1921', 'theme_color': '#1c1921',
        'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                  {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any maskable'}]
    }, ensure_ascii=False, indent=1))
    (dst / 'sw.js').write_text('''const C='criatura-v3';
const F=['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))))});
''')
if pwa:
    import re, time
    ver = re.search(r"APP_VER='([^']+)'", (src / '01_util.js').read_text()).group(1)
    (dst / 'version.json').write_text(json.dumps({'v': ver, 'fecha': time.strftime('%Y-%m-%d')}))
print(dst.name + '/index.html', len(out)//1024, 'KB')
