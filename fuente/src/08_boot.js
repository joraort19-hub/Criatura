/* ===== Arranque ===== */
function onResize(){
  if(!doc||!V.w){viewResize();return}
  const c=toDoc(V.w/2,V.h/2);viewResize();
  const px=c.x*vm(),co=Math.cos(V.r),si=Math.sin(V.r);V.x=V.w/2-V.s*(px*co-c.y*si);V.y=V.h/2-V.s*(px*si+c.y*co);V.dirty=true;
  syncSliders();
}
async function boot(){
  if(/[?&]prueba\b/.test(location.search))window.__c={get doc(){return doc},S,Hist,V,Float,Store,composeRect,draw,strokeBegin,strokeMove,strokeEnd,strokeFlush};
  fillIcons();
  V.el=$('#view');V.ctx=V.el.getContext('2d');
  bindInput();bindUI();viewResize();
  addEventListener('resize',onResize);
  requestAnimationFrame(frame);
  let metas=[];
  try{metas=await Promise.race([DB.all('meta'),new Promise((_,rej)=>setTimeout(()=>rej(new Error('lento')),4000))])}catch(e){console.warn(e);Store.ok=false}
  $('#boot').remove();
  if(!metas.length){
    makeDoc({name:'Mi primera criatura',w:2048,h:2048,paper:'#fbf6ea',paperVisible:true,tpl:'chibi'});
    enterStudio();
    if(!lsGet('coach',false))$('#coach').hidden=false;
    Store.schedule();
  }else{$('#gallery').hidden=false;renderGallery()}
}
if('serviceWorker' in navigator&&document.querySelector('link[rel=manifest]'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
boot().catch(e=>{console.error(e);const b=$('#boot');if(b)b.textContent='No se pudo iniciar Criatura: '+(e&&e.message||e)});
