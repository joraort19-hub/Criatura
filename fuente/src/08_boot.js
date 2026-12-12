/* ===== Arranque ===== */
function onResize(){
  if(!doc||!V.w){viewResize();return}
  const c=toDoc(V.w/2,V.h/2);viewResize();
  const px=c.x*vm(),co=Math.cos(V.r),si=Math.sin(V.r);V.x=V.w/2-V.s*(px*co-c.y*si);V.y=V.h/2-V.s*(px*si+c.y*co);V.viewDirty=true;
  syncSliders();
}
async function boot(){
  if(/[?&]prueba\b/.test(location.search))window.__c={get doc(){return doc},S,P,Hist,V,W,FC,Float,Store,Enc,Diag,Magic,Layers,Lasso,Stroke,BRUSHES,PARTS,GUIDES,MAGIC_PRESETS,composeRect,fullRecompose,markDirty,strokeBegin,strokeMove,strokeEnd,strokeFlush,strokeAbort,strokeCatchUp,quickShape,fitEllipse,arcFit,resampleLen,doFill,contentBox,setTool,setColor,placePart,stampGuides,fitView,fitScale,toDoc,toScr,flatten,openProject,showGallery,enterStudio,makeDoc,Pop,renderLayers,renderGuides,renderMenu,DB,bstate,lassoEnd,xformDown,xformMove,xformUp,metaOp,snapMeta,toneSet,colorMatrix,pickAt,growBounds,openMagic,closeMagic,magicValues,UParts,saveUserPart,placeUserPart,GEdit,SymEdit,RefWin,psdBlob,zipBlob,exportBuild,openExport,crc32,allPals,palNew,palFromDrawing,extractColors,harmSet,Vars,openVars,renderColor,UP,applyMatrix,Sel,Clip,isLocked,toggleDistort,drawQuad,homography,polyCancel,renderOpts,effBrush,saveBrushAs,deleteBrush,Last,lastValid,smoothLast,smoothPts,ShapeEdit,shapePts,shapeHandles,fitClosed,fitOpen,autoBase,fillDragAt,runAction,toggleClean,toggleGray,applyUiPrefs,openCtl,keyOf,KEYDEF,renderHist,maxLayers,canAlloc,FillBg,GapMark,findGaps,fillPaint,symMats,pressureOf,Palm,Perf,calFromSamples,openCalibration,tailEligible,Journal,Safe,Snaps,Rec,ErrLog,Upd,SelfTest,galleryBackup,galleryRestore,restoreFromFile,spaceReport,openSafe,projectBackup,importProject,packBlob,unpackBlob,drawStored,saveFile,drawGuides,drawUi,placeCursor,newLayer,refLayer,activeLayer,toggleSym};
  fillIcons();
  viewInit();Enc.init();
  bindInput();bindUI();viewResize();
  if(lsGet('diag',false))Diag.toggle(true);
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
    lsSet('seenVer',APP_VER);
  }else{$('#gallery').hidden=false;renderGallery();Upd.news(false);Safe.persist()}
  Upd.check(false);
  addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-Upd.lastCheck>30*60000)Upd.check(false)});
}
if('serviceWorker' in navigator&&document.querySelector('link[rel=manifest]'))addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
boot().catch(e=>{console.error(e);const b=$('#boot');if(b)b.textContent='No se pudo iniciar Criatura: '+(e&&e.message||e)});
