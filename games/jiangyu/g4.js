/* ---------------- 地图几何：共享顶点抖动 + 边中点外凸（省＝八边形） ---------------- */
function hs(a,b,c){                     // 确定性伪随机
  const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;
  return v-Math.floor(v);
}
const VJ=(function(){                   // 顶点位移（相邻省共用，绝不留缝）
  const v=[];
  for(let r=0;r<=ROWS;r++){
    v[r]=[];
    for(let c=0;c<=COLS;c++){
      const onEdge=(r===0||r===ROWS||c===0||c===COLS);
      let dx=(hs(c,r,1)-.5)*2*0.26+Math.sin(r*0.45)*0.05;
      let dy=(hs(c,r,2)-.5)*2*0.26+Math.cos(c*0.45)*0.05;
      if(onEdge){ dx=0; dy=0; }
      v[r][c]={dx:Math.max(-.3,Math.min(.3,dx)), dy:Math.max(-.3,Math.min(.3,dy))};
    }
  }
  return v;
})();
const MH=(function(){                   // 横边中点：上下两省共用，只做垂直位移
  const v=[];
  for(let r=0;r<=ROWS;r++){ v[r]=[];
    for(let c=0;c<=COLS;c++) v[r][c]={dy:(hs(c,r,3)-.5)*2*0.22};
  }
  return v;
})();
const MV=(function(){                   // 竖边中点：左右两省共用
  const v=[];
  for(let r=0;r<=ROWS;r++){ v[r]=[];
    for(let c=0;c<=COLS;c++) v[r][c]={dx:(hs(c,r,4)-.5)*2*0.22};
  }
  return v;
})();
let CENTS={};

function kBox(id,cx,cy,name,us,Z,p){
  const cap=Z>=26?3:(Z>=17?2:1);
  let u2=us.slice(0,cap).map(ctr).join('');
  if(us.length>cap) u2+=`<span class="u more">+${us.length-cap}</span>`;
  const nm=name?`<div class="nm" style="font-size:${(Z*0.155).toFixed(1)}px">${name}</div>`:'';
  const st=(p&&p.lv)?`<div class="st">${'★'.repeat(p.lv)}</div>`:'';
  return `<div class="k" style="left:${cx.toFixed(1)}px;top:${cy.toFixed(1)}px;width:${(Z*0.94).toFixed(0)}px;height:${(Z*0.82).toFixed(0)}px;font-size:${(Z*0.6).toFixed(1)}px">${nm}${st}${u2?`<div class="us">${u2}</div>`:''}</div>`;
}

function render(){
  if(!S) return;
  const Z=Math.max(6,Math.min(34,Math.round(zpx))), pad=Math.round(Z*0.42);
  /* 行列不等宽：先算归一化的列宽/行高，再累积成坐标，省自然大小不一 */
  const cw=[], rh=[];
  { let s1=0; for(let c=0;c<COLS;c++){ let v=1+0.46*Math.sin(c*1.27+0.6)+0.22*Math.sin(c*2.9+2.2); v=Math.max(0.55,v); cw.push(v); s1+=v; }
    const k=COLS/s1; for(let c=0;c<COLS;c++) cw[c]*=k*Z; }
  { let s2=0; for(let r=0;r<ROWS;r++){ let v=1+0.42*Math.sin(r*1.81+1.1)+0.2*Math.sin(r*3.3+0.3); v=Math.max(0.6,v); rh.push(v); s2+=v; }
    const k=ROWS/s2; for(let r=0;r<ROWS;r++) rh[r]*=k*Z; }
  const XS=[pad]; for(let c=0;c<COLS;c++) XS.push(XS[c]+cw[c]);
  const YS=[pad]; for(let r=0;r<ROWS;r++) YS.push(YS[r]+rh[r]);
  const wv=i=> i<=0?cw[0] : i>=COLS?cw[COLS-1] : (cw[i-1]+cw[i])/2;
  const hv=j=> j<=0?rh[0] : j>=ROWS?rh[ROWS-1] : (rh[j-1]+rh[j])/2;
  const W=Math.round(XS[COLS]+pad), H=Math.round(YS[ROWS]+pad);
  const PX=(i,j)=>XS[i]+VJ[j][i].dx*wv(i);
  const PY=(i,j)=>YS[j]+VJ[j][i].dy*hv(j);
  const fp=v=>v.toFixed(1);
  /* 每条格边再细分成 6 段，中点沿法线用共享噪声推出去：
     相邻两格取到的是同一组点，所以省界是连续弯曲的有机线，而不是直边多边形 */
  const hMem=new Map(), vMem=new Map(), cellMem=new Map();
  const SEED=(kind,r,c)=>kind==='h'?r*97+c*13+11:r*61+c*29+503;
  function edgePts(kind,r,c){
    const mem=kind==='h'?hMem:vMem, key=r+'_'+c;
    const hit=mem.get(key); if(hit) return hit;
    const A=kind==='h'?[PX(c,r),PY(c,r)]:[PX(c,r),PY(c,r)];
    const B=kind==='h'?[PX(c+1,r),PY(c+1,r)]:[PX(c,r+1),PY(c,r+1)];
    const ex=B[0]-A[0], ey=B[1]-A[1], len=Math.hypot(ex,ey)||1;
    const ux=ex/len, uy=ey/len, nx=-uy, ny=ux;
    const amp=Math.min(len,Z*1.4)*0.19, sd=SEED(kind,r,c), K=Z>=18?4:3;
    const pts=[A];
    for(let i=1;i<=K;i++){
      const t=i/(K+1), w=Math.sin(Math.PI*t);
      const off=((hs(sd,i*7,6)-.5)*2*amp+(hs(sd+31,i*5,7)-.5)*amp*0.4)*w;
      const tan=((hs(sd+77,i*3,8)-.5)*0.13*len)*w;
      pts.push([A[0]+ux*len*t+nx*off+ux*tan, A[1]+uy*len*t+ny*off+uy*tan]);
    }
    pts.push(B);
    mem.set(key,pts); return pts;
  }
  function cellPts(r,c){
    const key=r+'_'+c, hit=cellMem.get(key); if(hit) return hit;
    const up=edgePts('h',r,c), rt=edgePts('v',r,c+1),
          dn=edgePts('h',r+1,c).slice().reverse(), lf=edgePts('v',r,c).slice().reverse();
    const pts=up.concat(rt.slice(1), dn.slice(1), lf.slice(1,-1));
    cellMem.set(key,pts); return pts;
  }
  const dOpen=pts=>'M'+pts.map(q=>fp(q[0])+' '+fp(q[1])).join('L');
  const polyD=(r,c)=>dOpen(cellPts(r,c))+'Z';

  $('#hFlag').style.background=FG[ME];
  $('#hNat').textContent=CN[ME];
  $('#hDate').textContent=dateStr(S.turn);
  $('#hTurn').textContent='第 '+S.turn+' 周';
  $('#hGold').textContent=S.mode==='conq'?S.gold:'—';
  $('#hMoney').style.display=S.mode==='conq'?'flex':'none';
  const mine=IDS.filter(id=>S.provs[id].o===ME).length;
  if(S.mode==='conq'){
    $('#hGoalText').textContent=`已占 ${mine}/${LAND} 省`;
    $('#hGoalBar').style.width=Math.round(mine/LAND*100)+'%';
  }else{
    const got=S.obj.filter(id=>S.provs[id].o===ME).length;
    $('#hGoalText').textContent=`目标 ${got}/${S.obj.length} · 限 ${S.maxTurn} 周`;
    $('#hGoalBar').style.width=(S.obj.length?got/S.obj.length*100:0)+'%';
  }
  $('#btnTech').disabled=S.mode!=='conq';
  $('#btnDiplo').disabled=S.mode!=='conq';

  const ownerAt=(rr,cc)=>{ const k=AT[rr+','+cc]; return k&&S.provs[k]?S.provs[k].o:null; };
  const seaAt=(rr,cc)=> rr<0||cc<0||rr>=ROWS||cc>=COLS||GRID[rr][cc]==='.';

  const seaP=[], landP=[], texP=[], occP=[], hlP=[], ovl=[], clipP=[];
  const landClipD=[], seaClipD=[];   // 裁剪用：整块陆地/海洋合成一条路径，省上千个 SVG 节点
  const seaD=[]; let seaHit=[];      // 海面合成一条路径（842 格 → 1 个节点），命中改几何判定
  let PCELL={}; const PFILL={}, POCC={};
  const sig=IDS.map(id=>{const p=S.provs[id]; return (p?p.o:'')+((p&&p.lv)||0);}).join('');
  const staticKey=Z+'|'+ROWS+'|'+COLS+'|'+(S.mode||'')+'|'+sig;
  const staticOk=(staticKey===LAST_KEY);
  const edges={coast:[],border:[],inner:[]};
  CENTS={};

  let bnd={};                       // 省 → 外轮廓（选中/目标发光描边走它）
  if(staticOk&&SCACHE){ CENTS=SCACHE.CENTS; bnd=SCACHE.bnd; PCELL=SCACHE.PCELL; }
  const drawn=new Set();
  const wantB=id=> (S.sel&&S.sel.prov===id)||(S.obj&&S.obj.indexOf(id)>=0&&S.provs[id].o!==ME);

  if(!staticOk) for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
    const ch=GRID[r][c], id=AT[r+','+c];
    if(!id) continue;
    const cx=(PX(c,r)+PX(c+1,r)+PX(c+1,r+1)+PX(c,r+1))/4;
    const cy=(PY(c,r)+PY(c+1,r)+PY(c+1,r+1)+PY(c,r+1))/4;
    const cen=CENTS[id]||(CENTS[id]={x:0,y:0,n:0});
    cen.x+=cx; cen.y+=cy; cen.n++;

    const dd=polyD(r,c);
    if(ch==='.'){
      if(!staticOk){ seaD.push(dd); seaClipD.push(dd); seaHit.push([id,r,c]); }
      continue;
    }

    const p=S.provs[id]||(S.provs[id]={t:PROV[id].t,lv:0,o:PROV[id].o,name:PROV[id].name,n:(PROV[id].cells||[1]).length});
    let base=FILL[p.o]||FILL.X;
    if(p.o==='X'&&p.orig) base=desat(FILL[p.orig]||'#55584e',0.72);
    const fill=p.lv?shade(base,Math.min(.13,.042*p.lv)):base;

    if(!staticOk){ (PCELL[id]||(PCELL[id]=[])).push(dd); PFILL[id]=fill; POCC[id]=!!(p.o&&PROV[id].o&&p.o!==PROV[id].o); }
    if(S.obj&&S.obj.indexOf(id)>=0&&p.o!==ME)
      hlP.push(`<path d="${dd}" fill="#ffd86b" fill-opacity=".14" class="objs"/>`);
    if(lastHit===id)
      hlP.push(`<path d="${dd}" fill="#ff6a5a" opacity=".72" class="fxhit"/>`);
    if(S.sel&&canActOn(S.sel,id))
      hlP.push(`<path d="${dd}" fill="#f6d98a" fill-opacity=".09"/>`);

    const E=[['h',r,c,r-1,c],['h',r+1,c,r+1,c],['v',r,c,r,c-1],['v',r,c+1,r,c+1]];
    const wb=wantB(id);
    E.forEach(g=>{
      const kind=g[0], er=g[1], ec=g[2], nr=g[3], nc=g[4];
      const isSea=seaAt(nr,nc);
      if(!isSea&&AT[nr+','+nc]===id) return;      // 同一个省的两格之间不画线
      const path=dOpen(edgePts(kind,er,ec));
      if(wb)(bnd[id]=bnd[id]||[]).push(path);
      const ek=kind+'|'+er+'|'+ec;
      if(drawn.has(ek)) return; drawn.add(ek);
      if(isSea){ edges.coast.push(path); return; }
      const o2=ownerAt(nr,nc);
      edges[o2!==p.o?'border':'inner'].push(path);
    });
  }
  if(!staticOk){
    SEAHIT=seaHit.map(function(t){
      const pts=cellPts(t[1],t[2]);
      let sx=0,sy=0; pts.forEach(q=>{sx+=q[0];sy+=q[1];});
      return {id:t[0],pts:pts,x:sx/pts.length,y:sy/pts.length};
    });
    SCACHE={key:staticKey, CENTS:CENTS, bnd:bnd, PCELL:PCELL};
  } else if(SEAHIT.length===0){ SEAHIT=[]; }
  seaHit=null;

  if(!staticOk) IDS.forEach(id=>{
    const arr=PCELL[id]; if(!arr) return;
    const dd=arr.join('');
    landP.push(`<path d="${dd}" fill="${PFILL[id]}" data-id="${id}"/>`);
    clipP.push(`<path d="${dd}"/>`);
    landClipD.push(arr.join(''));
    const pt=S.provs[id]&&S.provs[id].t;
    if(pt&&pt!=='plain') texP.push(`<path d="${dd}" fill="url(#t-${pt})"/>`);
    if(POCC[id]) occP.push(`<path d="${dd}" fill="url(#t-occ)"/>`);
  });
  if(!staticOk) Object.keys(CENTS).forEach(k=>{ const c=CENTS[k]; c.x/=c.n; c.y/=c.n; });
  const cenX=id=>CENTS[id]?CENTS[id].x:0, cenY=id=>CENTS[id]?CENTS[id].y:0;

  /* 选中/目标/可攻击/受击高亮：只拼高亮层，不动底图 */
  IDS.forEach(id=>{
    const arr=PCELL[id]; if(!arr||!arr.length) return;
    const p=S.provs[id]||PROV[id], own=p.o||PROV[id].o;
    let need=false;
    if(S.obj&&S.obj.indexOf(id)>=0&&own!==ME) need=true;
    if(lastHit===id) need=true;
    if(!need&&S.sel&&canActOn(S.sel,id)) need=true;
    if(!need) return;
    const dd=arr.join('');
    if(S.obj&&S.obj.indexOf(id)>=0&&own!==ME) hlP.push(`<path d="${dd}" fill="#ffd86b" fill-opacity=".14" class="objs"/>`);
    if(lastHit===id) hlP.push(`<path d="${dd}" fill="#ff6a5a" opacity=".72" class="fxhit"/>`);
    if(S.sel&&canActOn(S.sel,id)) hlP.push(`<path d="${dd}" fill="#f6d98a" fill-opacity=".09"/>`);
  });

  /* 省名牌 + 计数器：多格省落在重心；名字做碰撞剔除，挤不下就不显示 */
  const occR=[];
  const freeR=(x,y,w,h)=>!occR.some(q=>Math.abs(x-q.x)<(w+q.w)/2&&Math.abs(y-q.y)<(h+q.h)/2);
  /* 视口裁剪：屏幕外的省不建 DOM（省名/计数器是绘制大头），平移后靠 scroll 刷新 */
  const mw=$('#mapWrap');
  const vX0=mw?mw.scrollLeft:0, vY0=mw?mw.scrollTop:0;
  const vX1=vX0+((mw?mw.clientWidth:900)), vY1=vY0+((mw?mw.clientHeight:700));
  const vPad=Z*2.2;
  const onScreen=(x,y)=>x>vX0-vPad&&x<vX1+vPad&&y>vY0-vPad&&y<vY1+vPad;
  IDS.concat(SEAS).forEach(id=>{
    if(!CENTS[id]) return;
    if(!onScreen(CENTS[id].x,CENTS[id].y)) return;
    const pr=PROV[id];
    const us=unitsAt(id).slice().sort((x,y)=>({land:0,sea:1,air:2}[UNITS[x.type].cls]-{land:0,sea:1,air:2}[UNITS[y.type].cls]));
    const x=cenX(id), y=cenY(id);
    if(us.length){
      ovl.push(kBox(id,x,y,'',us,Z,S.provs[id]));
      occR.push({x,y,w:Z*0.92,h:Z*0.8});
    }
    if(pr.sea||Z<17) return;
    const fs=Z*0.155, w=pr.name.length*fs*1.02+4, h=fs*1.5;
    const ny=y-(us.length?Z*0.52:0);
    if(!freeR(x,ny,w,h)) return;
    ovl.push(`<div class="pn" style="left:${x.toFixed(1)}px;top:${ny.toFixed(1)}px;font-size:${fs.toFixed(1)}px">${pr.name}</div>`);
    occR.push({x,y:ny,w,h});
  });

  if(Z>=23){
    const agg={};
    IDS.forEach(id=>{ const p=S.provs[id]; if(!p.o) return;
      const a=agg[p.o]||(agg[p.o]={n:0,x:0,y:0});
      a.n++; a.x+=cenX(id); a.y+=cenY(id);
    });
    Object.keys(agg).forEach(k=>{
      const a=agg[k]; if(a.n<6) return;
      const fs=Math.max(8,Math.min(13,Math.round(Z*0.28)));
      ovl.push(`<div class="cnlab" style="left:${(a.x/a.n).toFixed(1)}px;top:${(a.y/a.n).toFixed(1)}px;font-size:${fs}px">${CN[k]}</div>`);
    });
  }

  /* 河流 / 山脉：跨省连贯走向（用真实地名串线） */
  const riverD=[], ridgeD=[];
  if(Z>=11){
    const chainPts=chain=>chain.map(n=>NAME2ID[n]).filter(x=>x&&CENTS[x]).map(x=>[cenX(x),cenY(x)]);
    RIVER_DEF.forEach(ch=>{ const pts=chainPts(ch); if(pts.length>=2) riverD.push(smoothD(pts)); });
    RIDGE_DEF.forEach(ch=>{ const pts=chainPts(ch); if(pts.length>=2) ridgeD.push(sawD(pts,Z)); });
  }

  const edgePath=k=>edges[k].length?`<path d="${edges[k].join('')}"/>`:'';
  const objPaths=(S.obj||[]).filter(id=>bnd[id]).map(id=>
    `<path d="${bnd[id].join('')}" fill="none" stroke="#ffd86b" stroke-width="${(Z*0.05).toFixed(1)}" stroke-linejoin="round" class="objs"/>`).join('');

  const LOWDET=(Z<11);            // 小档位：跳过地形噪点/河山/多层海岸，换档不再卡
  const svgHead=staticOk?'':`<svg id="mapSvg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="t-hill" width="${(Z*.26).toFixed(1)}" height="${(Z*.26).toFixed(1)}" patternUnits="userSpaceOnUse">
        <circle cx="${(Z*.12).toFixed(1)}" cy="${(Z*.15).toFixed(1)}" r="${(Z*.045).toFixed(1)}" fill="#000" opacity=".3"/></pattern>
      <pattern id="t-forest" width="${(Z*.21).toFixed(1)}" height="${(Z*.21).toFixed(1)}" patternUnits="userSpaceOnUse">
        <circle cx="${(Z*.1).toFixed(1)}" cy="${(Z*.11).toFixed(1)}" r="${(Z*.038).toFixed(1)}" fill="#0d2c19" opacity=".7"/></pattern>
      <pattern id="t-river" width="${(Z*.34).toFixed(1)}" height="${(Z*.34).toFixed(1)}" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
        <line x1="0" y1="0" x2="0" y2="${(Z*.34).toFixed(1)}" stroke="#8fcbe8" stroke-width="${(Z*.05).toFixed(1)}" opacity=".2"/></pattern>
      <pattern id="t-occ" width="${(Z*.16).toFixed(1)}" height="${(Z*.16).toFixed(1)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="${(Z*.16).toFixed(1)}" height="${(Z*.16).toFixed(1)}" fill="#fff" opacity=".07"/></pattern>
      <clipPath id="landClip"><path d="${landClipD.join('')}"/></clipPath>
      <clipPath id="seaClip"><path d="${seaClipD.join('')}"/></clipPath>
      <linearGradient id="relief" x1="0.05" y1="0" x2="0.75" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".085"/>
        <stop offset="46%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity=".17"/></linearGradient>
      <pattern id="terrT" width="192" height="192" patternUnits="userSpaceOnUse">
        <image href="${terrTile()}" width="192" height="192" preserveAspectRatio="none"/></pattern>
      <pattern id="grain" width="2.5" height="2.5" patternUnits="userSpaceOnUse">
        <rect width="2.5" height="2.5" fill="#fff" opacity=".02"/>
        <rect width="1.2" height="1.2" fill="#000" opacity=".05"/></pattern>
      <linearGradient id="seaG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#132431"/><stop offset="100%" stop-color="#091218"/></linearGradient>
      <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="${(Z*.12).toFixed(1)}" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#seaG)"/>
    <g fill="#1d3141"><path d="${seaD.join('')}"/></g>
    <g stroke="none">${landP.join('')}</g>
    <g>${texP.join('')}</g>
    <g>${occP.join('')}</g>
    <g clip-path="url(#landClip)">
      ${LOWDET?'':`<g class="terrFx">
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#relief)"/>
        <rect x="0" y="0" width="${W}" height="${H}" fill="url(#terrT)"/>
      </g>`}
      ${LOWDET?'':`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#grain)"/>`}
    </g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${LOWDET?'':`<g clip-path="url(#landClip)" stroke="#2f7ea3" stroke-width="${(Z*.24).toFixed(1)}" stroke-opacity=".12">${riverD.map(d=>`<path d="${d}"/>`).join('')}</g>
      <g clip-path="url(#landClip)" stroke="#a9dbf2" stroke-width="${(Z*.07).toFixed(1)}" stroke-opacity=".78">${riverD.map(d=>`<path d="${d}"/>`).join('')}</g>
      <g clip-path="url(#landClip)" stroke="#070c10" stroke-width="${(Z*.085).toFixed(1)}" stroke-opacity=".58">${ridgeD.map(d=>`<path d="${d}"/>`).join('')}</g>
      <g clip-path="url(#landClip)" stroke="#e2e8d6" stroke-width="${(Z*.022).toFixed(1)}" stroke-opacity=".5">${ridgeD.map(d=>`<path d="${d}" transform="translate(0,${(-Z*0.028).toFixed(1)})"/>`).join('')}</g>`}
      <g stroke="#070d13" stroke-opacity=".26" stroke-width="${Math.max(.7,Z*0.022).toFixed(1)}">${edgePath('inner')}</g>
      <g stroke="#cfd8c8" stroke-opacity=".13" stroke-width="${(Z*0.085).toFixed(1)}">${edgePath('border')}</g>
      <g stroke="#05090d" stroke-width="${(Z*0.062).toFixed(1)}">${edgePath('border')}</g>
      <g clip-path="url(#seaClip)" fill="none" stroke-linejoin="round">
        <path d="${edges.coast.join('')}" stroke="#1e3a4c" stroke-width="${(Z*.95).toFixed(1)}" stroke-opacity=".5"/>
        ${LOWDET?'':`<path d="${edges.coast.join('')}" stroke="#24485c" stroke-width="${(Z*.48).toFixed(1)}" stroke-opacity=".5"/>
        <path d="${edges.coast.join('')}" stroke="#2b5a70" stroke-width="${(Z*.2).toFixed(1)}" stroke-opacity=".45"/>
        <g clip-path="url(#seaClip)" stroke="#77b2cc" stroke-width="${(Z*.66).toFixed(1)}" stroke-opacity=".07" stroke-linecap="round">${edgePath('coast')}</g>`}
      </g>
      <g stroke="#9dbfd2" stroke-width="${(Z*.038).toFixed(1)}" stroke-opacity=".62">${edgePath('coast')}</g>
    </g>
`;
  const svgDyn=`<g>${hlP.join('')}</g>
    <g>${objPaths}</g>
    <g>${S.sel&&bnd[S.sel.prov]?`<path d="${bnd[S.sel.prov].join('')}" fill="none" stroke="#f6d98a" stroke-width="2.4" stroke-linejoin="round" filter="url(#glow)"/>`:''}</g>
  `;
  const ovlHtml=ovl.join('');

  const dynG=$('#dynG');
  if(staticOk&&dynG){
    dynG.innerHTML=svgDyn;
    $('#ovl').innerHTML=ovlHtml;
  }else{
    LAST_KEY=staticKey;
    $('#map').innerHTML=svgHead+'<g id="dynG">'+svgDyn+'</g></svg><div id="ovl">'+ovlHtml+'</div>';
  }
  if(!CLICK_BOUND){
    CLICK_BOUND=true;
    $('#map').addEventListener('click',e=>{
      const el=e.target.closest('[data-id]');
      if(el){ onCell(el.getAttribute('data-id')); return; }
      const sid=seaHitAt(e.clientX,e.clientY);
      if(sid) onCell(sid);
    });
  }
  lastHit=null;
  renderLegend(); renderInfo(); renderLog();
}

/* 平滑折线（河流） */
function smoothD(pts){
  if(!pts||pts.length<2) return '';
  let d='M'+pts[0][0].toFixed(1)+' '+pts[0][1].toFixed(1);
  for(let i=1;i<pts.length-1;i++){
    const mx=(pts[i][0]+pts[i+1][0])/2, my=(pts[i][1]+pts[i+1][1])/2;
    d+='Q'+pts[i][0].toFixed(1)+' '+pts[i][1].toFixed(1)+' '+mx.toFixed(1)+' '+my.toFixed(1);
  }
  const L=pts[pts.length-1];
  d+='T'+L[0].toFixed(1)+' '+L[1].toFixed(1);
  return d;
}
/* 锯齿折线（山脉） */
function sawD(pts,Z){
  if(!pts||pts.length<2) return '';
  let d='';
  for(let i=0;i<pts.length-1;i++){
    const x1=pts[i][0],y1=pts[i][1],x2=pts[i+1][0],y2=pts[i+1][1];
    const len=Math.hypot(x2-x1,y2-y1)||1;
    const n=Math.max(2,Math.round(len/(Z*0.3)));
    const ux=(x2-x1)/len, uy=(y2-y1)/len, nx=-uy, ny=ux;
    for(let k=0;k<n;k++){
      const t0=k/n, t1=(k+0.5)/n, t2=(k+1)/n;
      const ax=x1+ux*len*t0, ay=y1+uy*len*t0;
      const bx=x1+ux*len*t1+nx*Z*0.16, by=y1+uy*len*t1+ny*Z*0.16;
      const cx2=x1+ux*len*t2, cy2=y1+uy*len*t2;
      d+='M'+ax.toFixed(1)+' '+ay.toFixed(1)+'L'+bx.toFixed(1)+' '+by.toFixed(1)+'L'+cx2.toFixed(1)+' '+cy2.toFixed(1);
    }
  }
  return d;
}
