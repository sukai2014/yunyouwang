/* ===== g10.js · v1.12：战前进攻预估 + AI 回合降耗 =====
   第四层覆盖脚本，接在 g7/g8/g9 之后；只覆盖 aiTurn / render / renderInfo / showStart。 */
(function(){
'use strict';
var G=window;
function Sx(){ return (typeof S!=='undefined'&&S)||null; }
function nm(id){ var s=Sx(); return (s&&s.provs[id]&&s.provs[id].name)||'海上'; }
function cn(c){ return (typeof CN!=='undefined'&&CN[c])||c||''; }

/* ---------- 1. AI 回合：整段静默，只在收尾刷一次屏 ---------- */
var oAi=G.aiTurn;
G.aiTurn=function(){
  var s=Sx();
  if(s&&!s.over) s._quiet=1;
  var done=function(){
    var t=Sx(); if(t) t._quiet=0;
    try{ G.render(); }catch(e){}
  };
  try{ var el=document.getElementById('jyStage'); if(el) el.innerHTML='<b>敌方</b> <i>回合结算中…</i>'; }catch(e){}
  var r;
  try{ r=oAi.apply(this,arguments); }
  catch(e){ done(); throw e; }
  if(r&&typeof r.then==='function') return r.then(function(v){ done(); return v; },function(e){ done(); throw e; });
  done(); return r;
};
var oRender=G.render;
G.render=function(){
  var s=Sx();
  if(s&&s._quiet) return;
  return oRender.apply(this,arguments);
};

/* ---------- 2. 战前预估 ---------- */
function supportOf(att,def){
  var s=Sx(), n=0, d=0, names=[];
  s.units.forEach(function(u){
    if(u===att||u.hp<=0||u.o!==att.o||n>=2) return;
    if(UNITS[u.type].cls!=='land') return;
    if(dist(u.prov,def.prov)>effRange(u)) return;
    if(!canHitTarget(u,def)) return;
    var dd=Math.round(calcDamage(u,def)*0.22);
    if(dd<2) return;
    d+=dd; n++; names.push(nm(u.prov));
  });
  return {n:n,d:d,names:names};
}
function canRetreat(def,attProv){
  var s=Sx(), ok=null;
  nbrs(def.prov).forEach(function(id){
    if(ok!==null) return;
    if(PROV[id].sea||id===attProv) return;
    var p=s.provs[id];
    if(!p||p.o!==def.o) return;
    var blocked=unitsAt(id).some(function(u){ return u.o!==def.o&&u.hp>0&&UNITS[u.type].cls==='land'; });
    if(!blocked) ok=id;
  });
  return ok;
}
function forecast(sel){
  var s=Sx(), rows=[];
  if(!sel||!sel.type) return rows;
  s.units.forEach(function(u){
    if(u===sel||u.hp<=0||u.o===sel.o) return;
    if(!isHostile(sel.o,u.o)) return;
    if(UNITS[u.type].cls!=='land'||UNITS[sel.type].cls!=='land') return;
    if(dist(sel.prov,u.prov)>effRange(sel)) return;
    if(!canHitTarget(sel,u)) return;
    var sb=supportOf(sel,u);
    var dmg=calcDamage(sel,u)+sb.d;
    var back=0;
    try{ back=calcDamage(u,sel); }catch(e){}
    var kill=dmg>=u.hp;
    var ret=kill?canRetreat(u,sel.prov):null;
    rows.push({pid:u.prov,o:u.o,type:u.type,hp:u.hp,org:(u.org==null?100:u.org),
      dmg:dmg,sb:sb,back:back,kill:kill,ret:ret,ratio:dmg/Math.max(1,u.hp)});
  });
  rows.sort(function(a,b){ return b.ratio-a.ratio; });
  return rows.slice(0,3);
}
function fmtRow(r){
  var hit=r.kill?(r.ret?'击杀 · 对方将溃退到 '+nm(r.ret):'击杀 · 无路可退＝合围歼灭')
               :('打不穿 · 敌剩 '+Math.max(1,Math.round(r.hp-r.dmg))+' HP');
  var cls=r.kill?'ok':'warn';
  return '<div class="row fy"><b class="'+cls+'">'+nm(r.pid)+'</b> '
    +cn(r.o)+' '+UNITS[r.type].n
    +'｜敌 HP '+Math.round(r.hp)+' · 组织 '+Math.round(r.org)
    +'｜我伤 <b>'+Math.round(r.dmg)+'</b>'+(r.sb.d?('（支援 +'+r.sb.d+' ×'+r.sb.n+'：'+r.sb.names.join('、')+'）'):'')
    +'｜反伤 '+Math.round(r.back)
    +'｜<span class="'+cls+'">'+hit+'</span></div>';
}

/* ---------- 3. 面板：预估块挂在信息面板最上方 ---------- */
var oInfo=G.renderInfo;
G.renderInfo=function(){
  var r=oInfo.apply(this,arguments);
  try{ decorateFc(); }catch(e){}
  return r;
};
function decorateFc(){
  var s=Sx(), box=document.getElementById('info');
  if(!s||!box) return;
  var sel=s.sel;
  if(!sel||!sel.type||UNITS[sel.type].cls!=='land') return;
  var rows=forecast(sel);
  var node=document.createElement('div');
  node.className='jy10fc';
  var head='<div class="fyh">战前预估 · 可打 '+rows.length+' 处</div>';
  if(!rows.length){
    node.innerHTML='<div class="fyh">战前预估</div><div class="row">射程内没有可打的敌军</div>';
  }else{
    node.innerHTML=head+rows.map(fmtRow).join('')
      +'<div class="row" style="color:#6b7787">我伤已含组织度与支援；反伤为对方单次反击</div>';
  }
  var an=box.querySelector('.jy9info');
  if(an&&an.firstChild) an.insertBefore(node,an.firstChild);
  else if(an) an.appendChild(node);
  else{
    var h=box.querySelector('h3');
    if(h){ if(h.nextSibling) box.insertBefore(node,h.nextSibling); else box.appendChild(node); }
    else box.appendChild(node);
  }
}

/* ---------- 4. 样式 ---------- */
var st=document.createElement('style');
st.className='jy10-style';
st.textContent='#info .jy10fc{margin:4px 0 2px}'
 +'#info .jy10fc .row{margin-top:2px;line-height:1.45}'
 +'#info .jy10fc .row.fy{font-size:10px;color:#9fb0c0}'
 +'#info .jy10fc .fyh{color:#e0b95f;font-size:10px;font-weight:700;margin:3px 0 2px}'
 +'#info .jy10fc .ok{color:#7fd08a}#info .jy10fc .warn{color:#e0b95f}';
document.head.appendChild(st);

/* ---------- 5. 开始界面版本行 ---------- */
function setVer(){
  var v=document.querySelector('#start .ver');
  if(!v) return;
  var t='v1.12 · 6 战役三阶段 · 铁路补给 · 战前预估';
  if(document.body.classList.contains('jy-lite')) t+=' · 流畅画质';
  if(v.textContent!==t) v.textContent=t;
}
var oSS=G.showStart;
G.showStart=function(){
  var r=oSS.apply(this,arguments);
  try{ setVer(); }catch(e){}
  return r;
};
try{ setVer(); }catch(e){}

G.JY10={forecast:function(){ return forecast(Sx()&&Sx().sel); },
        support:supportOf, retreat:canRetreat, quiet:function(){ var s=Sx(); return !!(s&&s._quiet); }};
})();
