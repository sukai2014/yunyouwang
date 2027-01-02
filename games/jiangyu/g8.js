/* ===== g8.js · v1.10：战役逐关解锁 + 画质档（接在 g7 之后加载） ===== */
(function(){
'use strict';

/* ---------- 战役顺序（与 g7 的 CAMPS 一致） ---------- */
var ORDER=['white','weser','gelb','sealion','balkan','barbarossa'];
var NAMES=['白色方案','威瑟演习','黄色方案','海狮计划','巴尔干战役','巴巴罗萨'];
var DONE_KEY='jy_camp_done_v1';

function doneList(){
  try{ var a=JSON.parse(localStorage.getItem(DONE_KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; }
}
function markDone(id){
  if(!id) return false;
  var d=doneList();
  if(d.indexOf(id)>=0) return false;
  d.push(id);
  try{ localStorage.setItem(DONE_KEY,JSON.stringify(d)); }catch(e){}
  return true;
}
function unlocked(i){
  if(i<=0) return true;
  return doneList().indexOf(ORDER[i-1])>=0;
}
function campName(i){ return NAMES[i]||ORDER[i]||''; }
function curCamp(){ try{ return (typeof S!=='undefined'&&S&&S.campId)||null; }catch(e){ return null; } }

/* ---------- 画质档：低端设备自动精简，也可以在菜单里手动切 ---------- */
var QKEY='jy_quality_v1';
function lowEnd(){
  var dm=navigator.deviceMemory||8, hc=navigator.hardwareConcurrency||8;
  return dm<=4&&hc<=4;   /* 只有 4 核 + 4G 及以下的机器才自动进流畅档 */
}
function liteOn(){
  var v=null; try{ v=localStorage.getItem(QKEY); }catch(e){}
  if(v==='high') return false;
  if(v==='lite') return true;
  return lowEnd();
}

var toastEl=null,toastTimer=0;
function toast(msg){
  if(!toastEl){ toastEl=document.createElement('div'); toastEl.id='jytoast'; document.body.appendChild(toastEl); }
  toastEl.textContent=msg; toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){ toastEl.classList.remove('show'); },1900);
}

function applyQuality(){
  var on=liteOn();
  document.body.classList.toggle('jy-lite',on);
  var ver=document.querySelector('#start .ver');
  if(ver) ver.textContent='v1.10 · 6 场战役 · 逐关解锁'+(on?' · 流畅画质':'');
  return on;
}

var st=document.createElement('style');
st.className='jy-q-style';
st.textContent=''
 +'/* 流畅档：关掉最贵的全域纹理与循环动画 */'
 +'body.jy-lite #map svg [fill="url(#terrT)"],body.jy-lite #map svg [fill="url(#grain)"]{display:none}'
 +'body.jy-lite .objs{animation:none}'
 +'body.jy-lite #start .mini div{animation:none}'
 +'/* 0.6px 的模糊肉眼几乎看不出，但全屏滤镜每帧都要重算——直接去掉 */'
 +'#start .mini{filter:none!important}'
 +'body.jy-lite #start .mini{-webkit-mask-image:none;mask-image:none;opacity:.09}'
 +'body.jy-lite #mapWrap{background-image:none;background-color:#071019}'
 +'body.jy-lite #modal,body.jy-lite #over{backdrop-filter:none;-webkit-backdrop-filter:none;background:#04070bf7}'
 +'/* 拖动中只做 transform，不改 DOM，避免手势起点整层重绘 */'
 +'/* 锁住的战役行 */'
 +'.campRow.locked{opacity:.55;border-style:dashed;cursor:default}'
 +'.campRow.locked .campName{color:#8b9aa8}'
 +'.campLock{font-size:10px;color:#c9a34e;margin-top:4px}'
 +'.campRow.done .campName::after{content:" ✓ 已通关";color:#6fcf97;font-size:10px;font-weight:600}'
 +'#jytoast{position:fixed;left:50%;bottom:74px;transform:translate(-50%,12px);z-index:80;'
 +'max-width:88vw;padding:8px 14px;border-radius:999px;background:#04070bf2;color:#f3e7c6;'
 +'border:1px solid #e0b95f66;font-size:12px;line-height:1.4;pointer-events:none;'
 +'opacity:0;transition:opacity .18s,transform .18s}'
 +'#jytoast.show{opacity:1;transform:translate(-50%,0)}';
document.head.appendChild(st);

/* ---------- 拖动：只标记状态（给以后留钩子），不改 DOM、不触发重绘 ---------- */
(function(){
  var stage=document.getElementById('mapStage');
  if(!stage) return;
  var timer=0;
  function on(){ document.body.classList.add('jy-pan'); }
  function off(){ clearTimeout(timer); timer=setTimeout(function(){ document.body.classList.remove('jy-pan'); },140); }
  stage.addEventListener('pointerdown',on,{passive:true});
  stage.addEventListener('touchstart',on,{passive:true});
  ['pointerup','pointercancel','touchend','touchcancel'].forEach(function(k){
    stage.addEventListener(k,off,{passive:true});
  });
})();

/* ---------- 胜利即记录：覆盖 finish，拿不到也不影响游戏 ---------- */
(function(){
  var orig=window.finish;
  if(typeof orig!=='function') return;
  window.finish=function(a,b){
    try{
      if(typeof a==='string'&&a.indexOf('胜利')===0){
        var id=curCamp();
        if(id&&markDone(id)){
          var i=ORDER.indexOf(id);
          var msg=(i>=0&&i<ORDER.length-1)?('解锁「'+campName(i+1)+'」——下一场可以打了。'):'六场战役全部通关。';
          toast(msg); try{ log(msg); }catch(e){}
        }
      }
    }catch(e){}
    return orig.apply(this,arguments);
  };
})();

/* ---------- 战役列表加锁 / 打勾 ---------- */
var decoBusy=false;
function decorate(){
  if(decoBusy) return;
  decoBusy=true;
  try{
    var rows=document.querySelectorAll('#modalBox .campRow');
    if(!rows.length) return;
    var d=doneList();
    for(var i=0;i<rows.length;i++){
      var row=rows[i];
      var id=row.getAttribute('data-camp');
      var idx=ORDER.indexOf(id);
      if(idx<0) idx=i;
      var isDone=d.indexOf(id)>=0;
      var open=unlocked(idx);
      if(row.classList.contains('locked')===open) row.classList.toggle('locked',!open);
      if(row.classList.contains('done')!==isDone) row.classList.toggle('done',isDone);
      var lock=row.querySelector('.campLock');
      if(!open){
        if(!lock){
          lock=document.createElement('div');
          lock.className='campLock';
          row.appendChild(lock);
        }
        var txt='🔒 先通关「'+campName(idx-1)+'」';
        if(lock.textContent!==txt) lock.textContent=txt;
      }else if(lock){ lock.remove(); }
    }
  }finally{
    setTimeout(function(){ decoBusy=false; },0);
  }
}

var box=document.getElementById('modalBox');
if(box){
  new MutationObserver(decorate).observe(box,{childList:true,subtree:true});
}

/* 锁住的战役点了就拦下来 */
document.addEventListener('click',function(e){
  var el=e.target;
  while(el&&el!==document){
    if(el.classList&&el.classList.contains('campRow')){
      var idx=ORDER.indexOf(el.getAttribute('data-camp')||'');
      if(idx>0&&!unlocked(idx)){
        e.preventDefault(); e.stopPropagation();
        toast('「'+campName(idx)+'」还没解锁：先通关「'+campName(idx-1)+'」。');
        var box2=document.getElementById('modalBox');
        if(box2){ box2.style.transform='translateX(2px)'; setTimeout(function(){ box2.style.transform=''; },140); }
        return;
      }
      return;
    }
    el=el.parentElement;
  }
},true);

/* ---------- 菜单里加「画质」一行 ---------- */
function patchMenu(){
  var box3=document.getElementById('modalBox');
  if(!box3||box3.querySelector('#jyqRow')) return;
  var h=box3.querySelector('h4');
  if(!h||!/菜单/.test(h.textContent)) return;
  var rows=box3.querySelectorAll('.item');
  if(!rows.length) return;
  var row=document.createElement('div');
  row.className='item'; row.id='jyqRow';
  var on=liteOn();
  row.innerHTML='<div class="grow">画质<small>'+(on?'流畅：关纹理与循环动画，最省电':'高清：地形贴图 + 动态高亮')+'</small></div>'
    +'<button type="button">切换</button>';
  row.querySelector('button').addEventListener('click',function(){
    try{ localStorage.setItem(QKEY, liteOn()?'high':'lite'); }catch(e){}
    var now=applyQuality();
    row.querySelector('small').textContent=now?'流畅：关纹理与循环动画，最省电':'高清：地形贴图 + 动态高亮';
    toast('画质：'+(now?'流畅':'高清'));
  });
  box3.insertBefore(row, rows[rows.length-1]);
}

var boxEl=document.getElementById('modalBox');
if(boxEl){
  new MutationObserver(patchMenu).observe(boxEl,{childList:true,subtree:true});
}

/* 开局界面每次显示都检查一遍文案 */
applyQuality();
})();
