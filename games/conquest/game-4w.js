/* =========================================================
   铁与旗 · 极简征服  v2.2.0 内容扩展层 3（game-4w.js）
   加载顺序：4d → 4z → 4y → 4x → 4w
   本层内容：
   ① 10 种建筑都能「强化」：再花一次钱把原建筑换成 ·强 版（效果约 2.3 倍）
   ② 科技 23 → 28：五系各补一层，且这一层要「两系交叉」才解锁
   ③ 两种新建筑（大仓 / 军需库）要交叉科技到了才能建
   ========================================================= */
(function () {
  if (window.__cgw) return;

  /* ---------------- ① 强化版建筑 ---------------- */
  var UP = {
    farm:    { key: 'farm_2',    name: '农场·强', cost: 8,  tag: '作物 +3 粮' },
    pasture: { key: 'pasture_2', name: '牧场·强', cost: 12, tag: '牲畜 +8 粮' },
    house:   { key: 'house_2',   name: '房子·强', cost: 10, tag: '人口 +8 / 城市 +14' },
    factory: { key: 'factory_2', name: '工厂·强', cost: 20, tag: '物资 +2 · 仅城市' },
    mill:    { key: 'mill_2',    name: '磨坊·强', cost: 10, tag: '粮食 +5' },
    bazaar:  { key: 'bazaar_2',  name: '集市·强', cost: 14, tag: '税 +5' },
    tower:   { key: 'tower_2',   name: '瞭望塔·强', cost: 12, tag: '守备 +12%' },
    armory:  { key: 'armory_2',  name: '武库·强', cost: 18, tag: '攻击 +12% · 仅城市' },
    barrack: { key: 'barrack_2', name: '兵营·强', cost: 16, tag: '兵上限 +5 · 仅城市' },
    well:    { key: 'well_2',    name: '水井·强', cost: 8,  tag: '人口上限 +5' }
  };
  for (var u in UP) if (!window.BLD[UP[u].key]) window.BLD[UP[u].key] = UP[u];

  /* ---------------- ③ 交叉科技解锁的新建筑 ---------------- */
  var GATED = {
    granary: { name: '大仓', cost: 12, tag: '粮 +3 · 税 +1', reqTech: ['civ_census', 'tec_canal'] },
    depot:   { name: '军需库', cost: 14, cityOnly: true, tag: '兵上限 +3 · 守备 +4%', reqTech: ['mil_ram', 'tec_legion'] }
  };
  for (var g in GATED) {
    if (!window.BLD[g]) window.BLD[g] = GATED[g];
    if (window.BLD_LIST.indexOf(g) < 0) window.BLD_LIST.push(g);
  }

  function cnt(p, key) {
    try { return p && p.blds ? window.bldCount(p, key) : 0; } catch (e) { return 0; }
  }
  function owns(id) { return !!(S && S.tech && S.tech.indexOf(id) >= 0); }
  function gateOpen(key) {
    var b = window.BLD[key];
    if (!b || !b.reqTech) return true;
    for (var i = 0; i < b.reqTech.length; i++) if (!owns(b.reqTech[i])) return false;
    return true;
  }

  /* 强化建筑的产出 / 加成 */
  var _food2 = window.foodOfProv;
  if (typeof _food2 === 'function') {
    window.foodOfProv = function (p) {
      var v = _food2.apply(null, arguments);
      try {
        v += cnt(p, 'farm_2') * 3 + cnt(p, 'pasture_2') * 8 + cnt(p, 'mill_2') * 5 + cnt(p, 'granary') * 3;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _inc2 = window.incomeOf;
  if (typeof _inc2 === 'function') {
    window.incomeOf = function (facId) {
      var v = _inc2.apply(null, arguments);
      try {
        if (S && S.provs) {
          S.provs.forEach(function (p) {
            if (p.owner === facId) v += cnt(p, 'bazaar_2') * 5 + cnt(p, 'granary') * 1;
          });
        }
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _pc2 = window.popCapOf;
  if (typeof _pc2 === 'function') {
    window.popCapOf = function (p) {
      var v = _pc2.apply(null, arguments);
      try {
        v += cnt(p, 'well_2') * 5 + cnt(p, 'house_2') * (p && p.kind === 'city' ? 14 : 8);
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _dp3 = window.defPower;
  if (typeof _dp3 === 'function') {
    window.defPower = function (p) {
      var v = _dp3.apply(null, arguments);
      try {
        var n = cnt(p, 'tower_2');
        if (n) v *= (1 + 0.12 * n);
        if (cnt(p, 'depot')) v *= 1.04;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _ap3 = window.atkPower;
  if (typeof _ap3 === 'function') {
    window.atkPower = function (p, dst) {
      var v = _ap3.apply(null, arguments);
      try {
        var n = cnt(p, 'armory_2');
        if (n) v *= (1 + 0.12 * n);
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _tc3 = window.troopCap;
  if (typeof _tc3 === 'function') {
    window.troopCap = function (p) {
      var v = _tc3.apply(null, arguments);
      try { v += cnt(p, 'barrack_2') * 5 + cnt(p, 'depot') * 3; } catch (e) { /* 忽略 */ }
      return v;
    };
  }

  /* 强化动作：把一座普通建筑换成 ·强 版，不额外占槽位 */
  function upgradeBld(p, key, F) {
    var u = UP[key];
    if (!u || !p || !F) return false;
    if (p.owner !== F.id) return false;
    if (cnt(p, key) < 1) return false;
    if (cnt(p, u.key) > 0) return false;
    var base = window.BLD[key];
    if (base && base.cityOnly && p.kind !== 'city') return false;
    if ((F.gold || 0) < u.cost) return false;
    var i = (p.blds || []).indexOf(key);
    if (i < 0) return false;
    F.gold -= u.cost;
    p.blds.splice(i, 1);
    p.blds.push(u.key);
    p.flash = 0.35;
    try {
      addFx('text', { text: '▲ ' + u.name, color: '#ffd54f', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true });
    } catch (e) { /* 忽略 */ }
    try { sfx('build'); } catch (e) { /* 忽略 */ }
    return true;
  }

  /* 面板：补强化按钮 + 变体 chips + 未解锁建筑置灰 */
  function selProv() {
    if (!S || !S.sel) return null;
    for (var i = 0; i < S.provs.length; i++) if (S.provs[i].id === S.sel) return S.provs[i];
    return null;
  }
  function patchPanel() {
    var p = selProv();
    var me = S && S.factions ? S.factions[0] : null;
    if (!p || !me || p.owner !== me.id || S.over) return;
    var grid = document.querySelector('.bGrid');
    var terra = document.querySelector('.terra');
    /* 变体 chip */
    if (terra && !terra.querySelector('[data-zupchip]')) {
      var frag = '';
      for (var k in UP) {
        var n = cnt(p, UP[k].key);
        if (n) frag += '<div class="tchip grad" data-zupchip="1">' + UP[k].name + (n > 1 ? '×' + n : '') + '</div>';
      }
      if (frag) terra.insertAdjacentHTML('beforeend', frag);
    }
    if (!grid) return;
    /* 未解锁建筑：置灰 + 改文案 */
    Array.prototype.forEach.call(grid.querySelectorAll('.bb[data-b]'), function (b) {
      var key = b.getAttribute('data-b');
      if (gateOpen(key)) return;
      b.disabled = true;
      var span = b.querySelector('span');
      if (span) span.textContent = window.BLD[key].name + '（需科技）';
      b.setAttribute('data-gated', '1');
    });
    /* 强化按钮 */
    if (grid.querySelector('[data-up]')) return;
    var html = '';
    for (var key in UP) {
      var bt = window.BLD[key];
      if (!bt) continue;
      if (cnt(p, key) < 1 || cnt(p, UP[key].key) > 0) continue;
      var can = (me.gold || 0) >= UP[key].cost;
      html += '<button class="bb up" data-up="' + key + '" ' + (can ? '' : 'disabled') +
        ' style="border-color:rgba(255,213,79,.42)"><span>' + bt.name + '+</span><b>' + UP[key].cost + '✦</b></button>';
    }
    if (html) grid.insertAdjacentHTML('beforeend', html);
    Array.prototype.forEach.call(grid.querySelectorAll('[data-up]'), function (b) {
      b.onclick = function () {
        var key = b.getAttribute('data-up');
        if (upgradeBld(p, key, me)) {
          try { toast(UP[key].name + ' 强化完成', '#ffd54f'); } catch (e) { /* 忽略 */ }
          try { renderTop(); } catch (e) { /* 忽略 */ }
          try { renderPanel(); } catch (e) { /* 忽略 */ }
          try { saveGame(); } catch (e) { /* 忽略 */ }
        } else {
          try { toast('强化失败（金币不足或槽位不符）', '#ff9ea1'); } catch (e) { /* 忽略 */ }
          try { sfx('fail'); } catch (e) { /* 忽略 */ }
        }
      };
    });
  }
  var _rp3 = window.renderPanel;
  if (typeof _rp3 === 'function') {
    window.renderPanel = function () {
      var r = _rp3.apply(null, arguments);
      try { patchPanel(); } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- ② 科技第 5 层（23 → 28，两系交叉） ---------------- */
  var L5 = [
    { id: 'tec_army', br: '兵力', row: 5, name: '军政一体', cost: 85, mat: 6, req: 'tec_legion', req2: 'civ_census',
      desc: '兵上限 +1，全军攻击 +5%', eff: {}, z: { cap: 1, atkAll: 0.05 } },
    { id: 'tec_mint', br: '经济', row: 5, name: '铸币', cost: 80, mat: 2, req: 'tec_debt', req2: 'tec_bank',
      desc: '每回合 +4✦，卖粮 ×1.15', eff: { goldTurn: 4, sellMul: 1.15 } },
    { id: 'tec_aqua', br: '工程', row: 5, name: '水利', cost: 85, mat: 4, req: 'tec_canal', req2: 'civ_census',
      desc: '所有省产粮 +2，修路再 −30%', eff: { foodAdd: 2, roadMul: 0.7 } },
    { id: 'civ_law', br: '民政', row: 4, name: '律令', cost: 70, mat: 2, req: 'civ_census', req2: 'tec_debt',
      desc: '守备 +6%，将领战功 +1', eff: {}, z: { defAll: 0.06, genXP: 1 } },
    { id: 'mil_art', br: '军略', row: 4, name: '兵法', cost: 75, mat: 3, req: 'mil_ram', req2: 'tec_legion',
      desc: '攻击 +8%，围城只需 2 回合', eff: {}, z: { atkAll: 0.08, siegeFast: 1 } }
  ];
  for (var i = 0; i < L5.length; i++) {
    var has = false;
    for (var j = 0; j < window.TECHS.length; j++) if (window.TECHS[j].id === L5[i].id) has = true;
    if (!has) window.TECHS.push(L5[i]);
  }
  function techById(id) {
    for (var i = 0; i < window.TECHS.length; i++) if (window.TECHS[i].id === id) return window.TECHS[i];
    return null;
  }
  var _bt = window.buyTech;
  if (typeof _bt === 'function') {
    window.buyTech = function (id) {
      try {
        var t = techById(id);
        if (t && t.req2 && !owns(t.req2)) {
          var n2 = techById(t.req2);
          if (typeof toast === 'function') toast('还差「' + (n2 ? n2.name : t.req2) + '」', '#ff9ea1');
          return false;
        }
      } catch (e) { /* 忽略 */ }
      return _bt.apply(null, arguments);
    };
  }
  /* 面板：把「需先研」提示补成两系交叉 */
  var _rt = window.renderTech;
  if (typeof _rt === 'function') {
    window.renderTech = function () {
      var r = _rt.apply(null, arguments);
      try {
        var box = document.getElementById('techGrid');
        if (!box) return r;
        for (var i = 0; i < window.TECHS.length; i++) {
          var t = window.TECHS[i];
          if (!t.req2) continue;
          var a = techById(t.req), b2 = techById(t.req2);
          if (!a || !b2) continue;
          var from = '需先研「' + a.name + '」';
          var to = '需先研「' + a.name + '」+「' + b2.name + '」';
          if (box.innerHTML.indexOf(from) >= 0) box.innerHTML = box.innerHTML.split(from).join(to);
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- 版本号 ---------------- */
  try {
    if (window.__cg) window.__cg.version = '2.2.0';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.2.0';
    if (!document.getElementById('cvgWCss')) {
      var st = document.createElement('style');
      st.id = 'cvgWCss';
      st.appendChild(document.createTextNode('.tchip.grad{background:rgba(255,213,79,.16);border-color:rgba(255,213,79,.45);color:#ffe082}'));
      document.head.appendChild(st);
    }
  } catch (e) { /* 忽略 */ }

  window.__cgw = {
    UP: UP, GATED: GATED, L5: L5, upgradeBld: upgradeBld,
    upCost: function (key) { return UP[key] ? UP[key].cost : 0; },
    techCount: function () { return window.TECHS.length; },
    gateOpen: gateOpen
  };
})();
