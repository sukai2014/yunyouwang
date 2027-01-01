/* =========================================================
   铁与旗 · 极简征服  v1.7.0 扩展层 · 第 b 部分
   征兵 建造 出击范围 收入 市场 / 回合流程 / 政策草案 / 政策·科技·设置界面
   —— 在 game-3.js 之后按 a→f 顺序加载，只做"覆盖"，原三段保持不动
   ========================================================= */
/* ---------- 征兵 / 移动 覆盖 ---------- */
function recruit2(p, type) {
  type = type || 'inf';
  var u = UNIT[type];
  if (!u || !p || p.owner !== S.factions[0].id) return false;
  var F = S.factions[0];
  var cost = recruitCost(type);
  if (p.troops >= troopCap(p)) { flashPanel(); return false; }
  if (F.gold < cost) { flashPanel(); sfx('fail'); return false; }
  if ((p.pop || 0) < 1) { flashPanel(); sfx('fail'); return false; }
  if (p.acted) { flashPanel(); return false; }
  /* 炮兵要有工厂产的物资底子：至少 1 物资才能拉炮 */
  if (type === 'art' && (F.mat || 0) < 1) {
    toast('没有物资，拉不出炮兵（工厂产物资）', '#ff9ea1');
    haptic(20);
    return false;
  }
  F.gold -= cost;
  p.pop = Math.max(0, (p.pop || 0) - 1);
  if (type === 'art') F.mat = Math.max(0, (F.mat || 0) - 1);
  addU(p, type, 1);
  p.flash = 0.35;
  addFx('text', {
    text: '+' + u.short, color: type === 'cav' ? '#ffd54f' : (type === 'art' ? '#ffbe3d' : '#4fc3f7'),
    x: p.pos.x, y: p.pos.y - T.s * 0.4, small: true
  });
  sfx('rec');
  haptic(8);
  renderTop(); renderPanel(); saveGame();
  return true;
}

function playerMove2(from, to) {
  if (!from || !to) return;
  var half = Math.ceil((from.troops || 0) / 2);
  if (half < 1) return;
  var u = syncU(from);
  var mi = Math.round(u.inf * half / (from.troops || 1));
  var mc = Math.round(u.cav * half / (from.troops || 1));
  var ma = Math.max(0, half - mi - mc);
  killU(from, mi + mc + ma);
  var tu = syncU(to);
  to.u = { inf: tu.inf + mi, cav: tu.cav + mc, art: tu.art + ma };
  to.troops = to.u.inf + to.u.cav + to.u.art;
  var g = genAt(from);
  if (!(g && g.perk === 'move') && !mods().freeMove) from.acted = true;
  from.flash = 0.3; to.flash = 0.45;
  addFx('text', { text: '−' + half, color: '#4fc3f7', x: from.pos.x, y: from.pos.y });
  addFx('text', { text: '+' + half, color: '#69f0ae', x: to.pos.x, y: to.pos.y });
  S.mode = 'normal';
  renderPanel(); saveGame();
}

/* ---------- 建造费用覆盖 ---------- */
var _buildWorks = window.buildWorks;
function buildWorks2(p, F) {
  if (!F || p.owner !== F.id) return false;
  var lv = p.works || 0;
  if (lv >= WORKS.length - 1) return false;
  var cost = worksCost(p);
  if (F.gold < cost) return false;
  F.gold -= cost;
  p.works = lv + 1;
  p.flash = 0.35;
  addFx('text', { text: WORKS[lv + 1].name, color: '#ffbe3d', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true });
  sfx('build');
  return true;
}
var _buildRoad = window.buildRoad;
function buildRoad2(p, F) {
  if (!F || p.owner !== F.id || p.road) return false;
  var cost = roadCost();
  if (F.gold < cost) return false;
  F.gold -= cost;
  p.road = true;
  p.flash = 0.35;
  addFx('text', { text: '路通了', color: '#8dffb8', x: p.pos.x, y: p.pos.y - T.s * 0.3, small: true });
  sfx('road');
  return true;
}
function buildBld2(p, key, F) {
  var b = BLD[key];
  if (!b || !F) return false;
  if (p.owner !== F.id) return false;
  if ((p.blds || []).length >= slotsOf(p)) return false;
  if (b.cityOnly && p.kind !== 'city') return false;
  if (F.gold < b.cost) return false;
  F.gold -= b.cost;
  p.blds.push(key);
  p.flash = 0.35;
  addFx('text', { text: '+ ' + b.name, color: '#8dffb8', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true });
  sfx('build');
  return true;
}

/* ---------- 出击范围：骑兵可越一省 ---------- */
function canStrike2(src, dst) {
  if (!src) return false;
  if (neighbors(src).indexOf(dst) >= 0) return true;
  var u = syncU(src);
  /* 骑兵自带机动：直接越一省 */
  if (u.cav > 0) {
    var two = twoHops(src).filter(function (x) { return x.id === dst.id; })[0];
    if (two) return true;
  }
  if (!src.road) return false;
  return neighbors(src).some(function (n) {
    return n.owner === src.owner && n.road && neighbors(n).indexOf(dst) >= 0;
  });
}
function twoHops(src) {
  var out = [], seen = {};
  neighbors(src).forEach(function (n) {
    neighbors(n).forEach(function (m) {
      if (m.id === src.id || m.owner === src.owner) return;
      if (seen[m.id]) return;
      seen[m.id] = 1;
      out.push(m);
    });
  });
  return out;
}

/* ---------- 收入 / 粮草 ---------- */
function foodOf2(facId) {
  var sum = 0, add = mods().foodAdd;
  S.provs.forEach(function (p) { if (p.owner === facId) sum += foodOfProv(p) + add; });
  return sum;
}

/* ---------- 市场卖出加成 ---------- */
var _doTrade = window.doTrade;
function doTrade2(k, dir, n) {
  if (!S || S.over || S.phase !== 'player') return false;
  if (dir !== 'sell') return _doTrade(k, dir, n);
  var me = S.factions[0], g = MKT[k];
  if (!g || !n || n < 1) return false;
  var give = g.sell.give * n;
  var get = Math.round(g.sell.get * n * mods().sellMul);
  if ((me[k] || 0) < give) return false;
  me[k] -= give;
  me.gold += get;
  me.sold = (me.sold || 0) + get;
  addFx('text', { text: '+' + get + '✦', color: '#ffd54f', small: true });
  toast('卖出 ' + give + (k === 'food' ? ' 粮' : ' 物资') + ' · +' + get + '✦', '#ffd54f');
  sfx('coin');
  renderTop(); renderPanel(); saveGame();
  return true;
}

/* ---------- 回合流程覆盖 ---------- */
var _newTurn = window.newTurn;
function newTurn2() {
  _newTurn();
  if (!S || S.over) return;
  syncAll();
  S.factions.forEach(function (f) {
    if (f.gen) {
      if (f.gen.cd > 0) f.gen.cd--;
      f.gen.moved = false;
    }
  });
  var me = S.factions[0], m = mods();
  if (m.goldTurn && me.alive) me.gold += m.goldTurn;
  if (OPTS.turnToast) toast('第 ' + S.turn + ' 回合 · ' + seasonNow().name + '季', '#8dffb8');
  if (S.turn % 10 === 0) {
    draftPolicies();
    setTimeout(function () {
      if (S && !S.over && S.phase === 'player' && S.polDraft && S.polDraft.length) openPolicy();
    }, 700);
  }
  renderTop(); renderPanel(); saveGame();
}
var _endTurn = window.endTurn;
function endTurn2() {
  if (!S || S.over || S.phase !== 'player') return;
  if (OPTS.confirmEnd && !window.__endArm) {
    var idle = 0;
    S.provs.forEach(function (p) {
      if (p.owner === S.factions[0].id && !p.acted && p.troops > 0) idle++;
    });
    window.__endArm = true;
    toast(idle ? ('还有 ' + idle + ' 个省没动 · 再点一次结束回合') : '再点一次结束回合', '#ffbe3d');
    sfx('open'); haptic(12);
    setTimeout(function () { window.__endArm = false; }, 2600);
    return;
  }
  window.__endArm = false;
  sfx('turn'); haptic(10);
  closeAllPanels();
  _endTurn();
}

/* ---------- 政策草案 ---------- */
function draftPolicies() {
  if (!S) return;
  var own = S.pol || [];
  var pool = POLS.filter(function (p) { return own.indexOf(p.id) < 0; });
  if (!pool.length) { S.polDraft = []; return; }
  var pick = [];
  for (var i = 0; i < 3 && pool.length; i++) {
    var k = Math.floor(Math.random() * pool.length);
    pick.push(pool[k].id);
    pool.splice(k, 1);
  }
  S.polDraft = pick;
  toast('施政草案已送达 · 点「政策」查看', '#ffbe3d');
  logEvent('pol', '第 ' + S.turn + ' 回合施政草案', '#ffbe3d');
}
function buyPolicy(id) {
  var p = null;
  POLS.forEach(function (x) { if (x.id === id) p = x; });
  if (!p || !S) return false;
  if ((S.pol || []).length >= POL_MAX) { toast('政策最多同时 3 项', '#ff9ea1'); return false; }
  var me = S.factions[0];
  if (me.gold < p.cost) { toast('金币不够', '#ff9ea1'); haptic(20); return false; }
  me.gold -= p.cost;
  S.pol = S.pol || [];
  S.pol.push(id);
  S.polDraft = (S.polDraft || []).filter(function (x) { return x !== id; });
  toast('颁布「' + p.name + '」', '#8dffb8');
  logEvent('pol', '颁布政策：' + p.name, '#ffbe3d');
  sfx('win');
  renderTop(); renderPolicy(); renderPanel(); saveGame();
  return true;
}
function buyTech(id) {
  var t = null;
  TECHS.forEach(function (x) { if (x.id === id) t = x; });
  if (!t || !S) return false;
  if ((S.tech || []).indexOf(id) >= 0) return false;
  if (t.req && (S.tech || []).indexOf(t.req) < 0) { toast('前置科技没解锁', '#ff9ea1'); return false; }
  var me = S.factions[0];
  if (me.gold < t.cost) { toast('金币不够（需 ' + t.cost + '✦）', '#ff9ea1'); haptic(20); return false; }
  if (t.mat && (me.mat || 0) < t.mat) { toast('物资不够（需 ' + t.mat + '⚙）', '#ff9ea1'); haptic(20); return false; }
  me.gold -= t.cost;
  if (t.mat) me.mat = Math.max(0, (me.mat || 0) - t.mat);
  S.tech = S.tech || [];
  S.tech.push(id);
  toast('科技「' + t.name + '」研成', '#8dffb8');
  logEvent('tech', '科技研成：' + t.name, '#4fc3f7');
  sfx('win');
  renderTop(); renderTech(); renderPanel(); saveGame();
  return true;
}

/* ---------- 面板：政策 / 科技 / 设置 ---------- */
/* 三个全屏界面顶部常驻切换条：政策 / 科技 / 设置 一键互跳，右侧 ✕ 回战场 */
function ensureTabs() {
  var TABS = [['policy', '政策'], ['tech', '科技'], ['opts', '设置']];
  TABS.forEach(function (cur) {
    var el = document.getElementById(cur[0]);
    if (!el) return;
    var old = el.querySelector('.ovTabs');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var bar = document.createElement('div');
    bar.className = 'ovTabs';
    bar.setAttribute('style', 'position:sticky;top:0;z-index:3;display:flex;gap:6px;' +
      'margin:-4px 0 10px;padding:4px 0 8px;' +
      'background:linear-gradient(180deg,#060d0a 76%,rgba(6,13,10,0))');
    var h = '';
    TABS.forEach(function (t) {
      var on = t[0] === cur[0];
      h += '<button data-tab="' + t[0] + '" type="button" style="flex:1 1 0;height:31px;' +
        'border-radius:2px;cursor:pointer;font:800 10.5px/1 inherit;letter-spacing:.12em;' +
        'border:1px solid ' + (on ? 'rgba(62,224,127,.55)' : 'rgba(255,255,255,.12)') + ';' +
        'background:' + (on ? 'rgba(62,224,127,.16)' : 'rgba(255,255,255,.035)') + ';' +
        'color:' + (on ? '#c8f7dd' : '#8fa9a0') + '">' + t[1] + '</button>';
    });
    h += '<button data-tab="close" type="button" style="flex:0 0 auto;width:46px;height:31px;' +
      'border-radius:2px;cursor:pointer;font:800 12px/1 inherit;' +
      'border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.03);' +
      'color:#8fa9a0">✕</button>';
    bar.innerHTML = h;
    el.insertBefore(bar, el.firstChild);
    Array.prototype.forEach.call(bar.querySelectorAll('[data-tab]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-tab');
        if (k === 'close') { closeAllPanels(); sfx('tap'); return; }
        if (k === 'policy') { openPolicy(); return; }
        if (k === 'tech') { openTech(); return; }
        openOpts();
      };
    });
  });
}
function showPanel(id) {
  var el = document.getElementById(id);
  if (!el) return;
  closeAllPanels();
  el.classList.add('show');
  el.scrollTop = 0;
  ensureTabs();
  sfx('open');
  document.body.classList.add('panel-open');
}
function closeAllPanels() {
  ['policy', 'tech', 'opts'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('show');
  });
  document.body.classList.remove('panel-open');
}
function anyPanelOpen() {
  return ['policy', 'tech', 'opts'].some(function (id) {
    var el = document.getElementById(id);
    return el && el.classList.contains('show');
  });
}
function openPolicy() { renderPolicy(); showPanel('policy'); }
function openTech() { renderTech(); showPanel('tech'); }
function openOpts() { applyUiOpts(); renderOpts(); showPanel('opts'); }

function renderPolicy() {
  var box = document.getElementById('polActive');
  var dr = document.getElementById('polDraft');
  if (!box || !dr) return;
  var me = S ? S.factions[0] : null;
  var own = (S && S.pol) || [];
  box.innerHTML = '<div class="rHd">生效中 ' + own.length + '/' + POL_MAX + '</div>' +
    (own.length ? own.map(function (id) {
      var p = null;
      POLS.forEach(function (x) { if (x.id === id) p = x; });
      return p ? '<div class="polRow"><span class="polTag">' + p.tag + '</span>' +
        '<b>' + p.name + '</b><span>' + esc(p.desc) + '</span></div>' : '';
    }).join('') : '<div class="polEmpty">还没有生效政策</div>');

  var draft = (S && S.polDraft) || [];
  if (!draft.length) {
    var curT = S ? S.turn : 1;
    var nextT = (Math.floor(curT / 10) + 1) * 10;
    dr.innerHTML =
      '<div class="rHd">草案 · 第 ' + nextT + ' 回合（还有 ' + (nextT - curT) + ' 回合）</div>' +
      '<div class="polEmpty">' +
      (own.length >= POL_MAX ? '已选满 ' + POL_MAX + ' 项，要等旧的到期才会换' :
        '草案到手后从三项里挑一项，花钱颁布，本局一直有效') + '</div>' +
      '<div class="rHd">政策总览 · 共 ' + POLS.length + ' 项</div><div class="polCards">' +
      POLS.map(function (p) {
        var got = own.indexOf(p.id) >= 0;
        return '<div class="polCard' + (got ? '' : ' dim') + '">' +
          '<div class="pcTop"><span class="pcTag">' + p.tag + '</span><b>' + p.name + '</b></div>' +
          '<div class="pcDesc">' + esc(p.desc) + '</div>' +
          '<div style="font:800 9.5px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.06em;' +
          'color:' + (got ? '#8dffb8' : '#ffd54f') + ';margin-top:4px">' + p.cost + '✦' +
          (got ? ' · 已生效' : ' · 等草案') + '</div></div>';
      }).join('') + '</div>';
    return;
  }
  dr.innerHTML = '<div class="rHd">草案 · 三选一（金币 ✦' + (me ? me.gold : 0) + ' · 最多同时 ' + POL_MAX + ' 项）</div><div class="polCards">' +
    draft.map(function (id) {
      var p = null;
      POLS.forEach(function (x) { if (x.id === id) p = x; });
      if (!p) return '';
      var can = me && me.gold >= p.cost && own.length < POL_MAX;
      return '<div class="polCard' + (can ? '' : ' dim') + '">' +
        '<div class="pcTop"><span class="pcTag">' + p.tag + '</span><b>' + p.name + '</b></div>' +
        '<div class="pcDesc">' + esc(p.desc) + '</div>' +
        '<button class="pcBuy" data-pol="' + p.id + '" ' + (can ? '' : 'disabled') + '>' +
        p.cost + '✦ 颁布</button></div>';
    }).join('') + '</div>' +
    '<button class="ghostBtn" id="polSkip">跳过这次草案</button>';
  Array.prototype.forEach.call(dr.querySelectorAll('[data-pol]'), function (b) {
    b.onclick = function () { buyPolicy(b.getAttribute('data-pol')); };
  });
  var sk = document.getElementById('polSkip');
  if (sk) sk.onclick = function () { S.polDraft = []; renderPolicy(); renderPanel(); };
}

function renderTech() {
  var box = document.getElementById('techGrid');
  if (!box) return;
  var own = (S && S.tech) || [];
  var me = S ? S.factions[0] : null;
  box.innerHTML = '<div class="rHd" style="grid-column:1/-1;margin:0 0 6px">金币 ✦' +
    (me ? me.gold : 0) + ' · 物资 ⚙' + (me ? (me.mat || 0) : 0) +
    ' · 已研成 ' + own.length + '/' + TECHS.length + '</div>' +
    TECH_BRANCHES.map(function (br) {
    var list = TECHS.filter(function (t) { return t.br === br; });
    return '<div class="techCol"><div class="tchHd">' + br + '</div>' +
      list.map(function (t, i) {
        var has = own.indexOf(t.id) >= 0;
        var locked = t.req && own.indexOf(t.req) < 0;
        var can = !has && !locked && me && me.gold >= t.cost && (me.mat || 0) >= (t.mat || 0);
        return '<div class="tch' + (has ? ' has' : (locked ? ' locked' : (can ? ' can' : ' dim'))) + '">' +
          '<div class="tchTop"><b>' + t.name + '</b>' +
          '<span class="tchCost">' + t.cost + '✦' + (t.mat ? ' · ' + t.mat + '⚙' : '') + '</span></div>' +
          '<div class="tchDesc">' + esc(t.desc) + '</div>' +
          (has ? '<div class="tchState">已研成</div>' :
            (locked ? '<div class="tchState">需先研「' + techName(t.req) + '」</div>' :
              '<button class="tchBuy" data-tech="' + t.id + '" ' + (can ? '' : 'disabled') + '>研发</button>')) +
          '</div>' + (i < list.length - 1 ? '<div class="tchLink"></div>' : '');
      }).join('') + '</div>';
  }).join('');
  Array.prototype.forEach.call(box.querySelectorAll('[data-tech]'), function (b) {
    b.onclick = function () { buyTech(b.getAttribute('data-tech')); };
  });
}
function techName(id) {
  var n = '';
  TECHS.forEach(function (t) { if (t.id === id) n = t.name; });
  return n;
}

/* ---------- 设置 ---------- */
/* ---------- 设置（可调项都在这里，逐条生效） ---------- */
/* 扩展设置项的默认值与持久化（game-4a 的 loadOpts 只认它自己那批键） */
var OPT_EXT = {
  edgeW: 1, foeEdge: true, selPulse: true, hpBar: false,
  confirmEnd: false, bigBtns: false, wake: false
};
(function () {
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(OPT_KEY) || 'null'); } catch (e) { saved = null; }
  Object.keys(OPT_EXT).forEach(function (k) {
    var d = OPT_EXT[k];
    if (typeof OPTS[k] !== typeof d) OPTS[k] = d;
    if (saved && typeof saved[k] === typeof d) {
      OPTS[k] = (typeof d === 'number')
        ? Math.max(k === 'edgeW' ? 1 : 0, Math.min(3, saved[k])) : saved[k];
    }
  });
})();
var OPT_DEF = JSON.parse(JSON.stringify(OPTS));
var OPT_SPEC = [
  { g: '画面 · 性能' },
  { k: 'q', t: '画质档位', h: '低=纯色块最省电；高=海面+光晕', seg: [[0, '低'], [1, '中'], [2, '高']] },
  { k: 'fps', t: '帧率上限', h: '30 帧更省电，不限最顺滑', seg: [[30, '30'], [60, '60'], [0, '不限']] },
  { k: 'grid', t: '地图网格', h: '背景细线网格', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'halo', t: '中心光晕', h: '地图中部的绿色氛围光', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'wave', t: '海面波纹', h: '边缘海域的小浪线', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'dots', t: '兵种色标', h: '地块数字下的小色条', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'showGen', t: '将领星标', h: '将领驻地画金色五角星', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'fx', t: '动画特效', h: '攻击环、飘字；关掉最省电', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'fxSpeed', t: '特效速度', h: '飘字与光环的快慢', seg: [[0.6, '慢'], [1, '标准'], [1.6, '快']] },
  { k: 'edgeW', t: '边界粗细', h: '省界描边的粗细', seg: [[1, '细'], [1.8, '粗'], [2.6, '很粗']] },
  { k: 'foeEdge', t: '敌境描红', h: '敌方省界加一圈红线，战场上分得快', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'selPulse', t: '选中呼吸', h: '选中省外圈缓缓明灭', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'hpBar', t: '兵力条', h: '数字下方按满编比例画一条色条', seg: [[true, '开'], [false, '关']], bool: 1 },

  { g: '声音 · 震动' },
  { k: 'vol', t: '总音量', h: '0 即静音', rng: [0, 100, 5], unit: '%' },
  { k: 'sfx', t: '音效总开关', h: '合成音，不加载外部文件', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'uiSfx', t: '界面音效', h: '点选、征兵、建造、读档', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'warSfx', t: '交战音效', h: '出击、破城、败退', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'vib', t: '震动反馈', h: '需要手机支持振动', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'vibPow', t: '震动强度', h: '0 = 不震', rng: [0, 3, 1], unit: ' 档' },

  { g: '操作' },
  { k: 'longMs', t: '长按查看时长', h: '按住多久弹出地块详情', rng: [250, 900, 50], unit: 'ms' },
  { k: 'zoomSense', t: '缩放灵敏度', h: '双指捏合的跟手程度', rng: [0.4, 2, 0.1], unit: '×' },
  { k: 'confirmAtk', t: '出击二次确认', h: '防手滑，先点一下再点确认', seg: [[true, '开'], [false, '关']], bool: 1 },

  { g: '界面' },
  { k: 'uiScale', t: '界面字号', h: '面板文字整体缩放大', rng: [0.85, 1.3, 0.05], unit: '×' },
  { k: 'hc', t: '高对比文字', h: '户外强光下更清楚', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'tight', t: '紧凑面板', h: '一屏塞更多信息', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'bigBtns', t: '大按钮', h: '快捷条按钮加高，拇指更好按', seg: [[true, '开'], [false, '关']], bool: 1 },

  { g: '流程' },
  { k: 'aiSpeed', t: '敌方推演速度', h: '慢=看得清每步，快=不磨蹭', seg: [[900, '慢'], [520, '标准'], [240, '快']] },
  { k: 'autoSave', t: '自动存档', h: '每步写本机；关掉只靠手动槽位', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'turnToast', t: '回合提示', h: '每回合开头弹季节条', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'confirmEnd', t: '结束回合确认', h: '还有省没动时，要点两下才过回合', seg: [[true, '开'], [false, '关']], bool: 1 },
  { k: 'wake', t: '屏幕常亮', h: '玩时不自动熄屏（需浏览器支持）', seg: [[true, '开'], [false, '关']], bool: 1 }
];
function optFmt(s, v) {
  if (s.k === 'vol') return v + '%';
  if (s.k === 'longMs') return v + 'ms';
  if (s.k === 'vibPow') return v + ' 档';
  if (s.k === 'uiScale' || s.k === 'zoomSense') return v.toFixed(2) + '×';
  return String(v);
}
var OPT_PRESETS = [
  { n: '省电', v: { q: 0, fps: 30, grid: false, halo: false, wave: false, fx: false, fxSpeed: 0.6, dots: false, showGen: true, edgeW: 1, foeEdge: false, selPulse: false, hpBar: false } },
  { n: '标准', v: { q: 1, fps: 60, grid: true, halo: true, wave: true, fx: true, fxSpeed: 1, dots: true, showGen: true, edgeW: 1, foeEdge: true, selPulse: true, hpBar: false } },
  { n: '高清', v: { q: 2, fps: 0, grid: true, halo: true, wave: true, fx: true, fxSpeed: 1, dots: true, showGen: true, edgeW: 1.8, foeEdge: true, selPulse: true, hpBar: true } },
  { n: '静音', v: { sfx: false, vol: 0, vib: false } }
];
function renderOpts() {
  var box = document.getElementById('optRows');
  if (!box) return;
  var html = '';
  html += '<div class="optRow"><div class="optN">快捷预设<em>一键改一组，之后照样能逐项微调</em></div>' +
    '<div class="optSeg">' + OPT_PRESETS.map(function (p, i) {
      return '<button data-preset="' + i + '">' + p.n + '</button>';
    }).join('') + '</div></div>';
  OPT_SPEC.forEach(function (s) {
    if (s.g) { html += '<div class="optGrp">' + s.g + '</div>'; return; }
    var val = OPTS[s.k];
    html += '<div class="optRow"><div class="optN">' + s.t +
      (s.h ? '<em>' + s.h + '</em>' : '') + '</div>';
    if (s.seg) {
      html += '<div class="optSeg">' + s.seg.map(function (o) {
        var on = s.bool ? (!!val === !!o[0]) : (val === o[0]);
        return '<button data-k="' + s.k + '" data-v="' + String(o[0]) + '"' +
          (s.bool ? ' data-b="1"' : '') + ' class="' + (on ? 'on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    } else if (s.rng) {
      html += '<div class="optR"><input class="optRange" type="range" data-k="' + s.k + '" min="' +
        s.rng[0] + '" max="' + s.rng[1] + '" step="' + s.rng[2] + '" value="' + val + '"><em>' +
        optFmt(s, val) + '</em></div>';
    }
    html += '</div>';
  });
  html += '<div class="optNote">改动立即生效，只存本机。' +
    '<button class="optReset" id="optReset">恢复默认</button></div>';
  box.innerHTML = html;

  Array.prototype.forEach.call(box.querySelectorAll('button[data-preset]'), function (b) {
    b.onclick = function () {
      var p = OPT_PRESETS[parseInt(b.getAttribute('data-preset'), 10)];
      if (!p) return;
      Object.keys(p.v).forEach(function (k) { OPTS[k] = p.v[k]; });
      saveOpts(); applyUiOpts(); bgSig = ''; renderOpts(); syncAll();
      toast('已切到「' + p.n + '」预设', '#8dffb8'); sfx('coin'); haptic(8);
    };
  });
  Array.prototype.forEach.call(box.querySelectorAll('button[data-k]'), function (b) {
    b.onclick = function () {
      var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
      OPTS[k] = b.getAttribute('data-b') ? (v === 'true') : parseFloat(v);
      saveOpts(); applyUiOpts(); bgSig = ''; renderOpts(); sfx('tap'); haptic(6);
    };
  });
  Array.prototype.forEach.call(box.querySelectorAll('input[data-k]'), function (r) {
    var k = r.getAttribute('data-k');
    var spec = null;
    OPT_SPEC.forEach(function (s) { if (s.k === k) spec = s; });
    var em = r.parentNode.querySelector('em');
    r.oninput = function () {
      OPTS[k] = parseFloat(r.value);
      if (em && spec) em.textContent = optFmt(spec, OPTS[k]);
      saveOpts(); applyUiOpts(); bgSig = '';
    };
    r.onchange = function () {
      OPTS[k] = parseFloat(r.value);
      saveOpts(); applyUiOpts(); bgSig = '';
      sfx('coin');
      syncAll();
    };
  });
  var rs = document.getElementById('optReset');
  if (rs) rs.onclick = function () {
    OPTS = JSON.parse(JSON.stringify(OPT_DEF));
    saveOpts(); applyUiOpts(); bgSig = ''; renderOpts();
    toast('设置已恢复默认', '#8dffb8');
  };
}

/* ---------- 地图叠加层：边界粗细 / 敌境描红 / 兵力条 / 选中呼吸 ---------- */
function drawExtra() {
  if (typeof S === 'undefined' || !S || !S.provs || !S.factions) return;
  if (typeof VIEW === 'undefined' || typeof T === 'undefined' || !ctx) return;
  var meId = S.factions[0].id;
  var s = T.s;
  var z = VIEW.z || 1;
  var now = (window.performance && performance.now) ? performance.now() : Date.now();
  var ew = (typeof OPTS.edgeW === 'number' && OPTS.edgeW > 1) ? OPTS.edgeW : 0;
  ctx.save();
  ctx.lineJoin = 'round';
  for (var i = 0; i < S.provs.length; i++) {
    var p = S.provs[i];
    if (!p || !p.pos) continue;
    var x = p.pos.x, y = p.pos.y;
    var c = colorOf(p.owner);
    var base = p.capitalOf ? 3 : (p.owner === 'neutral' ? 1.4 : 2.1);
    if (ew) {
      hexPath(x, y, s * 0.94);
      ctx.lineWidth = base * ew;
      ctx.strokeStyle = p.owner === 'neutral' ? 'rgba(122,180,150,.34)' : rgba(c, p.capitalOf ? 1 : 0.92);
      ctx.stroke();
    }
    if (OPTS.foeEdge && p.owner !== 'neutral' && p.owner !== meId) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = Math.max(1.6, base * 0.9);
      ctx.strokeStyle = 'rgba(255,88,88,.92)';
      hexPath(x, y, s * 0.94);
      ctx.stroke();
      ctx.restore();
    }
    if (OPTS.hpBar && p.owner !== 'neutral' && p.troops > 0) {
      var cap = troopCap(p) || 1;
      var u = comp(p);
      var col = (u.cav >= u.art && u.cav >= u.inf) ? '#ffd54f' : ((u.art >= u.inf) ? '#ffbe3d' : '#4fc3f7');
      var w = Math.max(3, s * 0.78 * Math.min(1, p.troops / cap));
      ctx.save();
      ctx.fillStyle = 'rgba(2,8,5,.62)';
      ctx.fillRect(x - s * 0.39, y - s * 0.34, s * 0.78, 3);
      ctx.fillStyle = col;
      ctx.fillRect(x - s * 0.39, y - s * 0.34, w, 3);
      ctx.restore();
    }
  }
  if (OPTS.selPulse && S.sel) {
    var sp = null;
    for (var j = 0; j < S.provs.length; j++) {
      if (S.provs[j].id === S.sel) { sp = S.provs[j]; break; }
    }
    if (sp && sp.pos) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.12, 0.34 + 0.32 * Math.sin(now / 240));
      ctx.strokeStyle = '#8dffb8';
      ctx.lineWidth = Math.max(1.8, 2.2 / Math.max(1, z));
      hexPath(sp.pos.x, sp.pos.y, s * 1.0);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}
/* 等全部脚本就位后，把叠加层挂到主循环用的 draw 上，并把「结束回合」重挂到 v2 流程 */
setTimeout(function () {
  try {
    var eb = document.getElementById('btnEnd');
    if (eb && typeof window.endTurn === 'function') {
      eb.onclick = function () { window.endTurn(); };
    }
  } catch (e) { /* 忽略 */ }
  try {
    if (window.__drawExt || typeof window.draw !== 'function') return;
    window.__drawExt = 1;
    var d0 = window.draw;
    window.draw = function () {
      var prev = window.lastDraw;
      d0.apply(null, arguments);
      if (window.lastDraw === prev) return;   /* 被帧率节流跳过的那一帧不再叠画 */
      try { drawExtra(); } catch (e2) { /* 忽略 */ }
    };
  } catch (e3) { /* 忽略 */ }
}, 40);

/* ---------- 大按钮 / 屏幕常亮 ---------- */
var _wl = null;
function applyWakeLock() {
  try {
    if (!navigator.wakeLock) return;
    if (OPTS.wake && !_wl) {
      navigator.wakeLock.request('screen').then(function (s2) {
        _wl = s2;
        s2.addEventListener('release', function () { _wl = null; });
      }).catch(function () { /* 忽略 */ });
    } else if (!OPTS.wake && _wl) {
      try { _wl.release(); } catch (e) { /* 忽略 */ }
      _wl = null;
    }
  } catch (e) { /* 忽略 */ }
}
var _applyUiOpts0 = applyUiOpts;
applyUiOpts = function () {
  if (_applyUiOpts0) _applyUiOpts0();
  try {
    Array.prototype.forEach.call(document.querySelectorAll('#quick button'), function (b) {
      b.style.height = OPTS.bigBtns ? '34px' : '';
      b.style.fontSize = OPTS.bigBtns ? '11px' : '';
    });
  } catch (e) { /* 忽略 */ }
  applyWakeLock();
};



