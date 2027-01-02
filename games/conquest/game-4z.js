/* =========================================================
   铁与旗 · 极简征服  v1.8.1 外挂层（game-4z.js）
   由 game-4d.js 末尾的加载器在页面加载完成后引入，
   单文件版则以内联 <script id="zInline"> 的形式存在。
   这里是"小步迭代区"：加功能只改这个文件，不必重推 4f。

   本版内容：对手 AI · 3 档难度 × 3 种机制（保守 / 均衡 / 激进）
   ========================================================= */
(function () {
  if (window.__cgz) return;
  var KEY = 'conquest_diff_v1';
  /* 难度：经济与兵员加成、开战门槛 */
  var TIERS = [
    { n: '简单', gold: 0, mat: 0, gift: 0, mul: 1.00, tip: '原样：AI 不加成，按原逻辑判断' },
    { n: '普通', gold: 2, mat: 0, gift: 1, mul: 0.96, tip: '每回合 +2✦，每回合多征 1 兵' },
    { n: '困难', gold: 4, mat: 1, gift: 2, mul: 0.90, tip: '每回合 +4✦、隔回合 +1⚙，每回合多征 2 兵' }
  ];
  /* 机制：开战胃口（系数越低越敢打） */
  var MODES = [
    { n: '保守', mul: 1.16, tip: '没到 1.2 倍把握不轻易开打，先囤兵、补工事' },
    { n: '均衡', mul: 1.00, tip: '原版判断：有优势才动手' },
    { n: '激进', mul: 0.86, tip: '便宜就上，敢硬啃工事和王城' }
  ];
  /* 版本号：本层接管显示，避免为改一行字重推 index.html / 4f */
  try {
    if (window.__cg) window.__cg.version = '1.8.1';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v1.8.1';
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

  /* 接管敌方回合：临时改开战胃口，回合结束再还原 */
  var _ai = window.aiPlay;
  if (typeof _ai === 'function') {
    window.aiPlay = function (id) {
      if (!S) return;
      var f = factionOf(id);
      if (!f) return _ai(id);
      if (f.vassal) return _ai(id);          /* 附庸不打仗，也不给加成 */
      var saved = f.aggro;
      var mul = mode().mul * tier().mul;
      f.aggro = (saved || 1.1) * (f.truce > 0 ? 0 : mul);
      try { prep(id); return _ai(id); } finally { f.aggro = saved; }
    };
  }

  /* 设置页顶部插两行：难度 / 机制 */
  function row() {
    var box = document.getElementById('optRows');
    if (!box || document.getElementById('v18Diff')) return;
    var d = document.createElement('div');
    d.id = 'v18Diff';
    d.innerHTML = '<div class="optGrp">对手 AI · 3 档难度 × 3 种机制</div>' +
      '<div class="optRow"><div class="optN">难度<em>' + tier().tip + '</em></div>' +
      '<div class="optSeg">' + TIERS.map(function (x, i) {
        return '<button type="button" data-z="t" data-v="' + i + '"' +
          (i === D.t ? ' class="on"' : '') + '>' + x.n + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">机制<em>' + mode().tip + '</em></div>' +
      '<div class="optSeg">' + MODES.map(function (x, i) {
        return '<button type="button" data-z="m" data-v="' + i + '"' +
          (i === D.m ? ' class="on"' : '') + '>' + x.n + '</button>';
      }).join('') + '</div></div>';
    box.insertBefore(d, box.firstChild);
    Array.prototype.forEach.call(d.querySelectorAll('[data-z]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-z'), v = parseInt(b.getAttribute('data-v'), 10);
        if (k === 't') D.t = v; else D.m = v;
        save();
        if (typeof sfx === 'function') sfx('tap');
        if (typeof haptic === 'function') haptic(8);
        if (typeof renderOpts === 'function') renderOpts();
        if (typeof toast === 'function') toast('对手：' + txt(), '#8dffb8');
      };
    });
  }
  var _ro = window.renderOpts;
  if (typeof _ro === 'function') {
    window.renderOpts = function () {
      var r = _ro.apply(null, arguments);
      row();
      return r;
    };
  }

  /* 外交页顶部提示当前设置 */
  var _rd = window.renderDip;
  if (typeof _rd === 'function') {
    window.renderDip = function () {
      _rd.apply(null, arguments);
      var b = document.getElementById('dipBody');
      if (b) {
        b.innerHTML = '<div class="dipMeta" style="margin:0 0 9px;color:#8fa9a0">当前对手设置：' +
          '<b style="color:#ffd54f">' + txt() + '</b> · 到「设置」里改</div>' + b.innerHTML;
      }
    };
  }

  window.__cgz = { D: D, TIERS: TIERS, MODES: MODES, txt: txt };
})();
