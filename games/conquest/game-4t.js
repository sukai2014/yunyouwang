/* =========================================================
   铁与旗 · 极简征服  v2.4.0 内容扩展层 6（game-4t.js）
   加载顺序：4d → 4z → 4y → 4x → 4w → 4v → 4u → 4t → 4s
   本层内容：省份经营三件事（开垦 / 招抚 / 设卡），都是永久投资
   ========================================================= */
(function () {
  if (window.__cgt) return;

  var FARM_COST = 6, FARM_MAX = 3;
  var POP_COST = 8;
  var GATE_COST = 5, GATE_MAX = 3;

  function selProv() {
    try {
      if (!S || !S.sel) return null;
      for (var i = 0; i < S.provs.length; i++) if (S.provs[i].id === S.sel) return S.provs[i];
    } catch (e) { /* 忽略 */ }
    return null;
  }
  function me() {
    try { return S && S.factions ? S.factions[0] : null; } catch (e) { return null; }
  }
  function lvl(p, k) { return (p && p[k] && p[k] > 0) ? Math.min(k === 'fert' ? FARM_MAX : GATE_MAX, p[k]) : 0; }

  var _food = window.foodOfProv;
  if (typeof _food === 'function') {
    window.foodOfProv = function (p) {
      var v = _food.apply(null, arguments);
      try { v += lvl(p, 'fert'); } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _dp = window.defPower;
  if (typeof _dp === 'function') {
    window.defPower = function (p) {
      var v = _dp.apply(null, arguments);
      try { var n = lvl(p, 'gate'); if (n) v *= (1 + 0.05 * n); } catch (e) { /* 忽略 */ }
      return v;
    };
  }

  function openFarm(p, f) {
    if (!p || !f || p.owner !== f.id) return false;
    if (lvl(p, 'fert') >= FARM_MAX) { toast('这块地已开到顶（' + FARM_MAX + ' 级）', '#ff9ea1'); return false; }
    if ((f.gold || 0) < FARM_COST) { toast('金币不够（需 ' + FARM_COST + '✦）', '#ff9ea1'); return false; }
    f.gold -= FARM_COST;
    p.fert = lvl(p, 'fert') + 1;
    p.flash = 0.35;
    try { addFx('text', { text: '开垦 +1 粮', color: '#8dffb8', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true }); } catch (e) { /* 忽略 */ }
    try { sfx('build'); } catch (e) { /* 忽略 */ }
    return true;
  }
  function openPop(p, f) {
    if (!p || !f || p.owner !== f.id) return false;
    var cap = 0;
    try { cap = popCapOf(p); } catch (e) { /* 忽略 */ }
    if ((p.pop || 0) + 3 > cap) { toast('人口已接近上限（' + cap + '），先造房子', '#ff9ea1'); return false; }
    if ((f.gold || 0) < POP_COST) { toast('金币不够（需 ' + POP_COST + ' ✦）', '#ff9ea1'); return false; }
    f.gold -= POP_COST;
    p.pop = (p.pop || 0) + 3;
    p.flash = 0.35;
    try { addFx('text', { text: '招抚 +3 人口', color: '#4fc3f7', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true }); } catch (e) { /* 忽略 */ }
    try { sfx('build'); } catch (e) { /* 忽略 */ }
    return true;
  }
  function openGate(p, f) {
    if (!p || !f || p.owner !== f.id) return false;
    if (lvl(p, 'gate') >= GATE_MAX) { toast('关防已到顶（' + GATE_MAX + ' 级）', '#ff9ea1'); return false; }
    if ((f.gold || 0) < GATE_COST) { toast('金币不够（需 ' + GATE_COST + ' ✦）', '#ff9ea1'); return false; }
    f.gold -= GATE_COST;
    p.gate = lvl(p, 'gate') + 1;
    p.flash = 0.35;
    try { addFx('text', { text: '设卡 守备 +5%', color: '#ff8a80', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true }); } catch (e) { /* 忽略 */ }
    try { sfx('build'); } catch (e) { /* 忽略 */ }
    return true;
  }

  function patch() {
    var p = selProv(), f = me();
    if (!p || !f || p.owner !== f.id || S.over) return;
    var terra = document.querySelector('.terra');
    if (terra && !terra.querySelector('[data-ztchip]')) {
      var frag = '';
      if (lvl(p, 'fert')) frag += '<div class="tchip" data-ztchip="1" style="color:#8dffb8;border-color:#8dffb866">开垦 ' + lvl(p, 'fert') + '/' + FARM_MAX + '</div>';
      if (lvl(p, 'gate')) frag += '<div class="tchip" data-ztchip="1" style="color:#ff8a80;border-color:#ff8a8066">关防 ' + lvl(p, 'gate') + '/' + GATE_MAX + '</div>';
      if (frag) terra.insertAdjacentHTML('beforeend', frag);
    }
    var grid = document.querySelector('.bGrid');
    if (!grid || grid.querySelector('[data-zt]')) return;
    var items = [
      { k: 'farm', label: '开垦', cost: FARM_COST, done: lvl(p, 'fert') >= FARM_MAX, col: 'rgba(141,255,184,.42)' },
      { k: 'pop', label: '招抚', cost: POP_COST, done: false, col: 'rgba(79,195,247,.42)' },
      { k: 'gate', label: '设卡', cost: GATE_COST, done: lvl(p, 'gate') >= GATE_MAX, col: 'rgba(255,138,128,.42)' }
    ];
    var html = items.map(function (it) {
      var can = !it.done && (f.gold || 0) >= it.cost;
      return '<button class="bb" data-zt="' + it.k + '" ' + (can ? '' : 'disabled') + ' style="border-color:' + it.col + '"><span>' +
        it.label + (it.done ? '·满' : '') + '</span><b>' + it.cost + '✦</b></button>';
    }).join('');
    grid.insertAdjacentHTML('beforeend', html);
    Array.prototype.forEach.call(grid.querySelectorAll('[data-zt]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-zt'), ok = false;
        if (k === 'farm') ok = openFarm(p, f);
        else if (k === 'pop') ok = openPop(p, f);
        else ok = openGate(p, f);
        if (ok) {
          try { renderTop(); } catch (e) { /* 忽略 */ }
          try { renderPanel(); } catch (e) { /* 忽略 */ }
          try { saveGame(); } catch (e) { /* 忽略 */ }
        } else {
          try { sfx('fail'); } catch (e) { /* 忽略 */ }
        }
      };
    });
  }
  var _rp = window.renderPanel;
  if (typeof _rp === 'function') {
    window.renderPanel = function () {
      var r = _rp.apply(null, arguments);
      try { patch(); } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  try {
    if (window.__cg) window.__cg.version = '2.4.0';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.4.0';
  } catch (e) { /* 忽略 */ }

  window.__cgt = { openFarm: openFarm, openPop: openPop, openGate: openGate, FARM_MAX: FARM_MAX, GATE_MAX: GATE_MAX };

  /* 继续拉下一层 4s（画质扩展） */
  try {
    if (!document.getElementById('sInline') && !document.getElementById('cvgSJs')) {
      var s3 = document.createElement('script');
      s3.id = 'cvgSJs';
      s3.src = 'game-4s.js?v=' + Date.now();
      document.body.appendChild(s3);
    }
  } catch (e) { /* 忽略 */ }
})();
