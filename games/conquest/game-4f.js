/* =========================================================
   铁与旗 · 极简征服  v1.7.0 扩展层 · 第 f 部分
   存档槽 UI / 事件绑定 / 竖屏版心 / 横屏版心 / 覆盖安装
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
/* 手机横屏 844 宽时，index.html 的 880px 上限会把单列拉到 ~790px，
   一行太长不好读；这里把内容压到 660（超宽屏 780）并居中。 */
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
