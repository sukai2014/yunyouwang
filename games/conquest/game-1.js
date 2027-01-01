
/* =========================================================
   铁与旗 · 极简征服
   六边形地图 · 回合制扩张 · 抓王城定胜负
   ========================================================= */

var MAPW = 360, MAPH = 364, CX = 180, CY = 182;
var SQ3 = Math.sqrt(3);
var cvs = document.getElementById('map');
var ctx = cvs.getContext('2d');
var stage = document.getElementById('stage');
var SX = 1, SY = 1;

/* ---------- 地形 ---------- */
var BLD = {
  farm:    { name: '农场', cost: 4, food: 1, tag: '作物 +1 粮' },
  pasture: { name: '牧场', cost: 6, food: 3, tag: '牲畜 +3 粮' },
  house:   { name: '房子', cost: 5, pop: 3, popCity: 6, tag: '人口 +3 / 城市 +6' },
  factory: { name: '工厂', cost: 10, mat: 1, cityOnly: true, tag: '物资 +1 · 仅城市' }
};
var BLD_LIST = ['farm', 'pasture', 'house', 'factory'];
var WORKS = [
  { name: '工事无', short: '—', def: 1, cost: 0 },
  { name: '堑壕', short: '堑壕', def: 1.25, cost: 8 },
  { name: '堡垒', short: '堡垒', def: 1.45, cost: 16 },
  { name: '要塞', short: '要塞', def: 1.65, cost: 26 }
];
var SLOTS = { rural: 2, city: 3 };
var POP_CAP = { rural: 10, city: 18 };
var ROAD_COST = 6;

/* 季节：每 4 回合换一季，16 回合一年 */
var SEASONS = [
  { name: '春', tip: '无额外增减' },
  { name: '夏', tip: '无额外增减' },
  { name: '秋', tip: '各省产粮 +20%' },
  { name: '冬', tip: '粮耗 ×1.5 · 出击 −1 兵' }
];

/* 市场报价 */
var MKT = {
  food: { name: '粮草', sell: { give: 3, get: 1 }, buy: { get: 2, cost: 1 } },
  mat:  { name: '物资', sell: { give: 1, get: 6 }, buy: { get: 1, cost: 9 } }
};

/* AI 性格 */
var PERSONAS = [
  { key: 'aggro',  name: '好战', dAggro: -0.10, pWorks: 0.20, pTrade: 0.00 },
  { key: 'turtle', name: '筑垒', dAggro: 0.16,  pWorks: 0.85, pTrade: 0.15 },
  { key: 'trader', name: '经商', dAggro: 0.00,  pWorks: 0.35, pTrade: 0.90 }
];

var TERRAIN = {
  plain:  { name: '平原', def: 1.00, income: 2, food: 2, atkPen: 0, capMax: 60 },
  hill:   { name: '丘陵', def: 1.25, income: 1, food: 1, atkPen: 0, capMax: 60 },
  forest: { name: '森林', def: 1.20, income: 1, food: 1, atkPen: 1, capMax: 60 },
  mount:  { name: '山地', def: 1.50, income: 1, food: 0, atkPen: 0, capMax: 40 },
  river:  { name: '河流', def: 1.15, income: 3, food: 2, atkPen: 1, capMax: 60 }
};
function terrainOf(p) { return (p && TERRAIN[p.terrain]) || TERRAIN.plain; }
function mulTxt(x) { return x === 1 ? '1.0' : (x.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')); }
function terrStr(p) {
  var t = terrainOf(p);
  return t.name + ' · 防 ' + mulTxt(t.def) + ' · 上限 ' + t.capMax;
}
function rollTerrain(provs) {
  var W = [['plain', 30], ['hill', 26], ['forest', 22], ['mount', 15], ['river', 7]];
  var total = 0;
  W.forEach(function (w) { total += w[1]; });
  provs.forEach(function (p) {
    var x = Math.random() * total, acc = 0, pick = 'plain';
    for (var i = 0; i < W.length; i++) { acc += W[i][1]; if (x <= acc) { pick = W[i][0]; break; } }
    p.terrain = pick;
    p.granary = false;
  });
  /* 约 1/4 省是粮仓（山地不设） */
  var cand = provs.filter(function (p) { return p.terrain !== 'mount'; });
  var need = Math.max(2, Math.round(provs.length / 4));
  for (var k = 0; k < need && cand.length; k++) {
    var idx = Math.floor(Math.random() * cand.length);
    cand[idx].granary = true;
    cand.splice(idx, 1);
  }
}
/* 王城自己不吃山地，免得开局就卡在 1.5 倍防御里 */
function softenTerrain(p) {
  if (!p) return;
  if (p.terrain === 'mount') p.terrain = 'hill';
}
function buildSea(R) {
  var RR = R + 1, out = [];
  for (var q = -RR; q <= RR; q++) {
    var rlo = Math.max(-RR, -q - RR), rhi = Math.min(RR, -q + RR);
    for (var r = rlo; r <= rhi; r++) {
      if (hexDist(q, r) !== RR) continue;
      if (Math.random() < 0.66) out.push({ q: q, r: r });
    }
  }
  return out;
}

var PALETTE = ['#4fc3f7', '#ff5c7a', '#b388ff', '#ffd54f', '#69f0ae', '#ffa726', '#26c6da', '#f06292'];
var DEFAULT_NAMES = ['青方', '赤方', '紫方', '金方', '绿方', '橙方'];
var NEUTRAL = '#5b6b78';

var NAMES = ['铁岭', '灰谷', '白河渡', '苍狼坡', '青石关', '野马川', '黑松林', '赤壁崖', '黄沙岗', '断魂桥',
  '风雪原', '石鼓城', '南屏', '北固', '西凉', '东浦', '孤山', '寒鸦岭', '龙脊道', '雁回洲',
  '柳湾', '芦荡', '月牙泉', '鹰嘴岩', '白石滩', '长坡', '虎跳峡', '剑门关', '铜锣峡', '毓秀台',
  '落雁坡', '烽火台', '望江楼', '云梦泽', '枯木岗', '雨花台', '乌衣巷', '清风寨', '铁门关', '银沙洲',
  '双河口', '老鸦岭', '石门坎', '沙角', '桃园', '竹溪', '铜官山', '木渎', '石桥铺', '南浦',
  '北斗坪', '苍梧', '白鹿洞', '金沙滩', '铁炉堡', '云梯关', '独松关', '望云台', '潮音洞', '归雁塔', '江山口'];

var SAVE_KEY = 'conquest_mini_v1';

/* ---------- 状态 ---------- */
var S = null;
var T = { s: 42, R: 2 };
var byKey = {};
var fxArr = [];
var pulse = 0;

/* ---------- 工具 ---------- */
function hexDist(q, r) { return (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; }
function rgba(hex, a) {
  var h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function hexSizeFor(R) {
  var RR = R + 1;                    /* 外圈留给海洋 */
  var s1 = (MAPW - 12) / (3 * RR + 2);
  var s2 = (MAPH - 10) / (SQ3 * (2 * RR + 1));
  return Math.min(40, s1, s2);
}
function ax2px(q, r) {
  return { x: T.s * 1.5 * q + CX, y: T.s * SQ3 * (r + q / 2) + CY };
}
function key(q, r) { return q + ',' + r; }
function provAt(q, r) { return byKey[key(q, r)] || null; }
var NB = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
function neighbors(p) {
  var out = [];
  for (var i = 0; i < 6; i++) {
    var n = provAt(p.q + NB[i][0], p.r + NB[i][1]);
    if (n) out.push(n);
  }
  return out;
}
function PERSONA_OF(F) {
  for (var i = 0; i < PERSONAS.length; i++) if (PERSONAS[i].key === (F.persona || 'aggro')) return PERSONAS[i];
  return PERSONAS[0];
}
function factionOf(id) {
  for (var i = 0; i < S.factions.length; i++) if (S.factions[i].id === id) return S.factions[i];
  return null;
}
function colorOf(owner) {
  if (owner === 'neutral') return NEUTRAL;
  var f = factionOf(owner);
  return f ? f.color : NEUTRAL;
}

/* ---------- 适配 ---------- */
function fit() {
  var W = window.innerWidth, H = window.innerHeight;
  var land = (W / H >= 1.06) && W >= 560;
  var bw, bh;
  if (land) {
    /* 横屏：地图在左、指令在右，画布按可用高度铺满 */
    if (!stage.classList.contains('land')) stage.classList.add('land');
    /* 关键修复：竖屏分支写过内联 transform（translate(-50%,-50%) scale），
       横屏必须显式清掉，否则被 iframe 从小窗放大时会整块偏移并被裁切 */
    stage.style.transform = 'none';
    var pw = Math.max(300, Math.min(380, Math.round(W * 0.26)));
    stage.style.setProperty('--panelW', pw + 'px');
    var availW = Math.max(140, W - pw - 14);
    var availH = Math.max(140, H - 58);
    var ch = availH, cw = availH * (MAPW / MAPH);
    if (cw > availW) { cw = availW; ch = cw * (MAPH / MAPW); }
    cvs.style.width = Math.round(cw) + 'px';
    cvs.style.height = Math.round(ch) + 'px';
    var jo = Math.min(3, Math.max(1.6, window.devicePixelRatio || 1));
    bw = Math.max(1, Math.round(cw * jo));
    bh = Math.max(1, Math.round(ch * jo));
  } else {
    /* 竖屏：保持 360×686 版心等比缩放 */
    stage.classList.remove('land');
    stage.style.removeProperty('--panelW');
    cvs.style.width = '';
    cvs.style.height = '';
    var s = Math.min(W / 360, H / 660);
    if (!isFinite(s) || s <= 0) s = 1;
    stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
    var dpr = Math.min(3, (window.devicePixelRatio || 1) * s);
    bw = Math.max(1, Math.round(MAPW * dpr));
    bh = Math.max(1, Math.round(MAPH * dpr));
  }
  if (cvs.width !== bw || cvs.height !== bh) { cvs.width = bw; cvs.height = bh; }
  SX = bw / MAPW; SY = bh / MAPH;
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', function () { setTimeout(fit, 120); });
/* iframe / 分屏场景：宿主可能在脚本执行后才把窗口撑大，补两次兜底重排 */
setTimeout(fit, 120);
setTimeout(fit, 600);
if (window.ResizeObserver) { try { new ResizeObserver(function () { fit(); }).observe(document.documentElement); } catch (e) { /* 忽略 */ } }

/* ---------- 建立地图 ---------- */
function buildProvinces(R) {
  T.R = R;
  T.s = hexSizeFor(R);
  var list = [];
  for (var q = -R; q <= R; q++) {
    var rlo = Math.max(-R, -q - R), rhi = Math.min(R, -q + R);
    for (var r = rlo; r <= rhi; r++) list.push({ q: q, r: r });
  }
  byKey = {};
  var k = 0;
  list.forEach(function (c) {
    var p = {
      id: 'p' + k, q: c.q, r: c.r,
      name: NAMES[k % NAMES.length],
      owner: 'neutral', troops: 3, income: 2, fort: false,
      terrain: 'plain', granary: false,
      kind: 'rural', pop: 6, blds: [], works: 0, road: false,
      acted: false, capitalOf: null, flash: 0
    };
    p.pos = ax2px(c.q, c.r);
    list[k] = p;
    byKey[key(c.q, c.r)] = p;
    k++;
  });
  return list;
}

/* ---------- 开局 ---------- */
function newGame(opts) {
  var R = opts.radius;
  T.R = R;
  T.s = hexSizeFor(R);
  var provs = buildProvinces(R);

  rollTerrain(provs);

  var facs = [];
  for (var i = 0; i < opts.factions.length; i++) {
    var cfg = opts.factions[i];
    facs.push({
      id: 'f' + i, name: cfg.name, color: cfg.color,
      gold: i === 0 ? 18 : 12, food: i === 0 ? 24 : 16, mat: i === 0 ? 2 : 1,
      alive: true, capitalId: null,
      isPlayer: i === 0,
      persona: i === 0 ? 'player' : PERSONAS[(i + Math.floor(Math.random() * 3)) % 3].key,
      aggro: i === 0 ? 0 : 1.02 + Math.random() * 0.22
    });
  }

  /* 开局位置：外圈按角度均匀分散 */
  var ring = provs.filter(function (p) { return hexDist(p.q, p.r) === R; });
  ring.sort(function (a, b) {
    return Math.atan2(a.pos.y - CY, a.pos.x - CX) - Math.atan2(b.pos.y - CY, b.pos.x - CX);
  });
  var used = {};
  var starts = [];
  for (var f = 0; f < facs.length; f++) {
    var idx = Math.floor(f * ring.length / facs.length) % ring.length;
    var cap = ring[idx];
    for (var tryN = 0; tryN < ring.length && used[cap.id]; tryN++) {
      idx = (idx + 1) % ring.length;
      cap = ring[idx];
    }
    starts.push(cap);
    used[cap.id] = 1;
  }
  /* 打乱出生位分配，避免固定位置系统性吃亏 */
  starts.sort(function () { return Math.random() - 0.5; });
  for (var f2 = 0; f2 < facs.length; f2++) {
    var cap = starts[f2];
    cap.owner = facs[f2].id;
    cap.capitalOf = facs[f2].id;
    cap.troops = 8;
    cap.income = 4;
    cap.fort = false;
    cap.kind = 'city';
    cap.pop = 12;
    cap.works = 1;          /* 首都自带堑壕，开局不能一刀破 */
    cap.blds = ['house'];   /* 首都自带一处民居 */
    softenTerrain(cap);
    facs[f2].capitalId = cap.id;
    /* 附赠 1 块邻省 */
    var nbs = neighbors(cap);
    for (var j = 0; j < nbs.length; j++) {
      if (nbs[j].owner === 'neutral' && !used[nbs[j].id] && !nbs[j].capitalOf) {
        nbs[j].owner = facs[f2].id;
        nbs[j].troops = 3;
        used[nbs[j].id] = 1;
        break;
      }
    }
  }

  /* 中立省驻军：地形越难打，守军越多；收入按地形 */
  provs.forEach(function (p) {
    if (p.owner !== 'neutral') return;
    var d = hexDist(p.q, p.r);
    var t = terrainOf(p);
    p.troops = 3 + Math.floor(Math.random() * 3) + (d === 0 ? 3 : 0) + (p.terrain === 'mount' ? 2 : 0);
    p.income = d === 0 ? Math.max(3, t.income) : t.income;
    p.fort = false;
    p.works = Math.random() < (p.terrain === 'mount' ? 0.3 : 0.16) ? (Math.random() < 0.4 ? 2 : 1) : 0;
    p.pop = 5 + Math.floor(Math.random() * 4);
  });
  /* 保证中心省够硬 */
  var center = provAt(0, 0);
  if (center && center.owner === 'neutral') { center.troops = Math.max(center.troops, 6); center.income = 3; }

  S = {
    radius: R,
    sea: buildSea(R),
    factions: facs,
    provs: provs,
    turn: 1,
    order: facs.map(function (f) { return f.id; }),
    log: [],
    stat: { battles: 0, wins: 0, loses: 0, takes: 0, elims: 0, starve: 0, hardest: null },
    preQueue: [], postQueue: [], aiStage: 'pre',
    phase: 'player',
    sel: null,
    mode: 'normal',
    pending: null,
    aiQueue: [],
    over: null,
    intro: true,
    log: [],
    stat: { battles: 0, wins: 0, loses: 0, takes: 0, elims: 0, starve: 0, hardest: null }
  };
  document.getElementById('setup').style.display = 'none';
  document.getElementById('over').classList.remove('show');
  fxArr.length = 0;
  renderTop();
  renderPanel();
  toast('第 01 回合 · 部署', '#3ee07f');
  logEvent('start', '战役开始 · ' + provs.length + ' 省 · ' + facs.length + ' 方');
  return S;
}

/* ---------- 数值 ---------- */
function mobBonus() { return Math.min(3, Math.floor(((S ? S.turn : 1) - 1) / 10)); }
function isCity(p) { return p && p.kind === 'city'; }
function slotsOf(p) { return SLOTS[p.kind] || 2; }
function bldCount(p, key) {
  var n = 0;
  (p.blds || []).forEach(function (b) { if (b === key) n++; });
  return n;
}
function troopCap(p) {
  return Math.min(terrainOf(p).capMax, (p.pop || 0) + 8);
}
function popCapOf(p) {
  var base = POP_CAP[p.kind] || POP_CAP.rural;
  return base + bldCount(p, 'house') * (p.kind === 'city' ? 6 : 3);
}

/* ---------- 季节 ---------- */
function seasonKey() { return Math.floor(((S.turn - 1) % 16) / 4); }
function seasonNow() { return SEASONS[seasonKey()]; }
function isWinter() { return seasonKey() === 3; }
function isAutumn() { return seasonKey() === 2; }

/* ---------- 道路：相邻修路可越一省出击 ---------- */
function canStrike(src, dst) {
  if (!src) return false;
  if (neighbors(src).indexOf(dst) >= 0) return true;
  if (!src.road) return false;
  return neighbors(src).some(function (n) {
    return n.owner === src.owner && n.road && neighbors(n).indexOf(dst) >= 0;
  });
}
function roadHops(src, dst) {
  return neighbors(src).indexOf(dst) >= 0 ? 1 : 2;
}
function buildRoad(p, F) {
  if (!F || p.owner !== F.id || p.road) return false;
  if (F.gold < ROAD_COST) return false;
  F.gold -= ROAD_COST;
  p.road = true;
  p.flash = 0.35;
  addFx('text', { text: '路通了', color: '#8dffb8', x: p.pos.x, y: p.pos.y - T.s * 0.3, small: true });
  return true;
}

/* ---------- 围城：四周全是同一个敌人 ---------- */
function isBesieged(p) {
  if (!p || p.owner === 'neutral') return false;
  var nbs = neighbors(p);
  if (!nbs.length) return false;
  var foe = null;
  for (var i = 0; i < nbs.length; i++) {
    var o = nbs[i].owner;
    if (o === p.owner || o === 'neutral') continue;
    if (foe === null) foe = o;
    else if (foe !== o) return false;
  }
  return foe !== null;
}

/* ---------- 市场 ---------- */
function foodCapOf(F) {
  var n = 0;
  S.provs.forEach(function (p) { if (p.owner === F.id) n++; });
  return 15 + n * 3;
}
function openMarket() {
  if (!S || S.over || S.phase !== 'player') return;
  renderMarket();
  document.getElementById('market').classList.add('show');
}
function closeMarket() {
  document.getElementById('market').classList.remove('show');
  renderTop(); renderPanel();
}
function renderMarket() {
  if (!S) return;
  var me = S.factions[0];
  document.getElementById('mkGold').textContent = String(me.gold);
  document.getElementById('mkFood').textContent = String(Math.round(me.food || 0));
  document.getElementById('mkMat').textContent = String(me.mat || 0);
  var rows = '';
  ['food', 'mat'].forEach(function (k) {
    var g = MKT[k];
    var label = k === 'food'
      ? ('卖 ' + g.sell.give + ' 粮 = 1✦　买 1✦ = ' + g.buy.get + ' 粮')
      : ('卖 1 物资 = ' + g.sell.get + '✦　买 1 物资 = ' + g.buy.cost + '✦');
    var b = '';
    [['sell', 1, '卖 ×1'], ['sell', 5, '卖 ×5'], ['buy', 1, '买 ×1'], ['buy', 5, '买 ×5']].forEach(function (o) {
      var d = o[0], n = o[1], dis = '';
      if (d === 'sell') {
        if ((me[k] || 0) < g.sell.give * n) dis = 'disabled';
      } else {
        if (me.gold < g.buy.cost * n) dis = 'disabled';
        if (k === 'food' && (me.food || 0) + g.buy.get * n > foodCapOf(me)) dis = 'disabled';
        if (k === 'mat' && (me.mat || 0) + g.buy.get * n > 12) dis = 'disabled';
      }
      b += '<button data-k="' + k + '" data-d="' + d + '" data-n="' + n + '" ' + dis + '>' + o[2] + '</button>';
    });
    rows += '<div class="mkRow"><div class="mkN"><b>' + g.name + '</b><span>' + label + '</span></div>' +
      '<div class="mkB">' + b + '</div></div>';
  });
  var box = document.getElementById('mkRows');
  box.innerHTML = rows;
  Array.prototype.forEach.call(box.querySelectorAll('button'), function (btn) {
    btn.onclick = function () {
      if (doTrade(btn.getAttribute('data-k'), btn.getAttribute('data-d'), parseInt(btn.getAttribute('data-n'), 10))) {
        renderMarket();
      } else toast('这一单做不了', '#ff9ea1');
    };
  });
}
function doTrade(k, dir, n) {
  if (!S || S.over || S.phase !== 'player') return false;
  var me = S.factions[0], g = MKT[k];
  if (!g || !n || n < 1) return false;
  if (dir === 'sell') {
    var give = g.sell.give * n, get = g.sell.get * n;
    if ((me[k] || 0) < give) return false;
    me[k] = (me[k] || 0) - give;
    me.gold += get;
    me.sold = (me.sold || 0) + get;
    addFx('text', { text: '+' + get + '✦', color: '#ffd54f', small: true });
    toast('卖出 ' + give + (k === 'food' ? ' 粮' : ' 物资') + ' · +' + get + '✦', '#ffd54f');
  } else {
    var cost = g.buy.cost * n, gain = g.buy.get * n;
    if (me.gold < cost) return false;
    if (k === 'food' && (me.food || 0) + gain > foodCapOf(me)) return false;
    if (k === 'mat' && (me.mat || 0) + gain > 12) return false;
    me.gold -= cost;
    me[k] = (me[k] || 0) + gain;
    me.bought = (me.bought || 0) + gain;
    toast('买入 ' + gain + (k === 'food' ? ' 粮' : ' 物资') + ' · −' + cost + '✦', '#8dffb8');
  }
  renderTop(); renderPanel(); saveGame();
  return true;
}

/* ---------- 随机事件 ---------- */
function fireEvent() {
  if (!S || S.over) return null;
  var pool = ['plague', 'harvest', 'merchant', 'mercenary', 'raid', 'collapse', 'frost'];
  var k = pool[Math.floor(Math.random() * pool.length)];
  var me = S.factions[0], txt = '', col = '#ffbe3d';
  if (k === 'plague') {
    var cand = S.provs.filter(function (p) { return p.owner !== 'neutral' && (p.pop || 0) > 2; });
    if (cand.length) {
      var t = cand[Math.floor(Math.random() * cand.length)];
      t.pop = Math.max(1, (t.pop || 0) - 3);
      txt = '瘟疫：' + t.name + ' 人口 −3';
      col = '#ff9ea1';
    }
  } else if (k === 'harvest') {
    me.food = Math.min(foodCapOf(me), (me.food || 0) + 10);
    txt = '丰收：粮草 +10';
    col = '#8dffb8';
  } else if (k === 'merchant') {
    me.gold += 8;
    txt = '商队路过：金币 +8';
    col = '#ffd54f';
  } else if (k === 'mercenary') {
    if (me.gold >= 12) {
      me.gold -= 12;
      var home = S.provs.filter(function (p) { return p.owner === me.id; })
        .sort(function (a, b) { return b.troops - a.troops; })[0];
      if (home) home.troops = Math.min(troopCap(home), home.troops + 5);
      txt = '雇佣兵入伙：−12✦ · ' + (home ? home.name : '前线') + ' +5 兵';
      col = '#69f0ae';
    } else txt = '雇佣兵路过，你的钱不够';
  } else if (k === 'raid') {
    var foeP = S.provs.filter(function (p) { return p.owner !== 'neutral' && p.owner !== me.id && p.troops > 2; });
    if (foeP.length) {
      var f2 = foeP[Math.floor(Math.random() * foeP.length)];
      f2.troops -= 2;
      txt = '边境骚乱：' + f2.name + ' 驻军 −2';
      col = '#69f0ae';
    }
  } else if (k === 'collapse') {
    var w = S.provs.filter(function (p) { return (p.works || 0) > 0; });
    if (w.length) {
      var w2 = w[Math.floor(Math.random() * w.length)];
      w2.works = w2.works - 1;
      txt = '大雨冲垮工事：' + w2.name + ' 掉一级';
      col = '#ff9ea1';
    }
  } else {
    var mp = S.provs.filter(function (p) { return p.owner === me.id; });
    if (mp.length) {
      var m2 = mp[Math.floor(Math.random() * mp.length)];
      m2.troops = Math.max(1, m2.troops - 2);
      txt = '寒潮：' + m2.name + ' 冻损 2 兵';
      col = '#9ad7ff';
    }
  }
  if (!txt) { txt = '无事发生 · 边境安静了一回合'; col = '#7d9a8c'; }
  toast('事件 · ' + txt, col);
  logEvent('event', '事件：' + txt, col);
  S.events = S.events || [];
  S.events.push({ t: S.turn, txt: txt });
  return txt;
}
function workOf(p) { return WORKS[p.works || 0] || WORKS[0]; }
function matOf(facId) {
  var n = 0;
  S.provs.forEach(function (p) { if (p.owner === facId) n += bldCount(p, 'factory'); });
  return n;
}
function matStock(p) {
  var f = factionOf(p.owner);
  return f && f.mat ? f.mat : 0;
}
function foodOfProv(p) {
  return terrainOf(p).food + (p.granary ? 2 : 0) +
    bldCount(p, 'farm') * BLD.farm.food + bldCount(p, 'pasture') * BLD.pasture.food;
}
function buildBld(p, key, F) {
  var b = BLD[key];
  if (!b || !F) return false;
  if (p.owner !== F.id) return false;
  if (p.blds.length >= slotsOf(p)) return false;
  if (b.cityOnly && p.kind !== 'city') return false;
  if (F.gold < b.cost) return false;
  F.gold -= b.cost;
  p.blds.push(key);
  p.flash = 0.35;
  addFx('text', { text: '+ ' + b.name, color: '#8dffb8', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true });
  return true;
}
function buildWorks(p, F) {
  if (!F || p.owner !== F.id) return false;
  var lv = p.works || 0;
  if (lv >= WORKS.length - 1) return false;
  var cost = WORKS[lv + 1].cost;
  if (F.gold < cost) return false;
  F.gold -= cost;
  p.works = lv + 1;
  p.flash = 0.35;
  addFx('text', { text: WORKS[lv + 1].name, color: '#ffbe3d', x: p.pos.x, y: p.pos.y - T.s * 0.35, small: true });
  return true;
}

function incomeOf(facId) {
  var sum = 0, mb = mobBonus();
  S.provs.forEach(function (p) { if (p.owner === facId) sum += p.income + mb; });
  return sum;
}
function foodOf(facId) {
  var sum = 0;
  S.provs.forEach(function (p) {
    if (p.owner === facId) sum += foodOfProv(p);
  });
  return sum;
}
function armyOf(facId) {
  var n = 0;
  S.provs.forEach(function (p) { if (p.owner === facId) n += p.troops; });
  return n;
}
function upkeepOf(facId) {
  return Math.ceil(armyOf(facId) / 5 * (isWinter() ? 1.5 : 1));
}
function atkTroops(p) {
  var pen = terrainOf(p).atkPen || 0;
  var winter = isWinter() ? 1 : 0;
  return Math.max(0, p.troops - 1 - pen - winter);
}
function defPower(p) {
  var bonus = p.capitalOf ? 0.4 : 0;
  var matUse = Math.min(2, matStock(p));
  var w = workOf(p).def;
  return Math.max(1, p.troops * (1 + bonus) * terrainOf(p).def * w * (1 + 0.08 * matUse));
}
function defLabel(p) {
  var parts = [terrainOf(p).name + ' ×' + mulTxt(terrainOf(p).def)];
  if (p.capitalOf) parts.push('王城 ×1.4');
  if ((p.works || 0) > 0) parts.push(workOf(p).short + ' ×' + mulTxt(workOf(p).def));
  if (matStock(p) > 0) parts.push('物资 +' + (8 * Math.min(2, matStock(p))) + '%');
  return parts.join(' · ');
}
function forecast(att, def) {
  var dp = defPower(def);
  var matUse = Math.min(3, matStock(att));
  var atk = atkTroops(att) * (1 + 0.08 * matUse);
  var r = atk / dp;
  var p, tag, col, surv;
  if (r >= 1.25) {
    p = 1; tag = '稳胜'; col = '#69f0ae';
    surv = Math.max(1, Math.round(atk - dp * 0.8));
  } else if (r >= 1.0) {
    p = 1; tag = '险胜'; col = '#ffd54f';
    surv = Math.max(1, Math.round(atk - dp * 0.95));
  } else if (r >= 0.55) {
    p = (r - 0.55) / 0.45; tag = '血战'; col = '#ffa726';
    surv = Math.max(1, Math.round(atk - dp * 0.95));
  } else {
    p = 0; tag = '必败'; col = '#ff5c7a'; surv = 0;
  }
  return { p: p, tag: tag, color: col, surv: surv, r: r, dp: dp, matUse: matUse, atk: atk };
}

/* ---------- 战报记录 ---------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
function logBattle(src, dst, win, aFac) {
  if (!S.stat) return;
  if (!S.stat.recent) S.stat.recent = [];
  S.stat.recent.push({
    t: S.turn, from: src.name, to: dst.name, w: win ? 1 : 0,
    by: aFac ? aFac.name : '', c: colorOf(src.owner)
  });
  if (S.stat.recent.length > 5) S.stat.recent.shift();
}
function logEvent(kind, txt, color) {
  if (!S) return;
  if (!S.log) S.log = [];
  S.log.push({ t: S.turn, k: kind, x: txt, c: color || '' });
  if (S.log.length > 140) S.log.shift();
}

/* ---------- 战斗 ---------- */
function resolveAttack(src, dst) {
  var f = forecast(src, dst);
  var atk = atkTroops(src);
  if (atk < 1) { src.acted = true; return false; }
  var aFac = factionOf(src.owner);
  if (S.stat) S.stat.battles++;
  if (aFac) aFac.battles = (aFac.battles || 0) + 1;
  /* 物资：攻方最多投 3 件（+24%），守方最多 2 件（+16%） */
  var aOwner = factionOf(src.owner), dOwner = factionOf(dst.owner);
  var aMat = Math.min(3, matStock(src)), dMat = Math.min(2, matStock(dst));
  if (aOwner && aMat) aOwner.mat = Math.max(0, (aOwner.mat || 0) - aMat);
  if (dOwner && dMat) dOwner.mat = Math.max(0, (dOwner.mat || 0) - dMat);

  var win = Math.random() < f.p;
  src.acted = true;
  addFx('ring', { x: dst.pos.x, y: dst.pos.y, color: colorOf(dst.owner), r0: 8, r1: T.s * 1.5 });

  if (!win) {
    /* 消耗战：攻不破也会双方减员，残兵撤回，不再全灭 */
    var jitter = 0.9 + Math.random() * 0.2;
    var attLoss = Math.max(1, Math.round(f.dp * 0.72 * jitter));
    var defLoss = Math.max(1, Math.round(atk * 0.85 * jitter));
    dst.troops = Math.max(1, dst.troops - defLoss);
    var remain = Math.max(0, atk - attLoss);
    src.troops = 1 + remain;   /* 源省留 1 守备，残兵退回 */
    addFx('text', { text: '−' + Math.min(atk, attLoss) + ' 兵', color: '#ff5c7a', x: src.pos.x, y: src.pos.y });
    addFx('text', { text: '−' + defLoss, color: '#ffd54f', x: dst.pos.x, y: dst.pos.y });
    src.flash = 0.4;
    dst.flash = 0.5;
    /* 围攻磨损：强攻不破也能削掉一级工事 */
    if ((dst.works || 0) > 0 && Math.random() < 0.45) {
      dst.works = dst.works - 1;
      addFx('text', { text: '工事被打坏', color: '#ffbe3d', x: dst.pos.x, y: dst.pos.y + T.s * 0.45, small: true });
    }
    if (S.stat) S.stat.loses++;
    if (aFac) aFac.loses = (aFac.loses || 0) + 1;
    logBattle(src, dst, false, aFac);
    return false;
  }

  var surv = Math.max(1, Math.round(atk - f.dp * (f.r >= 1.25 ? 0.8 : 0.95) + (Math.random() * 2 - 1)));
  surv = Math.max(1, surv);
  var oldOwner = dst.owner;
  var wasCapital = dst.capitalOf;

  src.troops = 1;     /* 源省永远留 1 守备 */
  dst.owner = src.owner;
  dst.troops = surv;
  dst.capitalOf = null;
  dst.acted = true;
  dst.flash = 0.6;
  addFx('text', { text: '占领 ' + dst.name, color: '#69f0ae', x: dst.pos.x, y: dst.pos.y, small: true });
  if (S.stat) {
    S.stat.wins++;
    S.stat.takes++;
    if (src.owner === S.factions[0].id && (!S.stat.hardest || f.dp > S.stat.hardest.dp)) {
      S.stat.hardest = { dp: f.dp, name: dst.name, t: S.turn, by: aFac ? aFac.name : '', att: atk };
    }
  }
  if (aFac) { aFac.wins = (aFac.wins || 0) + 1; aFac.takes = (aFac.takes || 0) + 1; }
  logBattle(src, dst, true, aFac);
  if (f.tag === '血战' || f.dp >= 12) {
    logEvent('battle', (aFac ? aFac.name : '') + ' 强攻 ' + dst.name + ' · ' +
      atk + ' 兵破 ' + (Math.round(f.dp * 10) / 10) + ' 守', colorOf(src.owner));
  }
  if (src.owner === S.factions[0].id) {
    var mineN = 0;
    S.provs.forEach(function (p) { if (p.owner === S.factions[0].id) mineN++; });
    if (mineN % 5 === 0 && mineN > (S.stat.milMax || 0)) {
      S.stat.milMax = mineN;
      logEvent('mil', '版图扩至 ' + mineN + ' 省', '#3ee07f');
    }
  }

  /* 工事打坏一级 */
  if ((dst.works || 0) > 0) {
    dst.works = dst.works - 1;
    addFx('text', { text: workOf(dst).short, color: '#ffbe3d', x: dst.pos.x, y: dst.pos.y + T.s * 0.4, small: true });
  }

  /* 王城被攻破 */
  if (wasCapital) {
    var foe = factionOf(wasCapital);
    if (foe) {
      if (foe.isPlayer) {
        foe.killedBy = src.owner;
        logEvent('cap', '我方王城 ' + dst.name + ' 被 ' + (aFac ? aFac.name : '') + ' 攻破', '#ff5a5f');
        gameOver(false, dst);
        return true;
      }
      logEvent('cap', '王城 ' + dst.name + ' 陷落 · ' + (aFac ? aFac.name : '') + ' 得手', colorOf(src.owner));
      wipeFaction(foe, src.owner);
      toast(foe.name + ' 已灭亡', '#ffbe3d');
    }
  }
  checkVictory();
  return true;
}
