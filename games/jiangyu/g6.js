/* ---------------- 地形明暗贴图（只生成一次） ---------------- */
let TERR_URL=null;
function terrTile(){
  if(TERR_URL!==null) return TERR_URL;
  const N=192, cv=document.createElement('canvas'); cv.width=cv.height=N;
  const ctx=cv.getContext&&cv.getContext('2d');
  if(!ctx||!ctx.createImageData){ TERR_URL=''; return TERR_URL; }
  const img=ctx.createImageData(N,N), d=img.data;
  // 可平铺的值噪声：3 个八度，格点数 6/11/23，双线性+平滑插值
  const octs=[[6,0.55],[11,0.3],[23,0.15]], grids=[];
  let seed=1337;
  const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
  octs.forEach(o=>{
    const n=o[0], g=new Float32Array(n*n);
    for(let i=0;i<n*n;i++) g[i]=rnd();
    grids.push(g);
  });
  const sm=t=>t*t*(3-2*t);
  const H=new Float32Array(N*N);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    let h=0;
    for(let k=0;k<octs.length;k++){
      const n=octs[k][0], amp=octs[k][1], g=grids[k];
      const fx=x/N*n, fy=y/N*n, ix=Math.floor(fx), iy=Math.floor(fy);
      const tx=sm(fx-ix), ty=sm(fy-iy);
      const x0=((ix%n)+n)%n, x1=(x0+1)%n, y0=((iy%n)+n)%n, y1=(y0+1)%n;
      const a=g[y0*n+x0]*(1-tx)+g[y0*n+x1]*tx;
      const b=g[y1*n+x0]*(1-tx)+g[y1*n+x1]*tx;
      h+=(a*(1-ty)+b*ty)*amp;
    }
    H[y*N+x]=h;
  }
  const lx=-0.5, ly=-0.58, lz=0.64;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const i=y*N+x;
    const hL=H[y*N+((x-1+N)%N)], hR=H[y*N+((x+1)%N)];
    const hU=H[((y-1+N)%N)*N+x], hD=H[((y+1)%N)*N+x];
    let nx=(hL-hR)*9, ny=(hU-hD)*9, nz=1;
    const L=Math.sqrt(nx*nx+ny*ny+nz*nz);
    const sh=(nx*lx+ny*ly+nz*lz)/L;
    const t=Math.max(-1,Math.min(1,(sh-0.6)/0.4));
    const c=t>0?255:0, a=Math.round(Math.abs(t)*22);
    d[i*4]=c; d[i*4+1]=c; d[i*4+2]=c; d[i*4+3]=a;
  }
  ctx.putImageData(img,0,0);
  try{ TERR_URL=cv.toDataURL('image/png'); }catch(e){ TERR_URL=''; }
  return TERR_URL;
}

/* ---------------- 拖动期间的轻量渲染 ---------------- */
let panTimer=null;
function panStart(){
  const st=$('#mapStage'); if(st) st.classList.add('panning');
  if(panTimer){ clearTimeout(panTimer); panTimer=null; }
}
function panEnd(){
  const st=$('#mapStage'); if(!st) return;
  if(panTimer) clearTimeout(panTimer);
  panTimer=setTimeout(()=>{ st.classList.remove('panning'); panTimer=null; },150);
}

/* ---------------- 鼠标拖动 ---------------- */
let dragDown=false,dragMoved=false,dragX=0,dragY=0,dragL=0,dragT=0,panTX=0,panTY=0;
let panRaf=0;
function panPreview(){
  if(panRaf) return;
  panRaf=requestAnimationFrame(()=>{ panRaf=0;
    const m=$('#map'); if(!m) return;
    m.style.transform=`translate3d(${panTX.toFixed(1)}px,${panTY.toFixed(1)}px,0)`;
  });
}
function panClear(){
  if(panRaf){ cancelAnimationFrame(panRaf); panRaf=0; }
  const m=$('#map'); if(!m) return;
  m.style.transform='';
}
(function(){
  const w=$('#mapWrap');
  w.addEventListener('pointerdown',e=>{ if(e.pointerType==='mouse'&&e.button!==0) return;
    dragDown=true; dragMoved=false; dragX=e.clientX; dragY=e.clientY;
    dragL=w.scrollLeft; dragT=w.scrollTop; panTX=0; panTY=0; });
  /* 拖动只在合成层上平移（translate3d），不再改 scrollLeft —— 手指划过时零重绘 */
  w.addEventListener('pointermove',e=>{ if(!dragDown) return;
    let dx=e.clientX-dragX, dy=e.clientY-dragY;
    if(Math.abs(dx)+Math.abs(dy)>7) dragMoved=true;
    const maxL=Math.max(0,w.scrollWidth-w.clientWidth), maxT=Math.max(0,w.scrollHeight-w.clientHeight);
    dx=Math.max(-dragL,Math.min(maxL-dragL,dx));
    dy=Math.max(-dragT,Math.min(maxT-dragT,dy));
    panTX=dx; panTY=dy; panPreview();
  });
  const up=()=>{ if(!dragDown) return; dragDown=false;
    if(dragMoved){ w.scrollLeft=dragL-panTX; w.scrollTop=dragT-panTY; }
    panClear(); panEnd(); };
  w.addEventListener('pointerup',up); w.addEventListener('pointerleave',up); w.addEventListener('pointercancel',up);
})();

/* ---------------- 平移后按可见区重排省名/计数器 ---------------- */
let scrollRaf=0;
(function(){
  const w=$('#mapWrap');
  w.addEventListener('scroll',()=>{
    if(scrollRaf) return;
    scrollRaf=requestAnimationFrame(()=>{ scrollRaf=0;
      if(S&&typeof LAST_KEY==='string') render();   // staticOk 路径：只重拼覆盖层
    });
  },{passive:true});
})();

/* ---------------- 双指捏合缩放（触屏） ---------------- */
(function(){
  const w=$('#mapWrap');
  let d0=0,mid=null,pt=null;
  const dist=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  const midOf=(a,b)=>({x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2});
  let Z0=14, dLast=0;
  const grab=(m)=>{
    const r=w.getBoundingClientRect();
    Z0=Math.max(6,Math.min(34,Math.round(zpx)));
    mid=m; pt={x:w.scrollLeft+(m.x-r.left), y:w.scrollTop+(m.y-r.top)};
    const mp=$('#map');
    if(mp){ mp.style.willChange='transform';
      mp.style.transformOrigin=`${pt.x.toFixed(1)}px ${pt.y.toFixed(1)}px`; }
  };
  const commitScale=(k)=>{
    if(!d0) return;
    const r=w.getBoundingClientRect();
    const Z1=Math.max(6,Math.min(34,Math.round(Z0*k)));
    zpx=Z1;
    render();                 // 先在预览比例下把新档位画好
    clearPreview();           // 再撤掉缩放预览，避免"先缩回再放大"的闪烁
    const kk=Z1/Z0;
    w.scrollLeft=pt.x*kk-(mid.x-r.left);
    w.scrollTop =pt.y*kk-(mid.y-r.top);
    d0=0;
  };
  w.addEventListener('touchstart',e=>{
    if(e.touches.length!==2||!S) return;
    dragDown=false; dragMoved=false; panStart();
    d0=dist(e.touches[0],e.touches[1]); grab(midOf(e.touches[0],e.touches[1]));
    e.preventDefault();
  },{passive:false});
  /* 捏合过程中只做 transform 预览，松手才真正换档重绘（避免每帧重排） */
  const preview=(k)=>{
    const mp=$('#map'); if(!mp) return;
    mp.style.willChange='transform';
    mp.style.transform=`translateZ(0) scale(${k.toFixed(3)})`;
  };
  const clearPreview=()=>{ const mp=$('#map'); if(mp){ mp.style.transform=''; mp.style.transformOrigin=''; mp.style.willChange=''; } };
  w.addEventListener('touchmove',e=>{
    if(e.touches.length!==2||!d0) return;
    e.preventDefault();
    const d=dist(e.touches[0],e.touches[1]);
    if(d<4) return;
    dLast=d;
    const k=Math.max(0.4,Math.min(3.6,d/d0));
    preview(k);
  },{passive:false});
  const end=e=>{
    if(e.touches&&e.touches.length>=2) return;
    if(d0>1&&dLast>0) commitScale(dLast/d0);
    else { clearPreview(); d0=0; }
    panEnd();
  };
  w.addEventListener('touchend',end); w.addEventListener('touchcancel',end);

  /* 触控板/鼠标：Ctrl+滚轮或两指捏合同等效果 */
  w.addEventListener('wheel',e=>{
    if(!S||!(e.ctrlKey||e.metaKey)) return;
    e.preventDefault();
    panStart();
    grab({x:e.clientX,y:e.clientY});
    d0=1; commitScale(e.deltaY<0?1.25:0.8);
    panEnd();
  },{passive:false});
})();

/* ---------------- 海面命中（海面已合并成一条路径，用点落多边形判定） ---------------- */
function pip(pts,x,y){
  let c=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi)) c=!c;
  }
  return c;
}
function seaHitAt(cx,cy){
  if(!SEAHIT.length) return null;
  const m=$('#map'); if(!m) return null;
  const r=m.getBoundingClientRect();
  const px=cx-r.left, py=cy-r.top;
  const lim=Math.max(10,zpx)*1.6, lim2=lim*lim;
  let cand=[];
  for(let i=0;i<SEAHIT.length;i++){
    const o=SEAHIT[i], dx=o.x-px, dy=o.y-py, d=dx*dx+dy*dy;
    if(d<lim2) cand.push([d,o]);
  }
  if(!cand.length) return null;
  cand.sort((a,b)=>a[0]-b[0]);
  for(let i=0;i<cand.length&&i<6;i++) if(pip(cand[i][1].pts,px,py)) return cand[i][1].id;
  return cand[0][0]<(zpx*0.6)*(zpx*0.6)?cand[0][1].id:null;
}

/* ---------------- 按钮 ---------------- */
$('#btnEnd').addEventListener('click',endTurn);
$('#btnTech').addEventListener('click',showTech);
$('#btnDiplo').addEventListener('click',showDiplo);
$('#btnMenu').addEventListener('click',showMenu);
$('#btnSpeed').addEventListener('click',()=>{
  if(!S) return; S.speed=S.speed===2?1:2;
  $('#btnSpeed').textContent=S.speed===2?'⏱':'⏱';
  $('#btnSpeed').title='电脑思考速度：'+(S.speed===2?'快':'慢');
  log('电脑行动速度：'+(S.speed===2?'快':'慢'));
});
$('#btnZoomIn').addEventListener('click',()=>{ zpx=Math.min(32,Math.round(zpx*1.25)); if(S){render();centerOn(S.sel?S.sel.prov:S.selProv);} });
$('#btnZoomOut').addEventListener('click',()=>{ zpx=Math.max(6,Math.round(zpx/1.25)); if(S){render();centerOn(S.sel?S.sel.prov:S.selProv);} });
function showMenu(){
  const has=!!localStorage.getItem('jiangyu_save4');
  openModal(`<h4>菜单 <small>${S?dateStr(S.turn):''}</small></h4>
    <div class="item"><div class="grow">存档<small>把当前进度存在这台设备上（覆盖旧档）</small></div>
      <button onclick="saveGame();closeModal()">保存</button></div>
    <div class="item"><div class="grow">读档<small>${has?'读取上次保存的进度':'本机还没有存档'}</small></div>
      <button ${has?'':'disabled'} onclick="if(loadGame())closeModal()">读取</button></div>
    <div class="item"><div class="grow">电脑速度<small>快＝AI 连续行动；慢＝一步步看</small></div>
      <button onclick="S.speed=S.speed===2?1:2;closeModal();log('电脑行动速度：'+(S.speed===2?'快':'慢'))">切换</button></div>
    <div class="item"><div class="grow">回到开始界面<small>当前进度不会自动保存</small></div>
      <button onclick="closeModal();showStart()">主菜单</button></div>
    <div class="item"><div class="grow"></div><button onclick="closeModal()">关闭</button></div>`);
}
$('#ovBtn').addEventListener('click',()=>{ if(!S) return; const m=S.mode; $('#over').classList.remove('show'); newGame(m); });
$('#ovMenu').addEventListener('click',showStart);

$('#mapWrap').addEventListener('click',e=>{ if(dragMoved){ e.stopPropagation(); e.preventDefault(); dragMoved=false; } },true);
showStart();
