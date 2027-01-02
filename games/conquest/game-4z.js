/* =========================================================
   铁与旗 · 极简征服  v1.9.0 外挂层（game-4z.js）
   由 game-4d.js 末尾的加载器在页面加载完成后引入，
   单文件版则以内联 <script id="zInline"> 的形式存在。
   这里是小步迭代区：加功能只改这个文件，不必重推 4f。

   本版内容
   ① 对手 AI：3 档难度 × 3 种机制（含行动轮数 / 守备加成 / 预设）
   ② 战役事件：三选一随机事件（数量与频率可调）
   ③ 围城：对有工事/王城之敌省起围，3 回合削弱，王城只破工事
   ④ 将领晋升：将领累积战功，3 选 1 技能（攻击 / 守备 / 统御）
   ⑤ 画质：昼夜色调、战场雾、地图颗粒（可叠加、可全关）
   ========================================================= */
(function () {
  if (window.__cgz) return;
  var DIFF_KEY = 'conquest_diff_v1';
  var GQ_KEY = 'conquest_gfx_v1';

  /* ---------------- 对手 AI ---------------- */
  var TIERS = [
    { n: '简单', gold: 0, mat: 0, gift: 0, mul: 1.00, rounds: 0, tip: '不加钱不加兵，走 1 轮' },
    { n: '普通', gold: 2, mat: 0, gift: 1, mul: 0.96, rounds: 0, tip: '＋2✦、多征 1 兵' },
    { n: '困难', gold: 4, mat: 1, gift: 2, mul: 0.90, rounds: 1, tip: '＋4✦、隔回合＋1⚙、＋2兵，多 1 轮' }
  ];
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
  var D = { t: 0, m: 1 };
  try {
    var rawD = JSON.parse(localStorage.getItem(DIFF_KEY) || 'null');
    if (rawD && typeof rawD.t === 'number') {
      D.t = Math.max(0, Math.min(2, rawD.t | 0));
      D.m = Math.max(0, Math.min(2, rawD.m | 0));
    }
  } catch (e) { /* 忽略 */ }
  function dSave() { try { localStorage.setItem(DIFF_KEY, JSON.stringify(D)); } catch (e) { /* 忽略 */ } }
  function tier() { return TIERS[D.t] || TIERS[0]; }
  function mode() { return MODES[D.m] || MODES[1]; }
  function dTxt() { return tier().n + ' · ' + mode().n; }
  function rounds() { return 1 + (tier().rounds || 0) + (mode().rounds || 0); }
  function aggroMul() { return mode().aggro * tier().mul; }

  /* ---------------- 新玩法 / 画质设置 ---------------- */
  var GQ = { evf: 1, sg: 1, gen: 1, tone: 1, fog: 1, grain: 0 };
  try {
    var rawG = JSON.parse(localStorage.getItem(GQ_KEY) || 'null');
    if (rawG) for (var k in GQ) if (typeof rawG[k] === 'number') GQ[k] = rawG[k];
  } catch (e) { /* 忽略 */ }
  function gSave() { try { localStorage.setItem(GQ_KEY, JSON.stringify(GQ)); } catch (e) { /* 忽略 */ } }
  var EV_LABEL = ['关', '每 4 回合', '每 3 回合'];
  var TONE_LABEL = ['关', '弱', '强'];

  /* ---------------- 版本号 ---------------- */
  try {
    if (window.__cg) window.__cg.version = '1.9.0';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v1.9.0';
  } catch (e) { /* 忽略 */ }

  function me() { return (S && S.factions) ? S.factions[0] : null; }
  function prov(id) {
    if (!S || !S.provs) return null;
    for (var i = 0; i < S.provs.length; i++) if (S.provs[i].id === id) return S.provs[i];
    return null;
  }
  function eachMine(fn) {
    if (!S || !S.provs) return;
    var f = me(); if (!f) return;
    S.provs.forEach(function (p) { if (p.owner === f.id) fn(p); });
  }
  function logz(tag, text) {
    try { if (typeof logEvent === 'function') logEvent(tag, text, '#8dffb8'); } catch (e) { /* 忽略 */ }
  }
  function refresh() {
    try { if (typeof renderTop === 'function') renderTop(); } catch (e) { /* 忽略 */ }
    try { if (typeof renderPanel === 'function') renderPanel(); } catch (e) { /* 忽略 */ }
    try { if (typeof saveGame === 'function') saveGame(); } catch (e) { /* 忽略 */ }
  }

  /* ---------------- 画质：预生成素材 ---------------- */
  var fogSpr = null, grainPat = null, sprTried = false;
  var TONES = [
    { c: 'rgba(255,222,150,', a: 0.10 },   /* 晨 */
    { c: 'rgba(255,255,255,', a: 0.00 },   /* 日 */
    { c: 'rgba(255,140,80,', a: 0.13 },    /* 暮 */
    { c: 'rgba(56,86,170,', a: 0.20 }      /* 夜 */
  ];
  function buildSpr() {
    if (sprTried) return; sprTried = true;
    try {
      fogSpr = document.createElement('canvas');
      fogSpr.width = fogSpr.height = 200;
      var c = fogSpr.getContext('2d');
      var g = c.createRadialGradient(100, 100, 8, 100, 100, 100);
      g.addColorStop(0, 'rgba(206,228,218,.55)');
      g.addColorStop(0.6, 'rgba(206,228,218,.16)');
      g.addColorStop(1, 'rgba(206,228,218,0)');
      c.fillStyle = g; c.fillRect(0, 0, 200, 200);
      var nz = document.createElement('canvas');
      nz.width = nz.height = 64;
      var nc = nz.getContext('2d');
      for (var i = 0; i < 220; i++) {
        nc.fillStyle = 'rgba(255,255,255,' + (0.15 + Math.random() * 0.45).toFixed(2) + ')';
        nc.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 1);
      }
      if (ctx) grainPat = ctx.createPattern(nz, 'repeat');
    } catch (e) { /* 忽略 */ }
  }

  function gfxDraw() {
    if (!S || !ctx || !VIEW) return;
    if (GQ.tone <= 0 && !GQ.fog && !GQ.grain) return;
    buildSpr();
    var z = VIEW.z || 1, vw = MAPW / z, vh = MAPH / z;
    ctx.save();
    ctx.setTransform(SX * z, 0, 0, SY * z, -VIEW.ox * SX * z, -VIEW.oy * SY * z);
    /* 昼夜色调：按回合 8 步循环 */
    if (GQ.tone > 0) {
      var idx = Math.floor(((S.turn % 8) / 8) * 4) % 4;
      var tn = TONES[idx];
      var al = GQ.tone === 2 ? tn.a : tn.a * 0.6;
      if (al > 0.001) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = tn.c + al.toFixed(3) + ')';
        ctx.fillRect(VIEW.ox, VIEW.oy, vw + 2, vh + 2);
      }
    }
    /* 战场雾：三团缓慢漂移 */
    if (GQ.fog && fogSpr) {
      var t = Date.now() / 1000;
      ctx.globalAlpha = 0.55;
      for (var i = 0; i < 3; i++) {
        var w = vw * 0.9;
        var x = VIEW.ox + ((t * (9 + i * 5) + i * w * 0.42) % (vw + w)) - w * 0.5;
        var y = VIEW.oy + vh * (0.22 + i * 0.3) + Math.sin(t * 0.35 + i) * vh * 0.05;
        ctx.drawImage(fogSpr, x, y, w, w * 0.75);
      }
    }
    /* 地图颗粒：低透明噪点，压一层纸质感 */
    if (GQ.grain && grainPat) {
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = grainPat;
      ctx.fillRect(VIEW.ox, VIEW.oy, vw + 2, vh + 2);
    }
    ctx.globalAlpha = 1;
    /* 围城圈 */
    var list = sgList();
    for (var j = 0; j < list.length; j++) {
      var p = prov(list[j].id);
      if (!p || !p.pos) continue;
      var s = (window.T && T.s) ? T.s : 26;
      ctx.strokeStyle = 'rgba(255,180,92,.85)';
      ctx.lineWidth = 1.7;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, s * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,180,92,.95)';
      ctx.font = '700 10px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('围' + list[j].left, p.pos.x, p.pos.y - s * 0.55);
    }
    ctx.restore();
  }
  var _drawZ = window.draw;
  if (typeof _drawZ === 'function') {
    window.draw = function () {
      _drawZ.apply(null, arguments);
      try { gfxDraw(); } catch (e) { /* 忽略 */ }
    };
  }

  /* ---------------- 弹窗（事件 / 技能共用） ---------------- */
  function injectCss() {
    if (document.getElementById('cvgZCss')) return;
    var css = '#zBox{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;' +
      'background:rgba(4,10,8,.62);backdrop-filter:blur(2px);padding:16px}' +
      '#zBox.show{display:flex}' +
      '#zCard{width:100%;max-width:400px;max-height:86vh;overflow:auto;background:linear-gradient(180deg,#12251d,#0c1813);' +
      'border:1px solid #2c5647;border-radius:12px;padding:14px 14px 12px;box-shadow:0 18px 48px rgba(0,0,0,.6)}' +
      '#zCard h3{margin:0 0 4px;font-size:15px;color:#e8fff4;letter-spacing:.5px}' +
      '#zCard p{margin:0 0 10px;font-size:11.5px;line-height:1.6;color:#8fa9a0}' +
      '.zOpt{display:block;width:100%;text-align:left;margin:0 0 7px;padding:9px 10px;border-radius:9px;' +
      'border:1px solid #2c5647;background:#0e1f18;color:#dff5ea;font-size:12.5px;line-height:1.45}' +
      '.zOpt:active{background:#17351f}' +
      '.zOpt b{display:block;color:#8dffb8;font-size:12px;margin-bottom:2px}' +
      '.zOpt em{display:block;font-style:normal;font-size:10.5px;color:#7f9a90}' +
      '.zTag{display:inline-block;margin:0 0 8px;padding:2px 7px;border-radius:20px;background:#1b3a2c;' +
      'color:#8dffb8;font-size:9.5px;letter-spacing:.6px}';
    var st = document.createElement('style');
    st.id = 'cvgZCss';
    st.appendChild(document.createTextNode(css));
    document.head.appendChild(st);
  }
  function openBox(tag, title, desc, opts) {
    injectCss();
    var box = document.getElementById('zBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'zBox';
      document.body.appendChild(box);
    }
    box.innerHTML = '<div id="zCard"><span class="zTag">' + tag + '</span>' +
      '<h3>' + title + '</h3><p>' + desc + '</p>' +
      opts.map(function (o, i) {
        return '<button class="zOpt" type="button" data-zo="' + i + '"><b>' + o.l + '</b><em>' + o.v + '</em></button>';
      }).join('') + '</div>';
    box.classList.add('show');
    Array.prototype.forEach.call(box.querySelectorAll('[data-zo]'), function (b) {
      b.onclick = function () {
        var o = opts[parseInt(b.getAttribute('data-zo'), 10)];
        if (!o) return;
        box.classList.remove('show');
        try { if (o.f) o.f(); } catch (e) { /* 忽略 */ }
        if (o.after) o.after();
        if (typeof toast === 'function') toast(o.l + '：' + o.v, '#8dffb8');
        if (typeof haptic === 'function') haptic(10);
        refresh();
      };
    });
  }
  function closeBox() {
    var box = document.getElementById('zBox');
    if (box) box.classList.remove('show');
  }
  window.zCloseBox = closeBox;

  /* ---------------- ② 战役事件（三选一） ---------------- */
  function addGold(n) { var f = me(); if (f) f.gold = Math.max(0, (f.gold || 0) + n); }
  function addFood(n) { var f = me(); if (f) f.food = Math.max(0, (f.food || 0) + n); }
  function addMat(n) { var f = me(); if (f) f.mat = Math.max(0, (f.mat || 0) + n); }
  function frontProvinces() {
    var f = me(), out = [];
    if (!f) return out;
    eachMine(function (p) {
      var edge = neighbors(p).some(function (n) { return n.owner !== f.id; });
      if (edge) out.push(p);
    });
    return out;
  }
  function addTroopsFront(n) {
    var list = frontProvinces();
    if (!list.length) return;
    for (var i = 0; i < n; i++) {
      var p = list[i % list.length];
      p.troops = (p.troops || 0) + 1;
    }
  }
  function addWorksFront(n) {
    var list = frontProvinces();
    list.sort(function (a, b) { return (a.works || 0) - (b.works || 0); });
    if (!list.length) return;
    var p = list[0];
    p.works = Math.min(3, (p.works || 0) + n);
  }
  var EVENTS = [
    { t: '流民南下', d: '边境涌来大批流民，粮仓与户籍都吃紧。', o: [
      { l: '开仓赈济', v: '−6 粮 · 各省人口 +1', f: function () { addFood(-6); eachMine(function (p) { p.pop = (p.pop || 0) + 1; }); } },
      { l: '登记入册', v: '＋8✦ 税银', f: function () { addGold(8); } },
      { l: '编入屯田', v: '边境省各 +1 兵', f: function () { addTroopsFront(3); } }
    ] },
    { t: '军械督办', d: '工部送来一批铁料，是修城还是造炮？', o: [
      { l: '加固城防', v: '最弱边境省工事 +1', f: function () { addWorksFront(1); } },
      { l: '熔铸军资', v: '＋2⚙', f: function () { addMat(2); } },
      { l: '犒赏三军', v: '边境省各 +1 兵', f: function () { addTroopsFront(3); } }
    ] },
    { t: '秋收丰歉', d: '今年雨水不均，各地收成差别很大。', o: [
      { l: '征收余粮', v: '＋10 粮 · 各省人口 −1', f: function () { addFood(10); eachMine(function (p) { p.pop = Math.max(1, (p.pop || 1) - 1); }); } },
      { l: '减免赋税', v: '各省人口 +1', f: function () { eachMine(function (p) { p.pop = (p.pop || 0) + 1; }); } },
      { l: '设常平仓', v: '＋6 粮 ＋3✦', f: function () { addFood(6); addGold(3); } }
    ] },
    { t: '边市开张', d: '敌国商人绕道而来，要不要放他们进来？', o: [
      { l: '抽税放行', v: '＋12✦', f: function () { addGold(12); } },
      { l: '换取战马', v: '边境省各 +1 兵', f: function () { addTroopsFront(3); } },
      { l: '一律断绝', v: '各省人口 +1 · ＋4✦', f: function () { eachMine(function (p) { p.pop = (p.pop || 0) + 1; }); addGold(4); } }
    ] },
    { t: '降将求附', d: '一名敌将带残部来投，真假难辨。', o: [
      { l: '收纳其众', v: '边境省 +2 兵', f: function () { addTroopsFront(2); addTroopsFront(2); } },
      { l: '索其金帛', v: '＋10✦', f: function () { addGold(10); } },
      { l: '斩使拒之', v: '全军士气：边境省各 +1 兵', f: function () { addTroopsFront(3); } }
    ] },
    { t: '天灾蝗祸', d: '蝗虫过境，田亩受损，人心浮动。', o: [
      { l: '全力扑蝗', v: '−4✦ · 保住人口', f: function () { addGold(-4); } },
      { l: '迁民就食', v: '各省人口 −1 · ＋8 粮', f: function () { eachMine(function (p) { p.pop = Math.max(1, (p.pop || 1) - 1); }); addFood(8); } },
      { l: '祷于社稷', v: '＋2✦ ＋2 粮', f: function () { addGold(2); addFood(2); } }
    ] }
  ];
  var evLast = -1;
  function maybeEvent() {
    if (!S || S.over || GQ.evf <= 0) return;
    var step = GQ.evf === 1 ? 4 : 3;
    if (S.turn < 3 || (S.turn - 3) % step !== 0) return;
    if (evLast === S.turn) return;
    evLast = S.turn;
    var ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    logz('evt', '事件：' + ev.t);
    openBox('战役事件 · 回合 ' + S.turn, ev.t, ev.d, ev.o);
  }

  /* ---------------- ③ 围城 ---------------- */
  function sgList() {
    if (!S) return [];
    if (!S.zSg) S.zSg = [];
    return S.zSg;
  }
  function sgFind(p) {
    var l = sgList();
    for (var i = 0; i < l.length; i++) if (l[i].id === p.id) return l[i];
    return null;
  }
  function startSiege(p) {
    var f = me();
    if (!S || S.over || !f || !p) return false;
    if (p.owner === f.id) return false;
    if (!GQ.sg) { if (typeof toast === 'function') toast('围城已在设置里关闭', '#ffbe3d'); return false; }
    if (sgFind(p)) { if (typeof toast === 'function') toast('已在围城中', '#ffbe3d'); return false; }
    if (!neighbors(p).some(function (n) { return n.owner === f.id; })) {
      if (typeof toast === 'function') toast('需要相邻的己方省', '#ff9ea1');
      return false;
    }
    if (!(p.works > 0) && !p.capitalOf) {
      if (typeof toast === 'function') toast('该省没有工事，直接强攻更划算', '#ffbe3d');
      return false;
    }
    if ((f.gold || 0) < 2) { if (typeof toast === 'function') toast('金币不足（需 2✦）', '#ff9ea1'); return false; }
    f.gold -= 2;
    sgList().push({ id: p.id, by: f.id, left: 3 });
    logz('sg', '围城 ' + p.name);
    if (typeof toast === 'function') toast('围城开始：' + p.name + ' · 3 回合', '#ffbe3d');
    refresh();
    return true;
  }
  function sgTick() {
    if (!S || S.over) return;
    var list = sgList(), keep = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i], p = prov(s.id);
      if (!p) continue;
      if (p.owner === s.by) continue;
      p.troops = Math.max(0, (p.troops || 0) - 2);
      s.left--;
      if (s.left <= 0 || p.troops <= 2) {
        if (p.capitalOf) {
          p.works = 0;
          p.troops = Math.max(2, p.troops);
          logz('sg', '王城 ' + p.name + ' 工事被破');
          if (typeof toast === 'function') toast('王城工事已破：' + p.name + ' · 现在只能强攻', '#ffd54f');
          continue;
        }
        p.owner = s.by;
        p.troops = Math.max(1, Math.round(p.troops * 0.5) + 1);
        if (typeof p.acted === 'boolean') p.acted = true;
        logz('sg', '围城拿下 ' + p.name);
        if (typeof toast === 'function') toast('围城奏效：' + p.name + ' 归我方', '#8dffb8');
        try { if (typeof achTick === 'function') achTick(); } catch (e) { /* 忽略 */ }
        continue;
      }
      keep.push(s);
    }
    S.zSg = keep;
  }

  /* ---------------- ④ 将领晋升 ---------------- */
  var SKILLS = {
    atk: { n: '猛将', d: '本省出击 +12%', key: 'atk' },
    def: { n: '坚守', d: '本省守备 +12%', key: 'def' },
    drill: { n: '统御', d: '本省每回合 +1 兵', key: 'drill' }
  };
  function hasSkill(g, k) { return !!(g && g.skills && g.skills.indexOf(k) >= 0); }
  function genXP(f, n) {
    if (!GQ.gen || !f || !f.gen) return;
    var g = f.gen;
    g.xp = (g.xp || 0) + n;
    if (g.xp < 3) return;
    g.xp = 0;
    g.lv = (g.lv || 0) + 1;
    var pool = [];
    if (!hasSkill(g, 'atk')) pool.push(SKILLS.atk);
    if (!hasSkill(g, 'def')) pool.push(SKILLS.def);
    if (!hasSkill(g, 'drill')) pool.push(SKILLS.drill);
    if (!pool.length) return;
    var opts = pool.map(function (s) {
      return {
        l: s.n, v: s.d,
        f: function () {
          g.skills = g.skills || [];
          g.skills.push(s.key);
          logz('gen', g.n + ' 习得 ' + s.n);
        }
      };
    });
    openBox('将领晋升 · ' + (g.n || '将领') + ' Lv' + g.lv, '战功足够，选一项本领',
      '每省战斗胜利累计战功 3 点可晋升一次；技能跟着将领（驻守省）生效。', opts);
  }
  function genTick() {
    if (!GQ.gen || !S || S.over) return;
    var f = me();
    if (!f || !f.gen || !hasSkill(f.gen, 'drill')) return;
    var p = prov(f.gen.pid);
    if (p && p.owner === f.id && (p.pop || 0) >= 1 && (p.troops || 0) < troopCap(p)) {
      p.troops++;
      p.pop = Math.max(0, p.pop - 1);
    }
  }
  /* 攻击/守备技能加成 */
  var _apZ = window.atkPower;
  if (typeof _apZ === 'function') {
    window.atkPower = function (p, dst) {
      var v = _apZ.apply(null, arguments);
      try {
        if (!S || !p) return v;
        var f = factionOf(p.owner);
        if (f && f.gen && f.gen.pid === p.id && hasSkill(f.gen, 'atk')) v *= 1.12;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }
  var _dpZ = window.defPower;
  if (typeof _dpZ === 'function') {
    window.defPower = function (p) {
      var v = _dpZ.apply(null, arguments);
      try {
        if (!S || !p || !p.owner || p.owner === 'neutral') return v;
        var f = me();
        if (f && p.owner === f.id) {
          var gf = factionOf(p.owner);
          if (gf && gf.gen && gf.gen.pid === p.id && hasSkill(gf.gen, 'def')) v *= 1.12;
          return v;
        }
        return v * mode().def;
      } catch (e) { /* 忽略 */ }
      return v;
    };
  }

  /* ---------------- 回合钩子 ---------------- */
  var _ntZ = window.newTurn;
  if (typeof _ntZ === 'function') {
    window.newTurn = function () {
      var r = _ntZ.apply(null, arguments);
      try { sgTick(); } catch (e) { /* 忽略 */ }
      try { genTick(); } catch (e) { /* 忽略 */ }
      try { maybeEvent(); } catch (e) { /* 忽略 */ }
      return r;
    };
  }
  /* 战功：玩家打赢（含夺取）就记一笔 */
  var _raZ = window.resolveAttack;
  if (typeof _raZ === 'function') {
    window.resolveAttack = function (src, dst) {
      var before = dst ? dst.owner : null;
      var r = _raZ.apply(null, arguments);
      try {
        var f = me();
        if (r && src && f && src.owner === f.id) {
          if (dst && dst.owner === f.id && before !== f.id) genXP(f, 2);
          else if (r !== false) genXP(f, 1);
        }
        /* 攻下或易主后清掉失效围城 */
        var list = sgList(), keep = [];
        for (var i = 0; i < list.length; i++) {
          var p = prov(list[i].id);
          if (p && p.owner !== list[i].by) keep.push(list[i]);
        }
        S.zSg = keep;
      } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  /* ---------------- 长按敌省：加「围城」按钮 ---------------- */
  var _peekZ = window.peekProvince;
  if (typeof _peekZ === 'function') {
    window.peekProvince = function (p, cx, cy) {
      _peekZ.apply(null, arguments);
      try {
        var box = document.getElementById('peek');
        var f = me();
        if (!box || !p || !f || S.over || p.owner === f.id) return;
        var s = sgFind(p);
        var tip = s ? '<b style="color:#ffbe3d">围城中 · 剩 ' + s.left + ' 回合</b>'
          : (p.works > 0 || p.capitalOf ? '<b style="color:#8fa9a0">可围城（2✦）</b>' : '<b style="color:#8fa9a0">无工事，无需围城</b>');
        box.innerHTML += '<div class="pkRow"><span>围城</span>' + tip + '</div>' +
          '<div style="display:flex;gap:4px;margin-top:6px">' +
          '<button class="pkq" type="button" data-zsg="1">围城</button></div>';
        var btn = box.querySelector('[data-zsg]');
        if (btn) btn.onclick = function (ev) {
          try { ev.stopPropagation(); } catch (e) { /* 忽略 */ }
          startSiege(p);
          box.classList.remove('show');
        };
        clearTimeout(box._t);
        box._t = setTimeout(function () { box.classList.remove('show'); }, 4600);
      } catch (e) { /* 忽略 */ }
    };
  }

  /* ---------------- 设置页 ---------------- */
  function diffRowHTML() {
    return '<div class="optRow"><div class="optN">难度<em>' + tier().tip + '</em></div>' +
      '<div class="optSeg">' + TIERS.map(function (x, i) {
        return '<button type="button" data-z="t" data-v="' + i + '"' + (i === D.t ? ' class="on"' : '') + '>' + x.n + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">机制<em>' + mode().tip + '</em></div>' +
      '<div class="optSeg">' + MODES.map(function (x, i) {
        return '<button type="button" data-z="m" data-v="' + i + '"' + (i === D.m ? ' class="on"' : '') + '>' + x.n + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">预设<em>一键套档 ' + PRESETS.map(function (x) { return x.tip; }).join(' / ') + '</em></div>' +
      '<div class="optSeg">' + PRESETS.map(function (x, i) {
        var on = (x.t === D.t && x.m === D.m) ? ' class="on"' : '';
        return '<button type="button" data-p="' + i + '"' + on + '>' + x.n + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">当前效果<em>' + dTxt() + '</em></div>' +
      '<div style="font-size:10.5px;color:#8fa9a0;text-align:right;max-width:60%;line-height:1.45">' +
      ('每回合 ' + rounds() + ' 轮行动 · 开战门槛 ×' + (Math.round(aggroMul() * 100) / 100).toFixed(2) +
        (tier().gold ? ' · +' + tier().gold + '✦' : '') +
        (tier().gift ? ' · +' + tier().gift + '兵' : '') +
        ' · 守备 ×' + mode().def.toFixed(2)) + '</div></div>';
  }
  function row() {
    var box2 = document.getElementById('optRows');
    if (!box2 || document.getElementById('zOpts')) return;
    var d = document.createElement('div');
    d.id = 'zOpts';
    d.innerHTML =
      '<div class="optGrp">对手 AI · 3 档难度 × 3 种机制</div>' + diffRowHTML() +
      '<div class="optGrp">战役 · 新玩法</div>' +
      '<div class="optRow"><div class="optN">战役事件<em>三选一，按回合随机触发</em></div>' +
      '<div class="optSeg">' + EV_LABEL.map(function (x, i) {
        return '<button type="button" data-zevf="' + i + '"' + (i === GQ.evf ? ' class="on"' : '') + '>' + x + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">围城<em>对有工事/王城之敌起围，3 回合削弱</em></div>' +
      '<div class="optSeg">' + ['开', '关'].map(function (x, i) {
        return '<button type="button" data-zsg2="' + i + '"' + ((i === 1 ? 0 : 1) === GQ.sg ? ' class="on"' : '') + '>' + x + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">将领晋升<em>战功 3 点晋升，3 选 1 技能</em></div>' +
      '<div class="optSeg">' + ['开', '关'].map(function (x, i) {
        return '<button type="button" data-zgen="' + i + '"' + ((i === 1 ? 0 : 1) === GQ.gen ? ' class="on"' : '') + '>' + x + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optGrp">画面 · 新版</div>' +
      '<div class="optRow"><div class="optN">昼夜色调<em>按回合在晨/日/暮/夜之间渐变</em></div>' +
      '<div class="optSeg">' + TONE_LABEL.map(function (x, i) {
        return '<button type="button" data-ztone="' + i + '"' + (i === GQ.tone ? ' class="on"' : '') + '>' + x + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">战场雾<em>三团缓慢漂移的薄雾</em></div>' +
      '<div class="optSeg">' + ['开', '关'].map(function (x, i) {
        return '<button type="button" data-zfog="' + i + '"' + ((i === 1 ? 0 : 1) === GQ.fog ? ' class="on"' : '') + '>' + x + '</button>';
      }).join('') + '</div></div>' +
      '<div class="optRow"><div class="optN">地图颗粒<em>低透明噪点，压一层纸质感</em></div>' +
      '<div class="optSeg">' + ['开', '关'].map(function (x, i) {
        return '<button type="button" data-zgrain="' + i + '"' + ((i === 1 ? 0 : 1) === GQ.grain ? ' class="on"' : '') + '>' + x + '</button>';
      }).join('') + '</div></div>';
    box2.insertBefore(d, box2.firstChild);
    Array.prototype.forEach.call(d.querySelectorAll('[data-z]'), function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-z'), v = parseInt(b.getAttribute('data-v'), 10);
        if (k === 't') D.t = v; else D.m = v;
        dSave(); pickTip('对手：');
      };
    });
    Array.prototype.forEach.call(d.querySelectorAll('[data-p]'), function (b) {
      b.onclick = function () {
        var x = PRESETS[parseInt(b.getAttribute('data-p'), 10)];
        if (!x) return;
        D.t = x.t; D.m = x.m;
        dSave(); pickTip('已套预设：');
      };
    });
    function bindOn(attr, apply) {
      Array.prototype.forEach.call(d.querySelectorAll('[' + attr + ']'), function (b) {
        b.onclick = function () {
          apply(parseInt(b.getAttribute(attr), 10));
          gSave(); pickTip('画面/玩法：');
        };
      });
    }
    bindOn('data-zevf', function (v) { GQ.evf = v; });
    bindOn('data-zsg2', function (v) { GQ.sg = v ? 0 : 1; });
    bindOn('data-zgen', function (v) { GQ.gen = v ? 0 : 1; });
    bindOn('data-ztone', function (v) { GQ.tone = v; });
    bindOn('data-zfog', function (v) { GQ.fog = v ? 0 : 1; });
    bindOn('data-zgrain', function (v) { GQ.grain = v ? 0 : 1; });
  }
  function pickTip(pre) {
    try { if (typeof sfx === 'function') sfx('tap'); } catch (e) { /* 忽略 */ }
    try { if (typeof haptic === 'function') haptic(8); } catch (e) { /* 忽略 */ }
    try { if (typeof renderOpts === 'function') renderOpts(); } catch (e) { /* 忽略 */ }
    try { if (typeof toast === 'function') toast(pre + dTxt(), '#8dffb8'); } catch (e) { /* 忽略 */ }
    syncSetup();
  }
  var _roZ = window.renderOpts;
  if (typeof _roZ === 'function') {
    window.renderOpts = function () {
      var r = _roZ.apply(null, arguments);
      row();
      return r;
    };
  }

  /* ---------------- 开局页 / 外交页提示 ---------------- */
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
      el.innerHTML = '对手 AI：<b style="color:#ffd54f">' + dTxt() + '</b> · ' + rounds() +
        ' 轮行动 · 玩法与画质在「设置」里可改';
    } catch (e) { /* 忽略 */ }
  }
  syncSetup();
  var _rdZ = window.renderDip;
  if (typeof _rdZ === 'function') {
    window.renderDip = function () {
      _rdZ.apply(null, arguments);
      try {
        var b = document.getElementById('dipBody');
        if (b) {
          b.innerHTML = '<div class="dipMeta" style="margin:0 0 9px;color:#8fa9a0">对手 ' +
            '<b style="color:#ffd54f">' + dTxt() + '</b> · ' + rounds() + ' 轮 · 守备 ×' + mode().def.toFixed(2) +
            ' · 围城' + (GQ.sg ? '开' : '关') + ' · 事件' + EV_LABEL[GQ.evf] + '</div>' + b.innerHTML;
        }
      } catch (e) { /* 忽略 */ }
    };
  }

  window.__cgz = {
    D: D, GQ: GQ, TIERS: TIERS, MODES: MODES, PRESETS: PRESETS, EVENTS: EVENTS,
    dTxt: dTxt, rounds: rounds, startSiege: startSiege, sgList: sgList,
    openEvent: function () { maybeEvent(); }, genXP: genXP, closeBox: closeBox
  };
})();
