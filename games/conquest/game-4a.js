
/* =========================================================
   铁与旗 · 极简征服  v1.7.0 扩展层
   兵种 / 将领 / 政策 / 科技树 / 设置 / 缩放 / 存档槽 / 引导
   —— 本文件在 game-3.js 之后加载，只做"覆盖"，原三段保持不动
   ========================================================= */

var VER = '1.7.0';

/* ---------- 设置（画质 / 音量 / 音效 / 震动） ---------- */
var OPT_KEY = 'conquest_opts_v2';
var OPTS = {
  /* 画面 */
  q: 2, grid: true, halo: true, wave: true, dots: true, fx: true,
  fps: 0, fxSpeed: 1,
  /* 声音 */
  vol: 60, sfx: true, uiSfx: true, warSfx: true,
  /* 操作 */
  vib: true, vibPow: 2, longMs: 430, zoomSense: 1, confirmAtk: false,
  /* 界面 */
  uiScale: 1, hc: false, tight: false, showGen: true,
  /* 结算 / 流程 */
  aiSpeed: 520, autoSave: true, turnToast: true
};
var OPT_NUM = {
  q: [0, 2], vol: [0, 100], fps: [0, 60], fxSpeed: [0.5, 2], vibPow: [0, 3],
  longMs: [250, 900], zoomSense: [0.4, 2], uiScale: [0.85, 1.3],
  aiSpeed: [160, 1200]
};
function loadOpts() {
  try {
    var o = JSON.parse(localStorage.getItem(OPT_KEY) || 'null');
    if (!o || typeof o !== 'object') return;
    Object.keys(OPTS).forEach(function (k) {
      if (o[k] === undefined) return;
      if (typeof OPTS[k] === 'boolean' && typeof o[k] === 'boolean') OPTS[k] = o[k];
      else if (typeof OPTS[k] === 'number' && typeof o[k] === 'number' && OPT_NUM[k]) {
        OPTS[k] = Math.max(OPT_NUM[k][0], Math.min(OPT_NUM[k][1], o[k]));
      }
    });
  } catch (e) { /* 忽略 */ }
}
loadOpts();
function saveOpts() {
  try { localStorage.setItem(OPT_KEY, JSON.stringify(OPTS)); } catch (e) { /* 忽略 */ }
}

/* ---------- 音效（WebAudio 合成，不依赖外部音频文件） ---------- */
var AC = null;
function actx() {
  if (!AC) {
    var C = window.AudioContext || window.webkitAudioContext;
    if (C) { try { AC = new C(); } catch (e) { AC = null; } }
  }
  if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) { /* 忽略 */ } }
  return AC;
}
function beep(freq, dur, type, vol, delay, to) {
  var a = actx();
  if (!a) return;
  try {
    var t0 = a.currentTime + (delay || 0);
    var osc = a.createOscillator(), g = a.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(a.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  } catch (e) { /* 忽略 */ }
}
function sfx(kind) {
  if (!OPTS.sfx || OPTS.vol <= 0) return;
  var war = (kind === 'atk' || kind === 'win' || kind === 'lose' || kind === 'fail');
  if (war && !OPTS.warSfx) return;
  if (!war && !OPTS.uiSfx) return;
  var v = (OPTS.vol / 100) * 0.14;
  if (kind === 'tap') beep(760, 0.05, 'triangle', v * 0.6);
  else if (kind === 'rec') { beep(430, 0.09, 'square', v * 0.7); beep(640, 0.1, 'square', v * 0.6, 0.06); }
  else if (kind === 'build') { beep(300, 0.1, 'sawtooth', v * 0.5); beep(520, 0.14, 'triangle', v * 0.6, 0.07); }
  else if (kind === 'road') beep(560, 0.16, 'triangle', v * 0.5);
  else if (kind === 'atk') { beep(240, 0.16, 'sawtooth', v, 0, 90); beep(150, 0.22, 'square', v * 0.7, 0.05, 60); }
  else if (kind === 'win') { beep(523, 0.1, 'triangle', v); beep(659, 0.1, 'triangle', v, 0.09); beep(784, 0.16, 'triangle', v, 0.18); }
  else if (kind === 'lose') { beep(330, 0.18, 'sine', v, 0, 200); beep(180, 0.26, 'sine', v * 0.8, 0.12, 110); }
  else if (kind === 'fail') beep(170, 0.16, 'square', v * 0.7, 0, 110);
  else if (kind === 'open') beep(880, 0.07, 'sine', v * 0.5);
  else if (kind === 'turn') { beep(392, 0.09, 'sine', v * 0.6); beep(587, 0.1, 'sine', v * 0.5, 0.08); }
  else if (kind === 'coin') beep(980, 0.06, 'square', v * 0.4);
}
function haptic(ms) {
  if (!OPTS.vib || OPTS.vibPow <= 0) return;
  var v = Math.max(4, Math.round(ms * OPTS.vibPow / 2));
  try { if (navigator.vibrate) navigator.vibrate(v); } catch (e) { /* 忽略 */ }
}
/* 设置项应用到界面 */
function applyUiOpts() {
  var st = document.getElementById('stage');
  if (st) {
    st.classList.toggle('hc', !!OPTS.hc);
    st.classList.toggle('tight', !!OPTS.tight);
    st.style.setProperty('--uiS', OPTS.uiScale);
  }
  document.documentElement.style.setProperty('--touch-long', OPTS.longMs + 'ms');
}

/* ---------- 兵种 ---------- */
var UNIT = {
  inf: { key: 'inf', name: '步兵', short: '步', cost: 4, atk: 1.00, def: 1.00, tip: '基础兵 · 便宜耐打' },
  cav: { key: 'cav', name: '骑兵', short: '骑', cost: 6, atk: 1.18, def: 0.94, tip: '快攻 · 可直接越一省出击' },
  art: { key: 'art', name: '炮兵', short: '炮', cost: 10, atk: 1.06, def: 0.90, tip: '攻城时无视一级工事 · 山地不能上' }
};
var UK = ['inf', 'cav', 'art'];

function comp(p) {
  if (!p.u || typeof p.u.inf !== 'number') p.u = { inf: p.troops || 0, cav: 0, art: 0 };
  return p.u;
}
function fixU(p) {
  var u = p.u;
  u.inf = Math.max(0, Math.round(u.inf));
  u.cav = Math.max(0, Math.round(u.cav));
  u.art = Math.max(0, Math.round(u.art));
  p.troops = u.inf + u.cav + u.art;
  return u;
}
/* 把编制按比例拉到 n（p.troops 是权威总数，编制是账本） */
function scaleU(p, n) {
  var u = comp(p), s = u.inf + u.cav + u.art;
  n = Math.max(0, Math.round(n));
  if (s <= 0) { u.inf = n; u.cav = 0; u.art = 0; p.troops = n; return u; }
  var k = n / s;
  u.inf = Math.round(u.inf * k); u.cav = Math.round(u.cav * k); u.art = Math.round(u.art * k);
  var d = n - (u.inf + u.cav + u.art);
  u.inf += d;
  if (u.inf < 0) { u.cav += u.inf; u.inf = 0; }
  if (u.cav < 0) { u.art += u.cav; u.cav = 0; }
  if (u.art < 0) u.art = 0;
  p.troops = n;
  return u;
}
/* 校正账本（原逻辑里到处直接改 troops，靠这一步对齐） */
function syncU(p) {
  var u = comp(p), s = u.inf + u.cav + u.art, t = Math.max(0, p.troops || 0);
  if (s === t) return u;
  if (t <= 0) { u.inf = 0; u.cav = 0; u.art = 0; p.troops = 0; return u; }
  return scaleU(p, t);
}
function syncAll() { if (S) S.provs.forEach(function (p) { syncU(p); }); }
function addU(p, type, n) {
  var u = syncU(p);
  u[type] = (u[type] || 0) + n;
  p.troops = u.inf + u.cav + u.art;
  return u;
}
function killU(p, n) {
  var u = syncU(p), total = p.troops || 0;
  n = Math.max(0, Math.min(total, Math.round(n)));
  if (!n) return;
  var ki = Math.round(u.inf * n / (total || 1));
  var kc = Math.round(u.cav * n / (total || 1));
  var ka = n - ki - kc;
  u.inf -= ki; u.cav -= kc; u.art -= ka;
  if (u.inf < 0) { u.cav += u.inf; u.inf = 0; }
  if (u.cav < 0) { u.art += u.cav; u.cav = 0; }
  if (u.art < 0) u.art = 0;
  p.troops = u.inf + u.cav + u.art;
}
function copyMix(dst, src, n) {
  var u = syncU(src), s = u.inf + u.cav + u.art;
  n = Math.max(0, Math.round(n));
  if (s <= 0) { dst.u = { inf: n, cav: 0, art: 0 }; dst.troops = n; return; }
  var k = n / s;
  dst.u = {
    inf: Math.round(u.inf * k),
    cav: Math.round(u.cav * k),
    art: Math.round(u.art * k)
  };
  fixU(dst);
  if (dst.troops !== n) { dst.troops = n; if (!dst.u.inf && x_rest()) dst.u.inf += n - (dst.u.cav + dst.u.art); }
}
function x_rest() { return true; }
function mixTxt(p) {
  var u = comp(p);
  return '步 ' + u.inf + ' · 骑 ' + u.cav + ' · 炮 ' + u.art;
}
function hasCav(p) { var u = syncU(p); return u.cav > 0; }
function hasArt(p) { var u = syncU(p); return u.art > 0; }

/* ---------- 将领 ---------- */
var GEN_PERKS = [
  { k: 'atk', name: '猛将', desc: '所在省出击额外 +1 兵' },
  { k: 'def', name: '守将', desc: '所在省防守 ×1.15' },
  { k: 'rec', name: '募兵', desc: '所在省征兵 −1✦' },
  { k: 'move', name: '轻骑', desc: '所在省移动不消耗行动' }
];
var GEN_NAMES = ['韩烈', '卫青', '霍去', '李广', '程咬', '秦琼', '岳武', '徐达',
  '常遇', '蓝玉', '周勃', '曹参', '英布', '彭越', '王翦', '蒙恬'];
function makeGeneral(f, idx) {
  var p = GEN_PERKS[Math.floor(Math.random() * GEN_PERKS.length)];
  f.gen = {
    n: GEN_NAMES[(idx * 3 + Math.floor(Math.random() * 7)) % GEN_NAMES.length],
    perk: p.k, perkName: p.name, pid: f.capitalId, cd: 0, moved: false
  };
  return f.gen;
}
function genAt(p) {
  if (!p || p.owner === 'neutral') return null;
  var f = factionOf(p.owner);
  if (!f || !f.gen || f.gen.cd > 0 || f.gen.pid !== p.id) return null;
  return f.gen;
}
function genPerkName(k) {
  for (var i = 0; i < GEN_PERKS.length; i++) if (GEN_PERKS[i].k === k) return GEN_PERKS[i].name;
  return '';
}

/* ---------- 政策 ---------- */
var POLS = [
  { id: 'pol_farm', name: '屯田令', cost: 40, tag: '粮', desc: '所有省产粮 +1', eff: { foodAdd: 1 } },
  { id: 'pol_rec', name: '募兵令', cost: 50, tag: '兵', desc: '征兵费用 −1✦', eff: { rec: -1 } },
  { id: 'pol_eng', name: '工兵营', cost: 45, tag: '工', desc: '工事与修路费用 −40%', eff: { worksMul: 0.6, roadMul: 0.6 } },
  { id: 'pol_mar', name: '急行军', cost: 55, tag: '骑', desc: '骑兵攻击 +12%，移动不耗行动', eff: { cavAdd: 0.12, freeMove: true } },
  { id: 'pol_fort', name: '棱堡法', cost: 60, tag: '防', desc: '所有工事防御 +0.08', eff: { worksDef: 0.08 } },
  { id: 'pol_tax', name: '税制改革', cost: 48, tag: '税', desc: '每回合额外 +2✦', eff: { goldTurn: 2 } }
];
var POL_MAX = 3;

/* ---------- 科技树（三系九项） ---------- */
var TECHS = [
  { id: 'tec_rec', br: '兵力', row: 0, name: '征兵法', cost: 25, mat: 0, desc: '征兵费用 −1✦', eff: { rec: -1 } },
  { id: 'tec_cav', br: '兵力', row: 1, name: '骑术', cost: 35, mat: 2, req: 'tec_rec', desc: '骑兵攻击 +15%', eff: { cavAdd: 0.15 } },
  { id: 'tec_art', br: '兵力', row: 2, name: '炮术', cost: 45, mat: 3, req: 'tec_cav', desc: '炮兵再破一级工事', eff: { artBypass: 1 } },

  { id: 'tec_rot', br: '经济', row: 0, name: '轮作制', cost: 20, mat: 0, desc: '所有省产粮 +1', eff: { foodAdd: 1 } },
  { id: 'tec_guild', br: '经济', row: 1, name: '商会', cost: 30, mat: 0, req: 'tec_rot', desc: '市场卖出收益 ×1.25', eff: { sellMul: 1.25 } },
  { id: 'tec_treas', br: '经济', row: 2, name: '国库', cost: 40, mat: 0, req: 'tec_guild', desc: '每回合额外 +3✦', eff: { goldTurn: 3 } },

  { id: 'tec_stone', br: '工程', row: 0, name: '石工术', cost: 20, mat: 0, desc: '工事费用 −25%', eff: { worksMul: 0.75 } },
  { id: 'tec_road', br: '工程', row: 1, name: '驰道', cost: 30, mat: 0, req: 'tec_stone', desc: '修路费用 −3✦', eff: { roadMul: 0.5 } },
  { id: 'tec_bast', br: '工程', row: 2, name: '棱堡', cost: 45, mat: 2, req: 'tec_road', desc: '所有工事防御 +0.08', eff: { worksDef: 0.08 } }
];
var TECH_BRANCHES = ['兵力', '经济', '工程'];

function ownedIds() { return (S && S.pol ? S.pol : []).concat(S && S.tech ? S.tech : []); }
function mods() {
  var m = {
    rec: 0, foodAdd: 0, worksMul: 1, roadMul: 1, cavAdd: 0, worksDef: 0,
    goldTurn: 0, incomeAdd: 0, sellMul: 1, artBypass: 0, freeMove: false, atkMul: 1
  };
  if (!S) return m;
  var own = ownedIds();
  POLS.concat(TECHS).forEach(function (x) {
    if (own.indexOf(x.id) < 0 || !x.eff) return;
    var e = x.eff;
    if (e.rec) m.rec += e.rec;
    if (e.foodAdd) m.foodAdd += e.foodAdd;
    if (e.worksMul) m.worksMul *= e.worksMul;
    if (e.roadMul) m.roadMul *= e.roadMul;
    if (e.cavAdd) m.cavAdd += e.cavAdd;
    if (e.worksDef) m.worksDef += e.worksDef;
    if (e.goldTurn) m.goldTurn += e.goldTurn;
    if (e.sellMul) m.sellMul *= e.sellMul;
    if (e.artBypass) m.artBypass += e.artBypass;
    if (e.freeMove) m.freeMove = true;
  });
  return m;
}
function recruitCost(type) {
  var c = UNIT[type].cost + mods().rec;
  return Math.max(2, c);
}
function worksCost(p) {
  var lv = p.works || 0;
  if (lv >= WORKS.length - 1) return null;
  return Math.max(4, Math.round(WORKS[lv + 1].cost * mods().worksMul));
}
function roadCost() {
  return Math.max(2, Math.round(ROAD_COST * mods().roadMul));
}

/* ---------- 数值覆盖：攻击 / 防御 / 预测 ---------- */
function cavMul() { return 1.18 + mods().cavAdd; }
function atkPower(p, dst) {
  var u = syncU(p);
  var pen = terrainOf(p).atkPen || 0;
  var winter = isWinter() ? 1 : 0;
  var base = Math.max(0, p.troops - 1 - pen - winter);
  if (base <= 0) return 0;
  var inf = u.inf, cav = u.cav, art = u.art;
  /* 炮兵上不了山地：出发省或目标省是山地时，炮兵打不出来 */
  if (p.terrain === 'mount' || (dst && dst.terrain === 'mount')) art = 0;
  var tot = inf + cav + art;
  if (tot <= 0) return 0;
  var w = (inf * UNIT.inf.atk + cav * cavMul() + art * UNIT.art.atk) / tot;
  var g = genAt(p);
  if (g && g.perk === 'atk') base += 1;
  return Math.round(base * w * 10) / 10;
}
function defPow(p, attacker) {
  var u = syncU(p);
  var bonus = p.capitalOf ? 0.4 : 0;
  var matUse = Math.min(2, matStock(p));
  var lv = p.works || 0;
  if (attacker && hasArt(attacker)) lv -= 1 + mods().artBypass;
  lv = Math.max(0, lv);
  var wdef = (WORKS[lv] || WORKS[0]).def + (lv > 0 ? mods().worksDef : 0);
  var tot = u.inf + u.cav + u.art || 1;
  var w = (u.inf * UNIT.inf.def + u.cav * UNIT.cav.def + u.art * UNIT.art.def) / tot;
  var g = genAt(p);
  var gm = (g && g.perk === 'def') ? 1.15 : 1;
  return Math.max(1, p.troops * (1 + bonus) * terrainOf(p).def * wdef *
    (1 + 0.08 * matUse) * w * gm);
}
function forecast2(att, def) {
  var dp = defPow(def, att);
  var matUse = Math.min(3, matStock(att));
  var atk = atkPower(att, def) * (1 + 0.08 * matUse);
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
  return {
    p: p, tag: tag, color: col, surv: surv, r: r, dp: dp, matUse: matUse, atk: atk
  };
}

/* ---------- 战斗覆盖 ---------- */
function resolveAttack2(src, dst) {
  var f = forecast2(src, dst);
  var atk = atkTroops(src);
  if (atk < 1) { src.acted = true; return false; }
  var aFac = factionOf(src.owner);
  if (S.stat) S.stat.battles++;
  if (aFac) aFac.battles = (aFac.battles || 0) + 1;

  var aOwner = factionOf(src.owner), dOwner = factionOf(dst.owner);
  var aMat = Math.min(3, matStock(src)), dMat = Math.min(2, matStock(dst));
  if (aOwner && aMat) aOwner.mat = Math.max(0, (aOwner.mat || 0) - aMat);
  if (dOwner && dMat) dOwner.mat = Math.max(0, (dOwner.mat || 0) - dMat);

  var win = Math.random() < f.p;
  src.acted = true;
  addFx('ring', { x: dst.pos.x, y: dst.pos.y, color: colorOf(dst.owner), r0: 8, r1: T.s * 1.5 });
  sfx('atk');
  haptic(win ? 16 : 9);

  if (!win) {
    var jitter = 0.9 + Math.random() * 0.2;
    var attLoss = Math.max(1, Math.round(f.dp * 0.72 * jitter));
    var defLoss = Math.max(1, Math.round(f.atk * 0.85 * jitter));
    killU(dst, defLoss);
    if (dst.troops < 1) { dst.troops = 1; if (dst.u) dst.u.inf = Math.max(1, dst.u.inf); }
    var back = Math.max(0, Math.round(atk - attLoss));
    scaleU(src, 1 + back);
    addFx('text', { text: '−' + Math.min(atk, attLoss) + ' 兵', color: '#ff5c7a', x: src.pos.x, y: src.pos.y });
    addFx('text', { text: '−' + defLoss, color: '#ffd54f', x: dst.pos.x, y: dst.pos.y });
    src.flash = 0.4; dst.flash = 0.5;
    if ((dst.works || 0) > 0 && Math.random() < 0.45) {
      dst.works = dst.works - 1;
      addFx('text', { text: '工事被打坏', color: '#ffbe3d', x: dst.pos.x, y: dst.pos.y + T.s * 0.45, small: true });
    }
    if (S.stat) S.stat.loses++;
    if (aFac) aFac.loses = (aFac.loses || 0) + 1;
    logBattle(src, dst, false, aFac);
    return false;
  }

  var surv = Math.max(1, Math.round(f.atk / (1 + 0.08 * f.matUse) -
    f.dp * (f.r >= 1.25 ? 0.8 : 0.95) + (Math.random() * 2 - 1)));
  surv = Math.max(1, surv);
  var oldOwner = dst.owner;
  var wasCapital = dst.capitalOf;

  copyMix(dst, src, surv);
  dst.owner = src.owner;
  dst.capitalOf = null;
  dst.acted = true;
  dst.flash = 0.6;
  scaleU(src, 1);          /* 源省永远留 1 守备 */
  addFx('text', { text: '占领 ' + dst.name, color: '#69f0ae', x: dst.pos.x, y: dst.pos.y, small: true });
  sfx('win');

  if (S.stat) {
    S.stat.wins++; S.stat.takes++;
    if (src.owner === S.factions[0].id && (!S.stat.hardest || f.dp > S.stat.hardest.dp)) {
      S.stat.hardest = { dp: f.dp, name: dst.name, t: S.turn, by: aFac ? aFac.name : '', att: Math.round(f.atk) };
    }
  }
  if (aFac) { aFac.wins = (aFac.wins || 0) + 1; aFac.takes = (aFac.takes || 0) + 1; }
  logBattle(src, dst, true, aFac);
  if (f.tag === '血战' || f.dp >= 12) {
    logEvent('battle', (aFac ? aFac.name : '') + ' 强攻 ' + dst.name + ' · ' +
      Math.round(f.atk) + ' 力破 ' + (Math.round(f.dp * 10) / 10) + ' 守', colorOf(src.owner));
  }
  if (src.owner === S.factions[0].id) {
    var mineN = 0;
    S.provs.forEach(function (p) { if (p.owner === S.factions[0].id) mineN++; });
    if (mineN % 5 === 0 && mineN > (S.stat.milMax || 0)) {
      S.stat.milMax = mineN;
      logEvent('mil', '版图扩至 ' + mineN + ' 省', '#3ee07f');
    }
  }

  if ((dst.works || 0) > 0) {
    dst.works = dst.works - 1;
    addFx('text', { text: workOf(dst).short, color: '#ffbe3d', x: dst.pos.x, y: dst.pos.y + T.s * 0.4, small: true });
  }

  /* 将领：所在省被占 → 受伤 3 回合，退回王城 */
  var foeFac = oldOwner !== 'neutral' ? factionOf(oldOwner) : null;
  if (foeFac && foeFac.gen && foeFac.gen.pid === dst.id) {
    foeFac.gen.cd = 3;
    foeFac.gen.pid = foeFac.capitalId;
    logEvent('gen', (foeFac.name || '') + ' 将领负伤 · 3 回合不能上任', '#ff9ea1');
  }

  if (wasCapital) {
    var foe = factionOf(wasCapital);
    if (foe) {
      if (foe.isPlayer) {
        foe.killedBy = src.owner;
        logEvent('cap', '我方王城 ' + dst.name + ' 被 ' + (aFac ? aFac.name : '') + ' 攻破', '#ff5a5f');
        sfx('lose');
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


