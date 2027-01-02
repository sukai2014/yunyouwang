/* =========================================================
   铁与旗 · 极简征服  v2.3.0 内容扩展层 4（game-4v.js）
   加载顺序：4d → 4z → 4y → 4x → 4w → 4v → 4u
   本层内容：
   ① 省特产：每块地天生带一种特产（粮乡 / 商埠 / 铁矿 / 关隘），不占建筑位，占下来就生效
   ② 天气：每回合由回合数推演（晴 / 雨 / 旱 / 雾），影响攻守与产粮
   ③ 优化：科技面板显示「已研 X / 28」，面板补特产与天气提示
   ========================================================= */
(function () {
  if (window.__cgv) return;

  /* ---------------- ① 省特产 ---------------- */
  var SPECS = [
    { key: 'grain', name: '粮乡', short: '粮', color: '#8dffb8', food: 2, tip: '产粮 +2' },
    { key: 'trade', name: '商埠', short: '商', color: '#ffd54f', tax: 1, tip: '税收 +1' },
    { key: 'iron', name: '铁矿', short: '铁', color: '#b39ddb', mat: 1, tip: '每回合物资 +1' },
    { key: 'pass', name: '关隘', short: '关', color: '#ff8a80', def: 0.10, tip: '守备 +10%' }
  ];
  function hash2(q, r) {
    var h = (q * 73856093) ^ (r * 19349663);
    h = (h ^ (h >>> 13)) * 1274126177;
    h = h ^ (h >>> 16);
    return Math.abs(h);
  }
  function specOf(p) {
    if (!p) return null;
    return SPECS[hash2(p.q || 0, p.r || 0) % SPECS.length];
  }

  /* ---------------- ② 天气 ---------------- */
  var WX = [
    { key: 'clear', name: '晴', color: '#ffe082', atk: 1, def: 1, food: 0, tip: '无影响' },
    { key: 'rain', name: '雨', color: '#7fd4ff', atk: 0.94, def: 1, food: 1, tip: '攻击 −6%，产粮 +1' },
    { key: 'drought', name: '旱', color: '#ffb74d', atk: 1, def: 1, food: -1, tip: '产粮 −1' },
    { key: 'fog', name: '雾', color: '#b0bec5', atk: 0.97, def: 1.08, food: 0, tip: '攻击 −3%，守备 +8%' }
  ];
  function wxOf(turn) {
    var t = Math.max(0, turn || 0);
    return WX[hash2(t * 7 + 3, t * 13 + 5) % WX.length];
  }
  function curWx() {
    try { return wxOf(S ? S.turn : 0); } catch (e) { return WX[0]; }
  }
  function owned(p) {
    try { return !!(S && S.factions && S.factions[0] && p && p.owner === S.factions[0].id); } catch (e) { return false; }
  }

  /* ---------------- 生效加成 ---------------- */
  var _food = window.foodOfProv;
  if (typeof _food === 'function') {
    window.foodOfProv = function (p) {
      var v = _food.apply(null, arguments);
      try {
        var sp = specOf(p);
        if (sp && sp.food) v += sp.food;
        v += curWx().food;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _inc = window.incomeOf;
  if (typeof _inc === 'function') {
    window.incomeOf = function (facId) {
      var v = _inc.apply(null, arguments);
      try {
        if (S && S.provs) {
          S.provs.forEach(function (p) {
            var sp = specOf(p);
            if (p.owner === facId && sp && sp.tax) v += sp.tax;
          });
        }
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _dp = window.defPower;
  if (typeof _dp === 'function') {
    window.defPower = function (p) {
      var v = _dp.apply(null, arguments);
      try {
        var sp = specOf(p);
        if (sp && sp.def) v *= (1 + sp.def);
        v *= curWx().def;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _ap = window.atkPower;
  if (typeof _ap === 'function') {
    window.atkPower = function (p, dst) {
      var v = _ap.apply(null, arguments);
      try { v *= curWx().atk; } catch (e) { /* 忽略 */ }
      return v;
    };
  }

  /* 铁矿省每回合给物资（上限 12）、天气写进纪事与提示 */
  var _nt = window.newTurn;
  if (typeof _nt === 'function') {
    window.newTurn = function () {
      var r = _nt.apply(null, arguments);
      try {
        var me = S && S.factions ? S.factions[0] : null;
        if (me && me.alive) {
          var n = 0;
          S.provs.forEach(function (p) {
            var sp = specOf(p);
            if (p.owner === me.id && sp && sp.mat) n++;
          });
          if (n) {
            var before = me.mat || 0;
            me.mat = Math.min(12, before + n);
            if (me.mat > before && typeof toast === 'function') toast('铁矿产出 · 物资 +' + (me.mat - before), '#b39ddb');
          }
          var w = curWx();
          if (w && w.key !== 'clear') {
            try { logEvent('wx', '第 ' + S.turn + ' 回合 · ' + w.name + ' · ' + w.tip, w.color); } catch (e) { /* 忽略 */ }
            if (typeof toast === 'function') toast(w.name + ' · ' + w.tip, w.color);
          }
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- ③ 面板注入 ---------------- */
  function selProv() {
    try {
      if (!S || !S.sel) return null;
      for (var i = 0; i < S.provs.length; i++) if (S.provs[i].id === S.sel) return S.provs[i];
    } catch (e) { /* 忽略 */ }
    return null;
  }
  function patchPanel() {
    var p = selProv();
    if (!p || !owned(p)) return;
    var terra = document.querySelector('.terra');
    if (!terra || terra.querySelector('[data-zvchip]')) return;
    var sp = specOf(p), w = curWx();
    var frag = '<div class="tchip" data-zvchip="1" style="color:' + sp.color + ';border-color:' + sp.color + '66">特产 ' + sp.name + ' · ' + sp.tip + '</div>';
    if (w) frag += '<div class="tchip" data-zvchip="1" style="color:' + w.color + ';border-color:' + w.color + '66">天气 ' + w.name + ' · ' + w.tip + '</div>';
    terra.insertAdjacentHTML('beforeend', frag);
  }
  var _rp = window.renderPanel;
  if (typeof _rp === 'function') {
    window.renderPanel = function () {
      var r = _rp.apply(null, arguments);
      try { patchPanel(); } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* 科技面板：顶部说明 + 标题进度 */
  var _rt = window.renderTech;
  if (typeof _rt === 'function') {
    window.renderTech = function () {
      var r = _rt.apply(null, arguments);
      try {
        var note = document.querySelector('#tech .ovNote');
        if (note && window.TECHS) {
          note.textContent = '五系 ' + window.TECHS.length + ' 项科技树 · 交叉科技解锁大仓与军需库 · 花金币研发（部分要物资），本局永久有效。';
        }
        var h2 = document.querySelector('#tech h2');
        if (h2) {
          var n = (S && S.tech) ? S.tech.length : 0;
          h2.textContent = '科技树 · 已研 ' + n + '/' + window.TECHS.length;
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  try {
    if (window.__cg) window.__cg.version = '2.3.1';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.3.1';
  } catch (e) { /* 忽略 */ }

  window.__cgv = { SPECS: SPECS, WX: WX, specOf: specOf, wxOf: wxOf, curWx: curWx, specCount: function () { return SPECS.length; } };
})();
