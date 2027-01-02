/* =========================================================
   铁与旗 · 极简征服  v2.0.0 内容扩展层（game-4y.js）
   由 game-4d.js 的加载器在 game-4z.js 之后接力引入；
   单文件版（single.html）内联在 4z 之后，加载器见到 #zInline 即整体跳过。

   本层只做「加内容」，不改原有数值框架：
   · 政策 6 → 14 项（新增 8 项），同时上限 3 → 4 项、草案 三选一 → 四选一
   · 科技 9 → 18 项，新增「民政」「军略」两系，原有三系各补一层
   · 新增效果键（由本层自己实现）：每回合物资、全境守备/攻击、将领战功、
     围城免费 / 围城 2 回合、兵上限
   ========================================================= */
(function () {
  if (window.__cgy) return;

  /* ---------------- 追加政策 ---------------- */
  var NEW_POLS = [
    { id: 'pol_logi', name: '后勤署', cost: 60, tag: '粮', desc: '每回合 +1 物资 ⚙', eff: {}, z: { matTurn: 1 } },
    { id: 'pol_salt', name: '盐铁专营', cost: 70, tag: '税', desc: '每回合额外 +3✦', eff: { goldTurn: 3 } },
    { id: 'pol_militia', name: '乡勇团练', cost: 55, tag: '防', desc: '我方所有省守备 +5%', eff: {}, z: { defAll: 0.05 } },
    { id: 'pol_cadet', name: '讲武学堂', cost: 65, tag: '战', desc: '全军攻击 +8%，将领战功 +1', eff: {}, z: { atkAll: 0.08, genXP: 1 } },
    { id: 'pol_horse', name: '马政', cost: 58, tag: '骑', desc: '骑兵攻击 +18%', eff: { cavAdd: 0.18 } },
    { id: 'pol_siegeM', name: '攻城术', cost: 62, tag: '攻', desc: '围城不花金币，且只需 2 回合', eff: {}, z: { siegeFree: 1, siegeFast: 1 } },
    { id: 'pol_granary', name: '常平仓', cost: 50, tag: '粮', desc: '所有省产粮 +1，每回合 +1✦', eff: { foodAdd: 1, goldTurn: 1 } },
    { id: 'pol_corvee', name: '徭役法', cost: 45, tag: '工', desc: '工事与修路费用再 −30%', eff: { worksMul: 0.7, roadMul: 0.7 } }
  ];

  /* ---------------- 追加科技 ---------------- */
  var NEW_TECHS = [
    /* 兵力 第三层 */
    { id: 'tec_drill', br: '兵力', row: 3, name: '操典', cost: 55, mat: 4, req: 'tec_art',
      desc: '全军攻击 +8%，将领战功 +1', eff: {}, z: { atkAll: 0.08, genXP: 1 } },
    /* 经济 第三层 */
    { id: 'tec_bank', br: '经济', row: 3, name: '钱庄', cost: 50, mat: 0, req: 'tec_treas',
      desc: '每回合再 +2✦，卖粮 ×1.2', eff: { goldTurn: 2, sellMul: 1.2 } },
    /* 工程 第三层 */
    { id: 'tec_keep', br: '工程', row: 3, name: '瓮城', cost: 55, mat: 3, req: 'tec_bast',
      desc: '守备 +6%，兵上限 +1', eff: {}, z: { defAll: 0.06, cap: 1 } },

    /* 民政 */
    { id: 'civ_reg', br: '民政', row: 0, name: '户籍法', cost: 20, mat: 0,
      desc: '所有省产粮 +1', eff: { foodAdd: 1 } },
    { id: 'civ_relief', br: '民政', row: 1, name: '赈济署', cost: 32, mat: 0, req: 'civ_reg',
      desc: '每回合 +1✦ +1⚙', eff: { goldTurn: 1 }, z: { matTurn: 1 } },
    { id: 'civ_school', br: '民政', row: 2, name: '州学', cost: 40, mat: 1, req: 'civ_relief',
      desc: '将领战功 +1（晋升更快）', eff: {}, z: { genXP: 1 } },

    /* 军略 */
    { id: 'mil_scout', br: '军略', row: 0, name: '斥候', cost: 24, mat: 0,
      desc: '围城不花金币', eff: {}, z: { siegeFree: 1 } },
    { id: 'mil_night', br: '军略', row: 1, name: '夜袭', cost: 36, mat: 1, req: 'mil_scout',
      desc: '全军攻击 +10%', eff: {}, z: { atkAll: 0.10 } },
    { id: 'mil_beacon', br: '军略', row: 2, name: '烽燧', cost: 44, mat: 2, req: 'mil_night',
      desc: '守备 +7%，围城只需 2 回合', eff: {}, z: { defAll: 0.07, siegeFast: 1 } }
  ];

  function merge(list, add) {
    for (var i = 0; i < add.length; i++) {
      var has = false;
      for (var j = 0; j < list.length; j++) if (list[j].id === add[i].id) has = true;
      if (!has) list.push(add[i]);
    }
  }
  merge(window.POLS, NEW_POLS);
  merge(window.TECHS, NEW_TECHS);
  if (window.TECH_BRANCHES.indexOf('民政') < 0) window.TECH_BRANCHES.push('民政');
  if (window.TECH_BRANCHES.indexOf('军略') < 0) window.TECH_BRANCHES.push('军略');
  window.POL_MAX = 4;   /* 政策上限 3 → 4 */

  /* ---------------- 新效果键：累计 ---------------- */
  function owned() { return ((S && S.pol) ? S.pol : []).concat((S && S.tech) ? S.tech : []); }
  function zs() {
    var o = {}, own = owned(), all = window.POLS.concat(window.TECHS);
    for (var i = 0; i < all.length; i++) {
      var x = all[i];
      if (!x.z || own.indexOf(x.id) < 0) continue;
      for (var k in x.z) o[k] = (o[k] || 0) + x.z[k];
    }
    return o;
  }
  function isMine(p) { var f = S && S.factions ? S.factions[0] : null; return !!(f && p && p.owner === f.id); }

  /* 攻击 +8% / +10%（叠加在本层，包在 4z 的将领加成外面） */
  var _ap = window.atkPower;
  if (typeof _ap === 'function') {
    window.atkPower = function (p, dst) {
      var v = _ap.apply(null, arguments);
      try {
        var z = zs();
        if (z.atkAll && isMine(p)) v *= (1 + z.atkAll);
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 我方守备 +5%~+7% */
  var _dp = window.defPower;
  if (typeof _dp === 'function') {
    window.defPower = function (p) {
      var v = _dp.apply(null, arguments);
      try {
        var z = zs();
        if (z.defAll && isMine(p)) v *= (1 + z.defAll);
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 兵上限 +1 */
  var _tc = window.troopCap;
  if (typeof _tc === 'function') {
    window.troopCap = function (p) {
      var v = _tc.apply(null, arguments);
      try {
        var z = zs();
        if (z.cap && isMine(p)) v += z.cap;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  /* 将领战功 +1 */
  var _gx = window.genXP;
  if (typeof _gx === 'function') {
    window.genXP = function (f, n) {
      var add = 0;
      try {
        var me = S && S.factions ? S.factions[0] : null;
        if (me && f === me) add = zs().genXP || 0;
      } catch (e) { /* 忽略 */ }
      return _gx(f, n + add);
    };
  }
  /* 每回合 + 物资 */
  var _nt = window.newTurn;
  if (typeof _nt === 'function') {
    window.newTurn = function () {
      var r = _nt.apply(null, arguments);
      try {
        if (S && !S.over) {
          var z = zs(), me = S.factions[0];
          if (z.matTurn && me && me.alive) me.mat = (me.mat || 0) + z.matTurn;
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- 围城：免费 / 2 回合（自建同版逻辑，接住长按浮层按钮） ---------------- */
  function sgArr() { return (window.__cgz && __cgz.sgList) ? __cgz.sgList() : []; }
  function sgHas(p) {
    var a = sgArr();
    for (var i = 0; i < a.length; i++) if (a[i].id === p.id) return a[i];
    return null;
  }
  function siegeNow(p) {
    var f = S && S.factions ? S.factions[0] : null;
    var G = window.__cgz ? __cgz.GQ : null;
    if (!S || S.over || !f || !p) return false;
    if (p.owner === f.id) return false;
    if (G && !G.sg) { toast('围城已在设置里关闭', '#ffbe3d'); return false; }
    if (sgHas(p)) { toast('已在围城中', '#ffbe3d'); return false; }
    var adj = false, nb = window.neighbors(p);
    for (var i = 0; i < nb.length; i++) if (nb[i].owner === f.id) adj = true;
    if (!adj) { toast('需要相邻的己方省', '#ff9ea1'); return false; }
    if (!(p.works > 0) && !p.capitalOf) { toast('该省没有工事，直接强攻更划算', '#ffbe3d'); return false; }
    var z = zs(), cost = z.siegeFree ? 0 : 2, left = z.siegeFast ? 2 : 3;
    if ((f.gold || 0) < cost) { toast('金币不足（需 ' + cost + '✦）', '#ff9ea1'); return false; }
    if (cost) f.gold -= cost;
    sgArr().push({ id: p.id, by: f.id, left: left });
    if (typeof logEvent === 'function') logEvent('sg', '围城 ' + p.name, '#8dffb8');
    toast('围城开始：' + p.name + ' · ' + left + ' 回合' + (cost ? '（−' + cost + '✦）' : '（免费）'), '#ffbe3d');
    try { renderTop(); renderPanel(); saveGame(); } catch (e) { /* 忽略 */ }
    return true;
  }
  /* 4z 的长按浮层已经插好按钮，这里把它的回调换成带加成的版本 */
  var _pk = window.peekProvince;
  if (typeof _pk === 'function') {
    window.peekProvince = function (p, cx, cy) {
      _pk.apply(null, arguments);
      try {
        var box = document.getElementById('peek');
        if (!box || !p) return;
        var btn = box.querySelector('[data-zsg]');
        if (!btn) return;
        btn.onclick = function (ev) {
          try { ev.stopPropagation(); } catch (e) { /* 忽略 */ }
          siegeNow(p);
          box.classList.remove('show');
        };
      } catch (e) { /* 忽略 */ }
    };
  }
  if (window.__cgz) window.__cgz.startSiege = siegeNow;

  /* ---------------- 政策：草案 四选一 + 面板文案 ---------------- */
  var _draft = window.draftPolicies;
  if (typeof _draft === 'function') {
    window.draftPolicies = function () {
      try {
        if (!S) return;
        var own = S.pol || [];
        var pool = window.POLS.filter(function (p) { return own.indexOf(p.id) < 0; });
        if (!pool.length) { S.polDraft = []; return; }
        var n = Math.min(4, pool.length), pick = [];
        for (var i = 0; i < n; i++) {
          var k = Math.floor(Math.random() * pool.length);
          pick.push(pool[k].id);
          pool.splice(k, 1);
        }
        S.polDraft = pick;
        if (typeof toast === 'function') toast('施政草案已送达 · 四选一', '#ffbe3d');
        if (typeof logEvent === 'function') logEvent('pol', '第 ' + S.turn + ' 回合施政草案', '#ffbe3d');
      } catch (e) { if (_draft) _draft(); }
    };
  }
  var _rp = window.renderPolicy;
  if (typeof _rp === 'function') {
    window.renderPolicy = function () {
      var r = _rp.apply(null, arguments);
      try {
        var dr = document.getElementById('polDraft');
        if (dr && S && S.polDraft && S.polDraft.length === 4) {
          dr.innerHTML = dr.innerHTML.replace('草案 · 三选一', '草案 · 四选一');
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- 样式补丁 + 版本号 ---------------- */
  try {
    if (!document.getElementById('cvgYCss')) {
      var css = '#techGrid{grid-template-columns:repeat(auto-fit,minmax(102px,1fr))}' +
        '@media (max-width:560px){#techGrid{grid-template-columns:repeat(2,1fr)}}' +
        '.tch.znew{border-color:rgba(141,255,184,.34)}';
      var st = document.createElement('style');
      st.id = 'cvgYCss';
      st.appendChild(document.createTextNode(css));
      document.head.appendChild(st);
    }
    if (window.__cg) window.__cg.version = '2.0.0';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.0.0';
  } catch (e) { /* 忽略 */ }

  window.__cgy = {
    NEW_POLS: NEW_POLS, NEW_TECHS: NEW_TECHS, POL_MAX: 4,
    polCount: function () { return window.POLS.length; },
    techCount: function () { return window.TECHS.length; },
    zs: zs, siegeNow: siegeNow, draft: function () { window.draftPolicies(); }
  };
})();
