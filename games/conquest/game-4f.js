/* =========================================================
   铁与旗 · 极简征服  v1.8.0 扩展层 · 第 f 部分
   存档槽 UI / 事件绑定 / 竖屏版心 / 横屏版心 / 覆盖安装
   v1.8 新系统：补给线 / 外交 / 纪事与成就 / 自适应画质 / 双击征兵
   —— 在 game-3.js 之后按 a→f 顺序加载，只做"覆盖"，原三段保持不动
   ========================================================= */
/* ---------- 存档槽 UI ---------- */
function renderSlots() {
  var box = document.getElementById('slots');
  if (!box) return;
  box.innerHTML = SAVE_KEYS.map(function (key, i) {
    var inf = slotInfo(i);
    return '<div class="slotRow"><span class="slotN">槽 ' + (i + 1) + '</span>' +
      '<span class="slotI">' + (inf
        ? '第 ' + inf.turn + ' 回合 · ' + (inf.radius === 2 ? '小图' : inf.radius === 3 ? '中图' : '大图') +
        ' · ' + inf.mine + '/' + inf.provs + ' 省'
        : '空') + '</span>' +
      (inf ? '<button class="slotB" data-load="' + i + '">读取</button>' +
        '<button class="slotB gh" data-del="' + i + '">删</button>' : '') +
      '</div>';
  }).join('');
  Array.prototype.forEach.call(box.querySelectorAll('[data-load]'), function (b) {
    b.onclick = function () {
      haptic(10);
      if (loadSlot(parseInt(b.getAttribute('data-load'), 10))) toast('读档完成', '#8dffb8');
      else toast('这个槽位读不出来', '#ff9ea1');
    };
  });
  Array.prototype.forEach.call(box.querySelectorAll('[data-del]'), function (b) {
    b.onclick = function () { delSlot(parseInt(b.getAttribute('data-del'), 10)); };
  });
}
function bindSaveSlotBtn() {
  var b = document.getElementById('btnSaveSlot');
  if (!b) return;
  b.onclick = function () {
    if (!S || S.over) { toast('开一局才能存档', '#ff9ea1'); return; }
    var box = document.getElementById('saveAsk');
    if (!box) return;
    box.classList.add('show');
    box.innerHTML = '<div class="saT">存到哪个槽位？</div>' +
      [0, 1, 2].map(function (i) {
        var inf = slotInfo(i);
        return '<button class="saB" data-save="' + i + '">槽 ' + (i + 1) +
          (inf ? '（覆盖第 ' + inf.turn + ' 回合）' : '（空）') + '</button>';
      }).join('') + '<button class="saB gh" id="saNo">取消</button>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-save]'), function (x) {
      x.onclick = function () {
        saveSlot(parseInt(x.getAttribute('data-save'), 10));
        box.classList.remove('show');
      };
    });
    var no = document.getElementById('saNo');
    if (no) no.onclick = function () { box.classList.remove('show'); };
  };
}

/* ---------- 事件绑定 ---------- */
function bindUI() {
  var q = function (id) { return document.getElementById(id); };
  if (q('btnPolicy')) q('btnPolicy').onclick = function () { openPolicy(); haptic(8); };
  if (q('btnTech')) q('btnTech').onclick = function () { openTech(); haptic(8); };
  if (q('btnOpts')) q('btnOpts').onclick = function () { openOpts(); haptic(8); };
  if (q('btnRulesQ')) q('btnRulesQ').onclick = function () {
    document.getElementById('rules').classList.add('show');
    sfx('open');
  };
  if (q('polClose')) q('polClose').onclick = closeAllPanels;
  if (q('techClose')) q('techClose').onclick = closeAllPanels;
  if (q('optClose')) q('optClose').onclick = closeAllPanels;
  if (q('tutNext')) q('tutNext').onclick = function () { tutDone(); };
  if (q('tutSkip')) q('tutSkip').onclick = function () { tutDone(); };
  bindSaveSlotBtn();
  renderSlots();

  /* 覆盖启动按钮：开局给将领 + 兵种初始化 + 引导 */
  var bs = document.getElementById('btnStart');
  if (bs) {
    bs.onclick = function () {
      clearSave();
      var facs = setupCfg.rows.slice(0, setupCfg.count).map(function (r, i) {
        return { name: (r.name || '').slice(0, 8) || (i === 0 ? '你（青方）' : DEFAULT_NAMES[i]), color: r.color };
      });
      newGame({ radius: setupCfg.radius, factions: facs });
      S.provs.forEach(function (p) { comp(p); });
      S.factions.forEach(function (f, i) { makeGeneral(f, i); });
      S.pol = []; S.tech = []; S.polDraft = [];
      syncAll();
      saveGame();
      notifyPlay();
      haptic(12);
      startTut();
    };
  }
  var bc = document.getElementById('btnContinue');
  if (bc) {
    bc.onclick = function () {
      var d = loadSave2();
      if (!d) { showSetup(); return; }
      restore2(d);
      notifyPlay();
    };
  }

  window.addEventListener('resize', function () { setTimeout(fit2, 60); });
  window.addEventListener('orientationchange', function () { setTimeout(fit2, 180); });
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointermove', onPointerMove, true);
  window.addEventListener('pointerup', onPointerUp, true);
  window.addEventListener('pointercancel', function (ev) {
    delete PTS[ev.pointerId];
    GEST.down = false; GEST.p0 = null;
  }, true);
  window.addEventListener('wheel', onWheel, { passive: false });

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.key === 'Escape') {
      if (anyPanelOpen()) { closeAllPanels(); return; }
      var sa = document.getElementById('saveAsk');
      if (sa && sa.classList.contains('show')) sa.classList.remove('show');
      var pk = document.getElementById('peek');
      if (pk) pk.classList.remove('show');
    } else if (e.key === 'p' || e.key === 'P') {
      if (anyPanelOpen()) closeAllPanels(); else openPolicy();
    } else if (e.key === 't' || e.key === 'T') {
      if (anyPanelOpen()) closeAllPanels(); else openTech();
    } else if (e.key === 'o' || e.key === 'O') {
      if (anyPanelOpen()) closeAllPanels(); else openOpts();
    } else if (e.key === '+' || e.key === '=') {
      VIEW.z = Math.min(3.2, VIEW.z * 1.15); clampView();
    } else if (e.key === '-') {
      VIEW.z = Math.max(1, VIEW.z / 1.15); clampView();
    }
  });
}

/* ---------- 竖屏版心吃满屏幕高度（面板多出一截） ---------- */
var _fit = window.fit;
function fit2() {
  _fit();
  var st = document.getElementById('stage');
  if (!st) return;
  if (st.classList.contains('land')) { st.style.height = ''; return; }
  var W = window.innerWidth, H = window.innerHeight;
  var s = Math.min(W / 360, H / 660);
  if (!isFinite(s) || s <= 0) s = 1;
  var need = Math.floor(H / s);
  st.style.height = Math.max(600, Math.min(880, need)) + 'px';
}

/* ---------- 覆盖安装 ---------- */
function install() {
  window.fit = fit2;
  window.applyUiOpts = applyUiOpts;
  window.scheduleNext = function () {
    if (window.__syncAI) { window.nextAI(); return; }
    setTimeout(window.nextAI, OPTS.aiSpeed);
  };
  window.renderOpts = renderOpts;
  window.renderTop = renderTop2;
  window.renderPanel = renderPanel2;
  window.recruit = recruit2;
  window.playerMove = playerMove2;
  window.atkPower = atkPower;
  window.defPower = defPow;
  window.forecast = forecast2;
  window.resolveAttack = resolveAttack2;
  window.canStrike = canStrike2;
  window.buildWorks = buildWorks2;
  window.buildRoad = buildRoad2;
  window.buildBld = buildBld2;
  window.doTrade = doTrade2;
  window.foodOf = foodOf2;
  window.newTurn = newTurn2;
  window.endTurn = endTurn2;
  window.draw = draw2;
  window.saveGame = saveGame2;
  window.loadSave = loadSave2;
  window.restore = restore2;
  window.buildReport = buildReport2;
  window.openPolicy = openPolicy;
  window.openTech = openTech;
  window.openOpts = openOpts;
  window.closeAllPanels = closeAllPanels;
  window.mods = mods;
  window.UNIT = UNIT;
  window.comp = comp;
  window.genAt = genAt;
  window.buyTech = buyTech;
  window.buyPolicy = buyPolicy;
  window.saveSlot = saveSlot;
  window.loadSlot = loadSlot;
  window.snapshot = snapshot;
  window.__cg.version = VER;
  window.__cg.mods = mods;
  window.__cg.UNIT = UNIT;
  window.__cg.renderPolicy = renderPolicy;
  window.__cg.renderTech = renderTech;
  window.__cg.openPolicy = openPolicy;
  window.__cg.openTech = openTech;
  window.__cg.draftPolicies = draftPolicies;
  window.__cg.VIEW = VIEW;
  window.__cg.buildReport = buildReport2;
}

install();
fit2();
applyUiOpts();
bindUI();
watchPanel();
if (S) splitPanel(document.getElementById('panel'));
/* 首屏若已有战局，重绘一次让新面板生效 */
if (S) { syncAll(); renderTop2(); renderPanel2(); }
fit();
setTimeout(function () { fit(); }, 120);

/* ---------- 横屏版心：政策 / 科技 / 设置在宽屏下收窄居中 ---------- */
(function injectLandCss() {
  try {
    if (document.getElementById('cvgLandCss')) return;
    var css =
      '@media (orientation:landscape){' +
        '#stage.land #policy,#stage.land #tech,#stage.land #opts{' +
        'padding-left:max(24px,calc((100% - 660px)/2));' +
        'padding-right:max(24px,calc((100% - 660px)/2))}}' +
      '@media (min-width:1100px){' +
        '#stage.land #policy,#stage.land #tech,#stage.land #opts{' +
        'padding-left:max(24px,calc((100% - 780px)/2));' +
        'padding-right:max(24px,calc((100% - 780px)/2))}}' +
      '#stage.land #policy h2,#stage.land #tech h2,#stage.land #opts h2{font-size:19px}' +
      '#stage.land #policy .rsBtn,#stage.land #tech .rsBtn,#stage.land #opts .rsBtn{height:38px}';
    var st = document.createElement('style');
    st.id = 'cvgLandCss';
    st.appendChild(document.createTextNode(css));
    document.head.appendChild(st);
  } catch (e) { /* 忽略 */ }
})();

/* =========================================================
   v1.8.0 新系统（全部在本层实现，不改 a~e、不改 index.html）
   ① 补给线（沿道路连回王城才算在网，断粮每回合损兵）
   ② 外交：停战 / 附庸进贡 / 撕毁
   ③ 战役纪事 + 成就（纪事读战报日志，成就存本机跨局累计）
   ④ 自适应画质（帧率掉下去自动降档，回稳再升）
   ⑤ 双击征兵 + 长按地块快捷操作（征兵 / 修路 / 工事）
   ========================================================= */

/* ---------- 版本 ---------- */
try { window.__cg.version = '1.8.0'; } catch (e) { /* 忽略 */ }
(function v18Title() {
  try {
    var el = document.querySelector('#setup .capTop');
    if (el) el.textContent = '战役部署 · v1.8.0';
  } catch (e) { /* 忽略 */ }
})();

/* ---------- 设置项：自适应画质（第 32 项） ---------- */
(function v18Opt() {
  if (OPTS.autoQ === undefined) OPTS.autoQ = true;
  if (typeof OPT_EXT === 'object' && OPT_EXT && OPT_EXT.autoQ === undefined) OPT_EXT.autoQ = true;
  if (typeof OPT_DEF === 'object' && OPT_DEF) OPT_DEF.autoQ = true;
  try {
    var s = JSON.parse(localStorage.getItem(OPT_KEY) || 'null');
    if (s && typeof s.autoQ === 'boolean') OPTS.autoQ = s.autoQ;
  } catch (e) { /* 忽略 */ }
  if (typeof OPT_SPEC === 'object' && OPT_SPEC && Array.isArray(OPT_SPEC)) {
    var has = false;
    OPT_SPEC.forEach(function (x) { if (x.k === 'autoQ') has = true; });
    if (!has) {
      OPT_SPEC.push({
        k: 'autoQ', t: '自适应画质', h: '帧率掉到 68% 以下自动降一档，回稳再升',
        seg: [[true, '开'], [false, '关']], bool: 1
      });
    }
  }
})();

/* ---------- 通用 ---------- */
function v18Me() { return S ? S.factions[0] : null; }
function v18ProvN(id) { var n = 0; S.provs.forEach(function (p) { if (p.owner === id) n++; }); return n; }
function v18TroopN(id) { var n = 0; S.provs.forEach(function (p) { if (p.owner === id) n += (p.troops || 0); }); return n; }
function v18Clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function extSync() {
  if (!S) return;
  S.chron = S.chron || [];
  S.factions.forEach(function (f) {
    if (f.isPlayer) return;
    if (f.truce === undefined) f.truce = 0;
    if (f.vassal === undefined) f.vassal = false;
    if (f.fatigue === undefined) f.fatigue = 0;
  });
}

/* =========================================================
   ① 补给线
   ========================================================= */
var SUP_HOPS = 2;
function supMap() {
  var dist = {}, q = [], me = v18Me();
  if (!me) return dist;
  S.provs.forEach(function (p) {
    if (p.owner !== me.id) return;
    /* 补给源头：王城 + 所有修了路的省 */
    if (p.id === me.capitalId || p.road) { dist[p.id] = 0; q.push(p); }
  });
  if (!q.length) {
    S.provs.forEach(function (p) { if (p.owner === me.id) dist[p.id] = 0; });
    return dist;
  }
  for (var i = 0; i < q.length; i++) {
    var cur = q[i], d = dist[cur.id];
    if (d >= SUP_HOPS) continue;
    var nb = neighbors(cur);
    for (var j = 0; j < nb.length; j++) {
      var n = nb[j];
      if (n.owner !== me.id || dist[n.id] !== undefined) continue;
      dist[n.id] = d + 1;
      q.push(n);
    }
  }
  return dist;
}
function applySupply() {
  var me = v18Me();
  if (!me || S.over) return;
  var dist = supMap(), lost = 0, cnt = 0;
  S.provs.forEach(function (p) {
    if (p.owner !== me.id) { p.sup = null; p.outT = 0; return; }
    p.sup = dist[p.id] !== undefined;
    if (p.sup) { p.outT = 0; return; }
    p.outT = (p.outT || 0) + 1;
    if (p.capitalOf || p.troops < 3) return;
    var loss = v18Clamp(Math.round(p.troops * 0.05), 1, 3);
    loss = Math.min(loss, p.troops - 2);
    if (loss > 0) { killU(p, loss); lost += loss; cnt++; }
  });
  if (cnt) {
    toast(cnt + ' 省断粮 · 损兵 ' + lost, '#ff9ea1');
    logEvent('sup', '补给不继 · ' + cnt + ' 省断粮，损兵 ' + lost, '#ff9ea1');
  }
}
/* 断粮省出击打八五折 */
var _atk18 = window.atkPower;
window.atkPower = function (p, dst) {
  var v = _atk18(p, dst);
  if (p && p.sup === false && v > 0) v = Math.round(v * 0.85 * 10) / 10;
  return v;
};

/* =========================================================
   ② 外交：停战 / 附庸
   ========================================================= */
function dipStrength(id) { return v18TroopN(id) + v18ProvN(id) * 4; }
function peacePrice(f) {
  var mine = dipStrength(v18Me().id), his = dipStrength(f.id);
  var c = 6 + Math.round(Math.min(44, his * 0.42));
  if (mine > his * 1.5) c = Math.round(c * 0.8);
  return Math.max(6, c);
}
function peaceChance(f) {
  var mine = dipStrength(v18Me().id), his = Math.max(1, dipStrength(f.id));
  var c = 22 + (f.fatigue || 0) * 0.6, r = mine / his;
  if (r > 1) c += Math.min(30, (r - 1) * 26);
  else c -= Math.min(26, (1 - r) * 22);
  return Math.round(v18Clamp(c, 6, 92));
}
function vassalPrice(f) { return Math.max(26, Math.round(v18ProvN(f.id) * 7)); }
function vassalChance(f) {
  var mine = v18ProvN(v18Me().id), his = Math.max(1, v18ProvN(f.id));
  var c = 26 + (f.fatigue || 0) * 0.5 + Math.min(26, (mine / his - 1) * 12);
  return Math.round(v18Clamp(c, 5, 88));
}
function canVassal(f) {
  var mine = v18ProvN(v18Me().id), his = v18ProvN(f.id);
  return his * 3 <= mine;
}
function tributeOf(f) { return 3 + Math.floor(v18ProvN(f.id) / 6); }
function dipName(f) {
  if (f.vassal) return ['附庸', '#ffd54f'];
  if (f.truce > 0) return ['停战 ' + f.truce + ' 回合', '#8dffb8'];
  return ['交战', '#ff9ea1'];
}
function doPeace(i) {
  extSync();
  var f = S.factions[i], me = v18Me();
  if (!f || f.isPlayer || !f.alive) return;
  if (f.vassal) { toast('已经是附庸了', '#ffbe3d'); return; }
  if (f.truce > 0) { toast('还在停战期内', '#ffbe3d'); return; }
  var cost = peacePrice(f);
  if (me.gold < cost) { toast('金币不够（需 ' + cost + '✦）', '#ff9ea1'); haptic(18); return; }
  me.gold -= cost;
  var ok = Math.random() * 100 < peaceChance(f);
  if (ok) {
    f.truce = 8;
    f.fatigue = Math.max(0, (f.fatigue || 0) - 18);
    toast(f.name + ' 同意停战 8 回合', '#8dffb8');
    logEvent('dip', '与 ' + f.name + ' 停战 8 回合（' + cost + '✦）', '#8dffb8');
    sfx('win'); haptic(12);
  } else {
    me.gold += Math.round(cost / 2);
    f.fatigue = Math.min(100, (f.fatigue || 0) + 8);
    toast(f.name + ' 拒绝了 · 退回一半金币', '#ffbe3d');
    logEvent('dip', f.name + ' 拒绝停战', '#ffbe3d');
    sfx('fail'); haptic(20);
  }
  renderTop(); renderDip(); saveGame();
}
function doVassal(i) {
  extSync();
  var f = S.factions[i], me = v18Me();
  if (!f || f.isPlayer || !f.alive) return;
  if (f.vassal) { toast('已经是附庸了', '#ffbe3d'); return; }
  if (!canVassal(f)) { toast('对方还不够弱（要己方版图 3 倍以上）', '#ffbe3d'); return; }
  var cost = vassalPrice(f);
  if (me.gold < cost) { toast('金币不够（需 ' + cost + '✦）', '#ff9ea1'); haptic(18); return; }
  me.gold -= cost;
  var ok = Math.random() * 100 < vassalChance(f);
  if (ok) {
    f.vassal = true; f.truce = 999; f.fatigue = 0;
    toast(f.name + ' 俯首称臣 · 每回合进贡', '#8dffb8');
    logEvent('dip', f.name + ' 成为附庸（' + cost + '✦）', '#8dffb8');
    sfx('win'); haptic(14); achTick();
  } else {
    me.gold += Math.round(cost / 2);
    toast(f.name + ' 不肯低头 · 退回一半金币', '#ffbe3d');
    sfx('fail'); haptic(20);
  }
  renderTop(); renderDip(); saveGame();
}
function doBreach(i) {
  extSync();
  var f = S.factions[i];
  if (!f || f.isPlayer || !f.alive) return;
  if (f.vassal) {
    f.vassal = false; f.truce = 0; f.fatigue = 60;
    toast('解除了 ' + f.name + ' 的附庸 · 关系转为敌对', '#ff9ea1');
    logEvent('dip', '解除附庸：' + f.name, '#ff9ea1');
  } else if (f.truce > 0) {
    f.truce = 0; f.fatigue = Math.min(100, (f.fatigue || 0) + 30);
    toast('撕毁与 ' + f.name + ' 的停战 · 周边更敌视你', '#ff9ea1');
    logEvent('dip', '撕毁停战：' + f.name, '#ff9ea1');
    S.factions.forEach(function (x) {
      if (!x.isPlayer && x.alive && x !== f) x.fatigue = Math.min(100, (x.fatigue || 0) + 12);
    });
  } else { toast('本来就在交战', '#ffbe3d'); return; }
  sfx('atk'); haptic(16);
  renderTop(); renderDip(); saveGame();
}

/* =========================================================
   ③ 战役纪事 + 成就
   ========================================================= */
var ACH_KEY = 'conquest_ach_v1';
var ACHS = [
  { id: 'unify', n: '一统天下', d: '赢下一整局' },
  { id: 'clean', n: '兵不血刃', d: '零败仗统一' },
  { id: 'blitz', n: '闪电统一', d: '20 回合内统一' },
  { id: 'vet', n: '百战之师', d: '单局赢 25 场战斗' },
  { id: 'rich', n: '富甲一方', d: '单局金币峰值 ≥ 200' },
  { id: 'road', n: '驰道纵横', d: '单局修满 8 条路' },
  { id: 'tame', n: '不战而屈', d: '收下 1 个附庸' },
  { id: 'fort', n: '铁壁三丈', d: '建成满级工事' }
];
function achLoad() {
  try {
    var a = JSON.parse(localStorage.getItem(ACH_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch (e) { return []; }
}
function achSave(a) { try { localStorage.setItem(ACH_KEY, JSON.stringify(a)); } catch (e) { /* 忽略 */ } }
function achAdd(id) {
  var a = achLoad();
  if (a.indexOf(id) >= 0) return false;
  a.push(id);
  achSave(a);
  var d = null;
  ACHS.forEach(function (x) { if (x.id === id) d = x; });
  if (d) { toast('成就 · ' + d.n, '#ffd54f'); sfx('win'); haptic(10); }
  return true;
}
function achTick() {
  if (!S) return;
  var me = v18Me();
  if (!me) return;
  if (!S.stat) S.stat = {};
  S.stat.peakGold = Math.max(S.stat.peakGold || 0, me.gold || 0);
  if (S.stat.peakGold >= 200) achAdd('rich');
  if ((S.stat.roads || 0) >= 8) achAdd('road');
  var vas = 0, fort = 0;
  S.factions.forEach(function (f) { if (!f.isPlayer && f.vassal) vas++; });
  S.provs.forEach(function (p) {
    if (p.owner === me.id && (p.works || 0) >= WORKS.length - 1) fort++;
  });
  if (vas >= 1) achAdd('tame');
  if (fort >= 1) achAdd('fort');
  if (S.over) {
    if (S.over.win) {
      achAdd('unify');
      if (S.turn <= 20) achAdd('blitz');
      if ((S.stat.loses || 0) === 0) achAdd('clean');
    }
    if ((S.stat.wins || 0) >= 25) achAdd('vet');
  }
}

/* =========================================================
   ④ 自适应画质
   ========================================================= */
var ADQ = { fps: 60, lowN: 0, highN: 0, base: -1, last: 0, n: 0 };
function adqTick() {
  if (!S || !OPTS.autoQ) return;
  var cap = OPTS.fps === 30 ? 30 : 60;
  var lo = cap * 0.68, hi = cap * 0.9;
  if (!isFinite(ADQ.fps) || ADQ.fps <= 0) return;
  if (ADQ.fps < lo) { ADQ.lowN++; ADQ.highN = 0; }
  else if (ADQ.fps > hi) { ADQ.highN++; ADQ.lowN = 0; }
  else { ADQ.lowN = Math.max(0, ADQ.lowN - 1); }
  if (ADQ.lowN > 90) {
    if (ADQ.base < 0) ADQ.base = OPTS.q;
    if (OPTS.q > 0) {
      OPTS.q--;
      ADQ.lowN = 0;
      saveOpts(); applyUiOpts(); bgSig = '';
      toast('帧率偏低 · 自动降到「' + ['低', '中', '高'][OPTS.q] + '」画质', '#ffbe3d');
    }
  } else if (ADQ.highN > 240 && ADQ.base >= 0 && OPTS.q < ADQ.base) {
    OPTS.q++;
    ADQ.highN = 0;
    saveOpts(); applyUiOpts(); bgSig = '';
    toast('帧率回稳 · 画质升回「' + ['低', '中', '高'][OPTS.q] + '」', '#8dffb8');
  }
}

/* =========================================================
   ⑤ 覆盖层 UI：外交 / 纪事
   ========================================================= */
function injectV18Css() {
  if (document.getElementById('cvgV18Css')) return;
  var css =
    '#diplo,#chron{position:absolute;inset:0;z-index:56;display:none;flex-direction:column;' +
    'padding:16px 14px calc(16px + env(safe-area-inset-bottom,0px));overflow-y:auto;' +
    'overflow-x:hidden;background:#060d0a}' +
    '#diplo.show,#chron.show{display:flex}' +
    '#diplo .capTop,#chron .capTop{font:700 8px/1 ui-monospace,Menlo,monospace;' +
    'letter-spacing:.24em;color:#4f7d68;margin:0 0 8px}' +
    '#diplo h2,#chron h2{font-size:18px;font-weight:900;letter-spacing:.14em;margin:0 0 6px;color:#f2fff8}' +
    '#diplo .rsBtn,#chron .rsBtn{width:100%;height:44px;border-radius:2px;border:none;' +
    'margin-top:14px;cursor:pointer;font:800 13px/1 inherit;letter-spacing:.1em;color:#04140c;' +
    'background:linear-gradient(180deg,#4ce88c,#26b866)}' +
    '.dipCard{border-radius:2px;padding:9px;margin:0 0 7px;border:1px solid rgba(255,255,255,.1);' +
    'background:rgba(255,255,255,.03)}' +
    '.dipTop{display:flex;align-items:center;gap:7px;margin:0 0 5px}' +
    '.dipTop i{width:9px;height:9px;border-radius:1px;display:block;flex:0 0 auto}' +
    '.dipTop b{font-size:13px;color:#eafff3}' +
    '.dipTop span{margin-left:auto;font:800 10px/1 ui-monospace,Menlo,monospace}' +
    '.dipMeta{font:700 9.5px/1.6 ui-monospace,Menlo,monospace;color:#8fa9a0;margin:0 0 6px}' +
    '.dipFat{height:3px;border-radius:2px;background:rgba(255,255,255,.09);margin:0 0 7px;overflow:hidden}' +
    '.dipFat i{display:block;height:100%;background:linear-gradient(90deg,#ffbe3d,#ff5c7a)}' +
    '.dipBtns{display:flex;gap:5px}' +
    '.dipBtns button{flex:1 1 0;height:32px;border-radius:2px;cursor:pointer;' +
    'font:800 11px/1 inherit;border:1px solid rgba(62,224,127,.3);background:rgba(62,224,127,.09);' +
    'color:#c8f7dd}' +
    '.dipBtns button:disabled{opacity:.34;cursor:default}' +
    '.dipBtns button.warn{border-color:rgba(255,92,122,.4);background:rgba(255,92,122,.1);color:#ffb3bb}' +
    '.chrSum{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:0 0 10px}' +
    '.chrSum div{border-radius:2px;padding:6px;border:1px solid rgba(62,224,127,.2);' +
    'background:rgba(62,224,127,.05);font:700 8.5px/1.3 ui-monospace,Menlo,monospace;color:#7d9a8c}' +
    '.chrSum b{display:block;font:800 15px/1.2 ui-monospace,Menlo,monospace;color:#eafff2;margin-top:2px}' +
    '.achGrid{display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin:0 0 12px}' +
    '.achCell{border-radius:2px;padding:6px;border:1px solid rgba(255,255,255,.08);' +
    'background:rgba(255,255,255,.02);opacity:.42}' +
    '.achCell.on{border-color:rgba(255,190,61,.5);background:rgba(255,190,61,.1);opacity:1}' +
    '.achCell b{display:block;font-size:11.5px;color:#ffe9b8}' +
    '.achCell em{font:700 8.5px/1.4 ui-monospace,Menlo,monospace;color:#8fa9a0;font-style:normal}' +
    '.chrRow{display:flex;gap:7px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.05)}' +
    '.chrRow i{flex:0 0 26px;font:800 9px/1.5 ui-monospace,Menlo,monospace;color:#4f7d68;font-style:normal}' +
    '.chrRow span{font-size:10.5px;line-height:1.5;color:#cfe3d9}' +
    '@media (orientation:landscape){#diplo,#chron{padding-left:max(24px,calc((100% - 660px)/2));' +
    'padding-right:max(24px,calc((100% - 660px)/2))}}' +
    '@media (min-width:1100px){#diplo,#chron{padding-left:max(24px,calc((100% - 780px)/2));' +
    'padding-right:max(24px,calc((100% - 780px)/2))}}' +
    '.pkq{flex:1 1 0;height:26px;border-radius:2px;cursor:pointer;font:800 10px/1 inherit;' +
    'border:1px solid rgba(62,224,127,.34);background:rgba(62,224,127,.1);color:#c8f7dd}';
  var st = document.createElement('style');
  st.id = 'cvgV18Css';
  st.appendChild(document.createTextNode(css));
  document.head.appendChild(st);
}

function v18Tabs(cur) {
  var TABS = [['policy', '政策'], ['tech', '科技'], ['diplo', '外交'], ['chron', '纪事'], ['opts', '设置']];
  var h = '<div style="position:sticky;top:0;z-index:3;display:flex;gap:4px;margin:-6px 0 10px;' +
    'padding:4px 0 8px;background:linear-gradient(180deg,#060d0a 76%,rgba(6,13,10,0))">';
  TABS.forEach(function (t) {
    var on = t[0] === cur;
    h += '<button data-v18tab="' + t[0] + '" type="button" style="flex:1 1 0;height:30px;' +
      'border-radius:2px;cursor:pointer;font:800 10px/1 inherit;letter-spacing:.04em;' +
      'border:1px solid ' + (on ? 'rgba(62,224,127,.55)' : 'rgba(255,255,255,.12)') + ';' +
      'background:' + (on ? 'rgba(62,224,127,.16)' : 'rgba(255,255,255,.035)') + ';' +
      'color:' + (on ? '#c8f7dd' : '#8fa9a0') + '">' + t[1] + '</button>';
  });
  h += '<button data-v18tab="close" type="button" style="flex:0 0 auto;width:38px;height:30px;' +
    'border-radius:2px;cursor:pointer;font:800 12px/1 inherit;border:1px solid rgba(255,255,255,.14);' +
    'background:rgba(255,255,255,.03);color:#8fa9a0">✕</button></div>';
  return h;
}
function v18BindTabs(el) {
  Array.prototype.forEach.call(el.querySelectorAll('[data-v18tab]'), function (b) {
    b.onclick = function () {
      var k = b.getAttribute('data-v18tab');
      if (k === 'close') { window.closeAllPanels(); sfx('tap'); return; }
      if (k === 'policy') { openPolicy(); return; }
      if (k === 'tech') { openTech(); return; }
      if (k === 'opts') { openOpts(); return; }
      if (k === 'diplo') { openDiplo(); return; }
      openChron();
    };
  });
}
function v18BuildPanels() {
  if (document.getElementById('diplo')) return;
  var st = document.getElementById('stage');
  if (!st) return;
  var mk = function (id, cap, h2, note, body, btn) {
    var d = document.createElement('div');
    d.id = id;
    d.innerHTML = '<div class="v18Tabs"></div>' +
      '<div class="capTop">' + cap + '</div><h2>' + h2 + '</h2>' +
      '<p class="ovNote">' + note + '</p>' +
      '<div id="' + body + '"></div>' +
      '<button class="rsBtn" id="' + btn + '" type="button">回战场</button>';
    st.appendChild(d);
    var b = document.getElementById(btn);
    if (b) b.onclick = function () { window.closeAllPanels(); sfx('tap'); };
    return d;
  };
  mk('diplo', '外交 · 使节厅', '外交',
    '停战与附庸都要花金币，能不能谈成看对方的战争疲劳和强弱。附庸每回合进贡，双方互不攻击（你可以随时解除）。',
    'dipBody', 'dipClose');
  mk('chron', '战史 · 纪事', '战役纪事',
    '时间线取自本局战报日志；成就存本机，跨局累计。',
    'chrBody', 'chrClose');
}
function showV18(id) {
  var el = document.getElementById(id);
  if (!el) return;
  window.closeAllPanels();
  var bar = el.querySelector('.v18Tabs');
  if (bar) { bar.innerHTML = v18Tabs(id); v18BindTabs(bar); }
  el.classList.add('show');
  el.scrollTop = 0;
  sfx('open');
  document.body.classList.add('panel-open');
}
function openDiplo() { if (!S) { toast('先开一局', '#ff9ea1'); return; } renderDip(); showV18('diplo'); }
function openChron() { if (!S) { toast('先开一局', '#ff9ea1'); return; } renderChron(); showV18('chron'); }

function renderDip() {
  var box = document.getElementById('dipBody');
  if (!box) return;
  if (!S) { box.innerHTML = ''; return; }
  extSync();
  var me = v18Me(), h = '';
  var mine = v18ProvN(me.id), myT = v18TroopN(me.id);
  h += '<div class="chrSum"><div>我方版图<b>' + mine + ' 省</b></div>' +
    '<div>我方兵力<b>' + myT + '</b></div><div>金币<b>' + Math.round(me.gold) + '✦</b></div></div>';
  var any = false;
  S.factions.forEach(function (f, i) {
    if (f.isPlayer || !f.alive) return;
    any = true;
    var dn = dipName(f);
    var pc = peacePrice(f), vc = vassalPrice(f);
    var okP = f.truce > 0 || f.vassal;
    var okV = f.vassal || !canVassal(f);
    h += '<div class="dipCard">' +
      '<div class="dipTop"><i style="background:' + f.color + '"></i><b>' + esc(f.name) + '</b>' +
      '<span style="color:' + dn[1] + '">' + dn[0] + '</span></div>' +
      '<div class="dipMeta">' + v18ProvN(f.id) + ' 省 · 兵 ' + v18TroopN(f.id) + ' · 金币 ' +
      Math.round(f.gold) + '✦' + (f.vassal ? ' · 每回合进贡 ' + tributeOf(f) + '✦' : '') +
      ' · 停战成功率 ' + (f.truce > 0 || f.vassal ? '—' : peaceChance(f) + '%') + '</div>' +
      '<div class="dipFat"><i style="width:' + Math.round(f.fatigue || 0) + '%"></i></div>' +
      '<div class="dipBtns">' +
      '<button data-dip="peace" data-i="' + i + '"' + (okP ? ' disabled' : '') + '>停战 ' + pc + '✦</button>' +
      '<button data-dip="vassal" data-i="' + i + '"' + (okV ? ' disabled' : '') + '>附庸 ' + vc + '✦</button>' +
      '<button class="warn" data-dip="breach" data-i="' + i + '"' +
      ((f.vassal || f.truce > 0) ? '' : ' disabled') + '>解除</button>' +
      '</div></div>';
  });
  if (!any) h += '<div class="polEmpty">没有活着的对手了。</div>';
  box.innerHTML = h;
  Array.prototype.forEach.call(box.querySelectorAll('[data-dip]'), function (b) {
    b.onclick = function () {
      var i = parseInt(b.getAttribute('data-i'), 10), k = b.getAttribute('data-dip');
      if (k === 'peace') doPeace(i);
      else if (k === 'vassal') doVassal(i);
      else doBreach(i);
    };
  });
}

function renderChron() {
  var box = document.getElementById('chrBody');
  if (!box) return;
  if (!S) { box.innerHTML = ''; return; }
  achTick();
  var me = v18Me(), st = S.stat || {};
  var mine = v18ProvN(me.id), all = S.provs.length;
  var vas = 0;
  S.factions.forEach(function (f) { if (!f.isPlayer && f.vassal) vas++; });
  var h = '<div class="chrSum">' +
    '<div>回合<b>' + S.turn + '</b></div>' +
    '<div>版图<b>' + mine + '/' + all + '</b></div>' +
    '<div>胜 / 败<b>' + (st.wins || 0) + ' / ' + (st.loses || 0) + '</b></div>' +
    '<div>金币峰值<b>' + (st.peakGold || 0) + '✦</b></div>' +
    '<div>修路<b>' + (st.roads || 0) + ' 条</b></div>' +
    '<div>附庸<b>' + vas + ' 家</b></div></div>';
  var got = achLoad();
  h += '<div class="rHd">成就 ' + got.length + '/' + ACHS.length + '</div><div class="achGrid">';
  ACHS.forEach(function (a) {
    var on = got.indexOf(a.id) >= 0;
    h += '<div class="achCell' + (on ? ' on' : '') + '"><b>' + (on ? '★ ' : '☆ ') + a.n + '</b>' +
      '<em>' + a.d + '</em></div>';
  });
  h += '</div><div class="rHd">时间线</div>';
  var log = (S.log || []).slice(-60).reverse();
  if (!log.length) h += '<div class="polEmpty">还没有战事记录。</div>';
  log.forEach(function (e) {
    h += '<div class="chrRow"><i>' + e.t + '</i><span' +
      (e.c ? ' style="color:' + e.c + '"' : '') + '>' + esc(e.x) + '</span></div>';
  });
  box.innerHTML = h;
}

/* ---------- 覆盖面板开关的接管 ---------- */
var _closeAll18 = window.closeAllPanels;
window.closeAllPanels = function () {
  _closeAll18();
  ['diplo', 'chron'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.classList.remove('show');
  });
};
var _anyOpen18 = window.anyPanelOpen;
window.anyPanelOpen = function () {
  var mineOpen = ['diplo', 'chron'].some(function (id) {
    var el = document.getElementById(id);
    return el && el.classList.contains('show');
  });
  return mineOpen || _anyOpen18();
};

/* ---------- 快捷条：加两个按钮 ---------- */
function v18Quick() {
  var q = document.getElementById('quick');
  if (!q || document.getElementById('btnDiplo')) return;
  var mk = function (id, txt) {
    var b = document.createElement('button');
    b.id = id; b.type = 'button'; b.textContent = txt;
    q.appendChild(b);
    return b;
  };
  mk('btnDiplo', '外交').onclick = function () { openDiplo(); haptic(8); };
  mk('btnChron', '纪事').onclick = function () { openChron(); haptic(8); };
}

/* =========================================================
   流程接钩
   ========================================================= */
/* 回合开始：补给结算 + 外交疲劳/停战递减 + 附庸进贡 */
function extTurn() {
  if (!S || S.over) return;
  extSync();
  var me = v18Me();
  applySupply();
  S.factions.forEach(function (f) {
    if (!f.isPlayer) {
      if (f.truce > 0 && f.truce < 999) f.truce--;
      f.fatigue = Math.max(0, (f.fatigue || 0) - 2);
    }
  });
  var inc = 0;
  S.factions.forEach(function (f) {
    if (f.isPlayer || !f.alive || !f.vassal) return;
    var pay = tributeOf(f);
    if (f.gold < pay) pay = Math.max(0, Math.round(f.gold));
    f.gold -= pay;
    inc += pay;
  });
  if (inc > 0 && me && me.alive) {
    me.gold += inc;
    toast('附庸进贡 +' + inc + '✦', '#ffd54f');
    logEvent('dip', '附庸进贡 +' + inc + '✦', '#ffd54f');
  }
  achTick();
}
var _newTurn18 = window.newTurn;
window.newTurn = function () {
  _newTurn18();
  extTurn();
};
var _endTurn18 = window.endTurn;
window.endTurn = function () {
  var r = _endTurn18();
  if (S && !S.over) achTick();
  return r;
};

/* 战斗：停战/附庸挡住 + 战争疲劳 + 纪事 */
var _res18 = window.resolveAttack;
window.resolveAttack = function (src, dst) {
  if (!S || S.over) return _res18(src, dst);
  extSync();
  if (src && dst && src.owner !== dst.owner) {
    var a = factionOf(src.owner), d = factionOf(dst.owner);
    var block = null;
    if (a && d) {
      if (a.isPlayer && d.vassal) block = d.name + ' 已是附庸，先解除再说';
      else if (d.isPlayer && a.vassal) block = a.name + ' 是附庸，不会对你动手';
      else if (a.isPlayer && d.truce > 0) block = '与 ' + d.name + ' 停战中';
      else if (d.isPlayer && a.truce > 0) block = '与 ' + a.name + ' 停战中';
    }
    if (block) { toast(block, '#ffbe3d'); haptic(12); return false; }
    if (a && !a.isPlayer) a.fatigue = Math.min(100, (a.fatigue || 0) + 4);
    if (d && !d.isPlayer) d.fatigue = Math.min(100, (d.fatigue || 0) + 5);
  }
  var before = dst ? dst.owner : null;
  var r = _res18(src, dst);
  if (r && dst && before !== dst.owner) {
    var me = v18Me();
    if (me && dst.owner === me.id) S.chron.push({ t: S.turn, x: '拿下 ' + dst.name });
  }
  if (S) achTick();
  return r;
};

/* AI：附庸只进贡不进攻；停战期攻击性归零 */
var _ai18 = window.aiPlay;
window.aiPlay = function (id) {
  if (!S) return;
  extSync();
  var f = factionOf(id);
  if (!f) return _ai18(id);
  if (f.vassal) return;
  var saved = f.aggro;
  if (f.truce > 0) f.aggro = 0;
  try { return _ai18(id); } finally { f.aggro = saved; }
};

/* 修路计数 */
var _road18 = window.buildRoad;
window.buildRoad = function (p, F) {
  var r = _road18(p, F);
  if (r && S && S.stat) S.stat.roads = (S.stat.roads || 0) + 1;
  return r;
};

/* 存档带上外交与纪事 */
var _snap18 = window.snapshot;
window.snapshot = function () {
  var d = _snap18();
  if (d && S) {
    d.ext = {
      chron: (S.chron || []).slice(-40),
      dp: S.factions.map(function (f) {
        return { t: f.truce || 0, v: !!f.vassal, fa: f.fatigue || 0 };
      })
    };
  }
  return d;
};
var _rest18 = window.restore2;
window.restore2 = function (d) {
  _rest18(d);
  if (!S || !d) return;
  S.chron = d.chron || (d.ext && d.ext.chron) || [];
  var dp = (d.ext && d.ext.dp) || [];
  S.factions.forEach(function (f, i) {
    var x = dp[i];
    if (!x) return;
    f.truce = x.t || 0;
    f.vassal = !!x.v;
    f.fatigue = x.fa || 0;
  });
  extSync();
};

/* ---------- 绘制：断粮标记 + 帧率采样 ---------- */
var _draw18 = window.draw;
window.draw = function () {
  var now = (window.performance && performance.now) ? performance.now() : Date.now();
  _draw18();
  if (ADQ.last) {
    var dt = now - ADQ.last;
    if (dt > 0 && dt < 400) {
      var inst = 1000 / dt;
      ADQ.fps = ADQ.fps * 0.9 + inst * 0.1;
    }
  }
  ADQ.last = now;
  if (S && !S.over && ADQ.n++ % 30 === 0) adqTick();
  if (!S || !ctx) return;
  var me = v18Me();
  if (!me || S.over) return;
  ctx.save();
  ctx.setTransform(SX * VIEW.z, 0, 0, SY * VIEW.z, -VIEW.ox * SX * VIEW.z, -VIEW.oy * SY * VIEW.z);
  var s = T.s;
  for (var i = 0; i < S.provs.length; i++) {
    var p = S.provs[i];
    if (p.owner !== me.id || p.sup !== false) continue;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,92,122,.78)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, s * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,92,122,.92)';
    ctx.font = '700 11px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('断', p.pos.x - s * 0.52, p.pos.y + s * 0.5);
    ctx.restore();
  }
  ctx.restore();
};

/* ---------- 长按地块：加补给行 + 三个快捷按钮 ---------- */
var _peek18 = window.peekProvince;
window.peekProvince = function (p, cx, cy) {
  if (_peek18) _peek18(p, cx, cy);
  var box = document.getElementById('peek');
  if (!box || !p || !S || S.over || S.phase !== 'player') return;
  var me = v18Me();
  if (!me || p.owner !== me.id) return;
  var supTxt = p.sup === false
    ? '<b style="color:#ff9ea1">断粮 · 每回合损兵</b>'
    : '<b style="color:#8dffb8">在补给网</b>';
  box.innerHTML += '<div class="pkRow"><span>补给</span>' + supTxt + '</div>' +
    '<div style="display:flex;gap:4px;margin-top:6px">' +
    '<button class="pkq" type="button" data-qk="rec">征兵</button>' +
    '<button class="pkq" type="button" data-qk="road">修路</button>' +
    '<button class="pkq" type="button" data-qk="wk">工事</button></div>';
  Array.prototype.forEach.call(box.querySelectorAll('[data-qk]'), function (b) {
    b.onclick = function (ev) {
      try { ev.stopPropagation(); } catch (e) { /* 忽略 */ }
      var k = b.getAttribute('data-qk'), F = v18Me(), done = false;
      if (k === 'rec') done = recruit2(p, 'inf');
      else if (k === 'road') done = buildRoad2(p, F);
      else done = buildWorks2(p, F);
      if (!done) toast('这一步做不了（金币/条件不够）', '#ff9ea1');
      box.classList.remove('show');
      renderTop(); renderPanel(); saveGame();
    };
  });
  clearTimeout(box._t);
  box._t = setTimeout(function () { box.classList.remove('show'); }, 4600);
};

/* ---------- 双击征兵 ---------- */
var TAP = { x: 0, y: 0, t: 0, mv: 0 };
var DTAP = { t: 0, id: null };
window.addEventListener('pointerdown', function (ev) {
  if (ev.target !== cvs) { TAP.t = 0; return; }
  TAP.x = ev.clientX; TAP.y = ev.clientY; TAP.t = Date.now(); TAP.mv = 0;
}, true);
window.addEventListener('pointermove', function (ev) {
  if (!TAP.t) return;
  var dx = ev.clientX - TAP.x, dy = ev.clientY - TAP.y;
  if (dx * dx + dy * dy > 260) TAP.mv = 1;
}, true);
window.addEventListener('pointerup', function (ev) {
  if (!TAP.t) return;
  var ok = !TAP.mv && Date.now() - TAP.t < 700;
  TAP.t = 0;
  if (!ok || !S || S.over || S.phase !== 'player') return;
  if (ev.target !== cvs) return;
  if (Object.keys(PTS).length > 0) return;
  var mp = mapXY(ev.clientX, ev.clientY);
  if (!mp) return;
  var hx = pixelToHex(mp.x, mp.y), p = provAt(hx.q, hx.r);
  if (!p) return;
  var me = v18Me();
  if (!me || p.owner !== me.id) return;
  var now = Date.now();
  if (DTAP.id === p.id && now - DTAP.t < 340) {
    DTAP.t = 0; DTAP.id = null;
    if (recruit2(p, 'inf')) toast('双击征兵 · ' + p.name, '#4fc3f7');
    return;
  }
  DTAP.t = now; DTAP.id = p.id;
}, true);

/* ---------- 启动 ---------- */
(function v18Boot() {
  injectV18Css();
  v18BuildPanels();
  v18Quick();
  extSync();
  if (S) achTick();
  var bs = document.getElementById('btnStart');
  var bc = document.getElementById('btnContinue');
  if (bs) {
    var oldS = bs.onclick;
    bs.onclick = function (ev) {
      if (oldS) oldS.call(bs, ev);
      extSync(); S.chron = []; achTick();
    };
  }
  if (bc) {
    var oldC = bc.onclick;
    bc.onclick = function (ev) {
      if (oldC) oldC.call(bc, ev);
      extSync(); achTick();
    };
  }
})();
