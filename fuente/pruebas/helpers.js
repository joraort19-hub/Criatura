window.T=(()=>{
  const c=window.__c;
  const raf=()=>new Promise(r=>requestAnimationFrame(()=>r()));
  const settle=async(n=2)=>{for(let i=0;i<n;i++)await raf()};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const L=i=>typeof i==='number'?c.doc.layers[i]:c.doc.layers.find(l=>l.name===i);
  const idx=n=>typeof n==='number'?n:c.doc.layers.findIndex(l=>l.name===n);
  const flush=()=>{if(c.V.pending){c.composeRect(c.V.pending);c.V.pending=null}};
  const hashData=d32=>{let h=2166136261>>>0;for(let i=0;i<d32.length;i++)h=Math.imul(h^d32[i],16777619)>>>0;return h};
  const hashLayer=l=>hashData(new Uint32Array(l.ctx.getImageData(0,0,c.doc.w,c.doc.h).data.buffer));
  const meta=(act=true)=>c.doc.layers.map(l=>[l.id,l.name,l.opacity,l.blend,l.clip,l.lockAlpha,l.ref,l.visible].join(':')).join(',')+'|'+c.doc.paper+(act?'|'+c.doc.active:'');
  const hashAll=(act=true)=>c.doc.layers.map(hashLayer).join(',')+'|'+meta(act);
  const hashComp=()=>{flush();return hashData(new Uint32Array(c.W.c.getImageData(0,0,c.doc.w,c.doc.h).data.buffer))};
  const px=(l,x,y)=>Array.from(L(l).ctx.getImageData(x|0,y|0,1,1).data);
  const alpha=(l,x,y)=>px(l,x,y)[3];
  const maxAlpha=(l,x,y,r=1)=>{const d=L(l).ctx.getImageData((x|0)-r,(y|0)-r,2*r+1,2*r+1).data;let m=0;for(let i=3;i<d.length;i+=4)m=Math.max(m,d[i]);return m};
  const comp=(x,y)=>{flush();return Array.from(c.W.c.getImageData(x|0,y|0,1,1).data)};
  const thick=(l,x,y0,y1,th=127)=>{const d=L(l).ctx.getImageData(x|0,y0|0,1,(y1-y0)|0).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>th)n++;return n};
  const thickH=(l,y,x0,x1,th=127)=>{const d=L(l).ctx.getImageData(x0|0,y|0,(x1-x0)|0,1).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>th)n++;return n};
  const box=l=>c.contentBox(L(l));
  const reset=async(w=1024,h=1024,tpl='libre')=>{
    if(c.P.act){c.P.act=null}if(c.Stroke.live)c.strokeAbort();if(c.Float.cur)c.Float.cancel();if(c.Magic.on){c.Magic.cancel();c.closeMagic()}
    c.Pop.close();c.P.ptr.clear();c.P.nav=null;c.P.gest=null;c.S.sym=false;c.Lasso.pts=null;
    c.makeDoc({name:'Prueba',w,h,paper:'#fbf6ea',paperVisible:true,tpl});c.enterStudio();await settle(2);flush();
  };
  const setBrush=(brush,o={})=>{const erase=!!o.erase;c.S.tool=erase?'eraser':'brush';if(erase)c.S.eraserBrush=brush;else c.S.brush=brush;const st=c.bstate(erase?'erase':'brush',brush);const B=c.BRUSHES.find(b=>b.id===brush);
    st.size=o.size??(erase?Math.max(B.size,24):B.size);st.opacity=o.opacity??(erase?1:B.opacity);st.stream=o.stream??B.stream;st.taper=o.taper??B.taper;return st};
  /* trazo por la API del motor (sin eventos): pts = [[x,y,p,tl],...] */
  const stroke=(pts,o={})=>{
    if(o.layer!=null)c.doc.active=idx(o.layer);
    setBrush(o.brush||'tinta',o);c.S.color=o.color||'#2a2230';
    const p0=pts[0];c.strokeBegin({x:p0[0],y:p0[1],p:p0[2]??.8,tl:p0[3]||0},!!o.erase);
    for(const q of pts.slice(1))c.strokeMove({x:q[0],y:q[1],p:q[2]??.8,tl:q[3]||0});
    if(o.keep)return;c.strokeEnd();flush();
  };
  const line=(x0,y0,x1,y1,n=40,p=.8)=>{const a=[];for(let i=0;i<=n;i++)a.push([x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,p]);return a};
  const zig=(x0,y0,x1,amp,n=60)=>{const a=[];for(let i=0;i<=n;i++){const t=i/n;a.push([x0+(x1-x0)*t,y0+Math.sin(t*Math.PI*6)*amp,.3+.7*Math.sin(t*Math.PI)])}return a};
  const fillRect=(l,x,y,w,h,col='#7ad9c4')=>{const Ly=L(l);Ly.ctx.fillStyle=col;Ly.ctx.fillRect(x,y,w,h);Ly.ver++;c.growBounds(Ly,{x,y,w,h});c.markDirty({x,y,w,h});flush()};
  const fillEllipse=(l,x,y,rx,ry,col)=>{const Ly=L(l);Ly.ctx.fillStyle=col;Ly.ctx.beginPath();Ly.ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);Ly.ctx.fill();Ly.ver++;const r={x:x-rx-2,y:y-ry-2,w:2*rx+4,h:2*ry+4};c.growBounds(Ly,r);c.markDirty(r);flush()};
  const outline=(l,x,y,w,h,lw=8,col='#2a2230')=>{const Ly=L(l);Ly.ctx.strokeStyle=col;Ly.ctx.lineWidth=lw;Ly.ctx.strokeRect(x,y,w,h);Ly.ver++;const r={x:x-lw,y:y-lw,w:w+2*lw,h:h+2*lw};c.growBounds(Ly,r);c.markDirty(r);flush()};
  const clearR=(l,x,y,w,h)=>{const Ly=L(l);Ly.ctx.clearRect(x,y,w,h);Ly.ver++;c.markDirty({x,y,w,h});flush()};
  /* compositor de referencia independiente: lienzo completo, sin trozos ni lienzos auxiliares compartidos */
  const refComposite=(paper=c.doc.paperVisible)=>{
    const w=c.doc.w,h=c.doc.h,out=document.createElement('canvas');out.width=w;out.height=h;const o=out.getContext('2d');
    if(paper){o.fillStyle=c.doc.paper;o.fillRect(0,0,w,h)}
    const Ls=c.doc.layers;let i=0;
    while(i<Ls.length){const B=Ls[i];let j=i+1;while(j<Ls.length&&Ls[j].clip)j++;
      if(B.visible&&B.opacity>0){o.globalAlpha=B.opacity;o.globalCompositeOperation=B.blend;o.drawImage(B.canvas,0,0);
        for(let k=i+1;k<j;k++){const K=Ls[k];if(!K.visible||K.opacity<=0)continue;const t=document.createElement('canvas');t.width=w;t.height=h;const tx=t.getContext('2d');tx.drawImage(K.canvas,0,0);tx.globalCompositeOperation='destination-in';tx.drawImage(B.canvas,0,0);o.globalAlpha=K.opacity;o.globalCompositeOperation=K.blend;o.drawImage(t,0,0)}}
      i=j;o.globalAlpha=1;o.globalCompositeOperation='source-over'}
    return out;
  };
  const diffCanvas=(a,b)=>{const w=a.width,h=a.height,da=a.getContext('2d').getImageData(0,0,w,h).data,db=b.getContext('2d').getImageData(0,0,w,h).data;let m=0,n=0;for(let i=0;i<da.length;i+=4){let d=Math.abs(da[i+3]-db[i+3]);for(let k=0;k<3;k++)d=Math.max(d,Math.abs(da[i+k]*da[i+3]-db[i+k]*db[i+3])/255);d=Math.round(d);if(d>m)m=d;if(d>2)n++}return{max:m,count:n}};
  const diffComp=()=>{flush();return diffCanvas(c.W.comp,refComposite())};
  const rng=seed=>{let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}};
  const toast=()=>document.querySelector('#toast').textContent;
  const uiInk=()=>{const cv=c.V.el.ui,d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<d.length;i+=16)if(d[i])n++;return n};
  const guideInk=()=>{const cv=c.V.el.guides,d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0,s=0;for(let i=3;i<d.length;i+=16)if(d[i]){n++;s+=d[i]}return{n,avg:n?s/n:0}};
  const hsv=(r,g,b)=>{r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}return[h,mx?d/mx:0,mx]};
  return{c,raf,settle,sleep,L,idx,flush,hashLayer,hashAll,hashComp,meta,px,alpha,maxAlpha,comp,thick,thickH,box,reset,setBrush,stroke,line,zig,fillRect,fillEllipse,outline,clearR,refComposite,diffCanvas,diffComp,rng,toast,uiInk,guideInk,hsv};
})();
