/* =========================================================
   铁与旗 · 极简征服  v1.8.2 外挂层（game-4z.js）
   由 game-4d.js 末尾的加载器在页面加载完成后引入，
   单文件版则以内联 <script id="zInline"> 的形式存在。
   这里是"小步迭代区"：加功能只改这个文件，不必重推 4f。

   本版内容：对手 AI · 3 档难度 × 3 种机制 = 九宫格
     · 难度改经济（每回合金/物资/送兵）
     · 难度 + 机制改「行动轮数」和「守备加成」
     · 设置页给预设快捷键 + 实时效果摘要
   ========================================================= */
(function () {
  if (window.__cgz) return;
  var KEY = 'conquest_diff_v1';

  /* 难度：经济、兵员、行动轮数 */
  var TIERS = [
    { n: '简单', gold: 0, mat: 0, gift: 0, mul: 1.00, rounds: 0, tip: '不加钱不加兵，走 1 轮' },
    { n: '普通', gold: 2, mat: 0, gift: 1, mul: 0.96, rounds: 0, tip: '＋2✦、多征 1 兵' },
    { n: '困难', gold: 4, mat: 1, gift: 2, mul: 0.90, rounds: 1, tip: '＋4✦、隔回合＋1⚙、＋2兵，多 1 轮' }
  ];
  /* 机制：开战胃口（系数越低越敢打）、守备加成、行动轮数 */
  var MODES = [
    { n: '保守', aggro: 1.16, def: 1.08, rounds: 0, tip: '守备 +8%，1.2 倍把握才打' },
    { n: '均衡', aggro: 1.00, def: 1.00, rounds: 0, tip: '原版判断，有优势才打' },
    { n: '激进', aggro: 0.86, def: 0.94, rounds: 1, tip: '再多 1 轮，守备 -6%' }
  ];
  var PRESETS = [
    { n: '新手', t: 0, m: 0, tip: '简单·保守' },
    { n: '标准', t: 1, m: 1, tip: '普通·均衡' },
    { n: '硬核', t: 2, m: 2, tip: '困难·激进' }
  ];

  /* 版本号：本层接管显示，避免为改一行字重推 index.html / 4f */
  try {
    if (window.__cg) window.__cg.version = '1.8.2';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v1.8.2';
  } catch (e) { /* 忽略 */ }

  var D = { t: 0, m: 1 };
  try {
    var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw.t === 'number') {
      D.t = Math.max(0, Math.min(2, raw.t | 0));
      D.m = Math.max(0, Math.min(2, raw.m | 0));
    }
  } catch (e) { /* 忽略 */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* 忽略 */ } }
  function tier() { return TIERS[D.t] || TIERS[0]; }
  function mode() { return MODES[D.m] || MODES[1]; }
  function txt() { return tier().n + ' · ' + mode().n; }
  function rounds() { return 1 + (tier().rounds || 0) + (mode().rounds || 0); }
  function aggroMul() { return mode().aggro * tier().mul; }
  function defMul() { return mode().def; }

  /* 敌方回合开始前的补给：给钱给兵，难度越高越凶 */
  function prep(id) {
    if (!S || !S.provs) return;
    var f = factionOf(id);
    if (!f || !f.alive) return;
    var t = tier();
    if (t.gold) f.gold = (f.gold || 0) + t.gold;
    if (t.mat && S.turn % 2 === 0) f.mat = (f.mat || 0) + t.mat;
    if (!t.gift) return;
    var mine = S.provs.filter(function (p) {
      return p.owner === id && p.troops < troopCap(p) && (p.pop || 0) >= 1;
    });
    mine.sort(function () { return Math.random() - 0.5; });
    for (var i = 0; i < mine.length && i < t.gift; i++) {
      mine[i].troops++;
      mine[i].pop = Math.max(0, (mine[i].pop || 0) - 1);
    }
  }

  /* 接管敌方回合：临时改开战胃口，按档位多跑几轮，结束后还原 */
  var _ai = window.aiPlay;
  if (typeof _ai === 'function') {
    window.aiPlay = function (id) {
      if (!S) return;
      var f = factionOf(id);
      if (!f) return _ai(id);
      if (f.vassal) return _ai(id);          /* 附庸不打仗，也不给加成 */
      var saved = f.aggro;
      var n = rounds();
      f.aggro = (saved || 1.1) * (f.truce > 0 ? 0 : aggroMul());
      try {
        prep(id);
        for (var i = 0; i < n; i++) {
          if (i > 0 && (f.truce > 0 || f.vassal || !f.alive)) break;
          _ai(id);
        }
      } finally { f.aggro = saved; }
    };
  }

  /* 机制影响守备：保守更耐打、激进更薄（只作用于 AI 势力） */
  var _dp = window.defPower;
  if (typeof _dp === 'function') {
    window.defPower = function (p) {
      var v = _dp.apply(null, arguments);
      if (!S || !p || !p.owner || p.owner === 'neutral') return v;
      if (S.factions && p.owner === S.factions[0].id) return v;   /* 玩家不吃这个 */
      return v * defMul();
    };
  }

  /* ---------- 设置页：难度 / 机制 / 预设 / 摘要 ---------- */
  function seg(list, key, cur) {
    return list.map(function (x, i) {
      return '<button type="button" data-z="' + key + '" data-v="' + i + '"' +
        (i === cur ? ' class="on"' : '') + '>' + x.n + '</button>';
    }).join('');
  }
  function summary() {
    var t = tier();
    var bits = ['每回合 ' + rounds() + ' 轮行动', '开战门槛 ×' + (Math.round(aggroMul() * 100) / 100).toFixed(2)];
    if (t.gold) bits.push('+' + t.gold + '✦');
    if (t.mat) bits.push('隔回合 +' + t.mat + '⚙');
    if (t.gift) bits.push('+' + t.gift + '兵');
    bits.push('守备 ×' + defMul().toFixed(2));
    return bits.join(' · ');
  }
  function row() {
    var box = document.getElementById('optRows');
    if (!box || document.getElementById('v18Diff')) return;
    var d = document.createElement('div');
    d.id = 'v18Diff';
    d.innerHTML = '<div class="optGrp">对手 AI · 3 档难度 × 3 种机制</div>' +
      '<div class="optRow"><div class="optN">难度<em>' + tier().tip + '</em></div>' +
      '<div class="optSeg">' + seg(TIERS, 't', D.t) + '</div></div>' +
      '<div class="optRow"><div class="optN">机制<em>' + mode().tip + '</em></div>' +
      '<div class="optSeg">' + seg(MODES, 'm', D.m) + '</div></div>' +
      '<div class="optRow"><div class="optN">预设<em>一键套档 ' + PRESETS.map(function (x) { return x.tip; }).join(' / ') + '</em></div>' +
      '<div class="optSeg">' + PRESETS.map(function (x, i) {
        var on = (x.t === D.t && x.m === D.m) ? ' class="on"' : '';
        return '<button type="button" data-p="' + i + '"' + on + '>' + x.n + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">当前效果<em>' + txt() + '</em></div>' +
      '<div style="font-size:10.5px;color:#8fa9a0;text-align:right;max-width:60%;line-height:1.45">' + summary() + '</div></div>';
    box.insertBefore(d, box.firstChild);
    Array.prototype.forEach.call(d.querySelectorAll('[data-z]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-z'), v = parseInt(b.getAttribute('data-v'), 10);
        if (k === 't') D.t = v; else D.m = v;
        pick('对手：');
      };
    });
    Array.prototype.forEach.call(d.querySelectorAll('[data-p]'), function (b) {
      b.onclick = function () {
        var x = PRESETS[parseInt(b.getAttribute('data-p'), 10)];
        if (!x) return;
        D.t = x.t; D.m = x.m;
        pick('已套预设：');
      };
    });
  }
  function pick(pre) {
    save();
    if (typeof sfx === 'function') sfx('tap');
    if (typeof haptic === 'function') haptic(8);
    if (typeof renderOpts === 'function') renderOpts();
    if (typeof toast === 'function') toast(pre + txt() + '（' + summary() + '）', '#8dffb8');
    syncSetup();
  }
  var _ro = window.renderOpts;
  if (typeof _ro === 'function') {
    window.renderOpts = function () {
      var r = _ro.apply(null, arguments);
      row();
      return r;
    };
  }

  /* 开局部署页也显示当前对手档位 */
  function syncSetup() {
    try {
      var st = document.getElementById('setup');
      if (!st) return;
      var el = document.getElementById('zSetupDiff');
      if (!el) {
        el = document.createElement('div');
        el.id = 'zSetupDiff';
        el.style.cssText = 'margin:0 0 12px;font-size:11px;color:#8fa9a0;letter-spacing:.4px';
        var sub = st.querySelector('.sub');
        if (sub && sub.parentNode) sub.parentNode.insertBefore(el, sub.nextSibling);
        else st.appendChild(el);
      }
      el.innerHTML = '对手 AI：<b style="color:#ffd54f">' + txt() + '</b> · ' + rounds() + ' 轮行动 · 在「设置」里可改';
    } catch (e) { /* 忽略 */ }
  }
  syncSetup();

  /* 外交页顶部提示当前设置 */
  var _rd = window.renderDip;
  if (typeof _rd === 'function') {
    window.renderDip = function () {
      _rd.apply(null, arguments);
      var b = document.getElementById('dipBody');
      if (b) {
        b.innerHTML = '<div class="dipMeta" style="margin:0 0 9px;color:#8fa9a0">当前对手设置：' +
          '<b style="color:#ffd54f">' + txt() + '</b> · ' + summary() + '</div>' + b.innerHTML;
      }
    };
  }

  window.__cgz = { D: D, TIERS: TIERS, MODES: MODES, PRESETS: PRESETS, txt: txt, summary: summary, rounds: rounds };
})();
