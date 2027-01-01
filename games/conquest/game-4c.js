/* =========================================================
   铁与旗 · 极简征服  v1.7.0 扩展层 · 第 c 部分
   存档 v5 / 战报扩展 / 地图绘制（缩放·平移·画质）
   —— 在 game-3.js 之后按 a→f 顺序加载，只做"覆盖"，原三段保持不动
   ========================================================= */
/* ---------- 存档（v5：兵种 / 将领 / 政策 / 科技 + 3 个槽位） ---------- */
var SAVE_KEYS = ['conquest_slot_1', 'conquest_slot_2', 'conquest_slot_3'];
function snapshot() {
  if (!S) return null;
  return {
    v: 5, radius: S.radius, turn: S.turn,
    sea: S.sea || [],
    pol: S.pol || [], tech: S.tech || [], polDraft: S.polDraft || [],
    factions: S.factions.map(function (f) {
      return {
        name: f.name, color: f.color, gold: f.gold, food: f.food, alive: f.alive,
        capitalId: f.capitalId, isPlayer: f.isPlayer, aggro: f.aggro,
        peak: f.peak, battles: f.battles, wins: f.wins, loses: f.loses, takes: f.takes,
        starveTurns: f.starveTurns, deadTurn: f.deadTurn, killedBy: f.killedBy,
        mat: f.mat, sold: f.sold, persona: f.persona, bought: f.bought,
        gen: f.gen || null
      };
    }),
    log: (S.log || []).slice(-40),
    stat: S.stat || null,
    provs: S.provs.map(function (p) {
      var u = comp(p);
      return {
        q: p.q, r: p.r, owner: p.owner, troops: p.troops, income: p.income, fort: p.fort,
        capitalOf: p.capitalOf, acted: p.acted, terrain: p.terrain, granary: p.granary,
        kind: p.kind, pop: p.pop, blds: p.blds, works: p.works, road: !!p.road,
        u: { inf: u.inf, cav: u.cav, art: u.art }
      };
    })
  };
}
function saveGame2() {
  if (!S || S.over) return;
  if (!OPTS.autoSave) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); } catch (e) { /* 忽略 */ }
}
function saveSlot(i) {
  if (!S || S.over) return false;
  try {
    localStorage.setItem(SAVE_KEYS[i], JSON.stringify(snapshot()));
    toast('已存到槽位 ' + (i + 1), '#8dffb8');
    sfx('coin');
    renderSlots();
    return true;
  } catch (e) { toast('存档失败', '#ff9ea1'); return false; }
}
function slotInfo(i) {
  try {
    var d = JSON.parse(localStorage.getItem(SAVE_KEYS[i]) || 'null');
    if (!d) return null;
    var mine = 0;
    (d.provs || []).forEach(function (p) { if (p.owner === 'f0') mine++; });
    return { turn: d.turn, radius: d.radius, provs: (d.provs || []).length, mine: mine };
  } catch (e) { return null; }
}
function loadSlot(i) {
  try {
    var d = JSON.parse(localStorage.getItem(SAVE_KEYS[i]) || 'null');
    if (!d) return false;
    restore2(d);
    notifyPlay();
    return true;
  } catch (e) { return false; }
}
function delSlot(i) {
  try { localStorage.removeItem(SAVE_KEYS[i]); } catch (e) { /* 忽略 */ }
  renderSlots();
}
function loadSave2() {
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    var d = JSON.parse(raw);
    if (!d || !d.provs) return null;
    if ([1, 2, 3, 4, 5].indexOf(d.v) < 0) return null;
    return d;
  } catch (e) { return null; }
}
function restore2(data) {
  T.R = data.radius;
  T.s = hexSizeFor(data.radius);
  var provs = buildProvinces(data.radius);
  byKey = {};
  provs.forEach(function (p) { byKey[key(p.q, p.r)] = p; });
  var facs = data.factions.map(function (f, i) {
    return {
      id: 'f' + i, name: f.name, color: f.color, gold: f.gold,
      food: f.food === undefined ? 20 : f.food, alive: f.alive, capitalId: f.capitalId,
      isPlayer: i === 0, aggro: f.aggro || 1.1,
      peak: f.peak || 0, battles: f.battles || 0, wins: f.wins || 0, loses: f.loses || 0,
      takes: f.takes || 0, starveTurns: f.starveTurns || 0, deadTurn: f.deadTurn || 0,
      killedBy: f.killedBy || null, mat: f.mat === undefined ? 0 : f.mat, sold: f.sold || 0,
      persona: f.persona || PERSONAS[i % 3].key, bought: f.bought || 0,
      gen: f.gen || null
    };
  });
  data.provs.forEach(function (sp) {
    var p = byKey[key(sp.q, sp.r)];
    if (!p) return;
    p.owner = sp.owner; p.troops = sp.troops; p.income = sp.income;
    p.fort = sp.fort; p.capitalOf = sp.capitalOf; p.acted = sp.acted;
    p.terrain = sp.terrain || 'plain';
    p.granary = !!sp.granary;
    p.kind = sp.kind || (sp.capitalOf ? 'city' : 'rural');
    p.works = sp.works === undefined ? (sp.fort ? 2 : 0) : sp.works;
    p.pop = sp.pop === undefined ? (p.kind === 'city' ? 12 : 6) : sp.pop;
    p.blds = (sp.blds || []).filter(function (k) { return !!BLD[k]; });
    p.road = !!sp.road;
    p.u = sp.u ? { inf: sp.u.inf || 0, cav: sp.u.cav || 0, art: sp.u.art || 0 }
      : { inf: p.troops, cav: 0, art: 0 };
    if (p.u.inf + p.u.cav + p.u.art !== p.troops) scaleU(p, p.troops);
  });
  S = {
    radius: data.radius, sea: data.sea && data.sea.length ? data.sea : buildSea(data.radius),
    factions: facs, provs: provs, turn: data.turn,
    order: facs.map(function (f) { return f.id; }),
    log: data.log || [],
    stat: data.stat || { battles: 0, wins: 0, loses: 0, takes: 0, elims: 0, starve: 0, hardest: null },
    preQueue: [], postQueue: [], aiStage: 'pre',
    phase: 'player', sel: null, mode: 'normal', pending: null, aiQueue: [], over: null, intro: false,
    pol: data.pol || [], tech: data.tech || [], polDraft: data.polDraft || []
  };
  /* 老档补将领 */
  S.factions.forEach(function (f, i) { if (!f.gen && f.alive) makeGeneral(f, i); });
  document.getElementById('setup').style.display = 'none';
  document.getElementById('over').classList.remove('show');
  bgSig = '';
  renderTop(); renderPanel();
}

/* ---------- 战报扩展 ---------- */
var _buildReport = window.buildReport;
function buildReport2(win) {
  var h = _buildReport(win);
  var me = S ? S.factions[0] : null;
  if (!me || !S) return h;
  var lines = [];
  if (me.gen) {
    lines.push('<div class="rRow"><span class="rNm">将领 ' + esc(me.gen.n) + ' · ' +
      esc(me.gen.perkName || genPerkName(me.gen.perk)) +
      (me.gen.cd > 0 ? ' · 伤停 ' + me.gen.cd + ' 回合' : ' · 在任') + '</span></div>');
  }
  if ((S.pol || []).length) {
    lines.push('<div class="rRow"><span class="rNm">政策 ' +
      S.pol.map(function (id) {
        var n = '';
        POLS.forEach(function (p) { if (p.id === id) n = p.name; });
        return n;
      }).join(' · ') + '</span></div>');
  }
  if ((S.tech || []).length) {
    lines.push('<div class="rRow"><span class="rNm">科技 ' +
      S.tech.map(function (id) { return techName(id); }).join(' · ') + '</span></div>');
  }
  var u = { inf: 0, cav: 0, art: 0 };
  S.provs.forEach(function (p) {
    if (p.owner !== me.id) return;
    var cu = comp(p);
    u.inf += cu.inf; u.cav += cu.cav; u.art += cu.art;
  });
  lines.push('<div class="rRow"><span class="rNm">现存兵力 步 ' + u.inf + ' · 骑 ' + u.cav + ' · 炮 ' + u.art + '</span></div>');
  if (lines.length) h += '<div class="rHd">扩展战报</div>' + lines.join('');
  return h;
}

/* ---------- 地图绘制（缩放 / 平移 / 画质） ---------- */
var VIEW = { z: 1, ox: 0, oy: 0 };
var GEST = { down: false, x0: 0, y0: 0, moved: 0, t0: 0, long: null, drag: false, lock: false };

function clampView() {
  VIEW.z = Math.max(1, Math.min(3.2, VIEW.z));
  var w = MAPW / VIEW.z, h = MAPH / VIEW.z;
  VIEW.ox = Math.max(0, Math.min(MAPW - w, VIEW.ox));
  VIEW.oy = Math.max(0, Math.min(MAPH - h, VIEW.oy));
}
function paintBase2(g) {
  g.setTransform(SX, 0, 0, SY, 0, 0);
  g.clearRect(0, 0, MAPW, MAPH);
  g.fillStyle = '#060e0a';
  g.fillRect(0, 0, MAPW, MAPH);

  if (OPTS.grid && OPTS.q > 0) {
    g.strokeStyle = OPTS.q > 1 ? 'rgba(62,224,127,.05)' : 'rgba(62,224,127,.04)';
    g.lineWidth = 1;
    var step = OPTS.q > 1 ? 24 : 40;
    for (var gx = 0; gx <= MAPW; gx += step) {
      g.beginPath(); g.moveTo(gx + .5, 0); g.lineTo(gx + .5, MAPH); g.stroke();
    }
    for (var gy = 0; gy <= MAPH; gy += step) {
      g.beginPath(); g.moveTo(0, gy + .5); g.lineTo(MAPW, gy + .5); g.stroke();
    }
  }

  if (S) {
    var seaCells = S.sea || [];
    for (var sc = 0; sc < seaCells.length; sc++) {
      var sp = ax2px(seaCells[sc].q, seaCells[sc].r);
      hexPathOn(g, sp.x, sp.y, T.s * 0.97);
      g.fillStyle = OPTS.q > 1 ? 'rgba(20,58,84,.62)' : 'rgba(20,58,84,.5)';
      g.fill();
      g.strokeStyle = 'rgba(96,186,214,.22)';
      g.lineWidth = 1.1;
      g.stroke();
      if (OPTS.wave && OPTS.q > 1) {
        g.strokeStyle = 'rgba(120,206,230,.20)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(sp.x - T.s * 0.28, sp.y + T.s * 0.06);
        g.quadraticCurveTo(sp.x - T.s * 0.1, sp.y - T.s * 0.1, sp.x + T.s * 0.06, sp.y + T.s * 0.06);
        g.quadraticCurveTo(sp.x + T.s * 0.2, sp.y + T.s * 0.2, sp.x + T.s * 0.3, sp.y + T.s * 0.04);
        g.stroke();
      }
    }
  }

  if (OPTS.halo && OPTS.q > 0) {
    var rg = g.createRadialGradient(CX, CY, 20, CX, CY, 320);
    rg.addColorStop(0, 'rgba(62,224,127,.08)');
    rg.addColorStop(1, 'rgba(62,224,127,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, MAPW, MAPH);
  }
}
function baseCanvas2() {
  var sig = cvs.width + 'x' + cvs.height + '|q' + OPTS.q +
    '|g' + (OPTS.grid ? 1 : 0) + 'h' + (OPTS.halo ? 1 : 0) + 'w' + (OPTS.wave ? 1 : 0) + '|' + (S
    ? (S.radius + ':' + (S.sea ? S.sea.length : 0) + ':' + (S.sea && S.sea[0] ? S.sea[0].q + ',' + S.sea[0].r : ''))
    : 'none');
  if (bgCv && bgSig === sig) return bgCv;
  var cv = document.createElement('canvas');
  cv.width = Math.max(1, cvs.width);
  cv.height = Math.max(1, cvs.height);
  paintBase2(cv.getContext('2d'));
  bgCv = cv;
  bgSig = sig;
  return cv;
}

var lastDraw = 0, frameN = 0;
function draw2() {
  var now = (window.performance && performance.now) ? performance.now() : Date.now();
  if (OPTS.fps === 30 && now - lastDraw < 28) return;
  lastDraw = now;
  if (S && (frameN++ % 8) === 0) syncAll();
  pulse += 0.05;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  var z = VIEW.z;
  ctx.drawImage(baseCanvas2(),
    -VIEW.ox * SX * z, -VIEW.oy * SY * z, cvs.width * z, cvs.height * z);
  ctx.setTransform(SX * z, 0, 0, SY * z, -VIEW.ox * SX * z, -VIEW.oy * SY * z);

  if (!S) return;

  var sel = S.sel ? S.provs.filter(function (p) { return p.id === S.sel; })[0] : null;
  var nbs = sel ? neighbors(sel) : [];
  var cavReach = (sel && hasCav(sel)) ? twoHops(sel) : [];
  var meId = S.factions[0].id;

  for (var i = 0; i < S.provs.length; i++) {
    var p = S.provs[i];
    var c = colorOf(p.owner);
    var s = T.s;
    var x = p.pos.x, y = p.pos.y;

    hexPath(x, y, s * 0.94);
    ctx.fillStyle = p.owner === 'neutral' ? 'rgba(120,145,165,.10)' : rgba(c, 0.34);
    ctx.fill();

    if (p.flash > 0 && OPTS.fx) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, p.flash);
      hexPath(x, y, s * 0.94);
      ctx.fillStyle = rgba(c, 0.35);
      ctx.fill();
      ctx.restore();
      p.flash -= 0.03;
    } else if (p.flash > 0) {
      p.flash -= 0.03;
    }

    hexPath(x, y, s * 0.94);
    ctx.lineWidth = p.capitalOf ? 3 : (p.owner === 'neutral' ? 1.4 : 2.1);
    ctx.strokeStyle = p.owner === 'neutral' ? 'rgba(122,180,150,.34)' : rgba(c, p.capitalOf ? 1 : 0.92);
    ctx.stroke();

    if (p.owner === 'neutral' && OPTS.q > 0) {
      ctx.save();
      hexPath(x, y, s * 0.94);
      ctx.clip();
      ctx.strokeStyle = 'rgba(122,180,150,.12)';
      ctx.lineWidth = 2;
      for (var d = -s; d < s; d += 7) {
        ctx.beginPath();
        ctx.moveTo(x + d, y - s);
        ctx.lineTo(x + d + s * 2, y + s);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawTerrainMark(p, x, y, s);

    if (sel && p.id === sel.id) {
      ctx.save();
      var pr = 0.5 + 0.5 * Math.sin(pulse * 1.6);
      hexPath(x, y, s * (0.94 + 0.03 * pr));
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = rgba(c, 0.22);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#8dffb8';
      ctx.stroke();
      ctx.restore();
    } else if (nbs.indexOf(p) >= 0) {
      hexPath(x, y, s * 0.94);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = p.owner === meId ? 'rgba(76,232,140,.85)' : 'rgba(255,92,122,.82)';
      ctx.stroke();
    } else if (cavReach.indexOf(p) >= 0 && p.owner !== meId) {
      hexPath(x, y, s * 0.94);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(255,190,61,.7)';
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (p.capitalOf) {
      ctx.save();
      ctx.translate(x, y - s * 0.52);
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(0, -4.5); ctx.lineTo(4, -1.2); ctx.lineTo(2.6, 4); ctx.lineTo(-2.6, 4); ctx.lineTo(-4, -1.2);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    /* 驻军数字 */
    var u = comp(p);
    var fs = Math.max(11, Math.min(18, s * 0.62));
    ctx.save();
    ctx.font = '700 ' + fs + 'px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.owner === 'neutral' ? 'rgba(200,224,210,.78)' : '#ffffff';
    ctx.fillText(String(p.troops), x, y + ((p.works || 0) > 0 ? -1 : 0));
    ctx.restore();

    /* 兵种构成：多兵种时在数字下方排三个小色点 */
    if (OPTS.dots && OPTS.q > 1 && p.owner !== 'neutral' && p.troops > 0) {
      var types = [];
      if (u.inf) types.push(['#4fc3f7', u.inf]);
      if (u.cav) types.push(['#ffd54f', u.cav]);
      if (u.art) types.push(['#ffbe3d', u.art]);
      if (types.length) {
        ctx.save();
        var bw2 = 3.2 + types.length * 6.4;
        var bx = x - bw2 / 2;
        for (var ti = 0; ti < types.length; ti++) {
          ctx.fillStyle = types[ti][0];
          ctx.globalAlpha = 0.85;
          ctx.fillRect(bx + ti * 6.4, y + s * 0.46, 4.6, 2.6);
        }
        ctx.restore();
      }
    }

    if ((p.works || 0) > 0) {
      ctx.save();
      ctx.translate(x, y + s * 0.62);
      var wc = p.capitalOf ? '#ffd54f' : (p.works >= 2 ? 'rgba(255,190,61,.95)' : 'rgba(179,136,255,.9)');
      ctx.fillStyle = wc;
      if (p.works >= 2) {
        ctx.beginPath();
        ctx.moveTo(-3.6, -2.6); ctx.lineTo(-1.6, -2.6); ctx.lineTo(-1.6, -1); ctx.lineTo(0.4, -1);
        ctx.lineTo(0.4, -2.6); ctx.lineTo(2.2, -2.6); ctx.lineTo(2.2, 2.6); ctx.lineTo(-3.6, 2.6);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-4, 2); ctx.lineTo(-4, -1); ctx.lineTo(-2, 0.4); ctx.lineTo(0, -1.4);
        ctx.lineTo(2, 0.4); ctx.lineTo(4, -1); ctx.lineTo(4, 2);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    if (p.road) {
      ctx.save();
      ctx.translate(x + s * 0.40, y - s * 0.42);
      ctx.strokeStyle = 'rgba(255,223,160,.8)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2.2, 2.2]);
      ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.lineTo(3.6, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -3.6); ctx.lineTo(0, 3.6); ctx.stroke();
      ctx.restore();
    }

    if (p.kind === 'city') {
      ctx.save();
      ctx.translate(x - s * 0.5, y - s * 0.5);
      ctx.fillStyle = 'rgba(255,213,79,.9)';
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.fillStyle = 'rgba(20,40,30,.85)';
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    /* 将领：金色五角星 */
    var g2 = OPTS.showGen ? genAt(p) : null;
    if (g2) {
      ctx.save();
      ctx.translate(x + s * 0.5, y - s * 0.52);
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      for (var k2 = 0; k2 < 5; k2++) {
        var a2 = -Math.PI / 2 + k2 * Math.PI * 2 / 5;
        var a3 = a2 + Math.PI / 5;
        var r1 = 4.2, r2 = 1.9;
        ctx.lineTo(Math.cos(a2) * r1, Math.sin(a2) * r1);
        ctx.lineTo(Math.cos(a3) * r2, Math.sin(a3) * r2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (p.acted && p.owner === meId) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#060e0a';
      ctx.beginPath();
      ctx.arc(x + s * 0.62, y - s * 0.55, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  /* 特效 */
  for (var j = fxArr.length - 1; j >= 0; j--) {
    var f = fxArr[j];
    f.t += 0.016 * OPTS.fxSpeed;
    var kk = f.t / f.life;
    if (kk >= 1 || !OPTS.fx) { fxArr.splice(j, 1); continue; }
    ctx.save();
    if (f.kind === 'ring') {
      ctx.globalAlpha = Math.max(0, 0.85 * (1 - kk));
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r0 + (f.r1 - f.r0) * kk, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      var a4 = kk < 0.12 ? kk / 0.12 : (1 - (kk - 0.12) / 0.88);
      ctx.globalAlpha = Math.max(0, a4);
      ctx.fillStyle = f.color;
      ctx.font = '700 ' + (f.small ? 12 : 15) + 'px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, f.y - kk * 14);
    }
    ctx.restore();
  }

  /* 缩放指示 */
  if (VIEW.z > 1.02) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(4,10,7,.72)';
    ctx.fillRect(6, cvs.height - 24, 46, 16);
    ctx.fillStyle = '#8dffb8';
    ctx.font = '700 10px ui-monospace,monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('×' + VIEW.z.toFixed(1), 13, cvs.height - 16);
    ctx.restore();
  }
}


