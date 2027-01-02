/* ===== g9.js · v1.11：铁路补给 / 战线战斗 / 三阶段战役 / AI 性格 / 评级与自定义开局 =====
   接在 g7（多战役）与 g8（逐关解锁 + 画质档）之后加载，只做覆盖与追加，不改动前面脚本。 */
(function(){
'use strict';
var G=window;

function Sx(){ return (typeof S!=='undefined'&&S)||null; }
function nm(id){ var s=Sx(); return (s&&s.provs[id]&&s.provs[id].name)||'海上'; }
function orgOf(u){ return (u&&u.org!=null)?u.org:100; }
var CNM=null;
function cn(c){ if(!CNM){ try{ CNM=CN; }catch(e){ CNM={}; } } return CNM[c]||c||''; }

/* ================= 0. 样式与提示条 ================= */
var st=document.createElement('style');
st.className='jy9-style';
st.textContent=''
 +'#jyStage{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:3px 9px;'
 +'background:linear-gradient(90deg,#101823,#0b1118);border-bottom:1px solid #1d2733;'
 +'font-size:9.5px;color:#8b98a7;letter-spacing:.2px;white-space:nowrap;overflow:hidden;min-height:19px}'
 +'#jyStage b{color:#f6d98a;font-weight:700;font-family:var(--serif);font-size:10px}'
 +'#jyStage .ok{color:#74b06e}#jyStage .bad{color:#c9615a}#jyStage .warn{color:#e0b95f}'
 +'#jyStage i{font-style:normal;color:#5f6b79}'
 +'#jy9toast{position:fixed;left:50%;top:56px;transform:translate(-50%,-8px);z-index:85;max-width:90vw;'
 +'padding:7px 13px;border-radius:999px;background:#04070bf2;color:#f3e7c6;border:1px solid #e0b95f66;'
 +'font-size:11.5px;line-height:1.45;pointer-events:none;opacity:0;transition:opacity .18s,transform .18s}'
 +'#jy9toast.show{opacity:1;transform:translate(-50%,0)}'
 +'#info .jy9info .row{margin-top:2px;color:#9fb0c0}'
 +'#info .orgbar{height:3px;border-radius:2px;background:#1b2430;overflow:hidden;margin:3px 0 5px}'
 +'#info .orgbar i{display:block;height:100%;border-radius:2px;background:linear-gradient(90deg,#c9615a,#e0b95f,#74b06e)}'
 +'.campRow .campRate{font-size:9.5px;color:#e0b95f;margin-top:3px;letter-spacing:.5px}'
 +'.stageNo{display:inline-block;min-width:14px;text-align:center;border-radius:3px;background:#1e2732;'
 +'border:1px solid #2c3846;color:#e0b95f;font-size:9px;padding:0 3px;margin-right:3px}'
 +'#start .card[data-mode="custom"].lock{opacity:.5}';
document.head.appendChild(st);

var barEl=null;
function ensureBar(){
  if(barEl||!document.body) return barEl;
  var hud=document.getElementById('hud');
  barEl=document.createElement('div'); barEl.id='jyStage';
  if(hud&&hud.parentNode) hud.parentNode.insertBefore(barEl,hud.nextSibling);
  else document.body.insertBefore(barEl,document.body.firstChild);
  return barEl;
}
var lastBar='';
function bar(html){
  var el=ensureBar(); if(!el||html===lastBar) return;
  lastBar=html; el.innerHTML=html;
}
var tEl=null,tTimer=0;
function toast(m){
  if(!tEl){ tEl=document.createElement('div'); tEl.id='jy9toast'; document.body.appendChild(tEl); }
  tEl.textContent=m; tEl.classList.add('show');
  clearTimeout(tTimer);
  tTimer=setTimeout(function(){ tEl.classList.remove('show'); },2200);
}

/* ================= 1. 铁路网（柏林 → 各国首都的最短陆路走廊） ================= */
var RAIL={}, RAILP={};
function ek(a,b){ var x=String(a),y=String(b); return x<y?x+'|'+y:y+'|'+x; }
function landPath(a,b){
  if(a===b) return [a];
  var prev={}, q=[a], seen={}; seen[a]=1;
  while(q.length){
    var cur=q.shift(), nb=nbrs(cur);
    for(var i=0;i<nb.length;i++){
      var n=nb[i];
      if(seen[n]||PROV[n].sea) continue;
      seen[n]=1; prev[n]=cur;
      if(n===b){
        var path=[n],k=n;
        while(k!==a){ k=prev[k]; if(k==null) return null; path.unshift(k); }
        return path;
      }
      q.push(n);
    }
  }
  return null;
}
(function buildRail(){
  var hub=null;
  IDS.forEach(function(id){ var p=PROV[id]; if(!hub&&!p.sea&&p.o==='G'&&p.lv===2) hub=id; });
  if(hub==null) IDS.forEach(function(id){ if(hub==null&&!PROV[id].sea&&PROV[id].o==='G') hub=id; });
  if(hub==null) return;
  var caps=[];
  if(typeof ALLC!=='undefined') ALLC.forEach(function(c){ var cp=capitalOf(c); if(cp!=null) caps.push(cp); });
  caps.forEach(function(cp){
    var path=landPath(hub,cp);
    if(!path||path.length<2) return;
    for(var i=0;i<path.length-1;i++){
      RAIL[ek(path[i],path[i+1])]=1;
      RAILP[path[i]]=1; RAILP[path[i+1]]=1;
    }
  });
  RAILP[hub]=1;
})();
function railN(){ return Object.keys(RAIL).length; }
function onRail(id){ return !!RAILP[id]; }

/* 补给：从己方城市出发，沿己方省传播；铁路段只算 0.25 步 */
var SUP_RANGE=6.5, SCALE=4;
function supplyCosts(own,budget){
  if(!Sx()) return {};
  var MAX=Math.round((budget||SUP_RANGE)*SCALE), D={}, buckets=[];
  for(var i=0;i<=MAX;i++) buckets.push([]);
  IDS.forEach(function(id){
    var p=S.provs[id];
    if(!p||PROV[id].sea) return;
    if(p.o===own&&p.lv>0){ D[id]=0; buckets[0].push(id); }
  });
  for(var c=0;c<=MAX;c++){
    var b=buckets[c];
    for(var j=0;j<b.length;j++){
      var id=b[j];
      if(D[id]!==c) continue;
      var nb=nbrs(id);
      for(var k=0;k<nb.length;k++){
        var n=nb[k];
        if(PROV[n].sea) continue;
        if(!S.provs[n]||S.provs[n].o!==own) continue;
        var w=RAIL[ek(id,n)]?1:SCALE, nd=c+w;
        if(nd>MAX) continue;
        if(D[n]===undefined||nd<D[n]){ D[n]=nd; buckets[nd].push(n); }
      }
    }
  }
  var out={};
  for(var id2 in D){ if(Object.prototype.hasOwnProperty.call(D,id2)) out[id2]=D[id2]/SCALE; }
  return out;
}
var SUP_BUDGET=SUP_RANGE;
function computeSup(){
  var s=Sx(); if(!s) return;
  var owners=['G'];
  if(s.mode==='camp'&&s.foes){ s.foes.forEach(function(o){ if(owners.indexOf(o)<0) owners.push(o); }); }
  else {
    var major=['P','F','S','B','I'];
    var live={}; s.units.forEach(function(u){ live[u.o]=1; });
    major.forEach(function(o){ if(live[o]&&owners.indexOf(o)<0) owners.push(o); });
  }
  s.sup={};
  owners.forEach(function(o){ s.sup[o]=supplyCosts(o,SUP_BUDGET); });
  /* 铁路被切断：敌方占着铁路省，且紧邻我方领土 */
  var cuts=0;
  IDS.forEach(function(id){
    if(!onRail(id)) return;
    var p=s.provs[id]; if(!p||p.o===null||p.o==='X'||p.o==='G') return;
    if(!isHostile('G',p.o)&&!s.enemy[p.o]) return;
    if(nbrs(id).some(function(n){ return s.provs[n]&&s.provs[n].o==='G'; })) cuts++;
  });
  s.railCut=cuts;
  s.railBudget=SUP_RANGE;
  return s.sup;
}
/* 覆盖基础 supplySet：按铁路补给距离判定，而不是无脑 BFS */
G.supplySet=function(){
  var s=Sx(), out=new Set();
  if(!s) return out;
  var costs=(s.sup&&s.sup['G'])||supplyCosts('G',s.railBudget||SUP_RANGE);
  var budget=(s.railBudget||SUP_RANGE);
  for(var id in costs){
    if(Object.prototype.hasOwnProperty.call(costs,id)&&costs[id]<=budget) out.add(id);
  }
  return out;
};

function stackCap(id){
  var s=Sx(); if(!s) return 2;
  var p=s.provs[id];
  if(!p||PROV[id].sea) return 0;
  return 2+(p.lv|0)*2;
}
function applyOrg(){
  var s=Sx(); if(!s||s.over) return;
  var costs=(s.sup&&s.sup['G'])||{}, budget=(s.railBudget||SUP_RANGE);
  var cnt={};
  s.units.forEach(function(u){
    if(UNITS[u.type].cls!=='land') return;
    var k=u.o+'|'+u.prov; cnt[k]=(cnt[k]||0)+1;
  });
  s.units.forEach(function(u){
    if(UNITS[u.type].cls!=='land'||u.hp<=0) return;
    var mine=(u.o==='G');
    var cs=mine?costs:((s.sup&&s.sup[u.o])||{});
    var c=cs[u.prov], bd=mine?budget:(s.railBudget||SUP_RANGE);
    var inSup=(c!==undefined&&c<=bd);
    var cap=stackCap(u.prov), crowd=(cnt[u.o+'|'+u.prov]||1)>cap;
    var d=0;
    if(!inSup) d=mine?-28:-15;
    else if(crowd) d=mine?-12:-6;
    else d=mine?+30:+20;
    u.org=Math.max(0,Math.min(100,orgOf(u)+d));
    u.inSup=!!inSup; u.crowd=!!crowd;
  });
  /* 断供单位掉血（与基础一致，只是范围更准） */
  var dead=[];
  s.units.forEach(function(u){
    if(u.o!=='G'||UNITS[u.type].cls!=='land'||u.hp<=0||u.inSup) return;
    u.hp-=4;
    if(u.hp<=0) dead.push(u);
  });
  dead.forEach(function(u){ try{ removeUnit(u); }catch(e){} });
}
function supStat(){
  var s=Sx(); if(!s) return {cut:0,out:0};
  var out=0;
  s.units.forEach(function(u){ if(u.o==='G'&&UNITS[u.type].cls==='land'&&u.hp>0&&!u.inSup) out++; });
  return {cut:s.railCut||0,out:out};
}

var oDmg=G.calcDamage;
G.calcDamage=function(att,def){
  var base=oDmg.apply(this,arguments);
  if(!att||typeof base!=='number') return base;
  var org=orgOf(att);
  var out=base*(0.55+0.45*org/100)+(att.__sup||0);
  return Math.max(1,Math.round(out));
};

/* ================= 2. 战线：预备队支援 + 溃退 + 合围 ================= */
var oFight=G.fight;
function retreatSpot(def,att){
  var s=Sx();
  var opts=nbrs(def.prov).filter(function(id){
    if(PROV[id].sea||id===att.prov) return false;
    var p=s.provs[id];
    if(!p||p.o!==def.o) return false;
    if(unitsAt(id).some(function(u){ return u.o!==def.o&&u.hp>0&&UNITS[u.type].cls==='land'; })) return false;
    return true;
  });
  if(!opts.length) return null;
  opts.sort(function(a,b){
    var pa=s.provs[a], pb=s.provs[b];
    return (pb.lv-pa.lv)||(dist(att.prov,b)-dist(att.prov,a));
  });
  return opts[0];
}
G.fight=function(att,def){
  var s=Sx();
  if(!s||s.over||!att||!def) return oFight.apply(this,arguments);
  var supporters=[], supDmg=0;
  if(UNITS[att.type].cls==='land'&&UNITS[def.type].cls==='land'){
    var pool=s.units.filter(function(u){
      return u!==att&&u.hp>0&&u.o===att.o&&u.supportTurn!==s.turn
        &&UNITS[u.type].cls==='land'&&dist(u.prov,def.prov)<=effRange(u)&&canHitTarget(u,def);
    });
    pool.sort(function(a,b){ return dist(a.prov,def.prov)-dist(b.prov,def.prov); });
    for(var i=0;i<pool.length&&supporters.length<2;i++){
      var u=pool[i];
      var d=Math.round(calcDamage(u,def)*0.22);
      if(d<2) continue;
      supDmg+=d; supporters.push(u);
    }
  }
  var dmax=UNITS[def.type].hp;
  att.__sup=supDmg;
  var total=calcDamage(att,def);
  var retreat=null, origin=def.prov;
  if(def.hp<=total){
    retreat=retreatSpot(def,att);
    if(retreat!==null) def.hp=total+1;
  }
  oFight.call(this,att,def);
  att.__sup=0;
  if(supporters.length){
    supporters.forEach(function(u){ u.supportTurn=s.turn; });
    try{ log('🎯 预备队支援：+'+supDmg+'（'+supporters.map(function(u){ return nm(u.prov); }).join('、')+'）'); }catch(e){}
  }
  if(retreat!==null&&def.hp>0&&s.units.indexOf(def)>=0){
    var hp=Math.max(6,Math.round(dmax*0.25));
    def.prov=retreat; def.hp=hp;
    def.org=Math.max(8,orgOf(def)-35); def.atkReady=false; def.mp=0;
    def.supportTurn=s.turn;
    try{
      log('↩ '+cn(def.o)+' '+UNITS[def.type].n+' 从 '+nm(origin)+' 溃退到 '+nm(retreat)+'（HP '+Math.round(hp)+'）');
      floatNum(retreat,'溃退','#ffb27a');
      render();
    }catch(e){}
  }else if(retreat===null&&s.units.indexOf(def)<0){
    try{ log('🎯 合围歼灭：'+nm(origin)+' 无路可退'); }catch(e){}
  }
};

/* ================= 3. 三阶段战役 ================= */
var STAGES={
  white:[{n:'突破边境',obj:['波兹南'],weeks:4},
         {n:'合围华沙',obj:['华沙'],weeks:4},
         {n:'清扫南部',obj:['克拉科夫'],weeks:4}],
  weser:[{n:'夺取丹麦',obj:['哥本哈根'],weeks:6},
         {n:'登陆挪威',obj:['奥斯陆'],weeks:6},
         {n:'控制西海岸',obj:['卑尔根'],weeks:6}],
  gelb:[{n:'低地闪击',obj:['阿姆斯特丹','布鲁塞尔'],weeks:8},
        {n:'直插巴黎',obj:['巴黎'],weeks:8},
        {n:'守住巴黎',obj:['巴黎'],weeks:8,hold:3}],
  sealion:[{n:'建立桥头堡',obj:['普利茅斯'],weeks:7},
           {n:'合围伦敦',obj:['伦敦'],weeks:7},
           {n:'占领中部',obj:['曼彻斯特'],weeks:6}],
  balkan:[{n:'南斯拉夫',obj:['贝尔格莱德','萨拉热窝'],weeks:5},
          {n:'希腊',obj:['雅典'],weeks:5},
          {n:'巩固巴尔干',obj:['贝尔格莱德'],weeks:4,hold:2}],
  barbarossa:[{n:'波罗的海',obj:['列宁格勒'],weeks:9},
              {n:'中线突破',obj:['莫斯科'],weeks:9},
              {n:'南线合围',obj:['哈尔科夫'],weeks:8}]
};
var CAMPNAME={white:'白色方案',weser:'威瑟演习',gelb:'黄色方案',sealion:'海狮计划',balkan:'巴尔干战役',barbarossa:'巴巴罗萨'};
var CAMPORDER=['white','weser','gelb','sealion','balkan','barbarossa'];

function idsOfNames(list){
  var s=Sx(), out=[];
  (list||[]).forEach(function(name){
    var hit=null;
    for(var i=0;i<IDS.length;i++){
      var id=IDS[i], p=s.provs[id];
      if(p&&p.name===name&&p.lv>0){ hit=id; break; }
    }
    if(hit!==null&&out.indexOf(hit)<0) out.push(hit);
  });
  return out;
}
function initStages(mode){
  var s=Sx(); if(!s) return;
  if(mode!=='camp'||!s.campId){ s.stages=null; s.stage=0; s.stageHold=0; return; }
  var list=STAGES[s.campId];
  if(!list) return;
  s.stages=list; s.stage=0; s.stageHold=0; s.advTurn=0; s.advStage=-1; s.stageHoldTurn=0;
  s.stageDeadline=1+list[0].weeks;
  s.obj=idsOfNames(list[0].obj);
  try{ log('▸ 阶段 1/'+list.length+'：'+list[0].n+' —— '+list[0].obj.join('、')+'（建议 '+list[0].weeks+' 周内拿下）'); }catch(e){}
}
function frontSpot(){
  var s=Sx();
  var objs=(s.obj||[]).filter(function(id){ return s.provs[id]; });
  if(!objs.length) return capitalOf('G');
  var best=null, bd=1e9;
  IDS.forEach(function(id){
    var p=s.provs[id];
    if(!p||p.o!=='G'||PROV[id].sea) return;
    if(!s.sup||!s.sup['G']||s.sup['G'][id]===undefined) return;
    var d=0; objs.forEach(function(o){ d+=dist(id,o); });
    if(d<bd){ bd=d; best=id; }
  });
  return best!==null?best:capitalOf('G');
}
function stageBonus(){
  var s=Sx(), sp=frontSpot();
  var add2=['inf','tank'];
  add2.forEach(function(t,i){
    if(!s||s.mode!=='conq'&&s.mode!=='camp') return;
    try{ add('G',t,sp); }catch(e){}
  });
  try{ log('🚚 增援抵达 '+nm(sp)+'：步兵师 ×1、装甲师 ×1'); }catch(e){}
}
function enemyStageBoost(){
  var s=Sx(), sp=frontSpot();
  var owner=(s.foes&&s.foes[0])||'S';
  var near=IDS.filter(function(id){
    var p=s.provs[id]; return p&&p.o===owner&&!PROV[id].sea&&p.lv>0;
  });
  if(!near.length) return;
  near.sort(function(a,b){ return dist(sp,a)-dist(sp,b); });
  var tgt=near[0];
  try{ add(owner,'inf',tgt); add(owner,'inf',tgt); }catch(e){}
  try{ log('⚠ 敌军在 '+nm(tgt)+' 增兵两个步兵师'); }catch(e){}
}
function stageDone(){
  var s=Sx(); if(!s||!s.obj||!s.obj.length) return false;
  return s.obj.every(function(id){ var p=s.provs[id]; return p&&p.o==='G'; });
}
function advanceStage(){
  var s=Sx();
  if(!s||!s.stages) return false;
  if(s.advTurn===s.turn&&s.advStage===s.stage) return false;
  s.advTurn=s.turn; s.advStage=s.stage;
  if(s.stage>=s.stages.length-1) return false;
  s.stage++;
  s.stageHold=0; s.stageHoldTurn=0;
  var nx=s.stages[s.stage];
  s.obj=idsOfNames(nx.obj);
  s.stageDeadline=s.turn+nx.weeks;
  stageBonus();
  enemyStageBoost();
  try{
    log('▸ 阶段 '+(s.stage+1)+'/'+s.stages.length+'：'+nx.n+' —— '+nx.obj.join('、'));
    render();
  }catch(e){}
  toast('阶段 '+(s.stage+1)+'/'+s.stages.length+'：'+nx.n);
  return true;
}
function stageInfo(){
  var s=Sx();
  if(!s||!s.stages) return null;
  var st2=s.stages[s.stage]; if(!st2) return null;
  return {st:st2,no:s.stage+1,total:s.stages.length,left:(s.stageDeadline||0)-s.turn,hold:s.stageHold||0};
}

/* ================= 4. AI 性格 ================= */
var PERSON={
  default:{agg:.6,hold:.4},
  P:{agg:.92,hold:.12}, F:{agg:.48,hold:.62}, B:{agg:.42,hold:.66},
  S:{agg:.8,hold:.28}, I:{agg:.72,hold:.32}, E:{agg:.5,hold:.5},
  T:{agg:.55,hold:.45}, W:{agg:.6,hold:.4}, O:{agg:.5,hold:.55},
  D:{agg:.45,hold:.6}, L:{agg:.5,hold:.55}, R:{agg:.6,hold:.45},
  H:{agg:.55,hold:.5}, J:{agg:.6,hold:.45}, V:{agg:.5,hold:.55},
  Y:{agg:.5,hold:.6}, U:{agg:.55,hold:.5}, C:{agg:.5,hold:.55},
  Z:{agg:.5,hold:.55}, M:{agg:.55,hold:.5}, K:{agg:.5,hold:.55}, N:{agg:.45,hold:.6}
};
function pers(o){ return PERSON[o]||PERSON.default; }
function gapCity(u,own){
  var s=Sx(), best=null, bd=1e9;
  IDS.forEach(function(id){
    var p=s.provs[id];
    if(!p||p.o!==own||!p.lv||PROV[id].sea) return;
    var threat=unitsAt(id).some(function(x){ return x.o!==own&&x.hp>0&&isHostile(own,x.o)&&UNITS[x.type].cls==='land'; });
    if(!threat) return;
    var hasDef=unitsAt(id).some(function(x){ return x.o===own&&x.hp>0; });
    if(hasDef) return;
    var d=dist(u.prov,id);
    if(d<bd){ bd=d; best=id; }
  });
  return best;
}
var oPick=G.pickAiTarget;
G.pickAiTarget=function(u,own){
  var s=Sx();
  if(!s||s.over) return oPick.apply(this,arguments);
  var per=pers(own), t=oPick.apply(this,arguments);
  if(t&&per.hold>=.55){
    var dmg=calcDamage(u,t);
    if(per.hold>=.72&&dmg<t.hp*0.28) return null;
  }
  if(per.agg>=.85){
    var alt=null, best=-1;
    s.units.forEach(function(x){
      if(x.o===own||x.hp<=0||!isHostile(own,x.o)) return;
      if(dist(u.prov,x.prov)>effRange(u)) return;
      if(!canHitTarget(u,x)) return;
      var sc=((s.provs[x.prov]&&s.provs[x.prov].lv)||0)*10+(UNITS[x.type].cost||0)/8;
      if(sc>best){ best=sc; alt=x; }
    });
    if(alt) return alt;
  }
  return t;
};
var oLand=G.aiLandAct;
G.aiLandAct=async function(u,own,step){
  var s=Sx();
  if(!s||s.over) return oLand.apply(this,arguments);
  var per=pers(own);
  if(per.hold>=.4){
    var gap=gapCity(u,own);
    if(gap!==null&&gap!==u.prov){
      var stepTo=bfsStep(u.prov,gap,function(id){
        if(PROV[id].sea) return false;
        var p=s.provs[id];
        if(!p) return false;
        if(p.o!==own&&p.o!==null&&p.o!=='X'&&!s.ally[p.o]) return false;
        return !unitsAt(id).some(function(x){ return x.o!==own&&x.hp>0&&UNITS[x.type].cls==='land'; });
      });
      if(stepTo!==null&&stepTo!==u.prov){
        u.prov=stepTo;
        try{ render(); }catch(e){}
        return;
      }
    }
  }
  if(per.hold>=.72){
    var adj=s.units.filter(function(x){
      return x.o!==own&&x.hp>0&&isHostile(own,x.o)&&dist(u.prov,x.prov)<=effRange(u)&&canHitTarget(u,x);
    });
    if(!adj.length) return;
  }
  return oLand.call(this,u,own,step);
};

/* ================= 5. 评级 / 自定义开局 ================= */
var RATE_KEY='jy_camp_rate_v1';
function rates(){ try{ var o=JSON.parse(localStorage.getItem(RATE_KEY)||'{}'); return (o&&typeof o==='object')?o:{}; }catch(e){ return {}; } }
function saveRate(id,rec){ var o=rates(); o[id]=rec; try{ localStorage.setItem(RATE_KEY,JSON.stringify(o)); }catch(e){} }
function doneAll(){
  try{
    var d=JSON.parse(localStorage.getItem('jy_camp_done_v1')||'[]');
    return CAMPORDER.every(function(id){ return d.indexOf(id)>=0; });
  }catch(e){ return false; }
}
function rateOf(){
  var s=Sx(); if(!s) return 'B';
  var used=s.turn, max=s.maxTurn||12, losses=s.losses||0, cities=s.cityLost||0;
  var score=0;
  var r=used/max;
  score+=(r<=.55?2:r<=.8?1:0);
  score+=(losses<=2?2:losses<=5?1:0);
  score+=(cities===0?1:0);
  if(s.stageHold&&s.stages&&s.stage===s.stages.length-1) score+=1;
  return score>=4?'S':score>=2?'A':'B';
}
var oFinish=G.finish;
G.finish=function(a,b){
  var s=Sx(), extra='';
  try{
    if(s&&s.mode==='camp'&&s.campId&&typeof a==='string'&&a.indexOf('胜利')===0){
      var r=rateOf();
      saveRate(s.campId,{r:r,turn:s.turn,max:s.maxTurn,losses:s.losses||0});
      extra='\n评价 '+r+'（'+(s.losses||0)+' 个师被歼灭，'+(s.cityLost||0)+' 座城易手，'+s.turn+'/'+s.maxTurn+' 周）';
      toast('战役评价 '+r+' · 已记录');
    }else if(s&&s.mode==='conq'&&s.custom&&typeof a==='string'&&a.indexOf('胜利')===0){
      extra='\n自定义战果：'+(s.custom.taken||0)+' 座城市，'+s.turn+' 周';
    }
  }catch(e){}
  if(extra&&typeof b==='string') b=b+extra;
  return oFinish.call(this,a,b);
};

/* --- 自定义开局 --- */
function startCustom(era,front,weeks){
  var md=document.getElementById('modal'); if(md) md.classList.remove('show');
  var sc=document.getElementById('start'); if(sc) sc.classList.add('hide');
  try{
    G.startGame('conq');
  }catch(e){ return; }
  var s=Sx(); if(!s) return;
  var iso=era==='1941'?'1941.06.22':era==='1943'?'1943.02.02':'1939.09.01';
  s.startISO=iso; s.maxTurn=weeks; s.custom={era:era,front:front,weeks:weeks,foes:[],taken:0,goal:12};
  s.techs = era==='1941'?['army1','eco1','army2']
          : era==='1943'?['army1','army2','army3','eco1','eco2','fort1','fort2']
          : [];
  if(era!=='1939'){
    IDS.forEach(function(id){ if(s.provs[id].o==='P') s.provs[id].o='G'; });
    s.units=s.units.filter(function(u){ return u.o!=='P'; });
    s.enemy.P=false;
    if(era==='1941'){
      IDS.forEach(function(id){ if(s.provs[id].o==='F') s.provs[id].o='G'; });
      s.units=s.units.filter(function(u){ return u.o!=='F'; });
    }
  }
  ['F','B','S','I','P'].forEach(function(c){ s.enemy[c]=false; s.truce[c]=0; s.ally[c]=false; });
  var foes=front==='west'?['F','B']:front==='east'?['S']:['F','B','S'];
  s.custom.foes=foes;
  foes.forEach(function(c){ s.enemy[c]=true; s.truce[c]=0; s.rel[c]=0; });
  s.ally.I = front!=='east';
  if(front!=='east'){ s.truce.S=999; s.enemy.S=false; }
  if(front!=='west'){ s.truce.F=999; s.enemy.F=false; s.truce.B=999; s.enemy.B=false; }
  if(era==='1943'){
    foes.forEach(function(c){
      var cities=IDS.filter(function(id){ var p=s.provs[id]; return p&&p.o===c&&p.lv>0; });
      cities.slice(0,6).forEach(function(id){ try{ add(c,'inf',id); }catch(e){} });
    });
  }
  s.custom.goal = front==='east'?10:(era==='1943'?16:12);
  try{
    computeSup(); applyOrg();
    log('自定义开局：'+iso+' · '+(front==='west'?'西线（英法）':front==='east'?'东线（苏联）':'全欧（英法苏）')
      +' · '+weeks+' 周 · 目标：夺取 '+s.custom.goal+' 座敌方城市');
    render();
  }catch(e){}
}
function pickCustom(){
  var html='<h4>自定义开局 <small>六场战役全通解锁</small></h4>'
   +'<div class="campList">'
   +'<div class="campRow" data-era="1939" data-front="all" data-weeks="120">'
   +'<div class="campName">1939 · 全欧战争 <i>标准</i></div>'
   +'<div class="campDesc">从闪击波兰开始，英法苏先后下场</div>'
   +'<div class="campGoal">120 周 · 目标 12 座敌方城市</div></div>'
   +'<div class="campRow" data-era="1941" data-front="east" data-weeks="90">'
   +'<div class="campName">1941 · 东线巴巴罗萨 <i>硬</i></div>'
   +'<div class="campDesc">波兰与法国已在手，只剩苏联；科技从 1941 起步</div>'
   +'<div class="campGoal">90 周 · 目标 10 座苏联城市</div></div>'
   +'<div class="campRow" data-era="1941" data-front="west" data-weeks="90">'
   +'<div class="campName">1941 · 西线海狮 <i>中</i></div>'
   +'<div class="campDesc">不打苏联，全力对付英法；渡海压力更大</div>'
   +'<div class="campGoal">90 周 · 目标 12 座英法城市</div></div>'
   +'<div class="campRow" data-era="1943" data-front="all" data-weeks="120">'
   +'<div class="campName">1943 · 总体战 <i>最难</i></div>'
   +'<div class="campDesc">轴心已疲，敌方开局多 6 个步兵师，但德国科技更全</div>'
   +'<div class="campGoal">120 周 · 目标 16 座敌方城市</div></div>'
   +'</div>';
  try{ openModal(html,true); }catch(err){}
}
document.addEventListener('click',function(e){
  var el=e.target;
  while(el&&el!==document){
    if(el.getAttribute&&el.getAttribute('data-era')){
      startCustom(el.getAttribute('data-era'),el.getAttribute('data-front'),parseInt(el.getAttribute('data-weeks'),10)||120);
      return;
    }
    if(el.classList&&el.classList.contains('card')&&el.getAttribute('data-mode')==='custom'){
      if(!doneAll()){ toast('先通关六场战役，才解锁自定义开局。'); return; }
      pickCustom(); return;
    }
    el=el.parentElement;
  }
},false);

function ensureCustomCard(){
  var sc=document.getElementById('start'); if(!sc) return;
  var card=sc.querySelector('.card[data-mode="custom"]');
  if(!card){
    card=document.createElement('div');
    card.className='card'; card.setAttribute('data-mode','custom');
    var camp=sc.querySelector('.card[data-mode="camp"]');
    if(camp&&camp.parentNode) camp.parentNode.insertBefore(card,camp.nextSibling);
    else sc.appendChild(card);
  }
  var ok=doneAll();
  if(card.classList.contains('lock')===ok) card.classList.toggle('lock',!ok);
  var b=card.querySelector('b'), sp=card.querySelector('span');
  if(!b){ b=document.createElement('b'); card.appendChild(b); }
  if(!sp){ sp=document.createElement('span'); card.appendChild(sp); }
  if(b.textContent!==(ok?'自定义开局 · 年代 × 战线':'自定义开局 · 未解锁')) b.textContent=ok?'自定义开局 · 年代 × 战线':'自定义开局 · 未解锁';
  var txt=ok?'1939 全欧 / 1941 东线 / 1941 西线 / 1943 总体战 · 自选时长与目标':'六场战役全部通关后开放';
  if(sp.textContent!==txt) sp.textContent=txt;
}

/* ================= 覆盖：开局 / 回合 / 胜负 / 渲染 ================= */
var oNew=G.newGame;
G.newGame=function(mode,campId){
  var r=oNew.apply(this,arguments);
  try{
    var s=Sx();
    if(s){ s.sup={}; computeSup(); initStages(mode); applyOrg(); }
    lastBar=''; render();
  }catch(e){}
  return r;
};
var oSPT=G.startPlayerTurn;
G.startPlayerTurn=function(){
  var s=Sx();
  if(!s||s.over) return oSPT.apply(this,arguments);
  try{ computeSup(); }catch(e){}
  var r=oSPT.apply(this,arguments);
  try{ applyOrg(); }catch(e){}
  lastBar=''; render();
  return r;
};
var oCheck=G.checkOver;
G.checkOver=function(){
  var s=Sx();
  if(!s) return true;
  if(s.over) return true;
  if(s.mode==='camp'&&s.stages){
    if(stageDone()){
      var st2=s.stages[s.stage];
      var isLast=(s.stage>=s.stages.length-1);
      if(st2&&st2.hold){
        if(s.stageHoldTurn!==s.turn){ s.stageHoldTurn=s.turn; s.stageHold=(s.stageHold||0)+1; }
        if(s.stageHold>=st2.hold){
          if(isLast) return G.finish('胜利 · '+CAMPNAME[s.campId]+'（全阶段达成）','第 '+s.turn+' 周（'+dateStr(s.turn)+'），'+st2.n+' 已完成并稳固 '+s.stageHold+' 周，全线达成。');
          advanceStage();
        }
      }else{
        s.stageHold=0;
        if(isLast){
          return G.finish('胜利 · '+CAMPNAME[s.campId]+'（全阶段达成）','第 '+s.turn+' 周（'+dateStr(s.turn)+'），'+s.stages.map(function(x){ return x.n; }).join(' → ')+' 全部完成。');
        }
        advanceStage();
      }
    }else{
      s.stageHold=0;
      if(s.stageDeadline&&s.turn>s.stageDeadline+1&&s.stageExtra!==s.stage){
        s.stageExtra=s.stage;
        enemyStageBoost();
        try{ log('⚠ 阶段超期：敌军趁机增兵；尽快推进'); }catch(e){}
      }
    }
    if(!s.units.some(function(u){ return u.o==='G'; })) return G.finish('失败 · 全军覆没','德军部队被全部消灭。');
    if(s.turn>s.maxTurn) return G.finish('失败 · 超时',s.maxTurn+' 周结束，'+s.stages[s.stage].n+' 仍未完成。');
    return false;
  }
  if(s.custom){
    if((s.custom.taken||0)>=s.custom.goal)
      return G.finish('胜利 · 自定义目标达成','第 '+s.turn+' 周（'+dateStr(s.turn)+'），已夺取 '+s.custom.taken+' 座敌方城市。');
    if(!s.units.some(function(u){ return u.o==='G'; })) return G.finish('失败 · 全军覆没','德军部队被全部消灭。');
    if(s.turn>s.maxTurn) return G.finish('结束 · 时间到','第 '+s.maxTurn+' 周，夺取 '+s.custom.taken+'/'+s.custom.goal+' 座城市。');
    return false;
  }
  return oCheck.apply(this,arguments);
};

var oRender=G.render;
G.render=function(){
  var r=oRender.apply(this,arguments);
  try{ refreshBar(); }catch(e){}
  return r;
};
function refreshBar(){
  var s=Sx();
  if(!s){ bar('<i>疆域 v1.11 · 铁路补给 / 三阶段战役 / 战线战斗</i>'); return; }
  var parts=[];
  var info=stageInfo();
  if(info){
    var left=(info.left==null)?'':(info.left>0?'剩 '+info.left+' 周':'<span class="warn">已超期</span>');
    parts.push('<b>阶段 '+info.no+'/'+info.total+'</b> '+info.st.n+'｜目标 '+info.st.obj.join('、')
      +(info.st.hold?('（守 '+info.st.hold+' 周 · 已 '+info.hold+'）'):'')+' '+left);
  }else{
    parts.push('<b>'+cn('G')+'</b> '+(s.mode==='conq'?'征服':'战役'));
    if(s.custom) parts.push('自定义 · '+(s.custom.taken||0)+'/'+s.custom.goal+' 城');
  }
  var ss=supStat();
  parts.push('补给 '+(ss.out===0?'<span class="ok">通畅</span>':'<span class="bad">断供 '+ss.out+'</span>')
    +(ss.cut?' · <span class="warn">铁路被切 '+ss.cut+' 处</span>':' · 铁路 '+railN()+' 段'));
  bar(parts.join('<i> · </i>'));
}

/* 信息面板补充：补给 / 组织度 / 驻军上限 */
var oInfo=G.renderInfo;
G.renderInfo=function(){
  var r=oInfo.apply(this,arguments);
  try{ decorateInfo(); }catch(e){}
  return r;
};
function decorateInfo(){
  var s=Sx(), box=document.getElementById('info');
  if(!s||!box) return;
  var sel=s.sel, pid=sel?sel.prov:s.selProv;
  if(!s.stages&&!s.custom&&!pid) return;
  var extra='';
  if(pid&&s.provs[pid]&&!PROV[pid].sea){
    var costs=(s.sup&&s.sup['G'])||{}, c=costs[pid];
    var bd=(s.railBudget||SUP_RANGE);
    var state=c===undefined?'<span class="bad">中断</span>':(c<=bd*0.5?'<span class="ok">通畅</span>':c<=bd?'衰减':'<span class="bad">过远</span>');
    var stack=unitsAt(pid).filter(function(u){ return u.o==='G'&&UNITS[u.type].cls==='land'; }).length;
    var cap=stackCap(pid);
    extra+='<div class="row" style="margin-top:3px">补给 '+state
      +(c!==undefined?('｜距最近枢纽 '+c.toFixed(1)+' 步'):'')
      +'｜'+ (onRail(pid)?'<span style="color:#e0b95f">铁路枢纽</span>':'无铁路')
      +'｜驻军 '+stack+'/'+cap+(stack>cap?' <span class="bad">拥挤</span>':'')+'</div>';
  }
  if(sel){
    var o=orgOf(sel);
    extra+='<div class="row" style="margin-top:2px">组织度 <b style="color:'+(o>=70?'#74b06e':o>=40?'#e0b95f':'#c9615a')+'">'
      +Math.round(o)+'</b> '+(sel.inSup===false?'<span class="bad">断供</span>':'')
      +(sel.crowd?'<span class="warn">拥挤</span>':'')+'</div>'
      +'<div class="orgbar"><i style="width:'+Math.max(2,Math.round(o))+'%"></i></div>';
  }
  if(s.stages){
    var list=s.stages.map(function(x,i){
      var done=i<s.stage, cur=i===s.stage;
      return '<span class="chip '+(cur?'on':'')+'" style="'+(done?'border-color:#74b06e;color:#9fe0b0;':'')+'">'
        +'<span class="stageNo">'+(i+1)+'</span>'+(done?'✓ ':'')+x.n+'</span>';
    }).join('');
    extra+='<div class="grp" style="margin-top:6px">作战阶段</div><div class="chips">'+list+'</div>';
  }
  if(!extra) return;
  var node=document.createElement('div');
  node.className='jy9info'; node.innerHTML=extra;
  var h=box.querySelector('h3');
  if(h){ if(h.nextSibling) box.insertBefore(node,h.nextSibling); else box.appendChild(node); }
  else if(box.firstChild) box.insertBefore(node,box.firstChild);
  else box.appendChild(node);
}

/* 战役列表：显示评级 */
var oShowStart=G.showStart;
G.showStart=function(){
  var r=oShowStart.apply(this,arguments);
  try{ ensureCustomCard(); }catch(e){}
  return r;
};
(function campRates(){
  var box=document.getElementById('modalBox'); if(!box) return;
  var busy=false;
  function deco(){
    if(busy) return; busy=true;
    try{
      var rr=rates();
      box.querySelectorAll('.campRow').forEach(function(row){
        var id=row.getAttribute('data-camp'); if(!id) return;
        var rec=rr[id];
        var old=row.querySelector('.campRate');
        var txt=rec?('评价 '+rec.r+' · '+rec.turn+'/'+rec.max+' 周 · 损失 '+rec.losses):'';
        if(!txt){ if(old) old.remove(); return; }
        if(!old){ old=document.createElement('div'); old.className='campRate'; row.appendChild(old); }
        if(old.textContent!==txt) old.textContent=txt;
      });
    }finally{ setTimeout(function(){ busy=false; },0); }
  }
  new MutationObserver(deco).observe(box,{childList:true,subtree:true});
})();

/* 数据统计：损失 / 城市易手 / 自定义占城 */
var oRem=G.removeUnit;
G.removeUnit=function(u){
  var s=Sx();
  if(s&&u&&u.o==='G') s.losses=(s.losses||0)+1;
  return oRem.apply(this,arguments);
};
var oCap=G.capture;
G.capture=function(id,own){
  var s=Sx(), old=null, lv=0;
  if(s&&s.provs[id]){ old=s.provs[id].o; lv=s.provs[id].lv|0; }
  var r=oCap.apply(this,arguments);
  try{
    if(s&&old==='G'&&own!=='G') s.cityLost=(s.cityLost||0)+1;
    if(s&&own==='G'&&old&&old!=='G'&&lv>0&&s.custom&&s.custom.foes.indexOf(old)>=0){
      s.custom.taken=(s.custom.taken||0)+1;
      if(s.custom.taken===s.custom.goal) toast('目标达成！再结束回合即结算');
    }
  }catch(e){}
  return r;
};

/* 调试入口（只读小接口，方便后续排查） */
G.JY9={sup:computeSup,costs:function(o,b){ return supplyCosts(o,b||SUP_RANGE); },
  rail:function(){ return Object.keys(RAIL).length; }, stages:STAGES, rates:rates,
  applyOrg:function(){ applyOrg(); }, rate:function(){ return rateOf(); }};

function setVer(){
  var v=document.querySelector('#start .ver');
  if(!v) return;
  var lite=document.body.classList.contains('jy-lite');
  var txt='v1.11 · 6 战役三阶段 · 铁路补给 · 战线战斗'+(lite?' · 流畅画质':'');
  if(v.textContent!==txt) v.textContent=txt;
}
var oShowStart2=G.showStart;
G.showStart=function(){
  var r=oShowStart2.apply(this,arguments);
  try{ ensureCustomCard(); setVer(); }catch(e){}
  return r;
};

/* 启动 */
try{
  ensureBar();
  ensureCustomCard();
  setVer();
  bar('<b>疆域</b> <i>铁路 '+railN()+' 段 · v1.11</i>');
}catch(e){}
})();
