/* =========================================================
   铁与旗 · 极简征服  v2.1.0 内容扩展层 2（game-4x.js）
   加载顺序：4d → 4z → 4y → 4x（4x 最后装，包在最外层）
   本层内容：
   ① 建筑 4 → 10 种（磨坊/集市/瞭望塔/武库/兵营/水井），槽位 2/3 → 3/4
   ② 科技 18 → 23 项：五个分系各补第 4 层
   ③ 施政草案间隔 10 → 8 回合
   ④ 政策成本递增：已生效每多一项，再颁布 +10✦（面板同步显示）
   ========================================================= */
(function () {
  if (window.__cgx) return;

  /* ---------------- ① 新建筑 ---------------- */
  var NEW_BLD = {
    mill:    { name: '磨坊', cost: 5, food: 2, tag: '粮食 +2' },
    bazaar:  { name: '集市', cost: 7, tag: '税 +2' },
    tower:   { name: '瞭望塔', cost: 6, tag: '守备 +6%' },
    armory:  { name: '武库', cost: 9, cityOnly: true, tag: '攻击 +6% · 仅城市' },
    barrack: { name: '兵营', cost: 8, cityOnly: true, tag: '兵上限 +2 · 仅城市' },
    well:    { name: '水井', cost: 4, tag: '人口上限 +2' }
  };
  for (var k in NEW_BLD) {
    if (!window.BLD[k]) window.BLD[k] = NEW_BLD[k];
    if (window.BLD_LIST.indexOf(k) < 0) window.BLD_LIST.push(k);
  }
  /* 槽位放宽：乡村 2→3，城市 3→4 */
  try { window.SLOTS = { rural: 3, city: 4 }; } catch (e) { /* 忽略 */ }

  function cnt(p, key) {
    try { return p && p.blds ? window.bldCount(p, key) : 0; } catch (e) { return 0; }
  }

  /* 磨坊：产粮 +2 / 座 */
  var _food = window.foodOfProv;
  if (typeof _food === 'function') {
    window.foodOfProv = function (p) {
      var v = _food.apply(null, arguments);
      try { v += cnt(p, 'mill') * 2; } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 集市：税 +2 / 座 */
  var _inc = window.incomeOf;
  if (typeof _inc === 'function') {
    window.incomeOf = function (facId) {
      var v = _inc.apply(null, arguments);
      try {
        if (S && S.provs) {
          S.provs.forEach(function (p) {
            if (p.owner === facId) v += cnt(p, 'bazaar') * 2;
          });
        }
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 水井：人口上限 +2 / 座 */
  var _pc = window.popCapOf;
  if (typeof _pc === 'function') {
    window.popCapOf = function (p) {
      var v = _pc.apply(null, arguments);
      try { v += cnt(p, 'well') * 2; } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 瞭望塔：本省守备 +6% / 座 */
  var _dp2 = window.defPower;
  if (typeof _dp2 === 'function') {
    window.defPower = function (p) {
      var v = _dp2.apply(null, arguments);
      try {
        var n = cnt(p, 'tower');
        if (n) v *= (1 + 0.06 * n);
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 武库：本省出击 +6% / 座 */
  var _ap2 = window.atkPower;
  if (typeof _ap2 === 'function') {
    window.atkPower = function (p, dst) {
      var v = _ap2.apply(null, arguments);
      try {
        var n = cnt(p, 'armory');
        if (n) v *= (1 + 0.06 * n);
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 兵营：本省兵上限 +2 / 座 */
  var _tc2 = window.troopCap;
  if (typeof _tc2 === 'function') {
    window.troopCap = function (p) {
      var v = _tc2.apply(null, arguments);
      try { v += cnt(p, 'barrack') * 2; } catch (e) { /* 忽略 */ }
      return v;
    };
  }

  /* ---------------- ② 科技第 4 层（18 → 23） ---------------- */
  var L4 = [
    { id: 'tec_legion', br: '兵力', row: 4, name: '军团制', cost: 70, mat: 6, req: 'tec_drill',
      desc: '兵上限 +1，全军攻击 +6%', eff: {}, z: { cap: 1, atkAll: 0.06 } },
    { id: 'tec_debt', br: '经济', row: 4, name: '国债', cost: 65, mat: 0, req: 'tec_bank',
      desc: '每回合再 +3✦', eff: { goldTurn: 3 } },
    { id: 'tec_canal', br: '工程', row: 4, name: '运河', cost: 70, mat: 4, req: 'tec_keep',
      desc: '修路再 −40%，所有省产粮 +1', eff: { roadMul: 0.6, foodAdd: 1 } },
    { id: 'civ_census', br: '民政', row: 3, name: '编户齐民', cost: 55, mat: 2, req: 'civ_school',
      desc: '兵上限 +1，守备 +5%', eff: {}, z: { cap: 1, defAll: 0.05 } },
    { id: 'mil_ram', br: '军略', row: 3, name: '攻城锤', cost: 55, mat: 3, req: 'mil_beacon',
      desc: '全军攻击 +8%，围城只需 2 回合', eff: {}, z: { atkAll: 0.08, siegeFast: 1 } }
  ];
  for (var i = 0; i < L4.length; i++) {
    var has = false;
    for (var j = 0; j < window.TECHS.length; j++) if (window.TECHS[j].id === L4[i].id) has = true;
    if (!has) window.TECHS.push(L4[i]);
  }

  /* ---------------- ③ 草案间隔 10 → 8 回合 ---------------- */
  function nextDraftTurn(curT) { return (Math.floor(curT / 8) + 1) * 8; }
  var _nt2 = window.newTurn;
  if (typeof _nt2 === 'function') {
    window.newTurn = function () {
      var r = _nt2.apply(null, arguments);
      try {
        if (S && !S.over && S.turn % 8 === 0 && S.turn % 10 !== 0) {
          window.draftPolicies();
          setTimeout(function () {
            try {
              if (S && !S.over && S.phase === 'player' && S.polDraft && S.polDraft.length) window.openPolicy();
            } catch (e) { /* 忽略 */ }
          }, 700);
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- ④ 政策成本递增（每多一项 +10✦） ---------------- */
  function extraOf() {
    var own = (S && S.pol) ? S.pol.length : 0;
    return own * 10;
  }
  var _bp = window.buyPolicy;
  if (typeof _bp === 'function') {
    window.buyPolicy = function (id) {
      try {
        if (!S) return _bp.apply(null, arguments);
        var own = S.pol || [];
        if (own.indexOf(id) >= 0) return _bp.apply(null, arguments);
        var extra = extraOf(), me = S.factions[0];
        if (!me || (me.gold || 0) < extra) {
          if (typeof toast === 'function') toast('金币不够（含递增 +' + extra + '✦）', '#ff9ea1');
          return false;
        }
        me.gold -= extra;            /* 先扣递增部分 */
        var r = _bp.apply(null, arguments);
        if (!r) me.gold += extra;    /* 颁布失败退回 */
        else if (typeof toast === 'function') {
          toast('颁布成功（递增 +' + extra + '✦）', '#8dffb8');
        }
        return r;
      } catch (e) { return _bp.apply(null, arguments); }
    };
  }

  /* 面板：草案回合数改按 8 计、卡面成本含递增、总览加提示 */
  var _rp2 = window.renderPolicy;
  if (typeof _rp2 === 'function') {
    window.renderPolicy = function () {
      var r = _rp2.apply(null, arguments);
      try {
        var dr = document.getElementById('polDraft');
        if (!dr || !S) return r;
        var curT = S.turn || 1, nx = nextDraftTurn(curT);
        var html = dr.innerHTML;
        html = html.replace(/草案 · 第 \d+ 回合（还有 \d+ 回合）/,
          '草案 · 第 ' + nx + ' 回合（还有 ' + Math.max(0, nx - curT) + ' 回合）');
        html = html.replace(/政策总览 · 共 (\d+) 项/,
          '政策总览 · 共 $1 项 · 已生效每多 1 项，颁布成本 +10✦');
        dr.innerHTML = html;
        /* 草案卡面成本：补上递增部分 */
        var extra = extraOf();
        if (extra) {
          Array.prototype.forEach.call(dr.querySelectorAll('[data-pol]'), function (b) {
            var id = b.getAttribute('data-pol'), p = null;
            window.POLS.forEach(function (x) { if (x.id === id) p = x; });
            if (p) b.textContent = (p.cost + extra) + '✦ 颁布';
          });
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- 版本号 ---------------- */
  try {
    if (window.__cg) window.__cg.version = '2.1.0';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.1.0';
    /* 建筑按钮沿用原 .bGrid 六列布局：10 种建筑 + 工事 + 修路正好两行 */
  } catch (e) { /* 忽略 */ }

  window.__cgx = {
    NEW_BLD: NEW_BLD, L4: L4, draftGap: 8,
    bldCount: function () { return window.BLD_LIST.length; },
    techCount: function () { return window.TECHS.length; },
    extraOf: extraOf, nextDraftTurn: nextDraftTurn
  };
})();
