/* =========================================================
   铁与旗 · 极简征服  v2.5.0 内容扩展层 7（game-4s.js）
   加载顺序：4d → 4z → 4y → 4x → 4w → 4v → 4u → 4t → 4s
   本层内容：画质总档（关闭 / 低 / 中 / 高 / 极致）+ 天气视觉（雨丝 / 雾角 / 旱尘）
   ========================================================= */
(function () {
  if (window.__cgs) return;

  var Q2_KEY = 'conquest_gfx2_v1';
  var Q2 = { q: 2, wx: 1 };
  try {
    var raw = JSON.parse(localStorage.getItem(Q2_KEY) || 'null');
    if (raw) {
      if (typeof raw.q === 'number') Q2.q = Math.max(0, Math.min(4, raw.q));
      if (typeof raw.wx === 'number') Q2.wx = raw.wx;
    }
  } catch (e) { /* 忽略 */ }
  function qSave() { try { localStorage.setItem(Q2_KEY, JSON.stringify(Q2)); } catch (e) { /* 忽略 */ } }

  var TIERS = [
    { n: '关闭', tip: '全部特效关掉，最省电' },
    { n: '低', tip: '只有昼夜色调' },
    { n: '中', tip: '色调 + 战场雾' },
    { n: '高', tip: '色调加强 + 雾 + 颗粒 + 天气' },
    { n: '极致', tip: '全开：双层雾 + 浓颗粒 + 天气全特效' }
  ];

  function GQ() {
    try { return window.__cgz && window.__cgz.GQ ? window.__cgz.GQ : null; } catch (e) { return null; }
  }
  function applyTier() {
    var g = GQ();
    if (!g) return;
    var q = Q2.q;
    g.tone = q <= 0 ? 0 : (q >= 3 ? 2 : 1);
    g.fog = q >= 2 ? 1 : 0;
    g.grain = q >= 3 ? 1 : 0;
    try { localStorage.setItem('conquest_gfx_v1', JSON.stringify(g)); } catch (e) { /* 忽略 */ }
  }
  applyTier();

  /* ---------------- 天气视觉 ---------------- */
  var vign = null, vignKey = '';
  function buildVign() {
    var c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 26, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.72, 'rgba(6,14,18,.10)');
    g.addColorStop(1, 'rgba(6,14,18,.42)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return c;
  }

  function drawWx(ctx, vw, vh, wx) {
    if (!wx || !wx.key || wx.key === 'clear') return;
    var q = Q2.q;
    if (q < 3 || Q2.wx <= 0) {
      if (q >= 1 && wx.key === 'drought') { ctx.globalAlpha = 0.05; ctx.fillStyle = '#c98a2c'; ctx.fillRect(0, 0, vw + 2, vh + 2); }
      return;
    }
    var t = Date.now() / 1000;
    if (wx.key === 'rain') {
      var n = q >= 4 ? 190 : 110;
      ctx.globalAlpha = 0.30;
      ctx.strokeStyle = '#cfefff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var sx = (i * 37.7 + t * 240) % (vw + 60);
        var sy = (i * 91.3 + t * 900) % (vh + 60);
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 4, sy + 13);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = '#2b6b86';
      ctx.fillRect(0, 0, vw + 2, vh + 2);
    } else if (wx.key === 'fog') {
      if (!vign || vignKey !== vw + 'x' + vh) { vign = buildVign(); vignKey = vw + 'x' + vh; }
      ctx.globalAlpha = q >= 4 ? 0.95 : 0.7;
      ctx.drawImage(vign, 0, 0, vw + 2, vh + 2);
      ctx.globalAlpha = 0.05;
      ctx.fillStyle = '#dfe9e6';
      ctx.fillRect(0, 0, vw + 2, vh + 2);
    } else if (wx.key === 'drought') {
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = '#c98a2c';
      ctx.fillRect(0, 0, vw + 2, vh + 2);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffe6b8';
      for (var k = 0; k < (q >= 4 ? 60 : 34); k++) {
        var px = (k * 53.1 + t * (26 + (k % 5) * 7)) % (vw + 40);
        var py = (k * 77.9 + t * 12) % (vh + 40);
        ctx.fillRect(px, py, 1.6, 1.6);
      }
    }
    ctx.globalAlpha = 1;
  }

  function wxNow() {
    try { return window.__cgv ? window.__cgv.curWx() : null; } catch (e) { return null; }
  }

  var _d = window.draw;
  if (typeof _d === 'function') {
    window.draw = function () {
      _d.apply(null, arguments);
      try {
        if (!S || !ctx || !VIEW) return;
        var z = VIEW.z || 1, vw = MAPW / z, vh = MAPH / z;
        ctx.save();
        ctx.setTransform(SX * z, 0, 0, SY * z, -VIEW.ox * SX * z, -VIEW.oy * SY * z);
        ctx.translate(VIEW.ox, VIEW.oy);
        drawWx(ctx, vw, vh, wxNow());
        ctx.restore();
        if (Q2.q >= 4 && GQ() && GQ().fog) {
          var t = Date.now() / 1000;
          ctx.save();
          ctx.setTransform(SX * z, 0, 0, SY * z, -VIEW.ox * SX * z, -VIEW.oy * SY * z);
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = 'rgba(206,228,218,1)';
          var band = vh * 0.22;
          var yy = VIEW.oy + ((t * 6) % (vh + band)) - band;
          ctx.fillRect(VIEW.ox, yy, vw + 2, band);
          ctx.restore();
        }
      } catch (e) { /* 忽略 */ }
    };
  }

  /* ---------------- 设置页：画质总档一行 ---------------- */
  function patchOpts() {
    var tone = document.querySelector('[data-ztone]');
    if (!tone) return;
    var rowEl = tone.closest ? tone.closest('.optRow') : tone.parentNode.parentNode;
    if (!rowEl || document.querySelector('[data-zqrow]')) return;
    var btns = TIERS.map(function (t, i) {
      return '<button type="button" data-zq="' + i + '"' + (i === Q2.q ? ' class="on"' : '') + '>' + t.n + '</button>';
    }).join('');
    var html = '<div class="optRow" data-zqrow="1"><div class="optN">画质总档<em>' + TIERS[Q2.q].tip + '</em></div>' +
      '<div class="optBtns">' + btns + '</div></div>' +
      '<div class="optRow"><div class="optN">天气特效<em>雨丝 / 雾角 / 旱尘，随回合天气变化</em></div>' +
      '<div class="optBtns"><button type="button" data-zwx="1"' + (Q2.wx > 0 ? ' class="on"' : '') + '>开</button>' +
      '<button type="button" data-zwx="0"' + (Q2.wx <= 0 ? ' class="on"' : '') + '>关</button></div></div>';
    var wrap = document.createElement('div');
    wrap.innerHTML = html;
    while (wrap.firstChild) rowEl.parentNode.insertBefore(wrap.firstChild, rowEl.nextSibling);
    Array.prototype.forEach.call(document.querySelectorAll('[data-zq]'), function (b) {
      b.onclick = function () {
        Q2.q = parseInt(b.getAttribute('data-zq'), 10);
        applyTier(); qSave();
        try { if (typeof toast === 'function') toast('画质：' + TIERS[Q2.q].n, '#8dffb8'); } catch (e) { /* 忽略 */ }
        try { renderOpts(); } catch (e) { /* 忽略 */ }
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-zwx]'), function (b) {
      b.onclick = function () {
        Q2.wx = parseInt(b.getAttribute('data-zwx'), 10);
        qSave();
        try { renderOpts(); } catch (e) { /* 忽略 */ }
      };
    });
  }
  var _ro = window.renderOpts;
  if (typeof _ro === 'function') {
    window.renderOpts = function () {
      var r = _ro.apply(null, arguments);
      try { patchOpts(); } catch (e) { /* 忽略 */ }
      return r;
    };
  }

  try {
    if (window.__cg) window.__cg.version = '2.5.0';
    var vEl = document.querySelector('#setup .capTop');
    if (vEl) vEl.textContent = '战役部署 · v2.5.0';
  } catch (e) { /* 忽略 */ }

  window.__cgs = { Q2: Q2, TIERS: TIERS, applyTier: applyTier, wxNow: wxNow };
})();
