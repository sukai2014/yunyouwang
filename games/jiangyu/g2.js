/* ---------------- 状态 ---------------- */
let S=null, aiBusy=false, lastHit=null;
const ZOOMS=[8,10,12,14,17,20,24,29];
let zpx=14;
let LAST_KEY=null, CLICK_BOUND=false, SCACHE=null, SEAHIT=[];

const HIST_REL={P:0,F:8,B:12,I:72,S:62,E:30,T:44,W:45,O:38,D:52,L:50,R:58,H:60,J:42,V:58,Y:48,U:34,C:36,Z:52,M:44,K:42,N:42};
function blankRel(){ const o={}; ALLC.forEach(c=>o[c]=HIST_REL[c]!==undefined?HIST_REL[c]:40); return o; }
function blankNum(){ const o={}; ALLC.forEach(c=>o[c]=0); return o; }
function blankBool(){ const o={}; ALLC.forEach(c=>o[c]=false); return o; }

function capitalOf(o){
  let hit=null;
  IDS.forEach(id=>{ if(!hit&&PROV[id].o===o&&PROV[id].lv===2) hit=id; });
  if(!hit) IDS.forEach(id=>{ if(!hit&&PROV[id].o===o) hit=id; });
  return hit;
}
function newGame(mode){
  const provs={};
  IDS.forEach(id=>{ const p=PROV[id];
    provs[id]={t:p.t,lv:p.lv,o:p.o,name:p.name,n:(p.cells||[1]).length}; });
  SEAS.forEach(id=>{ provs[id]={t:'sea',lv:0,o:null,name:''}; });
  S={mode,turn:1,maxTurn:mode==='camp'?12:120,gold:mode==='conq'?90:0,
     provs,units:[],uid:1,techs:[],obj:[],
     rel:blankRel(),truce:blankNum(),trade:blankNum(),block:blankNum(),ally:blankBool(),enemy:blankBool(),
     pairs:[],aiGold:blankNum(),
     sel:null,selProv:null,log:[],over:null,speed:2,leaderLost:false};
  if(mode==='conq') setupConquest(); else setupCampaign();
  startPlayerTurn();
  centerOn(capitalOf(ME));
}
function add(o,type,prov,leader){
  const u={id:S.uid++,o,type,prov,hp:UNITS[type].hp,mp:UNITS[type].mv,atkReady:true,leader:!!leader};
  S.units.push(u); return u;
}
function removeUnit(u){
  if(!u) return;
  if(u.leader) S.leaderLost=true;
  S.units=S.units.filter(x=>x!==u);
  if(S.sel===u) S.sel=null;
}
const unitsAt=id=>S.units.filter(u=>u.prov===id);
const enemiesAt=(id,o)=>S.units.filter(u=>u.prov===id&&u.o!==o);
const enemyCitiesOf=o=>IDS.filter(id=>S.provs[id].lv>0&&hostile(o,S.provs[id].o));

/* ---------------- 敌我关系 ---------------- */
function pairActive(a,b){
  return S.pairs.some(p=>p.w>0&&((p.a===a&&p.b===b)||(p.a===b&&p.b===a)));
}
function isHostile(a,b){
  if(!b||a===b) return false;
  if(pairActive(a,b)) return true;          // 第三方挑起的战争，双方都算敌对
  if(a===ME||b===ME){
    const c=(a===ME)?b:a;
    if(S.ally[c]) return false;             // 盟友不打
    if(S.truce[c]>0) return false;          // 互不侵犯期间不打
    return !!S.enemy[c];                    // 只有宣过战才算敌人
  }
  return false;                             // AI 之间只按战争对（pairs）判定
}
/* 与某个国家的关系状态：ally / war / truce / neutral */
function relState(c){
  if(S.ally[c]&&!S.enemy[c]) return 'ally';
  if(S.enemy[c]&&S.truce[c]<=0) return 'war';
  if(S.truce[c]>0) return 'truce';
  return 'neutral';
}

/* ---------------- 开局布置 ---------------- */
function setupConquest(){
  AI_WAR.concat([ME]).forEach(o=>{
    const cap=capitalOf(o);
    const mine=nbrs(cap).filter(id=>S.provs[id].o===o);
    add(o,'inf',cap);
    add(o,'tank',cap,o===ME);
    add(o,'inf',mine[0]||cap);
    add(o,'arty',mine[1]||mine[0]||cap);
    // 海军：沿海国给 1~3 艘
    const port=IDS.filter(id=>S.provs[id].o===o&&isCoast(id));
    if(port.length){
      const s=seaNear(port[0]);
      if(s){
        if(o==='B'){ add(o,'dd',s); add(o,'dd',s); add(o,'bb',s); }
        else if(['S','F','I','B','W','O','T','Y'].includes(o)) add(o,'dd',s);
      }
    }
  });
  // 德国：港口城市放 1 个步兵，港外停 1 驱 1 运（方便马上试渡海）
  const pc=IDS.find(id=>S.provs[id].o===ME&&isCoast(id)&&S.provs[id].lv>0);
  if(pc){ add(ME,'inf',pc); const s=seaNear(pc); if(s){ add(ME,'dd',s); add(ME,'tp',s);} }
  // 苏联开局一架战斗机
  const moscow=capitalOf('S'); if(moscow) add('S','ftr',moscow);
  // 中立国：每座城 1 个守备步兵
  NEU.forEach(o=>{
    IDS.forEach(id=>{ if(S.provs[id].o===o&&S.provs[id].lv>0) add(o,'inf',id); });
  });
  S.enemy.P=true;          // 1939-09-01 闪击波兰
  S.ally.I=true;           // 轴心伙伴（暂时观望）
  S.truce.S=150;           // 莫洛托夫—里宾特洛甫密约
  S.enemy.F=false; S.enemy.B=false;
  log('1939 年 9 月 1 日：德国入侵波兰。你指挥德国。');
  log('外交现状：英法尚未宣战，苏联按密约观望，意大利是盟友但还没下场 —— 他们不会等太久。');
}
function setupCampaign(){
  IDS.forEach(id=>{
    const o=S.provs[id].o;
    if(o!==ME&&o!=='P'){ S.provs[id].orig=o; S.provs[id].o='X'; }
  });
  S.units=[];
  IDS.forEach(id=>{
    const p=S.provs[id];
    if(p.o!=='P'||p.lv===0) return;
    add('P',p.lv===2?'tank':'inf',id);
    if(p.lv===2) add('P','inf',id);
  });
  const cap=capitalOf(ME);
  const targets=IDS.filter(id=>S.provs[id].o==='P'&&S.provs[id].lv>0)
    .sort((a,b)=>dist(cap,a)-dist(cap,b));
  S.obj=targets.slice(0,3);
  const near=[cap,...nbrs(cap).filter(id=>S.provs[id].o===ME)];
  add(ME,'inf',near[0]||cap);
  add(ME,'inf',near[1]||cap);
  add(ME,'tank',cap,true);
  add(ME,'tank',near[2]||cap);
  add(ME,'arty',near[0]||cap);
  log('白色方案：12 周内占领 '+S.obj.map(id=>S.provs[id].name).join('、')+'。');
}

/* ---------------- 科技效果 ---------------- */
function techIncome(){ let m=1;
  if(has('eco1'))m*=1.12; if(has('eco2'))m*=1.12; if(has('eco4'))m*=1.2; if(has('eco5'))m*=1.25; return m; }
function techBuild(){ let m=1; if(has('eco3'))m*=.9; if(has('eco5'))m*=.9; return m; }
function techCityDef(){ let m=1;
  if(has('fort1'))m*=1.15; if(has('fort2'))m*=1.2; if(has('fort4'))m*=1.25; if(has('fort5'))m*=1.2; return m; }
function techAA(){ let m=1; if(has('fort3'))m*=.65; if(has('fort5'))m*=.5; return m; }
function techAtk(u){
  if(u.o!==ME) return 1;
  let m=1;
  if(u.type==='inf'){ if(has('army1'))m*=1.15; if(has('army6'))m*=1.2; }
  if(u.type==='mech'){ if(has('army3'))m*=1.15; if(has('army6'))m*=1.2; }
  if(u.type==='tank'){ if(has('army2'))m*=1.18; if(has('army5'))m*=1.25; }
  if(u.type==='dd'||u.type==='bb'||u.type==='cv'){ if(has('navy2'))m*=1.15; if(has('navy5'))m*=1.25; }
  if(u.type==='ss'&&has('navy3')) m*=1.3;
  if(u.type==='bom'&&has('air3')) m*=1.2;
  if(u.type==='ftr'){ if(has('air4'))m*=1.25; if(has('air5'))m*=1.3; }
  return m;
}
function techMove(u){
  if(u.o!==ME||!has('army6')) return UNITS[u.type].mv;
  return UNITS[u.type].mv + ((u.type==='inf'||u.type==='mech')?1:0);
}
function unitCost(t){
  let c=UNITS[t].cost*techBuild();
  if(UNITS[t].cls==='sea'&&has('navy1')) c*=.85;
  return Math.round(c);
}
function unitLocked(t){ return !!(UNITS[t].tech&&!has(UNITS[t].tech)); }
function effRange(u){
  const A=UNITS[u.type];
  let r=A.rng;
  if(u.o===ME&&u.type==='arty'&&has('army4')) r+=1;
  return r;
}

/* ---------------- 回合 ---------------- */
function supplySet(){
  const seen=new Set(), q=[];
  IDS.forEach(id=>{ const p=S.provs[id]; if(p.o===ME&&p.lv>0){ seen.add(id); q.push(id);} });
  while(q.length){
    const id=q.shift();
    nbrs(id).forEach(n=>{ if(!seen.has(n)&&S.provs[n].o===ME&&!PROV[n].sea){ seen.add(n); q.push(n);} });
  }
  return seen;
}
function historyEvents(){
  if(!S||S.mode!=='conq') return;
  const d=dateStr(S.turn);
  if(S.turn===2&&!S.enemy.F&&!S.enemy.B){
    S.enemy.F=true; S.enemy.B=true; S.truce.F=0; S.truce.B=0; S.rel.F=4; S.rel.B=6;
    log(`${d}：英国、法国对德宣战 —— 西线静坐战，但封锁已经开始。`);
  }
  if(S.turn===3){
    const pol=IDS.filter(id=>S.provs[id].o==='P'&&!S.provs[id].sea)
      .sort((a,b)=>dist(capitalOf(ME),b)-dist(capitalOf(ME),a));
    const take=pol.slice(0,2);
    if(take.length===2){ take.forEach(id=>{ S.provs[id].o='S'; });
      const p=take[0]; add('S','inf',p);
      log(`${d}：苏联按密约进入波兰东部，划走 ${take.map(id=>S.provs[id].name).join('、')}。`); }
  }
  if(S.turn===14&&!pairActive('S','L')){
    S.pairs.push({a:'S',b:'L',w:10}); log(`${d}：苏芬战争爆发，赫尔辛基方向吃紧。`);
  }
  if(S.turn===40&&!S.ally.I){ S.ally.I=true; log(`${d}：意大利加入战争，站在轴心一边。`); }
  if(S.turn===95&&!S.enemy.S){
    S.enemy.S=true; S.truce.S=0; S.rel.S=0;
    log(`${d}：巴巴罗萨行动 —— 东线全面开战，苏联不再是朋友。`);
  }
}
function startPlayerTurn(){
  if(S.over) return;
  historyEvents();
  if(S.mode==='conq'){
    let base=0;
    IDS.forEach(id=>{ if(S.provs[id].o===ME) base+=incomeOf(S.provs[id].lv,S.provs[id].n); });
    let inc=Math.round(base*techIncome());
    let tradeInc=0;
    ALLC.forEach(c=>{ if(S.trade[c]>0) tradeInc+=6; });
    inc+=tradeInc;
    S.gold+=inc;
    log(`${dateStr(S.turn)} · 收入 ${inc} 金${tradeInc?`（含贸易 ${tradeInc}）`:''}（余 ${S.gold}）`);
  }else{
    log(`${dateStr(S.turn)} · 战役关无收入`);
    if(S.turn===4){ const p=nbrs(capitalOf(ME)).find(id=>S.provs[id].o===ME)||capitalOf(ME);
      add(ME,'tank',p); log('增援：装甲师 ×1 抵达 '+S.provs[p].name); }
    if(S.turn===7){ const p=nbrs(capitalOf(ME)).filter(id=>S.provs[id].o===ME)[1]||capitalOf(ME);
      add(ME,'inf',p); log('增援：步兵师 ×1 抵达 '+S.provs[p].name); }
  }
  const sup=supplySet(), dead=[];
  S.units.filter(u=>u.o===ME&&UNITS[u.type].cls==='land').forEach(u=>{
    u.mp=techMove(u); u.atkReady=true;
    if(!sup.has(u.prov)){
      u.hp-=10;
      log(`⚠ ${UNITS[u.type].n}在 ${S.provs[u.prov].name} 补给中断 −10 HP`);
      if(u.hp<=0){ dead.push(u); return; }
    }
    const p=S.provs[u.prov];
    if(p.o===ME&&p.lv>0&&u.hp<UNITS[u.type].hp) u.hp=Math.min(UNITS[u.type].hp,u.hp+(has('log')?15:10));
  });
  S.units.filter(u=>u.o===ME&&UNITS[u.type].cls!=='land').forEach(u=>{ u.mp=techMove(u); u.atkReady=true; });
  dead.forEach(removeUnit);
  // 外交计时
  ALLC.forEach(c=>{
    if(S.truce[c]>0) S.truce[c]--;
    if(S.trade[c]>0) S.trade[c]--;
    if(S.block[c]>0) S.block[c]--;
  });
  S.pairs.forEach(p=>{ if(p.w>0) p.w--; });
  S.pairs=S.pairs.filter(p=>p.w>0);
  checkOver(); render();
}

async function endTurn(){
  if(S.over||aiBusy) return;
  aiBusy=true; S.sel=null; render();
  const b=$('#btnEnd'); b.disabled=true; b.textContent='敌军行动中…';
  await aiTurn();
  S.turn++; aiBusy=false;
  b.disabled=false; b.textContent='▶ 结束回合';
  if(checkOver()){ render(); return; }
  startPlayerTurn();
}

/* ---------------- AI ---------------- */
async function aiTurn(){
  const step=S.speed===2?110:420;
  const list=S.mode==='camp'?['P']:AI_WAR;
  for(const own of list){
    if(S.ally[own]&&S.truce[ME]>0){ /* 盟友照常行动 */ }
    const blocked=S.truce[own]>0&&!S.ally[own];
    if(S.mode==='conq'){
      let inc=0;
      IDS.forEach(id=>{ if(S.provs[id].o===own) inc+=incomeOf(S.provs[id].lv,S.provs[id].n); });
      if(S.block[own]>0) inc=Math.round(inc*.7);
      S.aiGold[own]+=inc;
      aiBuild(own);
    }
    if(S.turn===1) continue;
    for(const u of S.units.filter(x=>x.o===own&&x.hp>0)){
      const A=UNITS[u.type];
      u.mp=A.mv; u.atkReady=true;
      if(blocked){
        // 停战中：只调动不进攻
        if(A.cls==='land'){ const g=homewardStep(u,own); if(g) u.prov=g; }
        continue;
      }
      if(A.cls==='land') await aiLandAct(u,own,step);
      else if(A.cls==='sea') await aiSeaAct(u,own,step);
      else await aiAirAct(u,own,step);
      await sleep(step);
    }
  }
  render();
}
function aiBuild(own){
  const cities=IDS.filter(id=>S.provs[id].o===own&&S.provs[id].lv>0);
  if(!cities.length) return;
  const mine=S.units.filter(u=>u.o===own);
  const seaN=mine.filter(u=>UNITS[u.type].cls==='sea').length;
  const airN=mine.filter(u=>UNITS[u.type].cls==='air').length;
  const cap=cities.find(id=>S.provs[id].lv===2)||cities[0];
  if(mine.length>cities.length*2+6) return;
  // 空军（苏、英优先）
  if(['S','B','P'].includes(own)&&airN<2&&S.aiGold[own]>=UNITS.ftr.cost){
    S.aiGold[own]-=UNITS.ftr.cost; add(own,'ftr',cap); return;
  }
  // 海军（英、苏优先）
  const port=cities.find(id=>isCoast(id));
  if(port&&['B','S','F','I','P'].includes(own)&&seaN<3&&S.aiGold[own]>=UNITS.dd.cost){
    const s=seaNear(port);
    if(s){ S.aiGold[own]-=UNITS.dd.cost; add(own,'dd',s); return; }
  }
  if(S.aiGold[own]>=UNITS.inf.cost){ S.aiGold[own]-=UNITS.inf.cost; add(own,'inf',cap); }
}
function homewardStep(u,own){
  const cap=capitalOf(own); if(!cap||u.prov===cap) return null;
  return bfsStep(u.prov,cap,id=>S.provs[id].o===own);
}
function bfsStep(from,to,passable){
  if(from===to) return null;
  const prev={}, q=[from], seen={[from]:1};
  while(q.length){
    const cur=q.shift();
    for(const n of nbrs(cur)){
      if(seen[n]) continue;
      if(passable&&!passable(n)) continue;
      seen[n]=1; prev[n]=cur;
      if(n===to){ let node=n; while(prev[node]!==from) node=prev[node]; return node; }
      q.push(n);
    }
  }
  return null;
}
function pickAiTarget(u,own){
  const A=UNITS[u.type], list=[];
  S.units.forEach(x=>{
    if(x.o===own||x.hp<=0) return;
    if(!isHostile(own,x.o)) return;
    const d=dist(u.prov,x.prov);
    if(d>effRange(u)||d<(A.minRng||1)) return;
    if((PREF[u.type][UNITS[x.type].cls]||0)<=0) return;
    list.push(x);
  });
  if(!list.length) return null;
  list.sort((a,b)=>a.hp-b.hp);
  return list[0];
}
async function aiLandAct(u,own,step){
  const t=pickAiTarget(u,own);
  if(t){
    const dmg=calcDamage(u,t);
    if(t.hp<=dmg||t.hp<UNITS[t.type].hp*.45){ fight(u,t); lastHit=t.prov; render(); await sleep(step); return; }
  }
  const goal=nearestHostileCity(u,own);
  if(!goal) return;
  const s=bfsStep(u.prov,goal,id=>{
    if(PROV[id].sea) return false;
    const p=S.provs[id];
    return p.o===own||p.o===null||S.ally[p.o]||!enemiesAt(id,own).length;
  });
  if(s&&!enemiesAt(s,own).length){
    const old=S.provs[s].o;
    u.prov=s;
    if(old!==own&&old&&old!=='X'&&!S.ally[old]) capture(s,own);
    render();
  }
}
function nearestHostileCity(u,own){
  const list=IDS.filter(id=>S.provs[id].o&&isHostile(own,S.provs[id].o));
  if(!list.length) return null;
  list.sort((a,b)=> (S.provs[b].lv-S.provs[a].lv) || (dist(u.prov,a)-dist(u.prov,b)));
  return list[0];
}
async function aiSeaAct(u,own,step){
  const t=pickAiTarget(u,own);
  if(t&&UNITS[t.type].cls==='sea'){ fight(u,t); render(); return; }
  // 岸轰：打相邻敌方海岸省守军
  const land=S.units.find(x=>x.o!==own&&UNITS[x.type].cls==='land'&&isHostile(own,x.o)
    &&PROV[x.prov].sea===false&&dist(u.prov,x.prov)<=effRange(u)&&isCoast(x.prov));
  if(land&&u.atkReady){ fight(u,land); render(); return; }
  // 向最近敌方港口靠近
  const ports=IDS.filter(id=>isCoast(id)&&S.provs[id].o&&isHostile(own,S.provs[id].o));
  if(!ports.length) return;
  ports.sort((a,b)=>dist(u.prov,a)-dist(u.prov,b));
  const targetSea=seaNear(ports[0]);
  if(!targetSea||u.prov===targetSea) return;
  const s=bfsStep(u.prov,targetSea,id=>PROV[id].sea);
  if(s){ u.prov=s; render(); }
}
async function aiAirAct(u,own,step){
  const t=pickAiTarget(u,own);
  if(t){ fight(u,t); render(); return; }
}
function capture(id,own){
  const p=S.provs[id], old=p.o;
  if(!p.lv&&!p.o) return;
  p.o=own;
  // 该省里的敌方空军：机场被占，飞机损失
  S.units.filter(u=>u.prov===id&&u.o!==own&&UNITS[u.type].cls==='air').forEach(u=>{
    log(`💥 ${CN[u.o]} ${UNITS[u.type].n} 随机场失守被毁（${p.name}）`);
    removeUnit(u);
  });
  if(old&&old!==own){ log(`🏳 ${p.name} 被 ${CN[own]} 占领（原属 ${CN[old]}）`); floatNum(id,'占领','#9fe0b0'); }
}
