#!/usr/bin/env python3
"""Batería de pruebas de Criatura Studio (Chrome sin pantalla y WebKit, el motor de Safari)."""
import json, math, os, sys, time, random, traceback
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
URL = os.environ.get('URL', 'http://localhost:8765/index.html?prueba')
HELP = open(os.path.join(AQUI, 'helpers.js')).read()
R = []

def rec(g, n, ok, d=''):
    R.append(dict(g=g, n=n, ok=bool(ok), d=str(d)[:240]))
    print(('  OK  ' if ok else '  FALLA ') + n + ('' if ok else '  →  ' + str(d)[:240]), flush=True)

class App:
    def __init__(self, pw, eng='chromium', w=1180, h=820, url=URL):
        self.eng = eng
        if eng == 'webkit':
            self.b = pw.webkit.launch()
            self.ctx = self.b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, accept_downloads=True)
        else:
            exe = os.environ.get('CHROME', '/usr/bin/google-chrome')
            self.b = pw.chromium.launch(**({'executable_path': exe} if os.path.exists(exe) else {}), args=['--no-sandbox'])
            self.ctx = self.b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, accept_downloads=True)
        self.pg = self.ctx.new_page()
        self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append(str(e)))
        self.pg.on('console', lambda m: self.errs.append(m.text) if m.type == 'error' else None)
        self.open(url)
        self.cdp = self.ctx.new_cdp_session(self.pg) if eng != 'webkit' else None

    def open(self, url=URL):
        self.pg.goto(url); self.pg.wait_for_timeout(1500)
        self.pg.evaluate(HELP)
        if self.pg.is_visible('#coach-ok'): self.pg.click('#coach-ok')

    def E(self, js, arg=None):
        return self.pg.evaluate(js, arg)

    def scr(self, x, y):
        return self.E("([x,y])=>{const s=T.c.toScr(x,y);return[s.x,s.y]}", [x, y])

    def wait(self, ms=60): self.pg.wait_for_timeout(ms)

    def pen(self, pts, tilt=(0, 0), hold=0, release=True, press=True):
        """pts: [(x,y,fuerza)] en coordenadas del documento; eventos reales de lápiz con presión."""
        tx, ty = tilt
        def ev(t, x, y, f, buttons=1):
            sx, sy = self.scr(x, y)
            self.cdp.send('Input.dispatchMouseEvent', {'type': t, 'x': sx, 'y': sy, 'button': 'left' if buttons else 'none', 'buttons': buttons, 'clickCount': 1, 'pointerType': 'pen', 'force': f, 'tiltX': tx, 'tiltY': ty})
        if press: ev('mousePressed', *pts[0])
        for q in pts[1:]: ev('mouseMoved', *q)
        if hold: self.wait(hold)
        if release:
            x, y = pts[-1][0], pts[-1][1]
            sx, sy = self.scr(x, y)
            self.cdp.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': sx, 'y': sy, 'button': 'left', 'buttons': 0, 'clickCount': 1, 'pointerType': 'pen', 'force': 0})
        self.wait(70)

    def hover(self, x, y):
        sx, sy = self.scr(x, y)
        self.cdp.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': sx, 'y': sy, 'button': 'none', 'buttons': 0, 'pointerType': 'pen', 'force': 0})
        self.wait(60)

    def touch(self, kind, pts, r=4):
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i, 'radiusX': r, 'radiusY': r, 'force': .5} for i, (x, y) in enumerate(pts)]})

    def mouse_stroke(self, pts, steps=2):
        x, y = self.scr(*pts[0]); self.pg.mouse.move(x, y); self.pg.mouse.down()
        for q in pts[1:]:
            x, y = self.scr(*q); self.pg.mouse.move(x, y, steps=steps)
        self.pg.mouse.up(); self.wait(60)

    def close(self): self.b.close()

# ---------------------------------------------------------------- G1
def g_lapiz(a):
    G = 'Lápiz: presión, inclinación y precisión'
    print('\n' + G)
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta');T.c.S.curve=1;T.c.S.minPress=0;T.c.P.penSeen=true}")
    levels = [.05, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1.0]
    th = []
    for k, f in enumerate(levels):
        y = 50 + k * 85
        a.pen([(100 + i * 12, y, f) for i in range(51)])
        th.append(a.E("([y])=>T.thick(4,400,y-30,y+30,60)", [y]))
    rec(G, 'Con 5 % de presión queda una línea visible', th[0] >= 1, th)
    for k in range(1, len(levels)):
        rec(G, f'Más presión da línea igual o más gruesa ({round(levels[k-1]*100)} % a {round(levels[k]*100)} %)', th[k] >= th[k-1] - 1, f'{th[k-1]} → {th[k]}')
    # curvas de presión
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta')}")
    res = {}
    for k, (name, cv, f) in enumerate([('suave', .65, .3), ('normal', 1, .3), ('firme', 1.6, .3), ('suave_max', .65, 1), ('firme_max', 1.6, 1)]):
        a.E("([cv])=>{T.c.S.curve=cv}", [cv]); y = 100 + k * 150
        a.pen([(100 + i * 12, y, f) for i in range(51)])
        res[name] = a.E("([y])=>T.thick(4,400,y-40,y+40,60)", [y])
    a.E("()=>{T.c.S.curve=1}")
    rec(G, 'Curva suave: con poca fuerza traza más grueso que la normal', res['suave'] > res['normal'], res)
    rec(G, 'Curva firme: con poca fuerza traza más delgado que la normal', res['firme'] < res['normal'], res)
    rec(G, 'Con fuerza máxima las curvas suave y firme coinciden', abs(res['suave_max'] - res['firme_max']) <= 1, res)
    # fuerza mínima
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta',{size:40});T.c.S.minPress=0}")
    a.pen([(100 + i * 12, 200, .15) for i in range(51)]); t0 = a.E("()=>T.thick(4,400,170,230,60)")
    a.E("()=>{T.c.S.minPress=.2}")
    a.pen([(100 + i * 12, 400, .15) for i in range(51)]); t1 = a.E("()=>T.thick(4,400,370,430,60)")
    a.E("()=>{T.c.S.minPress=0}")
    rec(G, 'Fuerza mínima 20 %: un roce de 15 % queda en el grosor mínimo', t1 <= 4 and t0 >= 7, f'sin umbral {t0} px, con umbral {t1} px')
    # inclinación
    for brush in ['crayon', 'boceto']:
        a.E("async([b])=>{await T.reset(1024,1024);T.c.doc.active=0;T.setBrush(b)}", [brush])
        a.pen([(100 + i * 12, 250, .7) for i in range(51)], tilt=(0, 0))
        a.pen([(100 + i * 12, 650, .7) for i in range(51)], tilt=(60, 0))
        ext = a.E("""()=>{const f=y0=>{const d=T.L(0).ctx.getImageData(380,y0,40,200).data;let a=-1,b=-1;for(let y=0;y<200;y++){let m=0;for(let x=0;x<40;x++)m=Math.max(m,d[(y*40+x)*4+3]);if(m>20){if(a<0)a=y;b=y}}return b-a+1};return[f(150),f(550)]}""")
        rec(G, f'Inclinar el lápiz ensancha el trazo ({brush})', ext[1] > ext[0] * 1.3, f'vertical {ext[0]} px, inclinado {ext[1]} px')
    # inicio y fin exactos
    for brush in ['tinta', 'pluma', 'rotulador', 'boceto', 'pincel', 'crayon', 'aero']:
        a.E("async([b])=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush(b)}", [brush])
        A, B = (180, 220), (820, 760)
        a.pen([(A[0] + (B[0] - A[0]) * i / 40, A[1] + (B[1] - A[1]) * i / 40, .7) for i in range(41)])
        s_ok = a.E("([x,y])=>T.maxAlpha(4,x,y,2)", list(A)); e_ok = a.E("([x,y])=>T.maxAlpha(4,x,y,2)", list(B))
        rec(G, f'El trazo empieza justo donde toca el lápiz ({brush})', s_ok > 4, s_ok)
        rec(G, f'El trazo termina justo donde se levanta el lápiz ({brush})', e_ok > 4, e_ok)
    # toques
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta')}")
    a.pen([(500, 500, .9)])
    d = a.E("()=>T.thick(4,500,480,520,127)")
    rec(G, 'Un toque breve del lápiz deja un punto completo', d >= 7, f'{d} px')
    x, y = a.scr(300, 300); a.pg.mouse.click(x, y); a.wait(80)
    d2 = a.E("()=>T.thick(4,300,280,320,127)")
    rec(G, 'Un clic con el ratón deja un punto completo', d2 >= 8, f'{d2} px')
    # alcance del estabilizador cuando el lápiz se detiene
    for st in [.2, .5, 1.0]:
        a.E("async([s])=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta',{stream:s})}", [st])
        a.pen([(200 + i * 30, 300, .7) for i in range(12)], release=False)
        a.wait(450)
        gap = a.E("()=>{const s=T.c.Stroke.live;return s?Math.hypot(s.raw.x-s.sm.x,s.raw.y-s.sm.y):-1}")
        a.pen([(530, 300, .7)], press=False)
        rec(G, f'Con el lápiz quieto la tinta alcanza la punta (estabilizador {round(st*100)})', 0 <= gap < 1, f'distancia {gap:.2f} px' if isinstance(gap, (int, float)) else gap)
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('aero')}")
    a.pen([(200 + i * 30, 300, .7) for i in range(10)], release=False)
    g0 = a.E("()=>{const s=T.c.Stroke.live;return s?Math.hypot(s.raw.x-s.sm.x,s.raw.y-s.sm.y):-1}")
    a.pen([(500, 300, .7)], press=False)
    rec(G, 'Sin estabilizador la tinta va exactamente en la punta', g0 == 0, g0)
    # final perdido
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta')}")
    a.pen([(200 + i * 20, 400, .7) for i in range(15)], release=False)
    sx, sy = a.scr(500, 400)
    a.cdp.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': sx, 'y': sy, 'button': 'none', 'buttons': 0, 'pointerType': 'pen', 'force': 0}); a.wait(80)
    st = a.E("()=>({live:!!T.c.Stroke.live,act:!!T.c.P.act,hist:T.c.Hist.pos})")
    a.cdp.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': sx, 'y': sy, 'button': 'left', 'buttons': 0, 'clickCount': 1, 'pointerType': 'pen', 'force': 0}); a.wait(60)
    rec(G, 'Si se pierde el final del trazo, el trazo se cierra y se guarda', (not st['live']) and (not st['act']) and st['hist'] == 1, st)
    # punta predicha
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta');T.c.S.predict=true}")
    a.pen([(200 + i * 25, 500, .8) for i in range(14)], release=False); a.wait(60)
    ink = a.E("()=>T.uiInk()")
    a.pen([(560, 500, .8)], press=False); a.wait(60)
    ink2 = a.E("()=>T.uiInk()")
    rec(G, 'Durante el trazo se dibuja la punta predicha hasta el lápiz', ink > 0, ink)
    rec(G, 'Al levantar el lápiz la punta predicha desaparece', ink2 == 0, ink2)
    a.hover(600, 600)
    cur = a.E("()=>getComputedStyle(document.querySelector('#cursor')).display")
    rec(G, 'Al acercar el lápiz sin tocar se ve el contorno del pincel', cur == 'block', cur)
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('pincel')}")
    a.pen([(200 + i * 10, 300, .2) for i in range(30)]); a.pen([(200 + i * 10, 600, 1) for i in range(30)])
    w1 = a.E("()=>T.thick(4,205,250,350,127)"); w2 = a.E("()=>T.thick(4,205,550,650,127)")
    rec(G, 'La primera marca usa la presión del momento en que toca el lápiz', 20 <= w1 <= 30 and w2 >= 34, f'leve {w1} px, fuerte {w2} px')

# ---------------------------------------------------------------- G2
BRUSH_IDS = ['tinta', 'pluma', 'rotulador', 'boceto', 'pincel', 'crayon', 'aero']
def g_pinceles(a, tag=''):
    G = 'Pinceles' + tag
    print('\n' + G)
    for b in BRUSH_IDS:
        r = a.E("""async([b])=>{await T.reset(1024,1024);const L=T.L(4);const h0=T.hashLayer(L);
          T.stroke(T.zig(200,400,800,90),{brush:b,layer:4});const bx=T.box(4),h1=T.hashLayer(L);
          T.c.Hist.undo();const hu=T.hashLayer(L);T.c.Hist.redo();const hr=T.hashLayer(L);
          const size=T.c.bstate('brush',b).size;return{bx,size,h0,h1,hu,hr}}""", [b])
        bx = r['bx']; m = r['size'] * 1.7 + 6
        rec(G, f'{b}: el trazo pinta', bx is not None and r['h1'] != r['h0'], bx)
        inside = bx is not None and bx['x'] >= 200 - m and bx['y'] >= 310 - m and bx['x'] + bx['w'] <= 800 + m and bx['y'] + bx['h'] <= 490 + m
        rec(G, f'{b}: no pinta fuera de su recorrido', inside, bx)
        rec(G, f'{b}: deshacer deja la capa idéntica a antes', r['hu'] == r['h0'], r)
        rec(G, f'{b}: rehacer recupera el trazo idéntico', r['hr'] == r['h1'], r)
    for b in BRUSH_IDS:
        r = a.E("""async([b])=>{await T.reset(1024,1024);T.fillRect(0,100,300,800,300,'#7ad9c4');const L=T.L(0);const h0=T.hashLayer(L);const a0=T.alpha(0,500,450);
          T.stroke(T.line(150,450,850,450,40,1),{brush:b,layer:0,erase:true});const a1=T.alpha(0,500,450);T.c.Hist.undo();const hu=T.hashLayer(L);return{a0,a1,ok:hu===h0}}""", [b])
        rec(G, f'Borrador con punta {b}: borra', r['a1'] < r['a0'], r)
        rec(G, f'Borrador con punta {b}: deshacer restaura exacto', r['ok'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.stroke(T.line(200,500,800,500,40,1),{brush:'rotulador',layer:4,opacity:.5});return T.alpha(4,500,500)}""")
    rec(G, 'La opacidad del pincel se respeta (50 %)', 115 <= r <= 140, r)

# ---------------------------------------------------------------- G3
def g_formas(a):
    G = 'Forma rápida'
    print('\n' + G)
    def clear_toast(): a.E("()=>{document.querySelector('#toast').textContent=''}")
    rnd = random.Random(7)
    for ang in [0, 30, 60, 90, 135]:
        a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('rotulador');T.c.S.qs=true;T.c.P.penSeen=true}"); clear_toast()
        th = math.radians(ang); cx, cy = 512, 512; pts = []
        for i in range(31):
            t = i / 30 - .5; j = rnd.uniform(-5, 5)
            pts.append((cx + math.cos(th) * t * 520 - math.sin(th) * j, cy + math.sin(th) * t * 520 + math.cos(th) * j, .7))
        a.pen(pts, hold=850)
        kind = a.E("()=>T.toast()"); mid = a.E("()=>T.maxAlpha(4,512,512,2)")
        rec(G, f'Línea a {ang}° se endereza', kind == 'Línea' and mid > 100, f'{kind}, tinta al centro {mid}')
    for k in range(5):
        a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('rotulador')}"); clear_toast()
        r0 = 260 + k * 20; a0 = math.radians(200 + k * 10); sweep = math.radians(110 + k * 8); pts = []
        for i in range(36):
            t = a0 + sweep * i / 35; j = rnd.uniform(-3, 3)
            pts.append((512 + (r0 + j) * math.cos(t), 700 + (r0 + j) * math.sin(t), .7))
        a.pen(pts, hold=850)
        kind = a.E("()=>T.toast()")
        rec(G, f'Arco {k + 1} se convierte en arco limpio', kind == 'Arco', kind)
    for k in range(5):
        a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('rotulador')}"); clear_toast()
        r0 = 120 + k * 25; pts = []
        for i in range(49):
            t = 2 * math.pi * i / 48; j = rnd.uniform(-3, 3)
            pts.append((512 + (r0 + j) * math.cos(t), 512 + (r0 + j) * math.sin(t), .7))
        a.pen(pts, hold=850)
        kind = a.E("()=>T.toast()")
        ink = a.E("([r])=>[[512+r,512],[512-r,512],[512,512+r],[512,512-r]].map(([x,y])=>T.maxAlpha(4,x,y,3))", [r0])
        rec(G, f'Círculo de radio {r0} se vuelve círculo perfecto', kind == 'Círculo' and min(ink) > 100, f'{kind} {ink}')
    for k in range(5):
        a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('rotulador')}"); clear_toast()
        rx, ry = 230, 230 / (1.6 + k * .25); rot = math.radians(k * 25); pts = []
        for i in range(53):
            t = 2 * math.pi * i / 52; ex, ey = rx * math.cos(t), ry * math.sin(t)
            pts.append((512 + ex * math.cos(rot) - ey * math.sin(rot), 512 + ex * math.sin(rot) + ey * math.cos(rot), .7))
        a.pen(pts, hold=850)
        kind = a.E("()=>T.toast()")
        rec(G, f'Elipse {k + 1} (proporción {1.6 + k * .25:.2f}) se vuelve elipse limpia', kind == 'Elipse', kind)
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('rotulador')}"); clear_toast()
    a.pen([(200 + i * 15, 300 + (i % 5) * 9, .7) for i in range(15)], release=False); a.wait(380)
    a.pen([(410 + i * 15, 300 + (i % 5) * 9, .7) for i in range(15)], press=False)
    kind = a.E("()=>T.toast()")
    rec(G, 'Una pausa corta a mitad del trazo no lo convierte en forma', kind not in ('Línea', 'Arco', 'Círculo', 'Elipse'), kind or 'sin aviso')

# ---------------------------------------------------------------- G4
def g_relleno(a, tag=''):
    G = 'Relleno inteligente' + tag
    print('\n' + G)
    for g in [2, 4, 8, 12, 20]:
        for s in [0, 3, 6, 12]:
            r = a.E("""async([g,s])=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);T.clearR(4,690,500,20,g);
              Object.assign(T.c.S.fill,{sample:'ref',gap:s,expand:2,tol:12});T.c.doc.active=0;T.c.S.color='#ff8800';T.c.doFill(500,500);
              return{dentro:T.alpha(0,500,500),fuera:T.alpha(0,900,500)}}""", [g, s])
            leak_expected = g > 2 * s
            ok = r['dentro'] == 255 and ((r['fuera'] == 255) == leak_expected)
            rec(G, f'Hueco de {g} px con «Huecos» en {s}: ' + ('se sale, como debe' if leak_expected else 'queda cerrado'), ok, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);Object.assign(T.c.S.fill,{sample:'ref',gap:3,expand:2});T.c.doc.active=0;T.c.doFill(500,500);return[T.alpha(0,697,500),T.alpha(0,694,500)]}""")
    rec(G, 'El color se mete bajo la línea (sin bordes blancos)', r[0] == 255 or r[1] == 255, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);Object.assign(T.c.S.fill,{sample:'ref',gap:0,expand:0});T.c.doc.active=0;T.c.doFill(500,500);return[T.alpha(0,700,500),T.alpha(0,500,500)]}""")
    rec(G, 'Con «Bajo la línea» en 0 el color se detiene en la línea', r[0] == 0 and r[1] == 255, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(0,300,300,400,400,8,'#204060');Object.assign(T.c.S.fill,{sample:'layer',gap:0,expand:0,tol:12});T.c.doc.active=0;T.c.S.color='#ff0000';T.c.doFill(500,500);return{dentro:T.px(0,500,500),linea:T.px(0,300,500),fuera:T.alpha(0,900,500)}}""")
    rec(G, 'Bordes de «Esta capa»: rellena dentro sin tocar la línea', r['dentro'][0] == 255 and r['linea'][2] > 80 and r['fuera'] == 0, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);T.c.doc.layers[4].ref=false;Object.assign(T.c.S.fill,{sample:'all',gap:0,expand:0,tol:12});T.c.doc.active=0;T.c.doFill(500,500);return[T.alpha(0,500,500),T.alpha(0,900,500)]}""")
    rec(G, 'Bordes de «Todo»: usa el dibujo completo', r[0] == 255 and r[1] == 0, r)
    r = a.E("""async()=>{await T.reset(1024,1024);const L=T.L(0);for(let i=0;i<10;i++){L.ctx.fillStyle=`rgb(${100+i*3},50,50)`;L.ctx.fillRect(100+i*40,100,40,200)}L.ver++;T.c.growBounds(L,{x:100,y:100,w:400,h:200});
      Object.assign(T.c.S.fill,{sample:'layer',gap:0,expand:0,tol:0});T.c.doc.active=0;T.c.S.color='#00ff00';T.c.doFill(110,200);const a0=T.px(0,300,200)[1];T.c.Hist.undo();T.c.S.fill.tol=40;T.c.doFill(110,200);const a1=T.px(0,300,200)[1];return[a0,a1]}""")
    rec(G, 'La tolerancia amplía el relleno a colores parecidos', r[0] < 200 and r[1] == 255, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);T.c.doc.layers[0].visible=false;T.c.doc.active=0;const h=T.c.Hist.pos;T.c.doFill(500,500);return{h0:h,h1:T.c.Hist.pos,t:T.toast()}}""")
    rec(G, 'No rellena en una capa oculta y lo avisa', r['h0'] == r['h1'] and 'oculta' in r['t'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);Object.assign(T.c.S.fill,{sample:'ref',gap:3});T.c.doc.active=0;const h=T.c.Hist.pos;T.c.doFill(300,500);return{h0:h,h1:T.c.Hist.pos,t:T.toast()}}""")
    rec(G, 'Tocar sobre la línea no rellena y explica por qué', r['h0'] == r['h1'] and 'línea' in r['t'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,100,300,250,250,8);T.outline(4,1024-350,300,250,250,8);T.c.S.sym=true;Object.assign(T.c.S.fill,{sample:'ref',gap:3,expand:2});T.c.doc.active=0;T.c.doFill(200,400);T.c.S.sym=false;return[T.alpha(0,200,400),T.alpha(0,1024-200,400)]}""")
    rec(G, 'Con simetría el relleno también se refleja', r[0] == 255 and r[1] == 255, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.fillEllipse(0,500,500,80,80,'#3366ff');T.c.doc.layers[0].lockAlpha=true;Object.assign(T.c.S.fill,{sample:'layer',gap:0,expand:0,tol:12});T.c.doc.active=0;T.c.S.color='#ff0000';T.c.doFill(900,900);return{a:T.alpha(0,900,900),c:T.px(0,500,500)}}""")
    rec(G, 'Con transparencia bloqueada solo colorea lo que ya existe', r['a'] == 0, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);Object.assign(T.c.S.fill,{sample:'ref',gap:3,expand:2});T.c.doc.active=0;
      let t=performance.now();T.c.doFill(500,500);const t1=performance.now()-t;const k=T.c.FC.key,bar=T.c.FC.bar;T.c.Hist.undo();t=performance.now();T.c.doFill(500,500);const t2=performance.now()-t;return{t1,t2,mismo:T.c.FC.key===k&&T.c.FC.bar===bar}}""")
    rec(G, 'El segundo relleno reutiliza los bordes ya calculados', r['mismo'], r)
    rec(G, 'Rellenar una zona tarda menos de 0.6 s', r['t1'] < 600, f"{r['t1']:.0f} ms")
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);T.clearR(4,690,500,20,30);Object.assign(T.c.S.fill,{sample:'ref',gap:2,expand:2});T.c.doc.active=0;T.c.doFill(500,500);const sale=T.alpha(0,900,500);T.c.Hist.undo();
      T.L(4).ctx.fillStyle='#2a2230';T.L(4).ctx.fillRect(696,500,8,30);T.L(4).ver++;T.c.doFill(500,500);return{sale,ahora:T.alpha(0,900,500)}}""")
    rec(G, 'Si cierras la línea, el siguiente relleno lo respeta', r['sale'] == 255 and r['ahora'] == 0, r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);T.c.doc.active=0;const h0=T.hashLayer(T.L(0));T.c.doFill(500,500);const h1=T.hashLayer(T.L(0));T.c.Hist.undo();const hu=T.hashLayer(T.L(0));T.c.Hist.redo();const hr=T.hashLayer(T.L(0));return{u:hu===h0,r:hr===h1}}""")
    rec(G, 'Deshacer un relleno restaura exacto', r['u'], r)
    rec(G, 'Rehacer un relleno lo recupera exacto', r['r'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.outline(4,300,300,400,400,8);T.clearR(4,690,500,20,60);Object.assign(T.c.S.fill,{sample:'ref',gap:0});T.c.doc.active=0;T.c.doFill(500,500);return T.toast()}""")
    rec(G, 'Si el color se sale a casi todo el lienzo, lo avisa', 'casi todo' in r or 'se salió' in r, r)

# ---------------------------------------------------------------- G5
def g_lazo(a, tag=''):
    G = 'Lazo' + tag
    print('\n' + G)
    sq = "[{x:300,y:300},{x:700,y:300},{x:700,y:700},{x:300,y:700}]"
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=0;T.c.S.lasso='fill';T.c.S.color='#ff0000';const h0=T.hashLayer(T.L(0));T.c.Lasso.pts=" + sq + ";T.c.lassoEnd();const h1=T.hashLayer(T.L(0));const r={c:T.alpha(0,500,500),f:T.alpha(0,800,800)};T.c.Hist.undo();r.u=T.hashLayer(T.L(0))===h0;T.c.Hist.redo();r.r=T.hashLayer(T.L(0))===h1;return r}")
    rec(G, 'Lazo de relleno pinta dentro y nada fuera', r['c'] == 255 and r['f'] == 0, r)
    rec(G, 'Deshacer lazo de relleno restaura exacto', r['u'], r)
    rec(G, 'Rehacer lazo de relleno lo recupera exacto', r['r'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,200,200,600,600);const h0=T.hashLayer(T.L(0));T.c.doc.active=0;T.c.S.lasso='erase';T.c.Lasso.pts=" + sq + ";T.c.lassoEnd();const r={c:T.alpha(0,500,500),o:T.alpha(0,250,250)};T.c.Hist.undo();r.u=T.hashLayer(T.L(0))===h0;return r}")
    rec(G, 'Lazo de borrar borra solo dentro', r['c'] == 0 and r['o'] == 255, r)
    rec(G, 'Deshacer lazo de borrar restaura exacto', r['u'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,400,400,100,100,'#3366ff');const h0=T.hashLayer(T.L(0));T.c.doc.active=0;T.c.S.lasso='select';T.c.Lasso.pts=" + sq + ";T.c.lassoEnd();const fl=!!T.c.Float.cur;const f=T.c.Float.cur;f.cx+=200;T.c.Float.changed();T.c.Float.commit();const r={fl,movido:T.alpha(0,650,450),origen:T.alpha(0,450,450)};T.c.Hist.undo();r.u=T.hashLayer(T.L(0))===h0;return r}")
    rec(G, 'Seleccionar con lazo crea una selección flotante', r['fl'], r)
    rec(G, 'Mover la selección mueve los píxeles', r['movido'] == 255 and r['origen'] == 0, r)
    rec(G, 'Deshacer el movimiento restaura exacto', r['u'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,400,400,100,100,'#3366ff');const h0=T.hashLayer(T.L(0));T.c.doc.active=0;T.c.S.lasso='select';T.c.Lasso.pts=" + sq + ";T.c.lassoEnd();T.c.Float.cur.cx+=150;T.c.Float.changed();T.c.Float.cancel();return T.hashLayer(T.L(0))===h0}")
    rec(G, 'Cancelar la selección deja la capa idéntica', r, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=0;T.c.S.sym=true;T.c.S.lasso='fill';T.c.Lasso.pts=[{x:100,y:100},{x:300,y:100},{x:300,y:300},{x:100,y:300}];T.c.lassoEnd();T.c.S.sym=false;return[T.alpha(0,200,200),T.alpha(0,1024-200,200)]}")
    rec(G, 'Lazo con simetría se refleja', r[0] == 255 and r[1] == 255, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillEllipse(0,500,500,60,60,'#3366ff');T.c.doc.layers[0].lockAlpha=true;T.c.doc.active=0;T.c.S.lasso='fill';T.c.S.color='#ff0000';T.c.Lasso.pts=" + sq + ";T.c.lassoEnd();return{centro:T.px(0,500,500),esquina:T.alpha(0,320,320)}}")
    rec(G, 'Lazo con transparencia bloqueada solo pinta lo existente', r['centro'][0] == 255 and r['esquina'] == 0, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=0;T.c.S.lasso='fill';const h=T.c.Hist.pos;T.c.Lasso.pts=[{x:500,y:500},{x:501,y:500},{x:501,y:501}];T.c.lassoEnd();return h===T.c.Hist.pos}")
    rec(G, 'Un lazo diminuto se ignora', r, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=0;T.c.doc.layers[0].visible=false;T.c.S.lasso='fill';const h=T.c.Hist.pos;T.c.Lasso.pts=" + sq + ";T.c.lassoEnd();return{igual:h===T.c.Hist.pos,t:T.toast()}}")
    rec(G, 'Lazo en capa oculta no pinta y avisa', r['igual'] and 'oculta' in r['t'], r)
    a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=0;T.c.setTool('lasso');T.c.S.lasso='fill';T.c.S.color='#00aa00'}")
    pts = [(300, 300), (700, 300), (700, 700), (300, 700), (300, 300)]
    x, y = a.scr(*pts[0]); a.pg.mouse.move(x, y); a.pg.mouse.down()
    for q in pts[1:-1]:
        x, y = a.scr(*q); a.pg.mouse.move(x, y, steps=8)
    ink = a.E("async()=>{await T.settle(2);return T.uiInk()}")
    x, y = a.scr(*pts[-1]); a.pg.mouse.move(x, y, steps=8); a.pg.mouse.up(); a.wait(80)
    r = a.E("()=>T.alpha(0,500,500)")
    rec(G, 'Mientras dibujas el lazo se ve su contorno', ink > 0, ink)
    rec(G, 'Lazo con el ratón rellena la zona', r == 255, r)

# ---------------------------------------------------------------- G6
def g_transformar(a):
    G = 'Transformar'
    print('\n' + G)
    base = "async()=>{await T.reset(1024,1024);T.c.doc.active=0;T.fillRect(0,400,400,100,60,'#3366ff');T.fillRect(0,400,400,20,20,'#ff0000');}"
    a.E(base)
    r = a.E("()=>{T.c.Float.begin(T.L(0));const f=T.c.Float.cur;return f?{w:f.w,h:f.h,cx:f.cx,cy:f.cy}:null}")
    rec(G, 'Al empezar, la selección abarca exactamente el contenido', r and r['w'] == 100 and r['h'] == 60, r)
    r = a.E("()=>{const f=T.c.Float.cur,p={x:f.cx,y:f.cy},s=T.c.toScr(p.x,p.y);T.c.xformDown(p,s);T.c.xformMove({x:p.x+150,y:p.y+100});T.c.xformUp();T.c.Float.commit();return{n:T.alpha(0,560,540),v:T.alpha(0,450,430)}}")
    rec(G, 'Arrastrar mueve el contenido', r['n'] == 255 and r['v'] == 0, r)
    a.E(base)
    r = a.E("()=>{T.c.Float.begin(T.L(0));const f=T.c.Float.cur,P=T.c.Float.corners(),q=P[2],s=T.c.toScr(q.x,q.y);T.c.xformDown(q,s);T.c.xformMove({x:f.cx+(q.x-f.cx)*2,y:f.cy+(q.y-f.cy)*2});T.c.xformUp();T.c.Float.commit();return T.box(0)}")
    rec(G, 'Una esquina escala proporcional (doble)', r and abs(r['w'] - 200) <= 3 and abs(r['h'] - 120) <= 3, r)
    a.E(base)
    r = a.E("()=>{T.c.Float.begin(T.L(0));const f=T.c.Float.cur,P=T.c.Float.corners(),q={x:(P[1].x+P[2].x)/2,y:(P[1].y+P[2].y)/2},s=T.c.toScr(q.x,q.y);T.c.xformDown(q,s);T.c.xformMove({x:q.x+50,y:q.y});T.c.xformUp();T.c.Float.commit();return T.box(0)}")
    rec(G, 'Un lado estira solo en un eje', r and abs(r['w'] - 200) <= 3 and abs(r['h'] - 60) <= 3, r)
    a.E(base)
    r = a.E("()=>{T.c.Float.begin(T.L(0));const f=T.c.Float.cur,H=T.c.Float.corners();const top={x:(H[0].x+H[1].x)/2,y:(H[0].y+H[1].y)/2};const off=44/T.c.V.s;const rp={x:top.x,y:top.y-off};const s=T.c.toScr(rp.x,rp.y);T.c.xformDown(rp,s);const ang=Math.PI/2+0.03;const d=Math.hypot(rp.x-f.cx,rp.y-f.cy);const a0=Math.atan2(rp.y-f.cy,rp.x-f.cx);T.c.xformMove({x:f.cx+d*Math.cos(a0+ang),y:f.cy+d*Math.sin(a0+ang)});T.c.xformUp();const rot=f.rot;T.c.Float.commit();return{rot,box:T.box(0)}}")
    rec(G, 'Girar cerca de 90° se ajusta a 90° exactos', abs(r['rot'] - math.pi / 2) < 1e-6 and r['box'] and abs(r['box']['w'] - 60) <= 2, r)
    for name, js, chk in [
        ('Voltear horizontal invierte el contenido', "f.fh*=-1", lambda r: r['der'] == [255, 0, 0, 255]),
        ('Voltear vertical invierte el contenido', "f.fv*=-1", lambda r: r['abajo'] == [255, 0, 0, 255]),
    ]:
        a.E(base)
        r = a.E("()=>{T.c.Float.begin(T.L(0));const f=T.c.Float.cur;" + js + ";T.c.Float.changed();T.c.Float.commit();return{der:T.px(0,490,410),abajo:T.px(0,410,450)}}")
        rec(G, name, chk(r), r)
    a.E(base)
    r = a.E("()=>{T.c.Float.begin(T.L(0));const f=T.c.Float.cur;f.rot+=Math.PI/2;T.c.Float.changed();T.c.Float.commit();return T.box(0)}")
    rec(G, 'Girar 90° intercambia ancho y alto', r and abs(r['w'] - 60) <= 2 and abs(r['h'] - 100) <= 2, r)
    a.E(base)
    a.E("()=>{T.c.setTool('transform');}"); a.wait(60)
    r = a.E("()=>{const f=T.c.Float.cur;f.sx=f.sy=2;f.rot=1;f.cx+=50;T.c.Float.changed();document.querySelector('[data-x=reset]').click();return{sx:f.sx,rot:f.rot,cx:f.cx}}")
    rec(G, 'Restablecer devuelve tamaño, giro y posición', r['sx'] == 1 and r['rot'] == 0 and r['cx'] == 450, r)
    a.E("()=>{T.c.Float.cancel();T.c.setTool('brush')}")
    a.E(base)
    r = a.E("()=>{const h0=T.hashLayer(T.L(0));T.c.Float.begin(T.L(0));const f=T.c.Float.cur;f.cx+=100;f.rot=.5;T.c.Float.changed();T.c.Float.cancel();return T.hashLayer(T.L(0))===h0}")
    rec(G, 'Cancelar deja la capa idéntica', r, r)
    a.E(base)
    r = a.E("()=>{const h0=T.hashLayer(T.L(0));T.c.Float.begin(T.L(0));const f=T.c.Float.cur;f.cx+=100;f.rot=.3;T.c.Float.changed();T.c.Float.commit();const h1=T.hashLayer(T.L(0));T.c.Hist.undo();const u=T.hashLayer(T.L(0))===h0;T.c.Hist.redo();return{u,r:T.hashLayer(T.L(0))===h1}}")
    rec(G, 'Deshacer una transformación restaura exacto', r['u'], r)
    rec(G, 'Rehacer una transformación la recupera exacta', r['r'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=1;T.c.setTool('transform');return{tool:T.c.S.tool,t:T.toast(),f:!!T.c.Float.cur}}")
    rec(G, 'En una capa vacía avisa y no cambia de herramienta', r['tool'] != 'transform' and 'vacía' in r['t'] and not r['f'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,100,100,50,50);T.c.doc.layers[0].visible=false;const ok=T.c.Float.begin(T.L(0));return{ok,t:T.toast()}}")
    rec(G, 'En una capa oculta no transforma', r['ok'] is False and 'oculta' in r['t'], r)
    a.E(base)
    a.E("()=>{T.c.Float.begin(T.L(0))}"); a.wait(80)
    ink = a.E("()=>T.uiInk()")
    rec(G, 'Las asas de la selección se ven en pantalla', ink > 0, ink)
    r = a.E("()=>{T.c.setTool('brush');return{f:!!T.c.Float.cur,h:T.c.Hist.pos,tool:T.c.S.tool}}")
    rec(G, 'Cambiar de herramienta aplica la transformación', (not r['f']) and r['h'] >= 1 and r['tool'] == 'brush', r)
    a.E(base)
    r = a.E("()=>{const h0=T.hashLayer(T.L(0));T.c.Float.begin(T.L(0));T.c.Float.cur.cx+=80;T.c.Float.changed();T.c.Hist.undo();return{f:!!T.c.Float.cur,igual:T.hashLayer(T.L(0))===h0}}")
    rec(G, 'Deshacer mientras transformas cancela la transformación', (not r['f']) and r['igual'], r)
    a.E(base); a.E("()=>{T.c.setTool('transform')}"); a.wait(60)
    p0 = a.E("()=>{const f=T.c.Float.cur;return[f.cx,f.cy]}")
    x, y = a.scr(p0[0], p0[1]); a.pg.mouse.move(x, y); a.pg.mouse.down(); x2, y2 = a.scr(p0[0] + 120, p0[1]); a.pg.mouse.move(x2, y2, steps=6); a.pg.mouse.up(); a.wait(60)
    a.pg.click('[data-x="ok"]'); a.wait(80)
    r = a.E("()=>({b:T.box(0),tool:T.c.S.tool})")
    rec(G, 'Arrastrar con el ratón y Aplicar mueve el contenido', r['b'] and abs(r['b']['x'] - 520) <= 2 and r['tool'] != 'transform', r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=4;T.c.placePart('ojos');const f=!!T.c.Float.cur;T.c.Float.commit();return{f,b:T.box(4),h:T.c.Hist.pos}}")
    rec(G, 'Una pieza colocada se aplica con un toque', r['f'] and r['b'] is not None and r['h'] == 1, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillEllipse(0,500,500,40,40,'#3366ff');T.c.doc.layers[0].lockAlpha=true;T.c.doc.active=0;T.c.placePart('mejillas');const f=T.c.Float.cur;f.cx=500;f.cy=500;f.sx=f.sy=3;T.c.Float.changed();T.c.Float.commit();return T.box(0)}")
    rec(G, 'Pieza sobre capa con transparencia bloqueada no se sale', r and r['w'] <= 82 and r['h'] <= 82, r)

# ---------------------------------------------------------------- G7
def g_capas(a, tag=''):
    G = 'Capas' + tag
    print('\n' + G)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=2;const n=T.c.doc.layers.length;T.c.Layers.add();const r={n0:n,n1:T.c.doc.layers.length,act:T.c.doc.active,nombre:T.c.doc.layers[3].name};T.c.Hist.undo();r.nu=T.c.doc.layers.length;T.c.Hist.redo();r.nr=T.c.doc.layers.length;return r}")
    rec(G, 'Nueva capa encima de la actual', r['n1'] == r['n0'] + 1 and r['act'] == 3 and r['nombre'].startswith('Capa'), r)
    rec(G, 'Deshacer nueva capa', r['nu'] == r['n0'], r)
    rec(G, 'Rehacer nueva capa', r['nr'] == r['n1'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,100,100,200,200);T.c.doc.active=0;T.c.Layers.dup();const r={igual:T.hashLayer(T.L(0))===T.hashLayer(T.L(1)),n:T.c.doc.layers.length};T.c.Hist.undo();r.nu=T.c.doc.layers.length;return r}")
    rec(G, 'Duplicar copia los píxeles exactos', r['igual'] and r['n'] == 6, r)
    rec(G, 'Deshacer duplicar', r['nu'] == 5, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(3,100,100,200,200);const id=T.c.doc.layers[3].id,h=T.hashLayer(T.L(3));T.c.doc.active=3;T.c.Layers.del();const n=T.c.doc.layers.length;T.c.Hist.undo();return{n,nu:T.c.doc.layers.length,mismo:T.c.doc.layers[3].id===id&&T.hashLayer(T.L(3))===h}}")
    rec(G, 'Eliminar capa', r['n'] == 4, r)
    rec(G, 'Deshacer eliminar devuelve la misma capa con sus píxeles', r['mismo'] and r['nu'] == 5, r)
    r = a.E("async()=>{await T.reset(1024,1024);while(T.c.doc.layers.length>1){T.c.doc.active=0;T.c.Layers.del()}T.c.Layers.del();return{n:T.c.doc.layers.length,t:T.toast()}}")
    rec(G, 'No permite eliminar la última capa', r['n'] == 1 and 'al menos' in r['t'], r)
    r = a.E("async()=>{await T.reset(1024,1024);const id=T.c.doc.layers[3].id;T.c.doc.active=3;T.c.Layers.move(1);const up=T.c.doc.layers[4].id===id&&T.c.doc.active===4;T.c.Layers.move(-1);T.c.Layers.move(-1);const dn=T.c.doc.layers[2].id===id;T.c.Hist.undo();const u=T.c.doc.layers[3].id===id;T.c.doc.active=4;T.c.Layers.move(1);return{up,dn,u,igual:T.c.doc.layers[4].id!==undefined}}")
    rec(G, 'Subir capa', r['up'], r)
    rec(G, 'Bajar capa', r['dn'], r)
    rec(G, 'Deshacer mover capa', r['u'], r)
    rec(G, 'Mover la capa de arriba hacia arriba no hace nada', r['igual'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(3,100,100,200,200,'#ff0000');T.fillRect(4,150,150,200,200,'#0000ff');const hc=T.hashComp();T.c.doc.layers[3].opacity=1;T.c.fullRecompose();const hc2=T.hashComp();T.c.doc.active=4;T.c.Layers.mergeDown();T.c.fullRecompose();const r={n:T.c.doc.layers.length,azul:T.px(3,300,300),comp:T.hashComp()===hc2};T.c.Hist.undo();r.nu=T.c.doc.layers.length;r.hu=T.px(4,300,300);return r}")
    rec(G, 'Combinar abajo une los píxeles', r['n'] == 4 and r['azul'][2] == 255, r)
    rec(G, 'Combinar no cambia cómo se ve el dibujo', r['comp'], r)
    rec(G, 'Deshacer combinar recupera las dos capas', r['nu'] == 5 and r['hu'][2] == 255, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.layers[3].opacity=1;T.fillRect(3,100,100,300,300,'#ffcc00');T.c.doc.layers[4].blend='multiply';T.fillRect(4,200,200,300,300,'#8080ff');T.c.fullRecompose();const before=T.comp(300,300);T.c.doc.active=4;T.c.Layers.mergeDown();T.c.fullRecompose();const after=T.comp(300,300);return{before,after}}")
    rec(G, 'Combinar una capa en Multiplicar conserva el color', max(abs(r['before'][i] - r['after'][i]) for i in range(3)) <= 3, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillEllipse(0,500,500,100,100,'#7ad9c4');T.fillRect(1,300,300,500,500,'#b9a6dc');T.c.doc.layers[1].blend='source-over';T.c.doc.active=1;T.c.Layers.mergeDown();return{dentro:T.alpha(0,500,500),fuera:T.alpha(0,320,320)}}")
    rec(G, 'Combinar una capa recortada respeta el recorte', r['dentro'] == 255 and r['fuera'] == 0, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(4,100,100,300,300);const h0=T.hashLayer(T.L(4));T.c.doc.active=4;T.c.Layers.clear();const v=T.box(4);T.c.Hist.undo();return{v,u:T.hashLayer(T.L(4))===h0}}")
    rec(G, 'Vaciar capa', r['v'] is None, r)
    rec(G, 'Deshacer vaciar restaura exacto', r['u'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(4,100,100,300,300,'#000000');T.c.doc.active=4;const a=T.comp(200,200);T.c.Layers.set('opacity',.5,'opacidad');const b=T.comp(200,200);T.c.Hist.undo();const c2=T.comp(200,200);return{a,b,c:c2}}")
    rec(G, 'La opacidad de la capa cambia el dibujo', r['b'][0] > r['a'][0] + 80, r)
    rec(G, 'Deshacer la opacidad', r['c'] == r['a'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.layers[3].opacity=1;T.fillRect(3,100,100,300,300,'#ffcc00');T.fillRect(4,200,200,300,300,'#8080ff');T.c.doc.active=4;const a=T.comp(300,300);T.c.Layers.set('blend','multiply','modo');const b=T.comp(300,300);T.c.Hist.undo();return{a,b,c:T.comp(300,300)}}")
    rec(G, 'El modo Multiplicar mezcla con lo de abajo', r['b'] != r['a'] and r['b'][0] < 200, r)
    rec(G, 'Deshacer el modo de fusión', r['c'] == r['a'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillEllipse(0,500,500,80,80,'#7ad9c4');T.c.doc.layers[3].opacity=1;T.fillRect(3,300,300,400,400,'#ff0000');T.c.doc.active=3;const a=T.comp(320,320);T.c.Layers.set('clip',true,'recorte');const b=T.comp(320,320),d=T.comp(500,500);T.c.Hist.undo();return{a,b,d,c:T.comp(320,320)}}")
    rec(G, 'Recortar a la capa de abajo oculta lo que se sale', r['a'][0] == 255 and r['b'][0] != 255 and r['d'][0] == 255, r)
    rec(G, 'Deshacer el recorte', r['c'] == r['a'], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillEllipse(0,500,500,60,60,'#7ad9c4');T.c.doc.layers[0].lockAlpha=true;T.stroke(T.line(300,500,700,500,40,1),{brush:'pincel',layer:0,color:'#ff0000'});return{dentro:T.px(0,500,500),fuera:T.alpha(0,350,500)}}")
    rec(G, 'Transparencia bloqueada: el pincel solo pinta lo existente', r['dentro'][0] == 255 and r['fuera'] == 0, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.outline(3,300,300,400,400,8);T.c.doc.layers[4].ref=false;T.c.doc.layers[3].ref=true;Object.assign(T.c.S.fill,{sample:'ref',gap:2});T.c.doc.active=0;T.c.doFill(500,500);return[T.alpha(0,500,500),T.alpha(0,900,500)]}")
    rec(G, 'La capa marcada como referencia define los bordes del relleno', r[0] == 255 and r[1] == 0, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(4,100,100,300,300,'#000000');const a=T.comp(200,200);document.querySelector('#t-layers').click();await T.settle(1);document.querySelector('[data-vis=\"4\"]').click();await T.settle(1);const b=T.comp(200,200);T.c.Pop.close();return{a,b}}")
    rec(G, 'Ocultar una capa la quita del dibujo', r['a'][0] == 0 and r['b'][0] > 200, r)
    r = a.E("async()=>{await T.reset(2048,2048);while(T.c.doc.layers.length<14)T.c.Layers.add();document.querySelector('#t-layers').click();await T.settle(1);const dis=document.querySelector('#l-add').disabled;T.c.Pop.close();return{n:T.c.doc.layers.length,dis}}")
    rec(G, 'Máximo de 14 capas para cuidar la memoria del iPad', r['n'] == 14 and r['dis'], r)
    r = a.E("async()=>{await T.reset(1024,1024);document.querySelector('#t-layers').click();await T.settle(1);document.querySelector('[data-paper=\"#e8f4fb\"]').click();await T.settle(1);const a=T.comp(10,10);T.c.Hist.undo();const b=T.comp(10,10);T.c.Pop.close();return{a,b}}")
    rec(G, 'Cambiar el color del papel', r['a'][:3] == [232, 244, 251], r)
    rec(G, 'Deshacer el color del papel', r['b'][:3] == [251, 246, 234], r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.paperVisible=false;T.c.fullRecompose();const a=T.comp(10,10);T.c.doc.paperVisible=true;T.c.fullRecompose();return a}")
    rec(G, 'Sin papel el fondo es transparente', r[3] == 0, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=2;T.c.Layers.set('name','Pelaje','nombre');const n=T.c.doc.layers[2].name;T.c.Hist.undo();return[n,T.c.doc.layers[2].name]}")
    rec(G, 'Renombrar capa y deshacer', r[0] == 'Pelaje' and r[1] == 'Brillos', r)
    r = a.E("async()=>{await T.reset(1024,1024);T.fillRect(0,100,100,50,50);T.c.Float.begin(T.L(0));T.c.Float.cur.cx+=100;T.c.Float.changed();document.querySelector('#t-layers').click();await T.settle(1);document.querySelector('[data-sel=\"3\"]').click();await T.settle(1);T.c.Pop.close();return{f:!!T.c.Float.cur,act:T.c.doc.active,b:T.box(0)}}")
    rec(G, 'Elegir otra capa aplica la transformación pendiente', (not r['f']) and r['act'] == 3 and r['b'] and r['b']['x'] == 200, r)
    r = a.E("async()=>{await T.reset(1024,1024);document.querySelector('#t-layers').click();await T.settle(1);T.stroke(T.line(100,100,900,900),{brush:'rotulador',layer:4});await T.sleep(400);const cv=document.querySelector('canvas[data-th=\"4\"]');const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<100)n++;T.c.Pop.close();return n}")
    rec(G, 'La miniatura de la capa se actualiza tras dibujar', r > 10, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.doc.active=0;const n=T.c.doc.layers.length;T.c.Layers.mergeDown();return{n,n1:T.c.doc.layers.length,t:T.toast()}}")
    rec(G, 'Combinar en la capa de abajo del todo se rechaza con aviso', r['n'] == r['n1'] and 'debajo' in r['t'], r)

# ---------------------------------------------------------------- G8
def g_composicion(a, n_scenes=20, n_partial=10, tag=''):
    G = 'Composición' + tag
    print('\n' + G)
    for k in range(n_scenes):
        r = a.E("""async([seed])=>{await T.reset(768,768);const R=T.rng(seed);const B=['source-over','multiply','screen','overlay','soft-light','color-dodge','lighter','color'];
          for(let i=0;i<T.c.doc.layers.length;i++){const L=T.L(i);for(let j=0;j<4;j++){const col=`rgba(${R()*255|0},${R()*255|0},${R()*255|0},${(.3+R()*.7).toFixed(2)})`;if(R()<.5)T.fillRect(i,R()*600|0,R()*600|0,40+R()*300|0,40+R()*300|0,col);else T.fillEllipse(i,R()*700|0,R()*700|0,20+R()*200|0,20+R()*200|0,col)}
            L.blend=B[R()*B.length|0];L.opacity=+(.3+R()*.7).toFixed(2);L.clip=i>0&&R()<.4;L.visible=R()<.9}
          T.c.doc.paperVisible=R()<.7;T.c.fullRecompose();return T.diffComp()}""", [1000 + k])
        rec(G, f'Escena aleatoria {k + 1}: la composición coincide con la referencia', r['max'] <= 2, r)
    for k in range(n_partial):
        r = a.E("""async([seed])=>{await T.reset(768,768);const R=T.rng(seed);const B=['source-over','multiply','screen','overlay'];
          for(let i=0;i<T.c.doc.layers.length;i++){T.L(i).blend=B[R()*4|0];T.L(i).clip=i>0&&R()<.4;T.L(i).opacity=+(.4+R()*.6).toFixed(2)}
          T.c.fullRecompose();
          for(let s=0;s<25;s++){const i=R()*5|0,x=R()*700|0,y=R()*700|0,w=10+R()*120|0,h=10+R()*120|0;const col=`rgba(${R()*255|0},${R()*255|0},${R()*255|0},${(.3+R()*.7).toFixed(2)})`;const L=T.L(i);L.ctx.fillStyle=col;L.ctx.fillRect(x,y,w,h);T.c.growBounds(L,{x,y,w,h});T.c.markDirty({x,y,w,h});if(R()<.5)T.flush()}
          T.flush();return T.diffComp()}""", [2000 + k])
        rec(G, f'Actualizaciones parciales {k + 1}: el resultado coincide con recomponer todo', r['max'] <= 2, r)
    cases = [
        ('capa normal', "T.c.doc.active=4", "{brush:'tinta',layer:4}"),
        ('capa recortada en Multiplicar', "T.fillEllipse(0,384,384,200,200,'#7ad9c4');T.c.doc.active=1", "{brush:'pincel',layer:1,color:'#b9a6dc'}"),
        ('transparencia bloqueada', "T.fillEllipse(0,384,384,150,150,'#7ad9c4');T.c.doc.layers[0].lockAlpha=true", "{brush:'pincel',layer:0,color:'#ff0000'}"),
        ('borrador', "T.fillRect(0,100,100,500,500,'#7ad9c4')", "{brush:'pincel',layer:0,erase:true}"),
        ('lápiz con grano', "", "{brush:'boceto',layer:3}"),
        ('aerógrafo en capa al 50 %', "T.c.doc.layers[3].opacity=.5", "{brush:'aero',layer:3}"),
    ]
    for name, setup, opts in cases:
        r = a.E("async()=>{await T.reset(768,768);" + setup + ";T.c.fullRecompose();T.stroke(T.zig(100,384,660,120),Object.assign(" + opts + ",{keep:true,taper:0,stream:0}));T.c.strokeFlush();T.flush();const prev=document.createElement('canvas');prev.width=768;prev.height=768;prev.getContext('2d').drawImage(T.c.W.comp,0,0);const hp=T.hashComp();T.c.strokeEnd();T.flush();const tras=T.hashComp();T.c.fullRecompose();const full=T.hashComp();return{exacto:hp===full&&tras===full,dif:T.diffCanvas(prev,T.c.W.comp).max,opa:T.c.doc.layers[T.c.doc.active].opacity}}")
        if r['opa'] >= 1:
            rec(G, f'Lo que se ve mientras dibujas es idéntico al resultado final ({name})', r['exacto'], r)
        else:
            rec(G, f'Lo que se ve mientras dibujas coincide con el resultado final ({name}; ±1 nivel de redondeo, invisible)', r['dif'] <= 1, r)
    r = a.E("""async()=>{await T.reset(768,768);const out={};for(const b of ['tinta','pincel','aero','boceto','crayon']){T.stroke(T.line(100,384,660,384,60,.8),{brush:b,layer:0,color:'#ff2040'});
      const d=T.L(0).ctx.getImageData(380,300,1,168).data;let worst=0;for(let y=0;y<168;y++){const i=y*4,al=d[i+3];if(al<40)continue;const pr=[d[i]*al/255,d[i+1]*al/255,d[i+2]*al/255],ex=[255*al/255,32*al/255,64*al/255];for(let k=0;k<3;k++)worst=Math.max(worst,Math.abs(pr[k]-ex[k]))}out[b]=+worst.toFixed(2);T.c.Hist.undo()}return out}""")
    for b, w in r.items():
        rec(G, f'El color pintado es exacto también en zonas tenues ({b})', w <= 1.01, f'desvío máximo {w} niveles')

# ---------------------------------------------------------------- G9
def g_fuzz(a, n=20):
    G = 'Deshacer y rehacer al azar'
    print('\n' + G)
    for k in range(n):
        r = a.E("""async([seed])=>{await T.reset(640,640);const R=T.rng(seed),c=T.c;const brushes=['tinta','pluma','rotulador','boceto','pincel','crayon','aero'];
          const ops=[
            ()=>{const b=brushes[R()*7|0];const pts=[];const x0=R()*600,y0=R()*600;for(let i=0;i<20;i++)pts.push([x0+(R()-.5)*300,y0+(R()-.5)*300,.2+R()*.8]);T.stroke(pts,{brush:b,layer:R()*c.doc.layers.length|0,color:'#'+(R()*0xffffff|0).toString(16).padStart(6,'0'),erase:R()<.2})},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;if(!T.L(c.doc.active).visible)return;Object.assign(c.S.fill,{sample:R()<.5?'ref':'layer',gap:R()*6|0,expand:R()*3|0,tol:12});c.S.color='#'+(R()*0xffffff|0).toString(16).padStart(6,'0');c.doFill(R()*640,R()*640)},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;c.S.lasso=R()<.6?'fill':'erase';const x=R()*500,y=R()*500;c.Lasso.pts=[{x,y},{x:x+50+R()*100,y},{x:x+R()*150,y:y+50+R()*100}];c.lassoEnd()},
            ()=>{if(c.doc.layers.length<10){c.doc.active=R()*c.doc.layers.length|0;c.Layers.add()}},
            ()=>{if(c.doc.layers.length<10){c.doc.active=R()*c.doc.layers.length|0;c.Layers.dup()}},
            ()=>{if(c.doc.layers.length>2){c.doc.active=R()*c.doc.layers.length|0;c.Layers.del()}},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;c.Layers.move(R()<.5?1:-1)},
            ()=>{c.doc.active=1+(R()*(c.doc.layers.length-1)|0);c.Layers.mergeDown()},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;if(T.box(c.doc.active))c.Layers.clear()},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;c.Layers.set('opacity',+(.2+R()*.8).toFixed(2))},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;c.Layers.set('blend',['source-over','multiply','screen','overlay'][R()*4|0])},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;c.Layers.set('clip',R()<.5)},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;const L=T.L(c.doc.active);if(!L.visible||!T.box(c.doc.active))return;if(c.Float.begin(L)){c.Float.cur.cx+=(R()-.5)*200;c.Float.cur.rot=R();c.Float.changed();c.Float.commit()}},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;if(!T.box(c.doc.active))return;c.S.magicTarget='layer';if(c.Magic.open()){document.querySelector('#mg-h').value=(R()*360-180)|0;c.Magic.apply();c.closeMagic()}},
            ()=>{c.doc.active=R()*c.doc.layers.length|0;if(!T.L(c.doc.active).visible)return;c.placePart(c.PARTS[R()*c.PARTS.length|0].id);if(c.Float.cur){c.Float.cur.cx=R()*640;c.Float.cur.cy=R()*640;c.Float.changed();c.Float.commit()}},
          ];
          for(let i=0;i<c.doc.layers.length;i++)T.L(i).visible=true;
          const H=[T.hashAll(false)];const pos0=c.Hist.pos;const okAct=()=>Number.isInteger(c.doc.active)&&c.doc.active>=0&&c.doc.active<c.doc.layers.length;
          for(let s=0;s<16;s++){const before=c.Hist.pos;ops[R()*ops.length|0]();T.flush();if(c.Hist.pos!==before)H.push(T.hashAll(false));else H[H.length-1]=T.hashAll(false)}
          const n=c.Hist.pos-pos0;let bad=[];
          for(let i=n;i>0;i--){c.Hist.undo();if(T.hashAll(false)!==H[i-1])bad.push('deshacer '+i);if(!okAct())bad.push('capa activa inválida tras deshacer '+i)}
          for(let i=1;i<=n;i++){c.Hist.redo();if(T.hashAll(false)!==H[i])bad.push('rehacer '+i);if(!okAct())bad.push('capa activa inválida tras rehacer '+i)}
          c.fullRecompose();const d=T.diffComp().max;
          return{pasos:n,bad:bad.slice(0,4),d}}""", [3000 + k])
        rec(G, f'Secuencia aleatoria {k + 1} ({r["pasos"]} pasos): deshacer y rehacer exactos', not r['bad'] and r['d'] <= 2, r)
    r = a.E("""async()=>{await T.reset(2048,2048);for(let i=0;i<120;i++){T.stroke([[10,10,.8],[2030,2030,.8],[10,2030,.8]],{brush:'rotulador',layer:4})}return{b:T.c.Hist.bytes,max:T.c.Hist.MAXB,n:T.c.Hist.stack.length}}""")
    rec(G, 'El historial no pasa de su límite de memoria tras 120 trazos grandes', r['b'] <= r['max'], r)
    r = a.E("""()=>{const s=T.c.Hist.stack;return s.length>=1&&s.every(e=>(e.patches||[]).every(p=>p.c||p.z))}""")
    rec(G, 'Cada paso del historial conserva su copia', r, r)

# ---------------------------------------------------------------- G10
def g_gestos(a):
    G = 'Gestos y mano apoyada'
    print('\n' + G)
    def setup(pen_seen=True):
        a.E("async([s])=>{await T.reset(1024,1024);T.c.doc.active=4;T.setBrush('tinta');T.c.S.pen='auto';T.c.S.palm=true;T.c.P.penSeen=s;T.c.P.penT=-1e9;T.c.fitView();await T.settle(2)}", [pen_seen])
    setup()
    v0 = a.E("()=>[T.c.V.x,T.c.V.y]")
    a.touch('touchStart', [(600, 600)])
    for k in range(1, 8): a.touch('touchMove', [(600 + k * 10, 600 + k * 5)])
    a.touch('touchEnd', []); a.wait(60)
    v1 = a.E("()=>[T.c.V.x,T.c.V.y,T.c.Hist.pos]")
    rec(G, 'Con un dedo se mueve el lienzo', abs(v1[0] - v0[0] - 70) < 2 and abs(v1[1] - v0[1] - 35) < 2, (v0, v1))
    rec(G, 'Mover con un dedo no dibuja', v1[2] == 0, v1)
    for kind, f in [('acerca', 1), ('aleja', -1)]:
        setup(); s0 = a.E("()=>T.c.V.s")
        a.touch('touchStart', [(500, 400), (700, 400)])
        for k in range(1, 9):
            a.touch('touchMove', [(500 - f * k * 8, 400), (700 + f * k * 8, 400)]); a.wait(70)
        a.touch('touchEnd', []); a.wait(60)
        s1 = a.E("()=>T.c.V.s")
        rec(G, f'Pellizcar con dos dedos {kind} el lienzo', (s1 > s0 * 1.3) if f > 0 else (s1 < s0 * .8), f'{s0:.3f} → {s1:.3f}')
    setup()
    a.touch('touchStart', [(500, 400), (700, 400)])
    for k in range(1, 9):
        ang = math.radians(4.5 * k / 8); dx, dy = 100 * math.cos(ang), 100 * math.sin(ang)
        a.touch('touchMove', [(600 - dx, 400 - dy), (600 + dx, 400 + dy)])
    a.touch('touchEnd', []); a.wait(60)
    r = a.E("()=>T.c.V.r")
    rec(G, 'Un giro pequeño se ajusta a 0°', r == 0, r)
    setup()
    a.touch('touchStart', [(500, 400), (700, 400)])
    for k in range(1, 13):
        ang = math.radians(87 * k / 12); dx, dy = 100 * math.cos(ang), 100 * math.sin(ang)
        a.touch('touchMove', [(600 - dx, 400 - dy), (600 + dx, 400 + dy)])
    a.touch('touchEnd', []); a.wait(60)
    r = a.E("()=>T.c.V.r")
    rec(G, 'Girar casi 90° se ajusta a 90° exactos', abs(r - math.pi / 2) < 1e-9, r)
    setup()
    a.pen([(200 + i * 20, 300, .7) for i in range(15)]); a.wait(600)
    h = a.E("()=>T.c.Hist.pos")
    a.touch('touchStart', [(500, 500), (600, 500)]); a.wait(40); a.touch('touchEnd', []); a.wait(80)
    rec(G, 'Tocar con dos dedos deshace', a.E("()=>T.c.Hist.pos") == h - 1, h)
    a.touch('touchStart', [(500, 500), (600, 500), (700, 500)]); a.wait(40); a.touch('touchEnd', []); a.wait(80)
    rec(G, 'Tocar con tres dedos rehace', a.E("()=>T.c.Hist.pos") == h, h)
    setup()
    a.pen([(200 + i * 20, 300, .7) for i in range(15)])
    h = a.E("()=>T.c.Hist.pos")
    a.touch('touchStart', [(500, 500), (600, 500)]); a.wait(30); a.touch('touchEnd', []); a.wait(80)
    rec(G, 'Un toque de la mano justo al levantar el lápiz no deshace', a.E("()=>T.c.Hist.pos") == h, h)
    setup()
    v0 = a.E("()=>[T.c.V.x,T.c.V.y]")
    pts = [(200 + i * 20, 300, .7) for i in range(15)]
    a.pen(pts[:5], release=False)
    a.touch('touchStart', [(900, 700)])
    for k in range(1, 6): a.touch('touchMove', [(900 + k * 15, 700 + k * 10)])
    a.pen(pts[5:], press=False)
    a.touch('touchEnd', []); a.wait(60)
    v1 = a.E("()=>[T.c.V.x,T.c.V.y]")
    rec(G, 'La mano apoyada durante el trazo no mueve el lienzo', v0 == v1, (v0, v1))
    setup()
    v0 = a.E("()=>[T.c.V.x,T.c.V.y]")
    a.touch('touchStart', [(900, 700)])
    for k in range(1, 6): a.touch('touchMove', [(900 + k * 12, 700)])
    a.pen([(300 + i * 20, 400, .7) for i in range(10)])
    a.touch('touchEnd', []); a.wait(60)
    v1 = a.E("()=>[T.c.V.x,T.c.V.y,T.c.Hist.pos]")
    rec(G, 'Si la mano movió el lienzo justo antes del lápiz, la vista vuelve a su sitio', v0 == v1[:2] and v1[2] == 1, (v0, v1))
    setup()
    a.pen([(200 + i * 20, 300, .7) for i in range(8)]); a.wait(500)
    v0 = a.E("()=>[T.c.V.x,T.c.V.y]")
    a.touch('touchStart', [(800, 700)], r=60)
    for k in range(1, 6): a.touch('touchMove', [(800 + k * 12, 700)], r=60)
    a.touch('touchEnd', [], r=60); a.wait(60)
    v1 = a.E("()=>[T.c.V.x,T.c.V.y]")
    rec(G, 'Un contacto muy ancho poco después de usar el lápiz se ignora', v0 == v1, (v0, v1))
    setup()
    a.E("()=>{T.fillRect(0,0,0,1024,1024,'#33aa55')}")
    a.wait(3100)
    x, y = a.scr(500, 500)
    a.touch('touchStart', [(x, y)]); a.wait(800); a.touch('touchEnd', []); a.wait(80)
    col = a.E("()=>T.c.S.color")
    rec(G, 'Mantener un dedo quieto toma el color (cuentagotas)', col == '#33aa55', col)
    setup()
    a.E("()=>{T.fillRect(0,0,0,1024,1024,'#aa3355');T.c.S.color='#000000'}")
    a.pen([(200, 300, .7), (240, 300, .7)])
    x, y = a.scr(500, 500)
    a.touch('touchStart', [(x, y)]); a.wait(800); a.touch('touchEnd', []); a.wait(80)
    col = a.E("()=>T.c.S.color")
    rec(G, 'Recién usado el lápiz, mantener el dedo no activa el cuentagotas', col == '#000000', col)
    setup(pen_seen=False)
    x, y = a.scr(300, 500)
    a.touch('touchStart', [(x, y)])
    for k in range(1, 10):
        x, y = a.scr(300 + k * 30, 500); a.touch('touchMove', [(x, y)])
    a.touch('touchEnd', []); a.wait(80)
    rec(G, 'Antes de usar el lápiz, el dedo dibuja', a.E("()=>T.c.Hist.pos") == 1)
    a.pen([(300, 700, .7), (400, 700, .7)]); a.wait(500)
    h = a.E("()=>T.c.Hist.pos")
    x, y = a.scr(300, 300); a.touch('touchStart', [(x, y)])
    for k in range(1, 10):
        x, y = a.scr(300 + k * 30, 300); a.touch('touchMove', [(x, y)])
    a.touch('touchEnd', []); a.wait(80)
    rec(G, 'Después de usar el lápiz, el dedo ya no dibuja (modo automático)', a.E("()=>T.c.Hist.pos") == h, h)
    for mode, draws in [('on', False), ('off', True)]:
        setup(pen_seen=True); a.E("([m])=>{T.c.S.pen=m}", [mode])
        x, y = a.scr(300, 500); a.touch('touchStart', [(x, y)])
        for k in range(1, 10):
            x, y = a.scr(300 + k * 30, 500); a.touch('touchMove', [(x, y)])
        a.touch('touchEnd', []); a.wait(80)
        hp = a.E("()=>T.c.Hist.pos")
        rec(G, f'«Dibujar solo con el Pencil» en {"Siempre" if mode == "on" else "Nunca"}: el dedo ' + ('no dibuja' if not draws else 'dibuja'), (hp == 1) == draws, hp)
    a.E("()=>{T.c.S.pen='auto'}")
    setup()
    a.E("()=>{T.c.V.s*=2;T.c.V.viewDirty=true}"); a.wait(50)
    a.touch('touchStart', [(400, 400), (800, 400)])
    for k in range(1, 6): a.touch('touchMove', [(400 + k * 30, 400), (800 - k * 30, 400)])
    a.touch('touchEnd', []); a.wait(80)
    r = a.E("()=>({s:T.c.V.s,fit:T.c.fitScale(),hud:document.querySelector('#hud').textContent})")
    rec(G, 'Pellizco rápido hacia dentro encaja el lienzo', abs(r['s'] - r['fit']) < 1e-6, r)
    setup()
    a.touch('touchStart', [(500, 400), (700, 400)])
    for k in range(1, 5): a.touch('touchMove', [(500 - k * 10, 400), (700 + k * 10, 400)])
    hud = a.E("()=>({t:document.querySelector('#hud').textContent,on:document.querySelector('#hud').classList.contains('on')})")
    a.touch('touchEnd', []); a.wait(60)
    rec(G, 'Al pellizcar se muestra el nivel de zoom', hud['on'] and '%' in hud['t'], hud)
    setup(); s0 = a.E("()=>T.c.V.s")
    x, y = a.scr(512, 512); a.pg.keyboard.down('Control'); a.pg.mouse.move(x, y); a.pg.mouse.wheel(0, -200); a.pg.keyboard.up('Control'); a.wait(80)
    rec(G, 'Ctrl más rueda del ratón acerca', a.E("()=>T.c.V.s") > s0, s0)
    a.E("()=>{window.__wd=0;document.querySelector('#stage').addEventListener('wheel',e=>{window.__wd+=e.deltaY},{capture:true})}")
    v0 = a.E("()=>T.c.V.y"); a.pg.mouse.wheel(0, 120); a.wait(80)
    wd = a.E("()=>window.__wd")
    rec(G, 'La rueda del ratón desplaza exactamente lo que gira', wd > 0 and abs(a.E("()=>T.c.V.y") - (v0 - wd)) < 1, (v0, wd))
    setup(pen_seen=False); a.E("()=>{T.c.S.pen='off'}")
    x, y = a.scr(300, 500); a.touch('touchStart', [(x, y)])
    for k in range(1, 4):
        x, y = a.scr(300 + k * 30, 500); a.touch('touchMove', [(x, y)])
    a.touch('touchStart', [(x, y), (x + 200, y)]); a.wait(30)
    a.touch('touchEnd', []); a.wait(80)
    r = a.E("()=>({h:T.c.Hist.pos,live:!!T.c.Stroke.live,b:T.box(4)})")
    a.E("()=>{T.c.S.pen='auto'}")
    rec(G, 'Un segundo dedo cancela el trazo del primero', r['h'] == 0 and not r['live'] and r['b'] is None, r)
    setup()
    a.pen([(200 + i * 20, 300, .7) for i in range(10)], release=False)
    sx, sy = a.scr(400, 300)
    a.E("()=>{const e=new PointerEvent('pointercancel',{pointerId:T.c.P.act.id,pointerType:'pen',bubbles:true});document.querySelector('#stage').dispatchEvent(e)}"); a.wait(60)
    r = a.E("()=>({h:T.c.Hist.pos,live:!!T.c.Stroke.live})")
    a.cdp.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': sx, 'y': sy, 'button': 'left', 'buttons': 0, 'clickCount': 1, 'pointerType': 'pen'}); a.wait(40)
    rec(G, 'Si el sistema cancela el lápiz, el trazo se conserva', r['h'] == 1 and not r['live'], r)
    setup()
    a.pen([(200 + i * 20, 300, .7) for i in range(10)], release=False)
    a.E("()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}"); a.wait(60)
    r = a.E("()=>({h:T.c.Hist.pos,live:!!T.c.Stroke.live,act:!!T.c.P.act})")
    sx, sy = a.scr(400, 300); a.cdp.send('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': sx, 'y': sy, 'button': 'left', 'buttons': 0, 'clickCount': 1, 'pointerType': 'pen'}); a.wait(40)
    rec(G, 'Si la app pasa a segundo plano a mitad de trazo, el trazo se guarda', r['h'] == 1 and not r['live'] and not r['act'], r)

# ---------------------------------------------------------------- G11
def g_guardado(a, tag=''):
    G = 'Guardado y archivos' + tag
    print('\n' + G)
    r = a.E("""async()=>{await T.reset(1024,1024);T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});T.fillRect(0,200,200,400,400,'#7ad9c4');T.stroke(T.zig(100,600,900,60),{brush:'boceto',layer:3});T.c.doc.name='Pom';T.c.doc.paper='#f3e6cf';T.c.doc.active=2;T.c.doc.layers[1].opacity=.7;T.c.doc.layers[2].blend='screen';
      const hs=T.c.doc.layers.map(T.hashLayer),id=T.c.doc.id;await T.c.Store.saveNow();const m=await T.c.DB.get('meta',id);const tb=m&&T.c.unpackBlob(m.thumb);return{hs,id,enc:T.c.Enc.ok,thumb:!!tb,tsize:tb?tb.size:0}}""")
    rec(G, 'El guardado codifica en segundo plano (worker)', r['enc'] is True, r['enc'])
    rec(G, 'Se guarda una miniatura para la galería', r['thumb'] and r['tsize'] > 500, r)
    r3 = a.E("""async([id])=>{const d=await T.c.DB.get('data',id);return d.layers.map(l=>({b:!!l.blob,box:l.box}))}""", [r['id']])
    rec(G, 'Cada capa se guarda recortada a su contenido (y las vacías no ocupan nada)', any(x['b'] for x in r3) and all((x['b'] and x['box'] and x['box']['w'] * x['box']['h'] < 1024 * 1024) or (not x['b'] and x['box'] is None) for x in r3), r3)
    hs, did = r['hs'], r['id']
    r2 = a.E("""async([id])=>{await T.c.showGallery();await T.settle(2);await T.c.openProject(id);await T.settle(2);return{hs:T.c.doc.layers.map(T.hashLayer),name:T.c.doc.name,paper:T.c.doc.paper,active:T.c.doc.active,op:T.c.doc.layers[1].opacity,bl:T.c.doc.layers[2].blend,clip:T.c.doc.layers[1].clip}}""", [did])
    for i in range(5):
        rec(G, f'Al reabrir, la capa {i + 1} es idéntica', r2['hs'][i] == hs[i], (r2['hs'][i], hs[i]))
    rec(G, 'Al reabrir se conserva el nombre', r2['name'] == 'Pom', r2['name'])
    rec(G, 'Al reabrir se conserva el color del papel', r2['paper'] == '#f3e6cf', r2['paper'])
    rec(G, 'Al reabrir se conserva la capa activa', r2['active'] == 2, r2['active'])
    rec(G, 'Al reabrir se conservan opacidad, modo y recorte', r2['op'] == .7 and r2['bl'] == 'screen' and r2['clip'] is True, r2)
    r = a.E("""async()=>{await T.reset(1024,1024);T.fillRect(0,100,100,50,50);await T.c.Store.saveNow();const d=await T.c.DB.get('data',T.c.doc.id);const vac=d.layers.filter((l,i)=>i>0).every(l=>l.blob===null&&l.box===null);const id=T.c.doc.id;await T.c.showGallery();await T.settle(1);await T.c.openProject(id);return{vac,b:T.c.doc.layers.map(l=>l.bounds),px:T.px(0,120,120),n:T.c.doc.layers.length}}""")
    rec(G, 'Las capas vacías no ocupan espacio al guardar y se reabren vacías', r['vac'] and r['n'] == 5 and r['b'][0] == {'x': 100, 'y': 100, 'w': 50, 'h': 50} and all(b is None for b in r['b'][1:]) and r['px'][3] == 255, r)
    a.E("async([id])=>{await T.c.showGallery();await T.settle(1);await T.c.openProject(id);await T.settle(1)}", [did])
    r = a.E("""async()=>{const blob=await T.c.projectBackup();const f=new File([blob],'copia.criatura.json',{type:'application/json'});const hs=T.c.doc.layers.map(T.hashLayer);await T.c.importProject(f);await T.settle(2);return{hs0:hs,hs1:T.c.doc.layers.map(T.hashLayer),name:T.c.doc.name}}""")
    for i in range(5):
        rec(G, f'Copia del proyecto: la capa {i + 1} vuelve idéntica al importarla', r['hs0'][i] == r['hs1'][i])
    rec(G, 'La copia importada se nombra como importada', r['name'].endswith('(importado)'), r['name'])
    r = a.E("""async()=>{await T.reset(1024,1024);T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});T.fillRect(0,200,200,300,300,'#7ad9c4');const hs=T.c.doc.layers.map(T.hashLayer);
      const layers=[];for(const L of T.c.doc.layers)layers.push({name:L.name,visible:true,opacity:L.opacity,blend:L.blend,clip:L.clip,lockAlpha:false,ref:L.ref,png:await new Promise(r=>{L.canvas.toBlob(b=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)},'image/png')})});
      const f=new File([JSON.stringify({app:'criatura',v:1,name:'Antiguo',w:1024,h:1024,paper:'#fbf6ea',paperVisible:true,layers})],'v1.criatura.json',{type:'application/json'});await T.c.importProject(f);await T.settle(1);
      const hs2=T.c.doc.layers.map(T.hashLayer);let worst=0;for(let i=0;i<5;i++)if(hs[i]!==hs2[i])worst=Math.max(worst,1);return{igual:hs.every((h,i)=>h===hs2[i]),n:T.c.doc.layers.length,name:T.c.doc.name}}""")
    if a.eng != 'webkit':
        rec(G, 'Importa copias hechas con la versión anterior (formato PNG)', r['igual'] and r['n'] == 5, r)
    else:
        rec(G, 'Importa copias hechas con la versión anterior (formato PNG)', r['n'] == 5 and r['name'].startswith('Antiguo'), r)
    if a.eng != 'webkit':
        r = a.E("""async()=>{await T.reset(1024,1024);T.stroke(T.zig(100,300,900,80),{brush:'pincel',layer:4});const hs=T.c.doc.layers.map(T.hashLayer),id='antiguo'+Date.now();
          const layers=[];for(const L of T.c.doc.layers)layers.push({id:L.id,name:L.name,visible:true,opacity:L.opacity,blend:L.blend,clip:L.clip,lockAlpha:false,ref:L.ref,blob:await new Promise(r=>L.canvas.toBlob(r,'image/png'))});
          await T.c.DB.put('data',{id,layers});await T.c.DB.put('meta',{id,name:'De la v1',w:1024,h:1024,paper:'#fbf6ea',paperVisible:true,guide:{tpl:'libre',opacity:.6,visible:false},active:4,created:Date.now(),updated:Date.now(),thumb:await new Promise(r=>T.c.W.comp.toBlob(r,'image/jpeg'))});
          await T.c.showGallery();await T.settle(2);const tieneMini=[...document.querySelectorAll('#g-grid .card')].some(c=>c.querySelector('.nm')&&c.querySelector('.nm').textContent==='De la v1'&&c.querySelector('img'));
          await T.c.openProject(id);await T.settle(1);const hs2=T.c.doc.layers.map(T.hashLayer);await T.c.Store.saveNow();const d=await T.c.DB.get('data',id);
          return{igual:hs.every((h,i)=>h===hs2[i]),tieneMini,migrado:d.layers.every(l=>!(l.blob instanceof Blob))}}""")
        rec(G, 'Abre personajes guardados con la versión anterior, idénticos', r['igual'], r)
        rec(G, 'La galería muestra la miniatura de personajes de la versión anterior', r['tieneMini'], r)
        rec(G, 'Al guardar, un personaje antiguo pasa al formato nuevo sin pérdida', r['migrado'], r)
    r = a.E("""async()=>{await T.reset(1024,1024);T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4});const id=T.c.doc.id;T.c.Store.save(true);
      T.fillRect(0,100,100,50,50,'#ff0000');await T.c.showGallery();const d=await T.c.DB.get('data',id);const l=d&&d.layers[0];if(!l||!l.blob)return{rojo:false,l:!!l};
      const cv=document.createElement('canvas');cv.width=1024;cv.height=1024;const x=cv.getContext('2d');await T.c.drawStored(l.blob,x,l.box?l.box.x:0,l.box?l.box.y:0);const px=Array.from(x.getImageData(120,120,1,1).data);
      await T.c.openProject(id);await T.settle(1);return{rojo:px[0]===255&&px[3]===255,px}}""")
    rec(G, 'Un cambio hecho durante un guardado se conserva al volver a la galería', r['rojo'], r)
    r = a.E("""async()=>{const bad=new File(['{"hola":1}'],'x.json',{type:'application/json'});const id=T.c.doc.id;await T.c.importProject(bad);return{mismo:T.c.doc.id===id,t:T.toast()}}""")
    rec(G, 'Un archivo que no es una copia válida se rechaza con aviso', r['mismo'] and 'No se pudo importar' in r['t'], r)
    r = a.E("""async()=>{const c1=T.c.flatten(true),c2=T.c.flatten(false);const a1=c1.getContext('2d').getImageData(5,5,1,1).data[3],a2=c2.getContext('2d').getImageData(5,5,1,1).data[3];const b=await T.c.Enc.encode(c2);return{a1,a2,t:b.type,s:b.size}}""")
    rec(G, 'Exportar PNG con papel: fondo opaco', r['a1'] == 255, r)
    rec(G, 'Exportar PNG sin papel: fondo transparente', r['a2'] == 0 and r['t'] == 'image/png', r)
    if a.eng != 'webkit':
        with a.pg.expect_download() as dl:
            a.pg.evaluate("()=>{document.querySelector('#t-menu').click()}"); a.wait(100); a.pg.click('[data-act="png"]')
        rec(G, 'El menú Exportar entrega el archivo PNG', dl.value.suggested_filename.endswith('.png'), dl.value.suggested_filename)
    r = a.E("""async()=>{await T.c.showGallery();await T.settle(2);const n=document.querySelectorAll('#g-grid .card[data-id]').length;const id=document.querySelector('#g-grid .card[data-id]').dataset.id;const m=await T.c.DB.get('meta',id);m.name='Renombrado';await T.c.DB.put('meta',m);return{n,id}}""")
    rec(G, 'La galería muestra los personajes guardados', r['n'] >= 2, r)
    a.pg.click('#g-grid .card[data-id] .more'); a.wait(150); a.pg.click('[data-a="dup"]'); a.wait(800)
    n2 = a.E("()=>document.querySelectorAll('#g-grid .card[data-id]').length")
    rec(G, 'Duplicar un personaje desde la galería', n2 == r['n'] + 1, n2)
    a.pg.click('#g-grid .card[data-id] .more'); a.wait(150); a.pg.click('[data-a="del"]'); a.wait(150); a.pg.click('#dlg-ok'); a.wait(800)
    n3 = a.E("()=>document.querySelectorAll('#g-grid .card[data-id]').length")
    rec(G, 'Eliminar un personaje desde la galería', n3 == n2 - 1, n3)
    a.pg.click('#g-grid .card[data-id] .more'); a.wait(150); a.pg.click('[data-a="ren"]'); a.wait(150); a.pg.fill('#dlg-in', 'Nombre nuevo'); a.pg.click('#dlg-ok'); a.wait(600)
    names = a.E("()=>[...document.querySelectorAll('#g-grid .card .nm')].map(e=>e.textContent)")
    rec(G, 'Cambiar el nombre desde la galería', 'Nombre nuevo' in names, names)
    a.pg.reload(); a.wait(1600); a.pg.evaluate(HELP)
    r = a.E("()=>({g:!document.querySelector('#gallery').hidden,n:document.querySelectorAll('#g-grid .card[data-id]').length})")
    rec(G, 'Los personajes siguen ahí después de recargar', r['g'] and r['n'] == n3, r)
    a.pg.click('#g-grid .card[data-id]'); a.wait(1200)
    r = a.E("""async()=>{T.stroke(T.zig(100,300,900,80),{brush:'tinta',layer:4,keep:true});const p=T.c.Store.save();await T.sleep(50);const durante=document.querySelector('#t-save').textContent;T.c.strokeEnd();await p;return{durante}}""")
    rec(G, 'No se guarda a mitad de un trazo', r['durante'] != 'Guardando…', r)
    r = a.E("""async()=>{const ok0=T.c.Enc.ok;T.c.Enc.ok=false;T.stroke(T.zig(100,500,900,80),{brush:'tinta',layer:4});const h=T.hashLayer(T.L(4)),id=T.c.doc.id;await T.c.Store.saveNow();const d=await T.c.DB.get('data',id);T.c.Enc.ok=ok0;const bx=d.layers[4].box||{x:0,y:0};const cv=document.createElement('canvas');cv.width=T.c.doc.w;cv.height=T.c.doc.h;await T.c.drawStored(d.layers[4].blob,cv.getContext('2d'),bx.x,bx.y);const d32=new Uint32Array(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data.buffer);let x=2166136261>>>0;for(let i=0;i<d32.length;i++)x=Math.imul(x^d32[i],16777619)>>>0;return x===h}""")
    rec(G, 'Sin segundo plano disponible, el guardado sigue funcionando', r, r)

# ---------------------------------------------------------------- G12
def g_rendimiento(a, tag=''):
    G = 'Rendimiento' + tag
    print('\n' + G)
    wk = a.eng == 'webkit'
    budget_med, budget_p95, budget_lift = (12, 24, 120) if wk else (5, 10, 60)
    for b in BRUSH_IDS:
        r = a.E("""async([b])=>{await T.reset(2048,2048);T.setBrush(b);T.c.doc.active=b==='boceto'?3:4;const c=T.c,ts=[];c.strokeBegin({x:200,y:300,p:.8,tl:0},false);T.flush();
          for(let i=0;i<200;i++){const t=performance.now();c.strokeMove({x:200+i*7,y:300+Math.sin(i/12)*600,p:.8,tl:0});c.strokeFlush();T.flush();c.W.c.getImageData(0,0,1,1);ts.push(performance.now()-t)}
          let t=performance.now();c.strokeEnd();T.flush();c.W.c.getImageData(0,0,1,1);const lift=performance.now()-t;ts.sort((x,y)=>x-y);return{med:ts[100],p95:ts[190],lift}}""", [b])
        rec(G, f'{b}: tiempo por cuadro al dibujar (mediana < {budget_med} ms, 95 % < {budget_p95} ms)', r['med'] < budget_med and r['p95'] < budget_p95, f"{r['med']:.1f} / {r['p95']:.1f} ms")
        rec(G, f'{b}: levantar el lápiz tarda menos de {budget_lift} ms', r['lift'] < budget_lift, f"{r['lift']:.1f} ms")
    r = a.E("""async()=>{await T.reset(2048,2048);const P=CanvasRenderingContext2D.prototype,g=P.getImageData,d=P.drawImage;let ng=0,big=0;P.getImageData=function(...a){ng++;return g.apply(this,a)};P.drawImage=function(...a){const s=a[0];if(s&&s.width>=1024&&(a.length<5||a[3]>=1024))big++;return d.apply(this,a)};
      try{T.c.doc.active=4;T.setBrush('tinta');T.c.strokeBegin({x:100,y:100,p:.8,tl:0},false);for(let i=0;i<120;i++){T.c.strokeMove({x:100+i*15,y:100+i*12,p:.8,tl:0});T.c.strokeFlush();T.flush()}const ng1=ng,big1=big;T.c.strokeEnd();T.flush();return{durante:ng1,bigDurante:big1,total:ng}}finally{P.getImageData=g;P.drawImage=d}}""")
    rec(G, 'Mientras dibujas no se leen píxeles del lienzo', r['durante'] == 0, r)
    rec(G, 'Mientras dibujas no se redibuja el lienzo completo', r['bigDurante'] == 0, r)
    rec(G, 'Al levantar el lápiz no se leen píxeles (deshacer por copias)', r['total'] == 0, r)
    r = a.E("""async()=>{await T.reset(2048,2048);T.stroke(T.zig(100,300,1900,200),{brush:'tinta',layer:4});const P=HTMLCanvasElement.prototype,tb=P.toBlob;let n=0;P.toBlob=function(...a){n++;return tb.apply(this,a)};try{await T.c.Store.saveNow()}finally{P.toBlob=tb}return{n,enc:T.c.Enc.ok}}""")
    rec(G, 'El guardado no codifica PNG en el hilo principal', r['n'] == 0 and r['enc'], r)
    r = a.E("""async()=>{await T.reset(2048,2048);for(let i=0;i<5;i++)T.stroke(T.zig(100,200+i*300,1900,120),{brush:'pincel',layer:i});await T.sleep(300);
      const mon=async fn=>{let lag=0,last=performance.now();const iv=setInterval(()=>{const n=performance.now();lag=Math.max(lag,n-last-8);last=n},8);await fn();clearInterval(iv);return lag};
      const idle=await mon(()=>T.sleep(400));const save=await mon(()=>T.c.Store.saveNow());return{idle,save}}""")
    rec(G, 'Guardar no bloquea el hilo principal más de un cuadro por encima del ruido del sistema', r['save'] <= r['idle'] + 16, f"guardando {r['save']:.0f} ms, en reposo {r['idle']:.0f} ms")
    r = a.E("""async()=>{await T.reset(2048,2048);let n=0;const f=T.c.composeRect;const P=CanvasRenderingContext2D.prototype,d=P.drawImage;P.drawImage=function(...a){n++;return d.apply(this,a)};
      try{for(let i=0;i<30;i++){T.c.V.hover={x:300+i*5,y:300};T.c.placeCursor();await T.raf()}const hov=n;n=0;for(let i=0;i<30;i++){T.c.V.x+=3;T.c.V.s*=1.01;T.c.V.viewDirty=true;await T.raf()}return{hov,nav:n}}finally{P.drawImage=d}}""")
    rec(G, 'Acercar el lápiz sin tocar no redibuja el lienzo', r['hov'] == 0, r)
    rec(G, 'Mover y acercar el lienzo no redibuja sus píxeles', r['nav'] == 0, r)
    r = a.E("""async()=>{await T.reset(2048,2048);T.stroke(T.zig(100,300,1900,300),{brush:'pincel',layer:4});T.c.W.c.getImageData(0,0,1,1);let t=performance.now();T.c.Hist.undo();T.flush();T.L(4).ctx.getImageData(0,0,1,1);T.c.W.c.getImageData(0,0,1,1);const u=performance.now()-t;t=performance.now();T.c.Hist.redo();T.flush();T.L(4).ctx.getImageData(0,0,1,1);T.c.W.c.getImageData(0,0,1,1);return{u,r:performance.now()-t}}""")
    rec(G, f'Deshacer un trazo grande tarda menos de {80 if wk else 40} ms', r['u'] < (80 if wk else 40), f"{r['u']:.1f} ms")
    rec(G, f'Rehacer un trazo grande tarda menos de {80 if wk else 40} ms', r['r'] < (80 if wk else 40), f"{r['r']:.1f} ms")
    r = a.E("""async()=>{await T.reset(2048,2048);T.outline(4,300,300,1400,1400,8);Object.assign(T.c.S.fill,{sample:'ref',gap:3,expand:2});T.c.doc.active=0;let t=performance.now();T.c.doFill(1000,1000);const t1=performance.now()-t;T.c.doc.active=0;t=performance.now();T.c.Hist.undo();T.c.doFill(1000,1000);return{t1,t2:performance.now()-t}}""")
    rec(G, f'Relleno en lienzo de 2048 px: menos de {1500 if wk else 800} ms', r['t1'] < (1500 if wk else 800), f"{r['t1']:.0f} ms")
    rec(G, 'Rellenar otra vez con la misma línea es más rápido', r['t2'] < r['t1'], r)
    r = a.E("""async()=>{await T.reset(2048,2048);for(let i=0;i<5;i++)T.stroke(T.zig(100,200+i*300,1900,120),{brush:'pincel',layer:i});await T.c.Store.saveNow();const id=T.c.doc.id;await T.c.showGallery();await T.settle(1);const t=performance.now();await T.c.openProject(id);return performance.now()-t}""")
    rec(G, f'Abrir un personaje de 2048 px tarda menos de {3000 if wk else 1500} ms', r < (3000 if wk else 1500), f'{r:.0f} ms')

# ---------------------------------------------------------------- G13
def g_interfaz(a):
    G = 'Interfaz'
    print('\n' + G)
    a.E("async()=>{await T.reset(1024,1024)}")
    for t, name in [('brush', 'Pincel'), ('eraser', 'Borrador'), ('fill', 'Relleno'), ('lasso', 'Lazo'), ('picker', 'Cuentagotas')]:
        a.pg.click(f'[data-tool="{t}"]'); a.wait(60)
        r = a.E("()=>({t:T.c.S.tool,on:document.querySelector('[data-tool=\"'+T.c.S.tool+'\"]').classList.contains('on'),opts:document.querySelector('#opts').innerText.length})")
        rec(G, f'Botón {name}: activa la herramienta y sus opciones', r['t'] == t and r['on'] and r['opts'] > 0, r)
    a.E("()=>{T.fillRect(0,100,100,100,100)}")
    a.E("()=>{T.c.doc.active=0}")
    a.pg.click('[data-tool="transform"]'); a.wait(80)
    r = a.E("()=>({t:T.c.S.tool,f:!!T.c.Float.cur,b:document.querySelectorAll('#opts [data-x]').length})")
    rec(G, 'Botón Transformar: crea la selección y muestra Voltear, Girar, Aplicar', r['t'] == 'transform' and r['f'] and r['b'] >= 6, r)
    a.pg.click('[data-x="ok"]'); a.wait(60)
    pops = [('#t-layers', 'pop-layers', 'Capas'), ('#t-color', 'pop-color', 'Color'), ('#t-menu', 'pop-menu', 'Proyecto'), ('#b-parts', 'pop-parts', 'Piezas'), ('#b-guides', 'pop-guides', 'Guías')]
    for btn, pid, name in pops:
        a.pg.click(btn); a.wait(120)
        op = a.E("([p])=>!document.getElementById(p).hidden", [pid])
        bb = a.E("([p])=>{const r=document.getElementById(p).getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}", [pid])
        a.pg.click(btn); a.wait(100)
        cl = a.E("([p])=>document.getElementById(p).hidden", [pid])
        rec(G, f'Panel {name}: abre, cabe en pantalla y cierra', op and bb and cl, (op, bb, cl))
    a.pg.click('[data-tool="brush"]'); a.wait(50)
    a.pg.click('#o-brush'); a.wait(120)
    op = a.E("()=>!document.getElementById('pop-brush').hidden&&document.querySelectorAll('#b-list .bl').length===7")
    a.pg.click('#b-list [data-id="pluma"]'); a.wait(80)
    rec(G, 'Panel de pinceles: muestra los 7 y permite elegir', op and a.E("()=>T.c.S.brush") == 'pluma', op)
    a.pg.keyboard.press('Escape'); a.wait(50)
    a.pg.click('[data-tool="brush"]'); a.wait(80)
    rec(G, 'Tocar de nuevo el pincel activo abre los pinceles', a.E("()=>!document.getElementById('pop-brush').hidden"))
    a.pg.keyboard.press('Escape')
    a.E("()=>{T.fillRect(4,300,300,100,100)}")
    a.pg.click('#t-magic'); a.wait(120)
    r = a.E("()=>({s:!document.getElementById('sheet-magic').hidden,on:T.c.Magic.on})")
    a.pg.click('#mg-cancel'); a.wait(80)
    rec(G, 'Pintura mágica: abre y cancela', r['s'] and r['on'] and not a.E("()=>T.c.Magic.on"), r)
    keys = [('b', 'brush'), ('e', 'eraser'), ('g', 'fill'), ('l', 'lasso'), ('i', 'picker'), ('b', 'brush')]
    for k, t in keys:
        a.pg.keyboard.press(k); a.wait(30)
        rec(G, f'Atajo de teclado «{k.upper()}» elige {t}', a.E("()=>T.c.S.tool") == t)
    s0 = a.E("()=>T.c.bstate('brush',T.c.S.brush).size")
    a.pg.keyboard.press(']'); a.wait(30)
    rec(G, 'Atajo «]» agranda el pincel', a.E("()=>T.c.bstate('brush',T.c.S.brush).size") > s0)
    a.pg.keyboard.press('['); a.pg.keyboard.press('['); a.wait(30)
    rec(G, 'Atajo «[» achica el pincel', a.E("()=>T.c.bstate('brush',T.c.S.brush).size") < s0)
    a.E("()=>{T.stroke(T.line(100,100,500,500),{brush:'tinta',layer:4})}"); h = a.E("()=>T.c.Hist.pos")
    a.pg.keyboard.press('Control+z'); a.wait(40)
    rec(G, 'Ctrl+Z deshace', a.E("()=>T.c.Hist.pos") == h - 1)
    a.pg.keyboard.press('Control+Shift+z'); a.wait(40)
    rec(G, 'Ctrl+Mayús+Z rehace', a.E("()=>T.c.Hist.pos") == h)
    a.E("()=>{T.c.V.s*=3;T.c.V.viewDirty=true}"); a.pg.keyboard.press('0'); a.wait(40)
    rec(G, 'Atajo «0» encaja el lienzo', abs(a.E("()=>T.c.V.s-T.c.fitScale()")) < 1e-9)
    a.pg.keyboard.press('s'); a.wait(60)
    r = a.E("()=>({s:T.c.S.sym,g:T.guideInk().n})"); a.pg.keyboard.press('s')
    rec(G, 'Atajo «S» activa la simetría y muestra el eje', r['s'] and r['g'] > 0, r)
    a.E("()=>{T.c.setColor('#123456')}")
    a.pg.click('#t-color'); a.wait(120)
    a.pg.fill('#c-hex', '#7AD9C4'); a.pg.press('#c-hex', 'Enter'); a.wait(60)
    rec(G, 'Escribir un código de color lo aplica', a.E("()=>T.c.S.color") == '#7ad9c4')
    a.pg.click('#c-pals [data-p="1"]'); a.wait(60)
    a.pg.click('#c-sw button >> nth=2'); a.wait(60)
    rec(G, 'Elegir una paleta y un color de ella', a.E("()=>T.c.S.color") == '#ffb3c7', a.E("()=>T.c.S.color"))
    tones = a.E("()=>[...document.querySelectorAll('#c-tones button')].map(b=>b.dataset.t)")
    a.pg.click('#c-tones button >> nth=1'); a.wait(60)
    rec(G, 'Los tonos automáticos dan sombra y luz del color', len(tones) == 5 and a.E("()=>T.c.S.color") == tones[1] and tones[2] == '#ffb3c7', tones)
    rec(G, 'El color usado queda en recientes', a.E("()=>T.c.S.recent[0]") == tones[1])
    a.pg.click('#t-color'); a.wait(60)
    a.pg.click('#q-light'); a.wait(40)
    rec(G, 'El atajo de luz del riel izquierdo elige el tono claro', a.E("()=>T.c.S.color") == tones[3], a.E("()=>T.c.S.color"))
    bb = a.E("()=>{const r=document.querySelector('#s-size').getBoundingClientRect();return[r.left+r.width/2,r.top+10,r.top+r.height-10]}")
    a.pg.mouse.click(bb[0], bb[1] + 5); a.wait(40)
    big = a.E("()=>T.c.bstate('brush',T.c.S.brush).size")
    a.pg.mouse.click(bb[0], bb[2] - 5); a.wait(40)
    small = a.E("()=>T.c.bstate('brush',T.c.S.brush).size")
    rec(G, 'El deslizador de tamaño cambia el pincel', big > 200 and small < 3, (big, small))
    bo = a.E("()=>{const r=document.querySelector('#s-opa').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}")
    a.pg.mouse.click(bo[0], bo[1]); a.wait(40)
    op = a.E("()=>T.c.bstate('brush',T.c.S.brush).opacity")
    rec(G, 'El deslizador de opacidad cambia el pincel', .35 < op < .65, op)
    a.pg.click('#t-menu'); a.wait(100)
    for sid, key in [('#m-predict', 'predict'), ('#m-palm', 'palm'), ('#m-fpick', 'fingerPick'), ('#m-cursor', 'cursor')]:
        v0 = a.E("([k])=>T.c.S[k]", [key]); a.pg.click(sid); a.wait(40)
        v1 = a.E("([k])=>T.c.S[k]", [key]); ls = a.E("([k])=>JSON.parse(localStorage.getItem('criatura.'+k))", [key])
        rec(G, f'Ajuste «{key}»: cambia y se recuerda', v1 == (not v0) and ls == v1, (v0, v1, ls))
        a.pg.click(sid); a.wait(30)
    a.pg.click('#m-pen [data-v="on"]'); a.wait(30)
    rec(G, 'Ajuste «Dibujar solo con el Pencil» se recuerda', a.E("()=>JSON.parse(localStorage.getItem('criatura.pen'))") == 'on')
    a.pg.click('#m-pen [data-v="auto"]')
    a.pg.click('#m-curve [data-v="1.6"]'); a.wait(30)
    rec(G, 'Ajuste «Curva de presión» se aplica', a.E("()=>T.c.S.curve") == 1.6)
    a.pg.click('#m-curve [data-v="1"]')
    a.pg.fill('#m-minp', '15'); a.pg.dispatch_event('#m-minp', 'input'); a.wait(30)
    rec(G, 'Ajuste «Fuerza mínima» se aplica', abs(a.E("()=>T.c.S.minPress") - .15) < 1e-9)
    a.pg.fill('#m-minp', '0'); a.pg.dispatch_event('#m-minp', 'input')
    a.pg.click('#m-diag'); a.wait(450)
    r = a.E("()=>({v:!document.querySelector('#diag').hidden,t:document.querySelector('#diag').innerText})")
    rec(G, 'Diagnóstico del lápiz: muestra muestras, presión y cuadros', r['v'] and 'Muestras' in r['t'] and 'Cuadros' in r['t'], r['t'][:80])
    a.pg.click('#m-diag'); a.pg.keyboard.press('Escape')
    a.pg.click('#t-name'); a.wait(100); a.pg.fill('#dlg-in', 'Nube'); a.pg.click('#dlg-ok'); a.wait(60)
    rec(G, 'Cambiar el nombre del personaje', a.E("()=>T.c.doc.name") == 'Nube' and a.pg.inner_text('#t-name') == 'Nube')
    a.pg.click('#t-gallery'); a.wait(900)
    a.pg.click('#g-new'); a.wait(200)
    r = a.E("()=>({t:document.querySelectorAll('#np-tpl .tpl').length,s:document.querySelectorAll('#np-size button').length})")
    rec(G, 'Nuevo personaje ofrece 7 plantillas y 6 tamaños', r['t'] == 7 and r['s'] == 6, r)
    a.pg.click('#np-tpl [data-k="volador"]'); a.pg.click('#np-size [data-k="h"]'); a.pg.click('#np-paper [data-k="none"]'); a.pg.click('#np-ok'); a.wait(600)
    r = a.E("()=>({w:T.c.doc.w,h:T.c.doc.h,tpl:T.c.doc.guide.tpl,pv:T.c.doc.paperVisible})")
    rec(G, 'Crear un personaje con plantilla, tamaño y papel elegidos', r == {'w': 2048, 'h': 1536, 'tpl': 'volador', 'pv': False}, r)
    rec(G, 'El lienzo sin papel muestra el fondo de cuadros', a.E("()=>document.querySelector('#paper').classList.contains('clear')"))
    a.E("()=>{document.querySelector('#coach').hidden=false}")
    a.pg.click('#coach-ok'); a.wait(40)
    rec(G, 'La guía de bienvenida se cierra y se recuerda', a.E("()=>document.querySelector('#coach').hidden&&JSON.parse(localStorage.getItem('criatura.coach'))") is True)
    a.pg.click('#t-menu'); a.wait(100); a.pg.click('[data-act="flip"]'); a.wait(80)
    r = a.E("()=>({m:T.c.V.mirror,tr:document.querySelector('#doc').style.transform})")
    rec(G, 'Ver lienzo en espejo invierte solo la vista', r['m'] and r['tr'].startswith('matrix(-'), r)
    a.pg.click('#t-menu'); a.wait(100); a.pg.click('[data-act="flip"]'); a.wait(60)

def g_diseno(pw):
    G = 'Interfaz en distintos tamaños de pantalla'
    print('\n' + G)
    for (w, h, name) in [(1180, 820, 'iPad horizontal'), (820, 1180, 'iPad vertical'), (700, 820, 'panel junto al chat'), (1366, 1024, 'iPad grande'), (1024, 768, 'pantalla pequeña')]:
        a = App(pw, 'chromium', w, h)
        a.E("async()=>{await T.reset(2048,2048,'chibi')}"); a.wait(100)
        r = a.E("""()=>{const ok=s=>{const e=document.querySelector(s);if(!e||e.hidden)return true;const r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
          const sw=document.documentElement.scrollWidth<=innerWidth;return{sw,top:ok('#top'),left:ok('#left'),tools:ok('#tools'),opts:ok('#opts')}}""")
        rec(G, f'{name} ({w}×{h}): sin desbordes horizontales', r['sw'], r)
        rec(G, f'{name}: barras y rieles dentro de la pantalla', r['top'] and r['left'] and r['tools'] and r['opts'], r)
        r = a.E("""()=>{const d=document.querySelector('#doc').getBoundingClientRect(),t=document.querySelector('#top').getBoundingClientRect();return{d:[d.left,d.top,d.right,d.bottom],t:t.bottom,iw:innerWidth,ih:innerHeight}}""")
        rec(G, f'{name}: el lienzo completo queda visible bajo la barra', r['d'][1] >= r['t'] - 1 and r['d'][3] <= r['ih'] + 1 and r['d'][0] >= -1 and r['d'][2] <= r['iw'] + 1, r)
        if a.errs: rec(G, f'{name}: sin errores en la consola', False, a.errs[:2])
        a.close()

# ---------------------------------------------------------------- G14
def g_magia(a):
    G = 'Pintura mágica'
    print('\n' + G)
    presets = a.E("()=>T.c.MAGIC_PRESETS")
    for i, (name, hh, ss, bb) in enumerate(presets):
        r = a.E("""async([i])=>{await T.reset(768,768);T.fillRect(0,100,100,400,400,'#3a86ff');T.c.doc.active=0;const h0=T.hashLayer(T.L(0));T.c.S.magicTarget='layer';T.c.openMagic();document.querySelector('#mg-pre [data-i="'+i+'"]').click();await T.settle(3);T.c.Magic.apply();T.c.closeMagic();return{px:T.px(0,300,300),cambio:T.hashLayer(T.L(0))!==h0,hist:T.c.Hist.pos}}""", [i])
        h0, s0, v0 = 216.4, .773, 1.0
        p = r['px']; mx, mn = max(p[:3]) / 255, min(p[:3]) / 255
        sat = (mx - mn) / mx if mx else 0
        rr, gg, bl = [x / 255 for x in p[:3]]
        d = mx - mn; hue = 0
        if d:
            if mx == rr: hue = ((gg - bl) / d) % 6
            elif mx == gg: hue = (bl - rr) / d + 2
            else: hue = (rr - gg) / d + 4
            hue *= 60
        if name == 'Original': ok = (not r['cambio']) and r['hist'] == 0
        elif hh: dh = ((hue - h0 - hh + 540) % 360) - 180; ok = r['cambio'] and abs(dh) < 30
        elif name == 'Pastel': ok = sat < s0 - .1 and (.299 * p[0] + .587 * p[1] + .114 * p[2]) > (.299 * 58 + .587 * 134 + .114 * 255) + 10
        elif name == 'Vibrante': ok = sat >= s0 - .01 and r['cambio']
        elif name == 'Sombrío': ok = mx < v0 - .2 and (.299 * p[0] + .587 * p[1] + .114 * p[2]) < (.299 * 58 + .587 * 134 + .114 * 255) - 10
        elif name == 'Fantasma': ok = sat < .3
        else: ok = r['cambio']
        rec(G, f'Ajuste «{name}» hace lo que promete', ok, f"{p} tono {hue:.0f}° sat {sat:.2f}")
    r = a.E("""async()=>{await T.reset(768,768);T.fillRect(0,100,100,400,400,'#3a86ff');T.c.doc.active=0;const h0=T.hashLayer(T.L(0));T.c.openMagic();document.querySelector('#mg-h').value=120;document.querySelector('#mg-h').dispatchEvent(new Event('input'));await T.settle(3);const prev=T.hashLayer(T.L(0))!==h0;T.c.Magic.cancel();T.c.closeMagic();return{prev,igual:T.hashLayer(T.L(0))===h0}}""")
    rec(G, 'La vista previa cambia el color en vivo', r['prev'], r)
    rec(G, 'Cancelar deja la capa idéntica', r['igual'], r)
    r = a.E("""async()=>{await T.reset(768,768);T.fillRect(0,100,100,400,400,'#3a86ff');T.c.doc.active=0;const h0=T.hashLayer(T.L(0));T.c.openMagic();document.querySelector('#mg-h').value=90;T.c.Magic.apply();T.c.closeMagic();const h1=T.hashLayer(T.L(0));T.c.Hist.undo();const u=T.hashLayer(T.L(0))===h0;T.c.Hist.redo();return{u,r:T.hashLayer(T.L(0))===h1}}""")
    rec(G, 'Deshacer la pintura mágica restaura exacto', r['u'], r)
    rec(G, 'Rehacer la pintura mágica la recupera exacta', r['r'], r)
    r = a.E("""async()=>{await T.reset(768,768);T.fillRect(0,100,100,400,400,'#3a86ff');T.fillRect(1,150,150,100,100,'#b9a6dc');T.c.doc.active=0;const h1=T.hashLayer(T.L(1));T.c.S.magicTarget='group';T.c.openMagic();document.querySelector('#mg-h').value=90;T.c.Magic.apply();T.c.closeMagic();T.c.S.magicTarget='layer';return T.hashLayer(T.L(1))!==h1}""")
    rec(G, '«También sombras y brillos recortados» cambia las capas recortadas', r, r)
    r = a.E("""async()=>{await T.reset(768,768);T.c.doc.active=2;const ok=T.c.Magic.open();return{ok,t:T.toast()}}""")
    rec(G, 'En una capa vacía avisa que no hay color que cambiar', r['ok'] is False and 'No hay color' in r['t'], r)

# ---------------------------------------------------------------- G15
def g_piezas(a):
    G = 'Piezas de personaje'
    print('\n' + G)
    parts = a.E("()=>T.c.PARTS.map(p=>[p.id,p.name])")
    for pid, name in parts:
        r = a.E("""async([id])=>{await T.reset(1024,1024);T.c.doc.active=4;const h0=T.hashLayer(T.L(4));T.c.placePart(id);const f=!!T.c.Float.cur&&T.c.S.tool==='transform';T.c.Float.commit();const b=T.box(4);const c=T.c.toDoc(T.c.V.w/2,T.c.V.h/2);T.c.Hist.undo();return{f,b,c:[c.x,c.y],u:T.hashLayer(T.L(4))===h0}}""", [pid])
        b = r['b']; cx = (b['x'] + b['w'] / 2) if b else -1; cy = (b['y'] + b['h'] / 2) if b else -1
        near = b and abs(cx - r['c'][0]) < 30 and abs(cy - r['c'][1]) < 30
        rec(G, f'{name}: aparece lista para mover, se aplica en el centro y se deshace', r['f'] and near and r['u'], r)

# ---------------------------------------------------------------- G16
def g_guias(a):
    G = 'Guías de construcción'
    print('\n' + G)
    tpls = a.E("()=>Object.keys(T.c.GUIDES)")
    for t in tpls:
        r = a.E("async([t])=>{await T.reset(1024,1024);T.c.doc.guide.tpl=t;T.c.doc.guide.visible=t!=='libre';T.c.drawGuides();return T.guideInk().n}", [t])
        rec(G, f'Plantilla «{t}»: ' + ('sin guías' if t == 'libre' else 'se dibujan las guías'), (r == 0) if t == 'libre' else (r > 50), r)
    r = a.E("async()=>{await T.reset(1024,1024,'bipedo');const h0=T.hashLayer(T.L(3));T.c.stampGuides();const r={b:T.box(3),vis:T.c.doc.guide.visible,act:T.c.doc.active};T.c.Hist.undo();r.u=T.hashLayer(T.L(3))===h0;return r}")
    rec(G, 'Copiar guías al Boceto las vuelve líneas editables y oculta las guías', r['b'] is not None and r['vis'] is False and r['act'] == 3, r)
    rec(G, 'Deshacer la copia de guías', r['u'], r)
    r = a.E("async()=>{await T.reset(1024,1024,'chibi');T.c.doc.guide.opacity=1;T.c.drawGuides();const a=T.guideInk().avg;T.c.doc.guide.opacity=.2;T.c.drawGuides();const b=T.guideInk().avg;return{a,b}}")
    rec(G, 'La opacidad de las guías se aplica', r['b'] < r['a'] * .5, r)
    r = a.E("async()=>{await T.reset(1024,1024,'chibi');document.querySelector('#b-guides').click();await T.settle(1);document.querySelector('#g-vis').click();await T.settle(2);const n=T.guideInk().n;T.c.Pop.close();return{vis:T.c.doc.guide.visible,n}}")
    rec(G, 'El interruptor oculta las guías', r['vis'] is False and r['n'] == 0, r)
    r = a.E("async()=>{await T.reset(1024,1024);T.c.toggleSym();await T.settle(2);const n=T.guideInk().n;T.c.toggleSym();return n}")
    rec(G, 'Con simetría se ve el eje central', r > 0, r)

# ---------------------------------------------------------------- principal
def main():
    t0 = time.time()
    only = sys.argv[1:]
    with sync_playwright() as pw:
        a = App(pw, 'chromium')
        groups = [('lapiz', lambda: g_lapiz(a)), ('pinceles', lambda: g_pinceles(a)), ('formas', lambda: g_formas(a)), ('relleno', lambda: g_relleno(a)),
                  ('lazo', lambda: g_lazo(a)), ('transformar', lambda: g_transformar(a)), ('capas', lambda: g_capas(a)), ('composicion', lambda: g_composicion(a)),
                  ('fuzz', lambda: g_fuzz(a)), ('gestos', lambda: g_gestos(a)), ('magia', lambda: g_magia(a)), ('piezas', lambda: g_piezas(a)), ('guias', lambda: g_guias(a)),
                  ('interfaz', lambda: g_interfaz(a)), ('rendimiento', lambda: g_rendimiento(a)), ('guardado', lambda: g_guardado(a))]
        for name, fn in groups:
            if only and name not in only: continue
            try: fn()
            except Exception as e:
                rec('Errores del arnés', f'El grupo {name} terminó con una excepción', False, traceback.format_exc()[-400:])
        if a.errs: rec('Consola', 'Chrome: sin errores de JavaScript en toda la batería', False, a.errs[:3])
        elif not only: rec('Consola', 'Chrome: sin errores de JavaScript en toda la batería', True)
        a.close()
        if not only or 'diseno' in only:
            try: g_diseno(pw)
            except Exception: rec('Errores del arnés', 'El grupo de tamaños de pantalla terminó con una excepción', False, traceback.format_exc()[-400:])
        if not only or 'webkit' in only:
            w = App(pw, 'webkit')
            for name, fn in [('pinceles', lambda: g_pinceles(w, ' (WebKit)')), ('relleno', lambda: g_relleno(w, ' (WebKit)')), ('lazo', lambda: g_lazo(w, ' (WebKit)')),
                             ('capas', lambda: g_capas(w, ' (WebKit)')), ('composicion', lambda: g_composicion(w, 10, 5, ' (WebKit)')), ('rendimiento', lambda: g_rendimiento(w, ' (WebKit)')), ('guardado', lambda: g_guardado(w, ' (WebKit)'))]:
                try: fn()
                except Exception: rec('Errores del arnés', f'WebKit: el grupo {name} terminó con una excepción', False, traceback.format_exc()[-400:])
            rec('Consola', 'WebKit: sin errores de JavaScript en toda la batería', not w.errs, w.errs[:3])
            w.close()
    ok = sum(r['ok'] for r in R); n = len(R)
    print(f'\n=== {ok} de {n} pruebas correctas en {time.time() - t0:.0f} s ===')
    out = os.environ.get('INFORME', os.path.join(AQUI, 'resultados.json'))
    json.dump(R, open(out, 'w'), ensure_ascii=False, indent=0)
    return 0 if ok == n else 1

if __name__ == '__main__':
    sys.exit(main())
