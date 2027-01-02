/* =========================================================
   铁与旗 · 极简征服  v1.7.0 扩展层 · 第 d 部分
   手势：双指缩放 / 拖拽 / 长按查看 / 首局引导
   —— 在 game-3.js 之后按 a→f 顺序加载，只做"覆盖"，原三段保持不动
   ========================================================= */
/* ---------- 手势：双指缩放 / 拖拽 / 长按查看 ---------- */
var PTS = {};
function mapXY(clientX, clientY) {
  var rect = cvs.getBoundingClientRect();
  if (!rect.width) return null;
  var vw = MAPW / VIEW.z, vh = MAPH / VIEW.z;
  var mx = VIEW.ox + (clientX - rect.left) / rect.width * vw;
  var my = VIEW.oy + (clientY - rect.top) / rect.height * vh;
  return { x: mx, y: my };
}
function peekProvince(p, clientX, clientY) {
  var box = document.getElementById('peek');
  if (!box) return;
  var u = comp(p);
  var own = p.owner === 'neutral' ? '中立' : ((factionOf(p.owner) || {}).name || '');
  var rows = [
    ['地形', terrainOf(p).name + ' 防 ' + mulTxt(terrainOf(p).def)],
    ['驻军', p.troops + '（步 ' + u.inf + ' · 骑 ' + u.cav + ' · 炮 ' + u.art + '）'],
    ['守备力', (Math.round(defPow(p) * 10) / 10) + ''],
    ['工事', (p.works || 0) > 0 ? workOf(p).short : '无'],
    ['人口', (p.pop || 0) + ' / ' + popCapOf(p)],
    ['产出', '税 +' + p.income + ' · 粮 +' + foodOfProv(p)],
    ['道路', p.road ? '已通（越一省）' : '无'],
    ['建筑', (p.blds || []).length ? p.blds.map(function (b) { return BLD[b].name; }).join('、') : '无']
  ];
  var g = genAt(p);
  box.innerHTML = '<div class="pkTop"><i style="background:' + colorOf(p.owner) + '"></i>' +
    esc(p.name) + '<span>' + esc(own) + '</span></div>' +
    rows.map(function (r) { return '<div class="pkRow"><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>'; }).join('') +
    (g ? '<div class="pkGen">★ ' + esc(g.n) + ' · ' + esc(g.perkName || genPerkName(g.perk)) + '</div>' : '');
  box.classList.add('show');
  var stageRect = stage.getBoundingClientRect();
  box.style.left = Math.max(6, Math.min(stageRect.width - 196, clientX - stageRect.left + 12)) + 'px';
  box.style.top = Math.max(6, Math.min(stageRect.height - 210, clientY - stageRect.top + 12)) + 'px';
  clearTimeout(box._t);
  box._t = setTimeout(function () { box.classList.remove('show'); }, 2600);
  haptic(6);
}

function onPointerDown(ev) {
  if (ev.target !== cvs) return;
  PTS[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
  var n = Object.keys(PTS).length;
  if (n === 1) {
    GEST.down = true; GEST.moved = 0; GEST.drag = false;
    GEST.x0 = ev.clientX; GEST.y0 = ev.clientY; GEST.t0 = Date.now();
    var mp = mapXY(ev.clientX, ev.clientY);
    GEST.mp = mp;
    clearTimeout(GEST.long);
    GEST.long = setTimeout(function () {
      if (!GEST.down || GEST.drag) return;
      var p = mp ? provAt(pixelToHex(mp.x, mp.y).q, pixelToHex(mp.x, mp.y).r) : null;
      if (p) { GEST.lock = true; peekProvince(p, ev.clientX, ev.clientY); }
    }, OPTS.longMs);
  } else {
    GEST.lock = true;
    GEST.down = false;
    clearTimeout(GEST.long);
    GEST.p0 = pinchInfo();
  }
  try { ev.stopPropagation(); } catch (e) { /* 忽略 */ }
}

function pinchInfo() {
  var ks = Object.keys(PTS);
  if (ks.length < 2) return null;
  var a = PTS[ks[0]], b = PTS[ks[1]];
  var cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), cx: cx, cy: cy, z: VIEW.z, ox: VIEW.ox, oy: VIEW.oy };
}

function onPointerMove(ev) {
  if (ev.target !== cvs) return;
  if (!PTS[ev.pointerId]) return;
  PTS[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
  var n = Object.keys(PTS).length;

  if (n >= 2 && GEST.p0) {
    var pi = pinchInfo();
    if (!pi) return;
    var ratio = 1 + (pi.d / GEST.p0.d - 1) * OPTS.zoomSense;
    var nz = Math.max(1, Math.min(3.2, GEST.p0.z * ratio));
    var mp = mapXY(GEST.p0.cx, GEST.p0.cy);
    if (mp) {
      VIEW.z = nz;
      clampView();
      var rect = cvs.getBoundingClientRect();
      var vw = MAPW / VIEW.z;
      VIEW.ox = mp.x - ((GEST.p0.cx - rect.left) / rect.width) * vw;
      VIEW.oy = mp.y - ((GEST.p0.cy - rect.top) / rect.height) * (MAPH / VIEW.z);
      clampView();
    }
    GEST.moved = 99;
    try { ev.preventDefault(); } catch (e) { /* 忽略 */ }
    return;
  }

  if (GEST.down) {
    var dx = ev.clientX - GEST.x0, dy = ev.clientY - GEST.y0;
    GEST.moved = Math.max(GEST.moved, Math.hypot(dx, dy));
    if (GEST.moved > 10 && VIEW.z > 1.01) {
      GEST.drag = true;
      clearTimeout(GEST.long);
      var rect2 = cvs.getBoundingClientRect();
      var vw2 = MAPW / VIEW.z, vh2 = MAPH / VIEW.z;
      VIEW.ox -= dx / rect2.width * vw2;
      VIEW.oy -= dy / rect2.height * vh2;
      clampView();
      GEST.x0 = ev.clientX; GEST.y0 = ev.clientY;
      try { ev.preventDefault(); } catch (e) { /* 忽略 */ }
    }
  }
}

function onPointerUp(ev) {
  if (ev.target !== cvs) return;
  delete PTS[ev.pointerId];
  var n = Object.keys(PTS).length;
  if (n > 0) { GEST.p0 = pinchInfo(); return; }
  clearTimeout(GEST.long);
  var wasTap = GEST.down && !GEST.drag && GEST.moved < 10 && (Date.now() - GEST.t0) < 420;
  GEST.down = false;
  GEST.p0 = null;
  if (GEST.lock) { GEST.lock = false; return; }
  if (!wasTap) { GEST.drag = false; return; }
  GEST.drag = false;

  if (!S || S.phase !== 'player' || S.over) return;
  var mp = mapXY(ev.clientX, ev.clientY);
  if (!mp) return;
  var h = pixelToHex(mp.x, mp.y);
  var p = provAt(h.q, h.r);
  sfx('tap');
  if (!p) {
    S.sel = null; S.pending = null; S.mode = 'normal';
    renderPanel();
    return;
  }
  var before = S.sel;
  tapProvince(p);
  tutorialStep(before, S.sel, S.pending);
}

function onWheel(ev) {
  if (ev.target !== cvs) return;
  var mp = mapXY(ev.clientX, ev.clientY);
  VIEW.z = Math.max(1, Math.min(3.2, VIEW.z * (ev.deltaY < 0 ? 1.12 : 0.89)));
  clampView();
  if (mp) {
    var rect = cvs.getBoundingClientRect();
    VIEW.ox = mp.x - ((ev.clientX - rect.left) / rect.width) * (MAPW / VIEW.z);
    VIEW.oy = mp.y - ((ev.clientY - rect.top) / rect.height) * (MAPH / VIEW.z);
    clampView();
  }
  try { ev.preventDefault(); } catch (e) { /* 忽略 */ }
}

/* ---------- 首局引导 ---------- */
var TUT_KEY = 'conquest_tut_v1';
var tut = { on: false, step: 1 };
function tutDone() { try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { /* 忽略 */ } tut.on = false; hideTut(); }
function hideTut() {
  var el = document.getElementById('tut');
  if (el) el.classList.remove('show');
}
function showTut(step, text) {
  var el = document.getElementById('tut');
  if (!el) return;
  el.classList.add('show');
  el.querySelector('.tutTxt').innerHTML = '<b>引导 ' + step + '/3</b>' + text;
}
function startTut() {
  var done = false;
  try { done = localStorage.getItem(TUT_KEY) === '1'; } catch (e) { /* 忽略 */ }
  if (done) return;
  tut.on = true; tut.step = 1;
  showTut(1, '点你自己的省（带数字的地块），下面会出现指令面板');
}
function tutorialStep(beforeSel, afterSel, pending) {
  if (!tut.on) return;
  if (tut.step === 1 && afterSel && S.sel) {
    var p = S.provs.filter(function (x) { return x.id === S.sel; })[0];
    if (p && p.owner === S.factions[0].id) {
      tut.step = 2;
      showTut(2, '再点相邻的红边敌省 → 看胜率 → 点「出击」；想稳一点先征兵');
    }
  } else if (tut.step === 2 && pending) {
    tut.step = 3;
    showTut(3, '打下来后点右上「结束回合」推进；粮草见底会全线下兵');
  }
}



/* ---------- 外挂层加载器（v1.8.1 → v2.2.0 接力） ---------- */
/* 后续小版本依次写在 game-4z / 4y / 4x / 4w 里，这里在页面加载完成后
   按 z → y → x → w 依序挂进来；单文件版会把它们内联成
   <script id="zInline"> / <script id="yInline"> / <script id="xInline"> / <script id="wInline">，此处直接跳过。 */
(function loadZ() {
  try {
    var pull = function (id, file, after) {
      var s = document.createElement('script');
      s.id = id;
      s.src = file + '?v=' + Date.now();
      s.onerror = function () { /* 文件还没推上去也不影响本版功能 */ };
      if (after) s.onload = after;
      document.body.appendChild(s);
    };
    var go = function () {
      if (document.getElementById('zInline')) return;  /* 单文件版已内联，别再拉一遍 */
      if (document.getElementById('cvgZJs') || document.getElementById('cvgYJs') ||
          document.getElementById('cvgXJs') || document.getElementById('cvgWJs')) return;
      pull('cvgZJs', 'game-4z.js', function () {
        /* 4z：难度 / 事件 / 围城 / 将领 / 画质 → 4y：政策科技扩容 → 4x：建筑与科技第 4 层 → 4w：强化与交叉科技 */
        if (document.getElementById('yInline')) return;
        if (document.getElementById('cvgYJs')) return;
        pull('cvgYJs', 'game-4y.js', function () {
          if (document.getElementById('xInline')) return;
          if (document.getElementById('cvgXJs')) return;
          pull('cvgXJs', 'game-4x.js', function () {
            if (document.getElementById('wInline')) return;
            if (document.getElementById('cvgWJs')) return;
            pull('cvgWJs', 'game-4w.js', null);
          });
        });
      });
    };
    if (document.readyState === 'complete') setTimeout(go, 60);
    else window.addEventListener('load', function () { setTimeout(go, 60); });
  } catch (e) { /* 忽略 */ }
})();
