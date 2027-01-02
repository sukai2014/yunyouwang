/* =========================================================
   铁与旗 · 极简征服  v2.3.1 内容扩展层 5（game-4u.js）
   加载顺序：4d → 4z → 4y → 4x → 4w → 4v → 4u → 4t
   本层内容：将领军令（每 3 回合一次，本省出击额外 +3 兵）
   ========================================================= */
(function () {
  if (window.__cgu) return;

  function me() {
    try { return S && S.factions ? S.factions[0] : null; } catch (e) { return null; }
  }
  function genOf(f) {
    if (!f || !f.gen) return null;
    if (typeof f.gen.cmdCd !== 'number') f.gen.cmdCd = 0;
    return f.gen;
  }
  function selProv() {
    try {
      if (!S || !S.sel) return null;
      for (var i = 0; i < S.provs.length; i++) if (S.provs[i].id === S.sel) return S.provs[i];
    } catch (e) { /* 忽略 */ }
    return null;
  }

  /* 出击加成：本省已下军令则 +3 兵 */
  var _ap = window.atkPower;
  if (typeof _ap === 'function') {
    window.atkPower = function (p, dst) {
      var v = _ap.apply(null, arguments);
      try { if (S && S.cmdProv && p && p.id === S.cmdProv) v += 3; } catch (e) { /* 忽略 */ }
      return v;
    };
  }

  /* 出击后消耗军令，冷却 3 回合 */
  var _ra = window.resolveAttack;
  if (typeof _ra === 'function') {
    window.resolveAttack = function (from, to) {
      var used = false;
      try { used = !!(S && S.cmdProv && from && from.id === S.cmdProv); } catch (e) { /* 忽略 */ }
      var r = _ra.apply(null, arguments);
      try {
        if (used) {
          var f = me(), g = genOf(f);
          if (g) g.cmdCd = 3;
          S.cmdProv = null;
          if (typeof toast === 'function') toast('军令已用 · 本省出击 +3 兵', '#ffd54f');
          try { renderPanel(); } catch (e) { /* 忽略 */ }
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* 回合冷却递减 + 清掉残留 */
  var _nt = window.newTurn;
  if (typeof _nt === 'function') {
    window.newTurn = function () {
      var r = _nt.apply(null, arguments);
      try {
        if (S) {
          S.cmdProv = null;
          S.factions.forEach(function (f) {
            var g = genOf(f);
            if (g && g.cmdCd > 0) g.cmdCd--;
          });
        }
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* 面板：军令按钮 + 状态 chip */
  function patch() {
    var p = selProv(), f = me();
    if (!p || !f || p.owner !== f.id || S.over) return;
    var g = genOf(f);
    if (!g) return;
    var row = document.querySelector('.pRow');
    var terra = document.querySelector('.terra');
    if (terra && !terra.querySelector('[data-zuchip]')) {
      var txt = S.cmdProv === p.id ? '军令待发 · 本省出击 +3 兵' : (g.cmdCd > 0 ? '军令冷却 ' + g.cmdCd + ' 回合' : '军令可用 · 本省 +3 兵');
      var col = S.cmdProv === p.id ? '#ffd54f' : (g.cmdCd > 0 ? '#7d9a8c' : '#8dffb8');
      terra.insertAdjacentHTML('beforeend', '<div class="tchip" data-zuchip="1" style="color:' + col + ';border-color:' + col + '66">' + txt + '</div>');
    }
    if (!row || row.querySelector('#actCmd')) return;
    var ready = g.cmdCd <= 0 && S.cmdProv !== p.id && !p.acted && p.troops > 1;
    var btn = document.createElement('button');
    btn.id = 'actCmd';
    btn.className = 'bg2';
    btn.textContent = S.cmdProv === p.id ? '军令已下' : (g.cmdCd > 0 ? '军令 ' + g.cmdCd : '军令 +3');
    if (!ready) btn.disabled = true;
    btn.onclick = function () {
      if (g.cmdCd > 0) { if (typeof toast === 'function') toast('军令冷却中（' + g.cmdCd + ' 回合）', '#ff9ea1'); return; }
      S.cmdProv = p.id;
      try { toast('军令已下 · 本省下次出击 +3 兵', '#ffd54f'); } catch (e) { /* 忽略 */ }
      try { sfx('build'); } catch (e) { /* 忽略 */ }
      try { renderPanel(); } catch (e) { /* 忽略 */ }
    };
    row.appendChild(btn);
  }
  var _rp = window.renderPanel;
  if (typeof _rp === 'function') {
    window.renderPanel = function () {
      var r = _rp.apply(null, arguments);
      try { patch(); } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* 规则页补一段 */
  try {
    var rules = document.getElementById('rules');
    if (rules && !document.getElementById('zuNote')) {
      var h3 = rules.querySelector('h3');
      var box = document.createElement('div');
      box.id = 'zuNote';
      box.innerHTML = '<h3>军令 · 特产 · 天气 · 经营</h3>' +
        '<p>每块地天生带一种<b>特产</b>：粮乡 +2 粮、商埠 +1 税、铁矿每回合 +1 物资、关隘守备 +10%，占下即生效，不占建筑位。</p>' +
        '<p>每回合还有<b>天气</b>（晴 / 雨 / 旱 / 雾）：雨攻 −6% 但产粮 +1，旱产粮 −1，雾守备 +8%。</p>' +
        '<p>将领还带一道<b>军令</b>：每 3 回合可用一次，在某省下军令后，该省下次出击额外 +3 兵。</p>';
      rules.insertBefore(box, h3 ? h3.nextSibling : rules.firstChild);
    }
  } catch (e) { /* 忽略 */ }

  try {
    if (window.__cg) window.__cg.version = '2.3.1';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.3.1';
  } catch (e) { /* 忽略 */ }

  window.__cgu = { cmdReady: function () { var g = genOf(me()); return !!(g && g.cmdCd <= 0); } };

  /* 继续拉下一层 4t（省份经营） */
  try {
    if (!document.getElementById('tInline') && !document.getElementById('cvgTJs')) {
      var s2 = document.createElement('script');
      s2.id = 'cvgTJs';
      s2.src = 'game-4t.js?v=' + Date.now();
      document.body.appendChild(s2);
    }
  } catch (e) { /* 忽略 */ }
})();
