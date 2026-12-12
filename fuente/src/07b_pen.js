/* ===== Lápiz: calibración de presión, mano apoyada que aprende y calidad adaptativa ===== */

/* Calibración: unos trazos de muestra dicen cuál es tu presión más suave, la normal y la más fuerte */
function calFromSamples(ps){
  const a=ps.filter(p=>p>0).sort((x,y)=>x-y);if(a.length<40)return null;
  const q=f=>a[Math.min(a.length-1,Math.floor(f*a.length))];
  const lo=Math.max(0,q(.04)*.7),hi=clamp(q(.97),lo+.2,1),med=clamp((q(.5)-lo)/(hi-lo),.05,.95);
  return{lo:+lo.toFixed(3),hi:+hi.toFixed(3),g:+clamp(Math.log(.5)/Math.log(med),.5,2).toFixed(3),n:a.length};
}
function openCalibration(){
  const ps=[];let strokes=0,down=false,last=null,res=null;
  const sh=sheet('Calibrar la presión','<p>Dibuja aquí cinco trazos con el Apple Pencil, como dibujas normalmente: algunos muy suaves y otros con fuerza. La app ajustará la curva a tu mano.</p><canvas id="cal-cv" width="1200" height="440" style="width:100%;height:220px;border-radius:14px;background:#fbf6ea;touch-action:none;display:block"></canvas><p class="hint" id="cal-st" style="margin-top:10px">Trazos: 0 de 5</p>',{foot:'<button class="btn acc" type="button" id="cal-ok" disabled>Usar esta calibración</button>'});
  const cv=$('#cal-cv',sh.el),c=cv.getContext('2d'),st=$('#cal-st',sh.el),ok=$('#cal-ok',sh.el);
  const pos=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}};
  const upd=()=>{
    res=strokes>=5?calFromSamples(ps):null;
    if(!ps.length&&strokes){st.textContent='No llegó presión del lápiz. La calibración necesita el Apple Pencil.';return}
    st.textContent=res?('Listo. Tu trazo más suave: '+Math.round(res.lo*100)+' %, el más fuerte: '+Math.round(res.hi*100)+' %. Puedes seguir trazando para afinar.'):('Trazos: '+Math.min(strokes,5)+' de 5'+(strokes>=5?' (traza un poco más largo)':''));
    ok.disabled=!res;
  };
  cv.addEventListener('pointerdown',e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}down=true;last=pos(e)});
  cv.addEventListener('pointermove',e=>{
    if(!down)return;const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];
    for(const ev of(evs.length?evs:[e])){const p=pos(ev),pr=ev.pointerType==='pen'?(+ev.pressure||0):0;if(pr>0)ps.push(pr);c.strokeStyle='#2a2230';c.lineCap='round';c.lineWidth=2+(pr||.3)*22;c.beginPath();c.moveTo(last.x,last.y);c.lineTo(p.x,p.y);c.stroke();last=p}
  });
  const up=()=>{if(down){down=false;strokes++;upd()}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  ok.onclick=()=>{if(!res)return;S.cal=res;S.calOn=true;lsSet('cal',res);lsSet('calOn',true);sh.close();toast('Presión calibrada a tu mano');if(Pop.open==='menu')renderMenu()};
}
MENU_ACT.cal=openCalibration;

/* Mano apoyada: aprende hacia dónde cae tu mano respecto a la punta del lápiz */
const Palm={
  st:lsGet('palmStats',{n:0,sx:0,sy:0,sxx:0,syy:0}),
  learn(dx,dy){const s=this.st;if(s.n>400){for(const k of['n','sx','sy','sxx','syy'])s[k]*=.5}s.n++;s.sx+=dx;s.sy+=dy;s.sxx+=dx*dx;s.syy+=dy*dy;lsSet('palmStats',s)},
  zone(){const s=this.st;if(s.n<8)return null;const mx=s.sx/s.n,my=s.sy/s.n;return{mx,my,rx:Math.max(150,2.2*Math.sqrt(Math.max(0,s.sxx/s.n-mx*mx))),ry:Math.max(150,2.2*Math.sqrt(Math.max(0,s.syy/s.n-my*my)))}},
  inZone(x,y,pen){const z=this.zone();if(!z||!pen)return false;return Math.hypot((x-pen.x-z.mx)/z.rx,(y-pen.y-z.my)/z.ry)<1},
  reset(){this.st={n:0,sx:0,sy:0,sxx:0,syy:0};lsSet('palmStats',this.st)},
  label(){const z=this.zone();if(!z)return'Aprender dónde apoyas la mano';return'Mano aprendida: '+(Math.abs(z.my)>60?(z.my>0?'abajo':'arriba'):'al lado')+(Math.abs(z.mx)>60?(z.mx>0?' a la derecha':' a la izquierda'):'')}
};

/* Calidad adaptativa: si los cuadros se alargan mientras dibujas, la vista previa se aligera sola */
const Perf={
  lite:false,win:[],good:0,last:0,
  feed(dt){
    if(!S.adapt){if(this.lite)this.set(false);return}
    if(!this.lite){this.win.push(dt>24?1:0);if(this.win.length>40)this.win.shift();if(this.win.length>=40&&this.win.reduce((a,b)=>a+b,0)>=24)this.set(true)}
    else{this.good=dt<19?this.good+1:0;if(this.good>=150)this.set(false)}
  },
  set(v){this.lite=v;this.win=[];this.good=0;viewResize();showHud(v?'Modo ligero: vista previa más simple para mantener la fluidez':'Calidad completa de nuevo')},
  frame(t){if(Stroke.live&&this.last)this.feed(t-this.last);this.last=Stroke.live?t:0}
};

function renderBrushExtra(){}
function bindBrushExtra(){}
