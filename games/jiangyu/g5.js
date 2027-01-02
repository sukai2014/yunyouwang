/* ---------------- 信息面板 ---------------- */
function statBox(label,val,unit){
  return `<div class="stat"><i>${label}</i><b>${val}${unit?`<small>${unit}</small>`:''}</b></div>`;
}
function renderInfo(){
  const box=$('#info');
  if(!S){ box.innerHTML=''; return; }
  if(!S.sel){
    const provId=S.selProv;
    let html='';
    if(provId&&PROV[provId]){
      const pr=PROV[provId], p=S.provs[provId];
      if(pr.sea){
        html=`<h3><span class="ico">≈</span>公海<span class="tag">海格</span></h3>
          <div class="row">舰队在此航行；运输船要靠到海岸边才能装载/登陆。</div>`;
      }else{
        const t=TERR[p.t]||{n:'—',d:1};
        html=`<h3><span class="ico">◈</span>${p.name}
          <span class="tag">${t.n}</span>${p.lv?`<span class="tag">城市 Lv${p.lv}</span>`:''}
          <span class="tag">${CN[p.o]||'中立'}</span></h3>
          <div class="statGrid">
            ${statBox('收入',incomeOf(p.lv,(PROV[provId].cells||[1]).length),'/周')}
            ${statBox('地形防御','×'+t.d)}
            ${statBox('守军',unitsAt(provId).length,'个')}
            ${statBox('港口',isCoast(provId)?'有':'—')}
          </div>`;
        if(p.o===ME&&p.lv>0&&S.mode==='conq') html+=`<div class="chips">${buildChips(provId)}</div>`;
      }
    }else html='<h3>作战地图</h3>';
    html+='<div class="row hint" style="margin-top:4px">点自己的省选中部队 → 点相邻省移动／点射程内敌省进攻。</div>';
    box.innerHTML=html; bindChips(box,provId); return;
  }
  const sel=S.sel, A=UNITS[sel.type], p=S.provs[sel.prov];
  const pct=Math.max(2,Math.round(sel.hp/A.hp*100));
  const uc=A.cls==='land'?'#e3ebf4':A.cls==='sea'?'#6fd0ea':'#f2cc72';
  let html=`<h3><span class="ico" style="color:${uc};border-color:${uc}66">${A.ico}</span>${A.n}
    ${sel.leader?'<span class="tag">将领</span>':''}
    <span class="tag">${CLSN[A.cls]}</span>
    <span class="tag">${p.name||'海上'}</span></h3>
    <div class="hpbar ${pct>60?'hi':''}"><i style="width:${pct}%"></i></div>
    <div class="statGrid">
      ${statBox('攻击',A.atk)}
      ${statBox('防御',A.def)}
      ${statBox('移动',sel.mp+'/'+techMove(sel))}
      ${statBox('射程',effRange(sel)+(A.minRng?`(≥${A.minRng})`:''))}
    </div>
    <div class="row">HP ${Math.round(sel.hp)}/${A.hp}${A.atkVeh?`｜对装甲 ${A.atkVeh}`:''}${TERR[p.t]?`｜地形 ${TERR[p.t].n}（×${TERR[p.t].d}）`:''}｜${sel.atkReady?'可攻击':'已攻击'}</div>`;
  const stack=unitsAt(sel.prov).filter(x=>x.o===ME);
  if(stack.length>1){
    html+='<div class="chips">'+stack.map(x=>{
      const c=x===sel?'on':((!x.atkReady&&x.mp<=0)?'spent':'');
      return `<span class="chip ${c}" data-uid="${x.id}">${UNITS[x.type].ico} ${UNITS[x.type].n} ${Math.round(x.hp)}</span>`;
    }).join('')+'</div>';
  }
  const targets=S.units.filter(x=>x.hp>0&&x.o!==ME&&canHitTarget(sel,x)&&dist(sel.prov,x.prov)<=effRange(sel));
  if(targets.length&&sel.atkReady){
    html+='<div class="grp">可攻击目标 · 点一下直接开火</div><div class="chips">'
      + targets.slice(0,5).map(x=>{
        const dm=calcDamage(sel,x), lethal=x.hp<=dm;
        return `<span class="chip atk ${lethal?'lethal':''}" data-atk="${x.id}">${UNITS[x.type].ico} ${S.provs[x.prov].name||'海上'} ${Math.round(x.hp)} → <b>${lethal?'歼灭':'−'+dm}</b></span>`;
      }).join('')+'</div>';
  }
  if(sel.type==='tp'){
    if(sel.cargo){
      const c=sel.cargo;
      html+=`<div class="grp">载运</div><div class="chips"><span class="chip on">${UNITS[c.type].ico} ${UNITS[c.type].n} ${Math.round(c.hp)} HP</span></div>
        <div class="row hint">点相邻的空海岸省登陆（有守军先用舰炮清）。</div>`;
    }else{
      const cand=S.units.filter(x=>x.o===ME&&UNITS[x.type].cls==='land'&&dist(sel.prov,x.prov)===1);
      if(cand.length){
        html+='<div class="grp">装载</div><div class="chips">'
          + cand.map(x=>`<span class="chip" data-load="${x.id}">${UNITS[x.type].ico} ${UNITS[x.type].n}</span>`).join('')+'</div>';
      }else html+='<div class="row hint">船边没有陆军：开到沿海城市旁再装载。</div>';
    }
  }
  if(p&&p.o===ME&&p.lv>0&&S.mode==='conq') html+=`<div class="chips">${buildChips(sel.prov)}</div>`;
  box.innerHTML=html; bindChips(box,sel.prov);
}
function bindChips(box,provId){
  box.querySelectorAll('.chip[data-uid]').forEach(el=>el.addEventListener('click',()=>{
    S.sel=S.units.find(x=>x.id===Number(el.dataset.uid))||S.sel; render();
  }));
  box.querySelectorAll('.chip[data-atk]').forEach(el=>el.addEventListener('click',()=>{
    const t=S.units.find(x=>x.id===Number(el.dataset.atk));
    if(t&&S.sel) fight(S.sel,t);
  }));
  box.querySelectorAll('.chip[data-load]').forEach(el=>el.addEventListener('click',()=>{
    if(S.sel) loadCargo(S.sel,Number(el.dataset.load));
  }));
  box.querySelectorAll('.chip[data-build]').forEach(el=>el.addEventListener('click',()=>build(el.dataset.build,provId)));
}
function buildChips(id){
  const p=S.provs[id];
  const built=S.units.filter(u=>u.builtTurn===S.turn&&u.builtAt===id).length;
  let out=`<div class="grp">生产 名额 ${built}/${p.lv}</div>`;
  ['inf','mech','tank','arty','atgun'].forEach(t=>{
    const c=unitCost(t), lock=unitLocked(t);
    out+=`<span class="chip ${S.gold<c||lock?'spent':''} ${lock?'lock':''}" data-build="${t}">${UNITS[t].ico} ${UNITS[t].n} <b>${c}</b></span>`;
  });
  const canPort=isCoast(id);
  out+=`<div class="grp">海军 ${canPort?'· 港口出海':'· 需沿海城市'}</div>`;
  ['dd','bb','ss','tp','cv'].forEach(t=>{
    const c=unitCost(t), lock=unitLocked(t)||!canPort;
    out+=`<span class="chip ${S.gold<c||lock?'spent':''} ${lock?'lock':''}" data-build="${t}">${UNITS[t].ico} ${UNITS[t].n} <b>${c}</b></span>`;
  });
  out+='<div class="grp">空军</div>';
  ['ftr','bom'].forEach(t=>{
    const c=unitCost(t), lock=unitLocked(t);
    out+=`<span class="chip ${S.gold<c||lock?'spent':''} ${lock?'lock':''}" data-build="${t}">${UNITS[t].ico} ${UNITS[t].n} <b>${c}</b></span>`;
  });
  out+='<div class="grp" style="color:#4b5663">灰掉＝军费不够 / 没研发对应科技 / 这里不是港口</div>';
  return out;
}
function log(m){
  if(!S) return;
  S.log.unshift(m);
  if(S.log.length>120) S.log.pop();
  renderLog();
}
function renderLog(){
  if(!S) return;
  $('#log').innerHTML=S.log.slice(0,40).map(l=>`<div>${l}</div>`).join('');
}
function centerOn(id){
  const pt=CENTS[id], wrap=$('#mapWrap');
  if(!pt||!wrap) return;
  wrap.scrollLeft=pt.x-wrap.clientWidth/2;
  wrap.scrollTop =pt.y-wrap.clientHeight/2;
}

/* ---------------- 胜负 ---------------- */
const GOALS=['P','F','I','S','B'];
function checkOver(){
  if(S.over) return true;
  const mine=IDS.filter(id=>S.provs[id].o===ME).length;
  const myUnits=S.units.filter(u=>u.o===ME).length;
  if(S.mode==='conq'){
    const alive=GOALS.filter(o=>IDS.some(id=>S.provs[id].o===o)||S.units.some(u=>u.o===o));
    if(!alive.length) return finish('胜利 · 欧洲霸权',`第 ${S.turn} 周（${dateStr(S.turn)}），波兰、法国、意大利、苏联、英国全部被消灭。`);
    if(!mine&&!myUnits) return finish('失败 · 亡国','德国全境被占领，战争结束。');
    if(S.turn>S.maxTurn) return finish('结束 · 战争拖延',`120 周结束，占领 ${mine}/${LAND} 省，未达成目标。`);
  }else{
    if(S.obj.length&&S.obj.every(id=>S.provs[id].o===ME)) return finish('胜利 · 白色方案达成',`第 ${S.turn} 周，目标城市全部拿下。`);
    if(S.leaderLost) return finish('失败 · 将领阵亡','将领所在单位被歼灭。');
    if(!myUnits) return finish('失败 · 全军覆没','德军部队被全部消灭。');
    if(S.turn>S.maxTurn) return finish('失败 · 超时','12 周结束，目标城市没有全部拿下。');
  }
  return false;
}
function finish(title,text){
  S.over={title,text};
  $('#ovTitle').textContent=title; $('#ovText').textContent=text;
  $('#over').classList.add('show');
  return true;
}

/* ---------------- 科技面板 ---------------- */
function prevOf(t){
  const sib=TECH.filter(x=>x.br===t.br).sort((a,b)=>a.yr-b.yr);
  const i=sib.findIndex(x=>x.id===t.id);
  return i>0?sib[i-1]:null;
}
function techState(t){
  if(has(t.id)) return 'owned';
  const p=prevOf(t);
  if(p&&!has(p.id)) return 'lock';
  return S.gold>=t.cost?'avail':'lock';
}
function showTech(){
  const total=S.techs.length;
  let html=`<h4>科技树 <small>已研发 ${total}/${TECH.length}｜军费 ${S.gold}</small></h4>
    <div class="treeScroll"><div class="treeHead"><span></span><div class="yrs">
      ${YEARS.map(y=>`<span>${y}</span>`).join('')}</div></div>`;
  BR.forEach(b=>{
    const nodes=TECH.filter(t=>t.br===b.k).sort((a,c)=>a.yr-c.yr);
    html+=`<div class="treeRow"><span class="bl">${b.n}</span><div class="nodes">`;
    nodes.forEach(t=>{
      const st=techState(t);
      html+=`<div class="tnode ${st}" data-tech="${t.id}" style="grid-column:${t.yr+1}">
        <b>${t.n}</b><i>${t.d}</i><em>${st==='owned'?'已研发':t.cost+' 金'}</em></div>`;
    });
    html+='</div></div>';
  });
  html+=`</div><div class="item"><div class="grow">同一支线要从左往右点亮；价格是军费，即时生效。</div>
    <button onclick="closeModal()">关闭</button></div>`;
  openModal(html,true);
  $('#modalBox').querySelectorAll('.tnode[data-tech]').forEach(el=>el.addEventListener('click',()=>{
    const t=TECH.find(x=>x.id===el.dataset.tech);
    if(has(t.id)) return;
    const p=prevOf(t);
    if(p&&!has(p.id)){ log(`需要先研发：${p.n}`); return; }
    if(S.gold<t.cost){ log(`军费不够（差 ${t.cost-S.gold}）`); return; }
    S.gold-=t.cost; S.techs.push(t.id);
    log(`🔬 研发 ${t.n}（−${t.cost} 金）：${t.d}`);
    render(); showTech();
  }));
}

/* ---------------- 外交面板 ---------------- */
function diploList(){
  return AI_WAR.concat(NEU);
}
function actionCost(act){ return {gift:20,trade:25,truce:35,block:40,incite:55,ally:80,war:0}[act]; }
function showDiplo(){
  let html=`<h4>外交 <small>军费 ${S.gold}</small></h4>`;
  diploList().forEach(c=>{
    const rel=S.rel[c], tr=S.truce[c], td=S.trade[c], bl=S.block[c], al=S.ally[c];
    const rs=relState(c);
    let status=[];
    if(rs==='ally') status.push('盟友');
    else if(rs==='war') status.push('交战');
    else if(rs==='truce') status.push(`互不侵犯 ${tr} 周`);
    else status.push('中立');
    if(td>0) status.push(`贸易 ${td} 周`);
    if(bl>0) status.push(`被封锁 ${bl} 周`);
    const isNeu=NEU.includes(c);
    const stateCls=rs;
    html+=`<div class="item dip">
      <div class="dipTop">
        <span class="dot" style="background:${FG[c]}"></span>
        <b>${CN[c]}</b>
        <span class="st ${stateCls}">${status.join(' · ')}</span>
        <span class="rel">${rel}</span>
      </div>
      <div class="relbar"><i class="${rel>=70?'r3':rel>=45?'r2':''}" style="width:${Math.max(2,Math.min(100,rel))}%"></i></div>
      <div class="acts">
        <button data-act="gift" data-c="${c}" ${S.gold<20?'disabled':''}>送礼<em>20</em></button>
        <button data-act="trade" data-c="${c}" ${S.gold<25||rel<45||td>0?'disabled':''}>贸易<em>25</em></button>
        <button data-act="truce" data-c="${c}" ${S.gold<35||rel<70||tr>0||al||rs==='war'?'disabled':''}>停战<em>35</em></button>
        <button data-act="block" data-c="${c}" ${S.gold<40||bl>0?'disabled':''}>封锁<em>40</em></button>
        <button data-act="incite" data-c="${c}" ${S.gold<55||al?'disabled':''}>挑拨<em>55</em></button>
        <button data-act="ally" data-c="${c}" ${S.gold<80||al?'disabled':''}>${isNeu?'拉拢参战':'结盟'}<em>80</em></button>
        <button class="war" data-act="war" data-c="${c}" ${al||rs==='war'?'disabled':''}>宣战</button>
      </div>
    </div>`;
  });
  html+=`<div class="item"><div class="grow">
    送礼 +15 关系｜贸易：8 周每周 +6 金｜互不侵犯：10 周不打你（关系 ≥70）<br>
    封锁：目标 6 周收入 −30%｜挑拨：让它和接壤国打 8 周｜拉拢：中立国入盟帮你打仗
  </div><button onclick="closeModal()">关闭</button></div>`;
  openModal(html);
  $('#modalBox').querySelectorAll('button[data-act]').forEach(b=>b.addEventListener('click',()=>{
    diploAct(b.dataset.act,b.dataset.c);
  }));
}
function diploAct(act,c){
  const cost=actionCost(act);
  if(S.gold<cost){ log('军费不够'); return; }
  if(act==='gift'){ S.gold-=20; S.rel[c]=Math.min(100,S.rel[c]+15); log(`🎁 援助 ${CN[c]} 20 金，关系 ${S.rel[c]}`); }
  else if(act==='trade'){
    if(S.rel[c]<45){ log('关系不到 45，谈不成贸易'); return; }
    S.gold-=25; S.trade[c]=8; log(`📦 与 ${CN[c]} 签贸易协定：8 周每周 +6 金`);
  }
  else if(act==='truce'){
    if(S.rel[c]<70){ log('关系不到 70，对方不谈'); return; }
    S.gold-=35; S.truce[c]=10; S.enemy[c]=false; log(`🤝 与 ${CN[c]} 达成停战，10 周内不动手`);
  }
  else if(act==='block'){ S.gold-=40; S.block[c]=6; log(`🚫 封锁 ${CN[c]}：6 周收入 −30%`); }
  else if(act==='incite'){
    const nb=IDS.filter(id=>S.provs[id].o===c).flatMap(id=>nbrs(id))
      .map(id=>S.provs[id].o).filter(o=>ALLC.includes(o)&&o!==c&&!S.ally[o]);
    if(!nb.length){ log('它没有可挑拨的邻国'); return; }
    const t=nb.sort((a,b)=>S.rel[b]-S.rel[a])[0];
    S.gold-=55; S.pairs.push({a:c,b:t,w:8});
    log(`🔥 挑拨 ${CN[c]} 与 ${CN[t]} 开战 8 周`);
  }
  else if(act==='ally'){
    if(c!==ME&&S.rel[c]>=80){ S.gold-=80; S.ally[c]=true; S.enemy[c]=false; S.truce[c]=0; log(`🛡 ${CN[c]} 成为盟友，帮你打敌人`); }
    else { log('关系不到 80，谈不成同盟'); return; }
  }
  else if(act==='war'){ S.truce[c]=0; S.ally[c]=false; S.enemy[c]=true; S.rel[c]=Math.max(0,S.rel[c]-40); log(`⚔ 对 ${CN[c]} 宣战`); }
  render(); showDiplo();
}

/* ---------------- 存档 ---------------- */
function saveGame(){
  try{ localStorage.setItem('jiangyu_save4',JSON.stringify(S)); log('💾 已存档到本机'); }
  catch(e){ log('存档失败：'+e.message); }
}
function loadGame(){
  try{
    const raw=localStorage.getItem('jiangyu_save4');
    if(!raw){ log('没有找到存档'); return false; }
    S=JSON.parse(raw); S.sel=null; S.selProv=null; S.over=null; aiBusy=false;
    if(!S.enemy) S.enemy=blankBool();
    /* 兼容旧存档 / 省合并后的存档：补齐缺省、清理已不存在的省 */
    const keep={};
    IDS.forEach(id=>{ const old=S.provs[id]; const dflt=PROV[id];
      keep[id]=old?{t:old.t||dflt.t,lv:old.lv|0,o:old.o||'X',name:old.name||dflt.name,n:old.n||(dflt.cells||[1]).length}
                  :{t:dflt.t,lv:0,o:'X',name:dflt.name,n:(dflt.cells||[1]).length};
    });
    S.provs=keep;
    const uok=id=>!!keep[id];
    S.units=(S.units||[]).filter(u=>uok(u.prov));
    if(S.sel&&!uok(S.sel.prov)) S.sel=null;
    if(S.obj) S.obj=S.obj.filter(uok);
    if(!S.obj||!S.obj.length) S.obj=(S.mode==='camp'?S.obj:null)||S.obj;
    $('#over').classList.remove('show');
    log('📂 读档成功'); render(); centerOn(capitalOf(ME)); return true;
  }catch(e){ log('读档失败：'+e.message); return false; }
}

/* ---------------- 弹层 / 开始界面 ---------------- */
function openModal(h,wide){
  const box=$('#modalBox');
  box.className='box'+(wide?' wide':'');
  box.innerHTML=h; $('#modal').classList.add('show');
}
function closeModal(){ $('#modal').classList.remove('show'); }
$('#modal').addEventListener('click',e=>{ if(e.target.id==='modal') closeModal(); });

function miniMap(){
  const el=$('#miniMap'); if(!el) return;
  let html='<div style="grid-template-columns:repeat('+COLS+',7px)">';
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
    const ch=GRID[r][c];
    html+=`<i style="background:${ch==='.'?'#0d1a26':(FG[ch]||'#555')}"></i>`;
  }
  html+='</div>';
  el.innerHTML=html;
}
function showStart(){
  S=null; aiBusy=false;
  $('#start').classList.remove('hide');
  $('#over').classList.remove('show');
  $('#map').innerHTML=''; $('#info').innerHTML=''; $('#log').innerHTML='';
  $('#hDate').textContent='1939.09.01'; $('#hTurn').textContent='第1周';
  $('#hGold').textContent='-'; $('#hGoalText').textContent=''; $('#hGoalBar').style.width='0%';
  $('#legend').innerHTML=''; $('#hNat').textContent='德国'; $('#hFlag').style.background=FG[ME];
  const sn=$('#startN'); if(sn) sn.textContent=LAND;
  const b=$('#btnEnd'); b.disabled=false; b.textContent='▶ 结束回合';
  miniMap();
  if(localStorage.getItem('jiangyu_save4')) $('#startLoad').classList.remove('dis');
  else $('#startLoad').classList.add('dis');
}
function startGame(mode){
  $('#start').classList.add('hide'); $('#over').classList.remove('show');
  newGame(mode);
}
$('#start').querySelectorAll('.card[data-mode]').forEach(el=>el.addEventListener('click',()=>startGame(el.dataset.mode)));
$('#startLoad').addEventListener('click',()=>{
  if(!localStorage.getItem('jiangyu_save4')) return;
  $('#start').classList.add('hide'); loadGame();
});
