/* ===== g7.js · v1.9 多战役包（在后面追加，覆盖战役相关函数） ===== */
(function(){
'use strict';

/* ---------- 战役数据：德军视角 6 场 ---------- */
var CAMPS=[
  {id:'white',name:'白色方案',year:'1939.09.01',max:12,foes:['P'],
   target:['华沙','克拉科夫','波兹南'],
   desc:'闪击波兰 · 12 周拿下 3 座波兰城市',
   land:['inf','inf','inf','tank','arty'],leader:3,sea:[],air:[],techs:[]},
  {id:'weser',name:'威瑟演习',year:'1940.04.09',max:18,foes:['O','D'],
   target:['奥斯陆','卑尔根','哥本哈根'],
   desc:'跨海打挪威与丹麦 · 18 周 · 先用运输船渡海',
   land:['inf','inf','inf','tank','arty','inf'],leader:3,sea:['tp','tp','tp','dd','dd'],air:[],techs:[]},
  {id:'gelb',name:'黄色方案',year:'1940.05.10',max:24,foes:['F','B','U','C'],
   target:['巴黎','布鲁塞尔','阿姆斯特丹'],
   desc:'绕开马奇诺经低地直插法国 · 24 周拿下 3 座首都',
   land:['tank','tank','tank','inf','inf','inf','inf','arty'],leader:0,sea:[],air:['ftr'],techs:['army1']},
  {id:'sealion',name:'海狮计划',year:'1940.09.15',max:20,foes:['B'],
   target:['伦敦','曼彻斯特','普利茅斯'],
   desc:'渡海登陆英格兰 · 20 周 · 4 条运输船 + 两艘战列舰护航',
   land:['inf','inf','inf','inf','tank','arty'],leader:4,sea:['tp','tp','tp','tp','bb','bb','dd'],air:['ftr'],techs:['navy1','army1']},
  {id:'balkan',name:'巴尔干战役',year:'1941.04.06',max:14,foes:['J','Y'],
   target:['贝尔格莱德','萨拉热窝','雅典'],
   desc:'南下巴尔干 · 14 周拿下 3 座城市',
   land:['inf','inf','inf','tank','tank','arty'],leader:3,sea:[],air:['ftr'],techs:['army1']},
  {id:'barbarossa',name:'巴巴罗萨',year:'1941.06.22',max:26,foes:['S'],
   target:['莫斯科','列宁格勒','哈尔科夫'],
   desc:'东线全面开战 · 26 周 · 装甲集群直取三城',
   land:['tank','tank','tank','tank','inf','inf','inf','inf','arty','arty'],leader:0,sea:[],air:['ftr','ftr'],techs:['army1','army2','eco1','eco2']}
];
function campById(id){ for(var i=0;i<CAMPS.length;i++) if(CAMPS[i].id===id) return CAMPS[i]; return null; }
function campOfSave(){ var c=(typeof S!=='undefined'&&S&&S.campId)?campById(S.campId):null; return c||CAMPS[0]; }

/* ---------- 日期：按战役开局年算 ---------- */
window.dateStr=function(turn){
  var iso=(typeof S!=='undefined'&&S&&S.startISO)?S.startISO:'1939.09.01';
  var p=String(iso).split('.'), y=+p[0]||1939, m=(+p[1]||9)-1, d=+p[2]||1;
  var dt=new Date(Date.UTC(y,m,d));
  dt.setUTCDate(dt.getUTCDate()+(turn-1)*7);
  return dt.getUTCFullYear()+'.'+String(dt.getUTCMonth()+1).padStart(2,'0')+'.'+String(dt.getUTCDate()).padStart(2,'0');
};

/* ---------- 战役布置 ---------- */
function setupCampaign2(camp){
  camp=camp||CAMPS[0];
  var foes=camp.foes.slice();
  IDS.forEach(function(id){
    var o=S.provs[id].o;
    if(o!==ME&&foes.indexOf(o)<0){ S.provs[id].orig=o; S.provs[id].o='X'; }
  });
  S.units=[];
  /* 敌国守备：每座城一个步兵，首都再加装甲师与一个步兵 */
  foes.forEach(function(o){
    IDS.forEach(function(id){
      var p=S.provs[id]; if(p.o!==o||p.lv<1) return;
      add(o,'inf',id);
      if(p.lv===2){ add(o,'tank',id); add(o,'inf',id); }
    });
    S.enemy[o]=true; S.truce[o]=0; S.rel[o]=0;
  });
  /* 目标城市：按名字找，找不到退化成最近敌城 */
  var obj=[];
  camp.target.forEach(function(n){
    var hit=null;
    IDS.forEach(function(id){ if(!hit&&S.provs[id].name===n&&S.provs[id].lv>0) hit=id; });
    if(hit) obj.push(hit);
  });
  if(!obj.length){
    var cap0=capitalOf(ME);
    obj=IDS.filter(function(id){ return foes.indexOf(S.provs[id].o)>=0&&S.provs[id].lv>0; })
      .sort(function(a,b){ return dist(cap0,a)-dist(cap0,b); }).slice(0,3);
  }
  S.obj=obj;
  /* 起始部队：放在最靠近敌国的德国省（且在本土补给内） */
  var foeProv=IDS.filter(function(id){ return foes.indexOf(S.provs[id].o)>=0; });
  function pos(id){
    var c=PROV[id]||{}, cs=c.cells||[[c.r||0,c.c||0]], sx=0, sy=0;
    for(var q=0;q<cs.length;q++){ sy+=cs[q][0]; sx+=cs[q][1]; }
    return {x:sx/cs.length,y:sy/cs.length};
  }
  var fpos=foeProv.map(pos), fcx=0, fcy=0;
  fpos.forEach(function(p){ fcx+=p.x; fcy+=p.y; });
  if(fpos.length){ fcx/=fpos.length; fcy/=fpos.length; }
  function frontDist(id){
    var p=pos(id), dx=p.x-fcx, dy=p.y-fcy;
    return dx*dx+dy*dy;
  }
  var ownAll=IDS.filter(function(id){ return S.provs[id].o===ME&&!PROV[id].sea; });
  var supSet=supplySet();
  var own=ownAll.filter(function(id){ return supSet.has(id); });
  if(!own.length) own=ownAll.slice();
  own.sort(function(a,b){ return frontDist(a)-frontDist(b); });
  var spots=own.slice(0,4), cap=capitalOf(ME), k=0;
  function spot(){ var id=spots[k%Math.max(1,spots.length)]||cap; k++; return id; }
  for(var i=0;i<camp.land.length;i++) add(ME,camp.land[i],spot(),camp.leader===i);
  if(camp.sea.length){
    var ports=own.filter(isCoast), port=ports[0]||cap, sea=port?seaNear(port):null;
    if(sea) camp.sea.forEach(function(t){ add(ME,t,sea); });
  }
  camp.air.forEach(function(t){ add(ME,t,cap); });
  if(camp.techs.length) S.techs=camp.techs.slice();
  log('战役：'+camp.name+'（'+camp.year+'）—— '+S.obj.map(function(id){ return S.provs[id].name; }).join('、')+'。');
  log(camp.desc+'。');
  if(camp.sea.length) log('渡海：选中运输船 → 装上陆军 → 开到对岸 → 点空的海岸省登陆。');
}

/* ---------- 开局 ---------- */
window.newGame=function(mode,campId){
  var camp=null;
  if(mode==='camp'){
    camp=campById(campId||((typeof S!=='undefined'&&S&&S.campId)||''))||CAMPS[0];
  }
  var provs={};
  IDS.forEach(function(id){ var p=PROV[id];
    provs[id]={t:p.t,lv:p.lv,o:p.o,name:p.name,n:(p.cells||[1]).length}; });
  SEAS.forEach(function(id){ provs[id]={t:'sea',lv:0,o:null,name:''}; });
  S={mode:mode,turn:1,maxTurn:camp?camp.max:120,gold:mode==='conq'?90:0,
     provs:provs,units:[],uid:1,techs:[],obj:[],
     rel:blankRel(),truce:blankNum(),trade:blankNum(),block:blankNum(),ally:blankBool(),enemy:blankBool(),
     pairs:[],aiGold:blankNum(),
     sel:null,selProv:null,log:[],over:null,speed:2,leaderLost:false,
     campId:camp?camp.id:null,foes:camp?camp.foes.slice():['P'],
     startISO:camp?camp.year:'1939.09.01'};
  if(mode==='conq') setupConquest(); else setupCampaign2(camp);
  startPlayerTurn();
  centerOn(capitalOf(ME));
};

/* ---------- 敌军回合：按本战役的敌国列表行动 ---------- */
window.aiTurn=async function aiTurn(){
  var step=S.speed===2?110:420;
  var list=S.mode==='camp'?(S.foes||['P']):AI_WAR;
  for(var i=0;i<list.length;i++){
    var own=list[i];
    var blocked=S.truce[own]>0&&!S.ally[own];
    if(S.mode==='conq'){
      var inc=0;
      IDS.forEach(function(id){ if(S.provs[id].o===own) inc+=incomeOf(S.provs[id].lv,S.provs[id].n); });
      if(S.block[own]>0) inc=Math.round(inc*.7);
      S.aiGold[own]+=inc;
      aiBuild(own);
    }
    if(S.turn===1) continue;
    var mine=S.units.filter(function(x){ return x.o===own&&x.hp>0; });
    for(var j=0;j<mine.length;j++){
      var u=mine[j]; if(u.hp<=0) continue;
      var A=UNITS[u.type];
      u.mp=A.mv; u.atkReady=true;
      if(blocked){
        if(A.cls==='land'){ var g=homewardStep(u,own); if(g) u.prov=g; }
        continue;
      }
      if(A.cls==='land') await aiLandAct(u,own,step);
      else if(A.cls==='sea') await aiSeaAct(u,own,step);
      else await aiAirAct(u,own,step);
      await sleep(step);
    }
  }
  render();
};

/* ---------- 胜负：战役用本战役名字与周数 ---------- */
window.checkOver=function(){
  if(!S||S.over) return true;
  var mine=IDS.filter(function(id){ return S.provs[id].o===ME; }).length;
  var myUnits=S.units.filter(function(u){ return u.o===ME; }).length;
  if(S.mode==='conq'){
    var alive=GOALS.filter(function(o){ return IDS.some(function(id){ return S.provs[id].o===o; })||S.units.some(function(u){ return u.o===o; }); });
    if(!alive.length) return finish('胜利 · 欧洲霸权','第 '+S.turn+' 周（'+dateStr(S.turn)+'），波兰、法国、意大利、苏联、英国全部被消灭。');
    if(!mine&&!myUnits) return finish('失败 · 亡国','德国全境被占领，战争结束。');
    if(S.turn>S.maxTurn) return finish('结束 · 战争拖延','120 周结束，占领 '+mine+'/'+LAND+' 省，未达成目标。');
  }else{
    var camp=campOfSave();
    if(S.obj.length&&S.obj.every(function(id){ return S.provs[id].o===ME; }))
      return finish('胜利 · '+camp.name+'达成','第 '+S.turn+' 周（'+dateStr(S.turn)+'），'+S.obj.map(function(id){ return S.provs[id].name; }).join('、')+' 全部拿下。');
    if(S.leaderLost) return finish('失败 · 将领阵亡','将领所在单位被歼灭。');
    if(!myUnits) return finish('失败 · 全军覆没','德军部队被全部消灭。');
    if(S.turn>S.maxTurn) return finish('失败 · 超时',S.maxTurn+' 周结束，目标城市没有全部拿下。');
  }
  return false;
};

/* ---------- 战役选择面板 ---------- */
function showCampPicker(){
  var md=document.getElementById('modal'); if(md) md.style.zIndex=60;
  var rows=CAMPS.map(function(c){
    return '<div data-camp="'+c.id+'" class="campRow">'
      +'<div class="campName">'+c.name+' <i>'+c.year+'</i></div>'
      +'<div class="campDesc">'+c.desc+'</div>'
      +'<div class="campGoal">目标：'+c.target.join('、')+' · 限 '+c.max+' 周</div>'
      +'</div>';
  }).join('');
  openModal('<h4>选择战役 <small>德军视角 · '+CAMPS.length+' 场</small></h4>'
    +'<div class="campList">'+rows+'</div>',true);
}
window.startGame=function(mode,campId){
  if(mode==='camp'&&!campId){ showCampPicker(); return; }
  $('#start').classList.add('hide'); $('#over').classList.remove('show');
  newGame(mode,campId);
};

/* ---------- 样式与入口文案 ---------- */
var st=document.createElement('style');
st.textContent=''
 +'.campList{display:flex;flex-direction:column;gap:8px;margin-top:10px}'
 +'.campRow{border:1px solid #2c3846;border-radius:10px;padding:9px 12px;cursor:pointer;background:linear-gradient(180deg,#151d27,#0d141c)}'
 +'.campRow:active,.campRow:hover{border-color:#e0b95f;background:linear-gradient(180deg,#1b232e,#111820)}'
 +'.campName{font-size:13px;font-weight:700;color:#f3e7c6;letter-spacing:.5px}'
 +'.campName i{font-style:normal;color:#8fa0b2;font-size:10px;margin-left:6px}'
 +'.campDesc{font-size:10.5px;color:#9fb0c0;margin-top:2px;line-height:1.5}'
 +'.campGoal{font-size:10px;color:#7f8f9f;margin-top:3px}';
document.head.appendChild(st);

var cver=document.querySelector('#start .ver');
if(cver) cver.textContent='v1.9 · 6 场战役 · 23 国 · 60fps';
var ccard=document.querySelector('#start .card[data-mode="camp"]');
if(ccard){
  var b=ccard.querySelector('b'), sp=ccard.querySelector('span');
  if(b) b.textContent='战役模式 · '+CAMPS.length+' 场战役';
  if(sp) sp.textContent='白色方案 1939 / 威瑟演习 1940 / 黄色方案 1940 / 海狮计划 1940 / 巴尔干 1941 / 巴巴罗萨 1941';
}
document.addEventListener('click',function(e){
  var el=e.target;
  while(el&&el!==document){
    if(el.getAttribute&&el.getAttribute('data-camp')){
      var id=el.getAttribute('data-camp');
      closeModal(); startGame('camp',id); return;
    }
    el=el.parentElement;
  }
},false);
})();
