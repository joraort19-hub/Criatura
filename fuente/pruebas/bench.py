# Compara la versión 1 (servida en el puerto 8767) con la actual (puerto 8765) en Chrome y WebKit.
import json,sys,os
from playwright.sync_api import sync_playwright
def run(eng,port):
  with sync_playwright() as p:
    exe=os.environ.get('CHROME','/usr/bin/google-chrome')
    b=p.webkit.launch() if eng=='webkit' else p.chromium.launch(**({'executable_path':exe} if os.path.exists(exe) else {}),args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=2)
    pg=ctx.new_page(); pg.goto(f'http://localhost:{port}/index.html?prueba'); pg.wait_for_timeout(1500)
    r=pg.evaluate("""(async()=>{const c=__c,V=c.V,o={},old=typeof c.draw==='function';
      const flush=()=>c.W?c.W.c.getImageData(0,0,1,1):(V.el.getContext?V.el.getContext('2d').getImageData(0,0,1,1):0);
      const comp=()=>{if(V.pending){c.composeRect(V.pending);V.pending=null}if(old)c.draw();};
      c.S.brush='tinta';c.doc.active=4;
      // trazo largo: 300 movimientos, cada uno seguido de lo que hace un cuadro
      const ts=[];let t0=performance.now();c.strokeBegin({x:200,y:300,p:.8,tl:0},false);comp();
      for(let i=0;i<300;i++){const t=performance.now();c.strokeMove({x:200+i*5,y:300+Math.sin(i/12)*500,p:.8,tl:0});c.strokeFlush();comp();if(c.W)c.W.c.getImageData(0,0,1,1);ts.push(performance.now()-t)}
      ts.sort((a,b)=>a-b);o.cuadro_mediana_ms=+ts[150].toFixed(2);o.cuadro_p95_ms=+ts[285].toFixed(2);o.cuadro_peor_ms=+ts[299].toFixed(2);
      let t=performance.now();c.strokeEnd();comp();if(c.W)c.W.c.getImageData(0,0,1,1);o.levantar_lapiz_ms=+(performance.now()-t).toFixed(1);
      // bloqueo del hilo principal al guardar
      let lag=0,last=performance.now();const iv=setInterval(()=>{const n=performance.now();lag=Math.max(lag,n-last-8);last=n},8);
      t=performance.now();
      if(c.Enc){await c.Store.save(true)}else{await new Promise(r=>c.doc.layers[4].canvas.toBlob(r,'image/png'))}
      o.guardar_total_ms=+(performance.now()-t).toFixed(0);clearInterval(iv);o.guardar_bloqueo_max_ms=+lag.toFixed(0);
      return o})()""")
    b.close(); return r
res={}
for eng in ['webkit','chromium']:
  res[eng]={'antes':run(eng,8767),'ahora':run(eng,8765)}
print(json.dumps(res,indent=1,ensure_ascii=False))
