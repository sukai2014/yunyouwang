/* ---------------- 战斗 ---------------- */
function counterK(a,b){
  if(a==='atgun'&&(b==='tank'||b==='mech')) return 1.8;
  if(a==='atgun'&&b==='inf') return .5;
  if(a==='tank'&&b==='inf') return 1.25;
  if(a==='tank'&&(b==='arty'||b==='atgun')) return 1.4;
  if(a==='inf'&&(b==='tank'||b==='mech')) return .7;
  if(a==='ss'&&(b==='bb'||b==='cv'||b==='dd'||b==='tp')) return 1.5;
  if(a==='dd'&&b==='ss') return 1.4;
  if(a==='bb'&&(b==='dd'||b==='tp')) return 1.2;
  if(a==='ftr'&&b==='bom') return 1.6;
  if(a==='bom'&&b==='ftr') return .5;
  if(a==='cv'&&b==='tp') return 1.3;
  return 1;
}
function atkValue(type,defType){
  const A=UNITS[type];
  if(A.atkVeh&&(defType==='tank'||defType==='mech')) return A.atkVeh;
  return A.atk;
}
function canHitTarget(a,b){
  const A=UNITS[a.type], B=UNITS[b.type];
  const pref=PREF[a.type][B.cls]||0;
  if(pref<=0) return false;
  return true;
}
function calcDamage(att,def){
  const A=UNITS[att.type], D=UNITS[def.type];
  const dp=S.provs[def.prov], ap=S.provs[att.prov]||{t:'sea'};
  let k=(PREF[att.type][D.cls]||1)*counterK(att.type,def.type);
  if(dp.t==='city'&&att.type==='arty') k*=1.3;
  let terr=TERR[dp.t]?TERR[dp.t].d:1;
  if(dp.t==='city'&&def.o===ME) terr*=techCityDef();
  const river=(ap.t==='river')?.8:1;
  let dmg=atkValue(att.type,def.type)*k*techAtk(att)*(1+(att.leader?.2:0))*river - D.def*terr*.3;
  if(A.cls==='air'&&def.o===ME) dmg*=techAA();   // 防空火网只对自家守军生效
  return Math.max(1,Math.round(dmg));
}
function calcCounter(def,att){
  const pref=PREF[def.type][UNITS[att.type].cls]||0;
  if(pref<=0) return 0;
  return Math.max(1,Math.round(atkValue(def.type,att.type)*pref*.5*counterK(def.type,att.type)*(def.leader?1.2:1)
    - UNITS[att.type].def*.3));
}
function fight(att,def){
  if(!att.atkReady){ log('该单位本回合已攻击过'); return; }
  if(!canHitTarget(att,def)){ log('这种目标打不到'); return; }
  const d=dist(att.prov,def.prov), A=UNITS[att.type];
  if(A.minRng&&d<A.minRng){ log('最小射程 '+A.minRng+'，目标太近'); return; }
  if(d>effRange(att)){ log('目标超出射程'); return; }
  const owner=S.provs[def.prov].o;
  if(att.o===ME){
    if(S.ally[owner]){ log('盟友的部队，不能攻击'); return; }
    if(S.truce[owner]>0){ log(`${CN[owner]} 停战中，先宣战`); return; }
  }
  const dmg=calcDamage(att,def);
  def.hp-=dmg; lastHit=def.prov; floatNum(def.prov,'-'+dmg,'#ff8f7e');
  log(`⚔ ${CN[att.o]}${UNITS[att.type].n}→${CN[def.o]}${UNITS[def.type].n}（${S.provs[def.prov].name||'海上'}）：−${dmg}`);
  if(def.hp<=0){
    log(`💀 ${CN[def.o]} ${UNITS[def.type].n}被歼灭`); floatNum(def.prov,'歼灭','#ffd86b');
    if(UNITS[def.type].cap&&def.cargo){ log(`💀 运输船上的陆军单位一并损失`); }
    removeUnit(def);
  }else{
    const cd=calcCounter(def,att);
    if(cd>0){
      att.hp-=cd; floatNum(att.prov,'-'+cd,'#ffd08a');
      log(`↩ 反击：${UNITS[att.type].n} −${cd}`);
      if(att.hp<=0){ log(`💀 ${CN[att.o]} ${UNITS[att.type].n}被反击歼灭`); removeUnit(att); }
    }
  }
  if(att.type==='ftr'||att.type==='bom') att.mp=0;
  else att.mp=0;
  att.atkReady=false;
  if(S.sel&&S.sel.hp<=0) S.sel=null;
  checkOver(); render();
}

/* ---------------- 移动 / 登陆 ---------------- */
function moveTo(u,id){
  const A=UNITS[u.type], T=PROV[id];
  if(u.mp<=0){ log('这个单位本回合没有移动力了'); return; }
  if(A.cls==='land'){
    if(T.sea){ log('陆军不能下海（需要运输船）'); return; }
    if(dist(u.prov,id)!==1){ log('陆军只能走相邻省'); return; }
    if(enemiesAt(id,ME).length){ log('该省有敌军，先打掉守军'); return; }
    u.prov=id; u.mp--;
    if(S.provs[id].o!==ME&&!S.ally[S.provs[id].o]) capture(id,ME);
    checkOver(); render(); return;
  }
  if(A.cls==='sea'){
    if(!T.sea){ log('舰队只能待在海格'); return; }
    if(dist(u.prov,id)!==1){ log('舰队一次移动一格'); return; }
    u.prov=id; u.mp--;
    render(); return;
  }
  // 空军：飞越任意地形，但必须落在自己/盟友的陆上省份
  if(T.sea){ log('空军要落在自己的机场（陆地省）'); return; }
  if(dist(u.prov,id)>u.mp){ log('超出航程'); return; }
  if(S.provs[id].o!==ME&&!S.ally[S.provs[id].o]){ log('只能降落在自己或盟友的省'); return; }
  u.prov=id; u.mp=0;
  render();
}
function loadCargo(tp,unitId){
  const u=S.units.find(x=>x.id===unitId);
  if(!tp||tp.type!=='tp') return;
  if(tp.cargo){ log('运输船已经载了一个单位'); return; }
  if(!u||UNITS[u.type].cls!=='land'){ log('只能装载陆军'); return; }
  if(dist(tp.prov,u.prov)!==1){ log('陆军单位不在船边（要到沿海城市旁）'); return; }
  if(u.mp<=0){ log('该单位本回合已行动'); return; }
  tp.cargo={type:u.type,o:u.o,hp:u.hp,leader:u.leader,id:u.id};
  removeUnit(u);
  tp.mp=0; tp.atkReady=false;
  log(`⚓ ${UNITS[tp.cargo.type].n} 上船（${S.provs[tp.prov].name?'海上':''}）`);
  render();
}
function unloadCargo(tp,id){
  if(!tp.cargo){ log('船上没有部队'); return; }
  const T=PROV[id];
  if(!T||T.sea){ log('只能登陆到陆地'); return; }
  if(dist(tp.prov,id)!==1){ log('登陆点必须紧挨着船'); return; }
  const enemy=unitsAt(id).filter(u=>u.o!==ME&&UNITS[u.type].cls==='land');
  if(enemy.length){ log('登陆点还有守军，先用舰炮清掉'); return; }
  const c=tp.cargo;
  const u={id:S.uid++,o:ME,type:c.type,prov:id,hp:c.hp,mp:0,atkReady:false,leader:c.leader};
  S.units.push(u); tp.cargo=null;
  if(S.provs[id].o!==ME&&!S.ally[S.provs[id].o]){ log(`🚩 登陆成功：${S.provs[id].name}`); capture(id,ME); }
  else log(`⚓ 部队在 ${S.provs[id].name} 上岸`);
  S.sel=u; checkOver(); render();
}
function build(type,provId){
  if(S.mode!=='conq'){ log('战役关不能造兵'); return; }
  const p=S.provs[provId];
  if(p.o!==ME||p.lv===0){ log('只能在己方城市造兵'); return; }
  if(unitLocked(type)){ log(`需要先研发：${TECH.find(t=>t.id===UNITS[type].tech).n}`); return; }
  const A=UNITS[type];
  if(A.port&&!isCoast(provId)){ log('舰船只能在沿海城市建造'); return; }
  const cost=unitCost(type);
  if(S.gold<cost){ log('军费不够'); return; }
  const built=S.units.filter(u=>u.builtTurn===S.turn&&u.builtAt===provId).length;
  if(built>=p.lv){ log(`${p.name} 本回合生产名额已满`); return; }
  S.gold-=cost;
  let u;
  if(A.port){
    const s=seaNear(provId);
    if(!s){ log('这里没有出海口'); return; }
    u=add(ME,type,s);
  }else{
    u=add(ME,type,provId);
  }
  u.builtTurn=S.turn; u.builtAt=provId;
  if(provId!==u.prov) log(`🚢 ${A.n} 在 ${p.name} 出海`);
  log(`🏭 ${p.name} 组建 ${A.n}（−${cost} 金）`);
  render();
}

/* ---------------- 行动判定 ---------------- */
function canActOn(u,id){
  if(!u||u.o!==ME||!PROV[id]) return false;
  const A=UNITS[u.type], T=PROV[id], d=dist(u.prov,id);
  if(d===0) return false;
  const enemy=enemiesAt(id,ME).filter(x=>canHitTarget(u,x));
  if(enemy.length){
    if(!u.atkReady) return false;
    if(A.cls==='air') return d<=effRange(u);
    if(A.cls==='sea') return d<=effRange(u)&&d>=(A.minRng||0);
    return d<=effRange(u)&&d>=(A.minRng||1)&&(PREF[u.type].sea>0||!T.sea);
  }
  if(A.cls==='land') return !T.sea && d===1 && u.mp>0;
  if(A.cls==='sea') return T.sea && d===1 && u.mp>0;
  return !T.sea && d<=u.mp && (S.provs[id].o===ME||S.ally[S.provs[id].o]);
}
function onCell(id){
  if(!S||S.over||aiBusy||!id||!PROV[id]) return;
  S.selProv=id;
  const sel=S.sel;
  // 运输船装载/登陆
  if(sel&&sel.type==='tp'){
    if(sel.cargo&&PROV[id].sea===false&&dist(sel.prov,id)===1){ unloadCargo(sel,id); return; }
    if(!sel.cargo){
      const cand=S.units.find(x=>x.o===ME&&UNITS[x.type].cls==='land'&&x.prov===id);
      if(cand&&dist(sel.prov,id)===1){ loadCargo(sel,cand.id); return; }
    }
  }
  if(sel&&canActOn(sel,id)){
    const enemy=enemiesAt(id,ME).filter(x=>canHitTarget(sel,x)).sort((a,b)=>a.hp-b.hp)[0];
    if(enemy) fight(sel,enemy); else moveTo(sel,id);
    return;
  }
  const own=unitsAt(id).filter(u=>u.o===ME);
  if(own.length){
    own.sort((a,b)=>({land:0,sea:1,air:2}[UNITS[a.type].cls]-{land:0,sea:1,air:2}[UNITS[b.type].cls]));
    S.sel=own[0];
  }else S.sel=null;
  render();
}

/* ---------------- 渲城 ---------------- */
const FILL={G:'#4f5d6b',P:'#b07a86',F:'#3f6099',I:'#5f7a48',S:'#a63b45',B:'#2f7488',
            E:'#8a7a4a',T:'#6d5187',W:'#4a7f9c',O:'#5f7a6f',D:'#c99a6a',L:'#6f6f9c',
            R:'#8f5f45',H:'#a08a4a',J:'#5a5a8c',V:'#6f9a5f',Y:'#4f96a0',
            U:'#c08a52',C:'#9a6a5a',Z:'#9c5a5a',M:'#5f7f8f',K:'#7a5f8f',N:'#5f8f7a',
            X:'#4e5247'};
const CLSN={land:'陆军',sea:'海军',air:'空军'};
function desat(hex,t){
  const n=parseInt(hex.slice(1),16);
  let r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  const l=(r*0.3+g*0.59+b*0.11);
  r=Math.round(r+(l-r)*t); g=Math.round(g+(l-g)*t); b=Math.round(b+(l-b)*t);
  r=Math.round(r*0.92); g=Math.round(g*0.92); b=Math.round(b*0.92);
  return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}
function shade(hex,amt){
  const n=parseInt(hex.slice(1),16);
  let r=(n>>16)&255, g=(n>>8)&255, b=n&255;
  r=Math.min(255,Math.round(r+(255-r)*amt));
  g=Math.min(255,Math.round(g+(255-g)*amt));
  b=Math.min(255,Math.round(b+(255-b)*amt));
  return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}

function floatNum(id,text,color){
  const pt=CENTS[id], ovl=$('#ovl');
  if(!pt||!ovl) return;
  const d=document.createElement('div');
  d.className='float'; d.textContent=text; d.style.color=color||'#ff9a8a';
  d.style.left=pt.x+'px'; d.style.top=pt.y+'px';
  ovl.appendChild(d);
  setTimeout(()=>{ if(d.parentNode) d.parentNode.removeChild(d); },1050);
}
function ctr(u){
  const A=UNITS[u.type];
  const pct=Math.max(8,Math.round(u.hp/A.hp*100));
  const low=u.hp<A.hp*.4?' low':'';
  const cc=FILL[u.o]||'#7a8794';
  const show=zpx>=44?`<b style="font-size:5.5px;opacity:.72;margin-left:1px">${Math.round(u.hp/10)}</b>`:'';
  return `<span class="u ${A.cls}${low}" style="--hpc:${pct}%;--cc:${cc}" title="${CN[u.o]||''}${A.n} ${Math.round(u.hp)}HP">${A.ico}${show}</span>`;
}
function renderLegend(){
  const own={};
  IDS.forEach(id=>{ const o=S.provs[id].o; if(o) own[o]=(own[o]||0)+1; });
  let h='';
  Object.keys(own).sort((x,y)=>own[y]-own[x]).forEach(c=>{
    h+=`<span><i style="background:${FG[c]}"></i>${CN[c]}<b style="color:#aab6c3;font-weight:600">${own[c]}</b></span>`;
  });
  h+=`<span><i style="background:none;border:1px solid #c9a34a;border-radius:1px"></i>★城市</span>`;
  h+=`<span style="margin-left:auto;color:#5f6b79">${S.turn}/${S.maxTurn} 周</span>`;
  $('#legend').innerHTML=h;
}
