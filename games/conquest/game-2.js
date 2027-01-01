function wipeFaction(foe, killerId) {
  foe.alive = false;
  foe.deadTurn = S.turn;
  foe.killedBy = killerId || null;
  if (S.stat) S.stat.elims++;
  var kil = killerId ? factionOf(killerId) : null;
  logEvent('elim', foe.name + ' 灭亡' + (kil ? ' · 被 ' + kil.name + ' 吞并' : ''), foe.color);
  S.provs.forEach(function (p) {
    if (p.owner === foe.id) {
      p.owner = 'neutral';
      p.troops = Math.max(1, Math.floor(p.troops / 2));
      p.capitalOf = null;
      p.acted = false;
    }
  });
}

function checkVictory() {
  if (S.over) return;
  var mine = 0, rivals = 0;
  S.provs.forEach(function (p) { if (p.owner === S.factions[0].id) mine++; });
  S.factions.forEach(function (f) { if (!f.isPlayer && f.alive) rivals++; });
  if (rivals === 0) gameOver(true, null);
}

function buildReport(win) {
  var st = S.stat || {};
  var me = S.factions[0];
  var mine = 0;
  S.provs.forEach(function (p) { if (p.owner === me.id) mine++; });
  var h = '';
  h += '<div class="rGrid">' +
    '<div class="rCell"><b>' + S.turn + '</b><span>回合</span></div>' +
    '<div class="rCell"><b>' + (st.battles || 0) + '</b><span>交战</span></div>' +
    '<div class="rCell"><b>' + (st.takes || 0) + '</b><span>夺省</span></div>' +
    '<div class="rCell"><b>' + (st.elims || 0) + '</b><span>灭国</span></div>' +
    '</div>';

  h += '<div class="rHd">势力结局</div>';
  function isDead(f) { return !f.alive || (f.isPlayer && !win); }
  var sorted = S.factions.slice().sort(function (a, b) {
    if (isDead(a) !== isDead(b)) return isDead(a) ? 1 : -1;
    return (b.takes || 0) - (a.takes || 0);
  });
  sorted.forEach(function (f) {
    var n = 0;
    S.provs.forEach(function (p) { if (p.owner === f.id) n++; });
    var dead = isDead(f);
    var kil = f.killedBy ? factionOf(f.killedBy) : null;
    var tail = !dead
      ? '<span class="rVal">存活 · ' + n + ' 省</span>'
      : '<span class="rDead">' + pad2(f.isPlayer && !win ? S.turn : (f.deadTurn || 0)) +
        'T 覆灭' + (!f.isPlayer && kil ? ' · ' + esc(kil.name) : (f.isPlayer ? '' : ' · 自灭')) + '</span>';
    h += '<div class="rRow' + (f.isPlayer ? ' me' : '') + '"><i class="rSq" style="background:' + f.color + '"></i>' +
      '<span class="rNm">' + esc(f.name) + '</span>' +
      '<span class="rVal">' + (f.takes || 0) + ' 夺</span>' + tail + '</div>';
  });

  h += '<div class="rHd">我方战报</div>';
  h += '<div class="rRow"><span class="rNm">出击 ' + (me.battles || 0) +
    ' · 成功 ' + (me.wins || 0) + ' · 失败 ' + (me.loses || 0) + '</span></div>';
  h += '<div class="rRow"><span class="rNm">峰值兵力 ' + (me.peak || 0) +
    ' · 缺粮 ' + (me.starveTurns || 0) + ' 回合 · 余粮 ' + Math.round(me.food || 0) + '</span></div>';
  var nb = { farm: 0, pasture: 0, house: 0, factory: 0 }, nw = 0;
  S.provs.forEach(function (p) {
    if (p.owner !== me.id) return;
    (p.blds || []).forEach(function (k) { if (nb[k] !== undefined) nb[k]++; });
    if ((p.works || 0) > 0) nw++;
  });
  h += '<div class="rRow"><span class="rNm">建设 农场' + nb.farm + ' · 牧场' + nb.pasture +
    ' · 房子' + nb.house + ' · 工厂' + nb.factory + ' · 工事' + nw + ' 座</span></div>';
  if (me.sold) {
    h += '<div class="rRow"><span class="rNm">市场卖粮 ' + me.sold + ' ✦</span></div>';
  }
  if (st.hardest) {
    h += '<div class="rRow"><span class="rNm">我方最难一仗：<span class="rVal">' +
      esc(st.hardest.name) + '</span>（守方 ' + st.hardest.dp.toFixed(1) +
      ' 力 / 我方 ' + st.hardest.att + ' 兵）</span></div>';
  }

  var rec = (S.stat && S.stat.recent) || [];
  if (rec.length) {
    h += '<div class="rHd">最近交锋</div>';
    rec.slice().reverse().forEach(function (b) {
      h += '<div class="rRow"><i class="rSq" style="background:' + b.c + '"></i>' +
        '<span class="rNm">T' + pad2(b.t) + ' ' + esc(b.by) + ' → ' + esc(b.to) + '</span>' +
        '<span class="' + (b.w ? 'rVal' : 'rDead') + '">' + (b.w ? '胜' : '败') + '</span></div>';
    });
  }

  var evs = S.log || [];
  var show = evs.slice(-8);
  if (show.length) {
    h += '<div class="rHd">战事纪要</div>';
    show.forEach(function (e) {
      var cls = (e.k === 'elim' || e.k === 'cap') ? 'hi' : '';
      h += '<div class="rTL"><span class="t">T' + pad2(e.t) + '</span><span class="' + cls + '">' +
        esc(e.x) + '</span></div>';
    });
  }
  return h;
}

function gameOver(win, capital) {
  if (S.over) return;
  S.over = { win: win, turn: S.turn };
  S.phase = 'over';
  clearSave();
  var mine = 0;
  S.provs.forEach(function (p) { if (p.owner === S.factions[0].id) mine++; });
  document.getElementById('overTitle').textContent = win ? '统一天下' : '王城陷落';
  document.getElementById('overTitle').className = win ? 'win' : 'lose';
  document.getElementById('overSub').textContent = win
    ? '你用 ' + S.turn + ' 回合征服了全部势力'
    : '第 ' + S.turn + ' 回合，' + (capital ? capital.name : '王城') + ' 被攻破';
  document.getElementById('overStat').innerHTML = mine + ' / ' + S.provs.length +
    ' <small>省 · 总计</small>';
  var ev = '';
  if (win) ev = S.turn <= 10 ? '评价：闪电统一 —— 兵贵神速' : S.turn <= 20 ? '评价：稳扎稳打 —— 步步为营' : '评价：苦战到底 —— 铁与旗不落';
  else ev = '评价：' + (mine >= S.provs.length * 0.5 ? '差一步，主力回防太晚' : '地不够，兵不够，再打一次');
  document.getElementById('overEval').textContent = ev;
  var repEl = document.getElementById('overRep');
  if (repEl) repEl.innerHTML = buildReport(win);
  document.getElementById('over').classList.add('show');
}

/* ---------- 玩家操作 ---------- */
function recruit(p) {
  var F = S.factions[0];
  var maxT = troopCap(p);
  if (p.troops >= maxT) { flashPanel(); return false; }
  if (F.gold < 4) { flashPanel(); return false; }
  if ((p.pop || 0) < 1) { flashPanel(); return false; }
  F.gold -= 4;
  p.pop = Math.max(0, (p.pop || 0) - 1);
  p.troops += 1;
  p.flash = 0.35;
  addFx('text', { text: '+1', color: '#4fc3f7', x: p.pos.x, y: p.pos.y - T.s * 0.4, small: true });
  renderTop();
  renderPanel();
  saveGame();
  return true;
}

function playerMove(from, to) {
  var half = Math.ceil(from.troops / 2);
  if (half < 1) return;
  from.troops -= half;
  to.troops += half;
  from.acted = true;
  from.flash = 0.3; to.flash = 0.45;
  addFx('text', { text: '−' + half, color: '#4fc3f7', x: from.pos.x, y: from.pos.y });
  addFx('text', { text: '+' + half, color: '#69f0ae', x: to.pos.x, y: to.pos.y });
  S.mode = 'normal';
  renderPanel();
  saveGame();
}

function tapProvince(p) {
  if (!S || S.phase !== 'player' || S.over) return;
  var me = S.factions[0].id;

  /* 移动模式 */
  if (S.mode === 'move' && S.sel) {
    var from = S.provs.filter(function (x) { return x.id === S.sel; })[0];
    if (from && p.id !== from.id && p.owner === me && neighbors(from).indexOf(p) >= 0) {
      playerMove(from, p);
      return;
    }
    S.mode = 'normal';
  }

  if (p.owner === me) {
    if (p.acted && p.id !== S.sel) {
      S.sel = p.id; S.pending = null;
      renderPanel();
      return;
    }
    S.sel = p.id;
    S.pending = null;
    renderPanel();
    return;
  }

  /* 点敌省：有选中己方且相邻且能打 → 出预览 */
  if (S.sel) {
    var src = S.provs.filter(function (x) { return x.id === S.sel; })[0];
    if (src && src.owner === me && !src.acted && src.troops > 0 && canStrike(src, p)) {
      S.pending = { from: src.id, to: p.id };
      renderPanel();
      return;
    }
  }
  S.sel = null; S.pending = null;
  renderPanel();
}

/* ---------- 回合 ---------- */
function endTurn() {
  if (!S || S.phase !== 'player' || S.over) return;
  S.sel = null; S.pending = null; S.mode = 'normal';
  S.phase = 'ai';
  S.aiStage = 'post';
  S.aiQueue = (S.postQueue || []).slice();
  renderTop();
  renderPanel();
  saveGame();
  nextAI();
}

function scheduleNext() {
  if (window.__syncAI) { nextAI(); return; }
  setTimeout(nextAI, 520);
}

function nextAI() {
  if (!S || S.over) return;
  if (!S.aiQueue.length) {
    if (S.aiStage === 'post') { newTurn(); }
    else {
      S.phase = 'player';
      renderTop();
      renderPanel();
      saveGame();
    }
    return;
  }
  var facId = S.aiQueue.shift();
  var f = factionOf(facId);
  if (f && f.alive) {
    aiPlay(facId);
    toast(f.name + ' 行动中', f.color);
  }
  renderTop();
  renderPanel();
  if (S.over) return;
  scheduleNext();
}

/* 轮转行动顺序：让先手/后手每回合交替，避免固定先手吃亏 */
function rotateOrder() {
  var aliveIds = S.factions.filter(function (f) { return f.alive; }).map(function (f) { return f.id; });
  if (!S.order || !S.order.length) S.order = aliveIds.slice();
  S.order = S.order.filter(function (id) { return aliveIds.indexOf(id) >= 0; });
  aliveIds.forEach(function (id) { if (S.order.indexOf(id) < 0) S.order.push(id); });
  S.order.push(S.order.shift());
}

function newTurn() {
  if (!S || S.over) return;
  S.turn++;
  S.sel = null; S.pending = null; S.mode = 'normal';
  S.provs.forEach(function (p) { p.acted = false; });
  S.factions.forEach(function (f) {
    if (!f.alive) return;
    f.gold += incomeOf(f.id);
    /* 粮草：本回合产量 − 全军消耗；不够就全线下减员 */
    var gain = Math.round(foodOf(f.id) * (isAutumn() ? 1.2 : 1)), cost = upkeepOf(f.id);
    f.food = (f.food || 0) + gain - cost;
    /* 工厂出物资，最多囤 12 */
    f.mat = Math.min(12, (f.mat || 0) + matOf(f.id));
    /* 粮草囤不住：上限 15 + 每省 3，超出拿市场卖掉（3 粮 = 1 金） */
    var provN = 0;
    S.provs.forEach(function (p) { if (p.owner === f.id) provN++; });
    var capFood = 15 + provN * 3;
    if (f.food > capFood) {
      var over = f.food - capFood;
      f.food = capFood;
      var cash = Math.floor(over / 3);
      if (cash > 0) {
        f.gold += cash;
        f.sold = (f.sold || 0) + cash;
      }
    }
    if (f.food < 0) {
      f.food = 0;
      S.provs.forEach(function (p) {
        if (p.owner === f.id && p.troops > 1) p.troops -= 1;
      });
      addFx('text', { text: '缺粮', color: '#ff9ea1', small: true });
      toast(f.name + ' 粮草不足 · 全军减员', '#ff5a5f');
      f.starveTurns = (f.starveTurns || 0) + 1;
      if (S.stat) S.stat.starve++;
      if (f.starveTurns === 1) logEvent('starve', f.name + ' 粮草告急 · 全军 −1 兵', '#ff5a5f');
    }
    /* 王城守卫：每回合自动补兵，避免王城被抽空后一刀破 */
    var cap = f.capitalId ? S.provs.filter(function (p) { return p.id === f.capitalId; })[0] : null;
    if (cap && cap.owner === f.id && cap.troops < 5) cap.troops += 1;
    f.peak = Math.max(f.peak || 0, armyOf(f.id));
  });

  /* 人口自然增长（城市更快），围城期间人口停滞 */
  var sieged = 0;
  S.provs.forEach(function (p) {
    if (p.owner === 'neutral') return;
    var cap = popCapOf(p);
    if (isBesieged(p)) {
      sieged++;
      if (p.troops > 1) p.troops -= 2;
      if (p.troops < 1) p.troops = 1;
      return;
    }
    if ((p.pop || 0) < cap) p.pop = Math.min(cap, (p.pop || 0) + (p.kind === 'city' ? 2 : 1));
  });
  if (sieged > 0 && S.turn % 4 === 0) logEvent('siege', '有 ' + sieged + ' 处省被四面围死 · 守军每回合 −2', '#ffbe3d');

  rotateOrder();
  var myIdx = S.order.indexOf(S.factions[0].id);
  S.preQueue = S.order.slice(0, Math.max(0, myIdx));
  S.postQueue = S.order.slice(myIdx + 1);

  if (mobBonus() !== S._mobShown) {
    S._mobShown = mobBonus();
    if (mobBonus() > 0) logEvent('mob', '全图动员 · 各省收入 +' + mobBonus(), '#ffbe3d');
  }

  if (S.turn % 5 === 0) fireEvent();

  toast('第 ' + pad2(S.turn) + ' 回合 · ' + seasonNow().name + ' · 收税 +' + (typeof incomeOf === 'function' ? incomeOf(S.factions[0].id) : ''), '#3ee07f');
  S.phase = 'ai';
  S.aiStage = 'pre';
  S.aiQueue = S.preQueue.slice();
  renderTop();
  renderPanel();
  saveGame();
  if (S.aiQueue.length) nextAI();
  else { S.phase = 'player'; renderTop(); renderPanel(); saveGame(); }
}

/* ---------- AI ---------- */
function aiPlay(facId) {
  var F = factionOf(facId);
  if (!F || !F.alive) return;
  var mine = S.provs.filter(function (p) { return p.owner === facId; });
  var order = mine.slice().sort(function () { return Math.random() - 0.5; });
  /* 行动预算：AI 不能无限滚雪球，随领地变多而增加 */
  var budget = Math.max(2, Math.min(4, Math.floor(mine.length / 4) + 1));

  order.forEach(function (p) {
    if (p.acted || !F.alive || atkTroops(p) < 1) return;
    /* 找最能打的目标（修路可越一省） */
    var targets = S.provs.filter(function (t) { return t.owner !== facId && canStrike(p, t); });
    var best = null, bestR = 0;
    targets.forEach(function (t) {
      var r = atkTroops(p) / defPower(t);
      if (r > 1.0 && r > bestR) { bestR = r; best = t; }
    });
    /* 王城防守更硬：AI 要压倒性优势才敢碰 */
    var persona = PERSONA_OF(F);
    var need = best && best.capitalOf ? 1.38 + persona.dAggro : Math.max(F.aggro + persona.dAggro, 1.2);
    /* 围攻：地盘够大就强攻工事/王城，用命换工事等级 */
    var siege = best && ((best.works || 0) > 0 || best.capitalOf) &&
      mine.length >= 10 && bestR >= 0.5 && Math.random() < 0.5;
    if (best && (bestR >= need || siege) && budget > 0) {
      budget--;
      resolveAttack(p, best);
      if (S.over) return;
      return;
    }
    /* 打不动：征兵 / 支援 */
    var enc = targets.length > 0;
    var capMax = troopCap(p);
    var want = enc ? capMax : Math.min(5, capMax);
    /* 粮草见底就不再暴兵，免得全线下掉 */
    var canFeed = (F.food || 0) + foodOf(F.id) >= upkeepOf(F.id);
    while (F.gold >= 4 && p.troops < want && p.troops < capMax && !p.acted && canFeed &&
           (p.pop || 0) >= 1) {
      F.gold -= 4;
      p.pop = Math.max(0, p.pop - 1);
      p.troops++;
    }
    if (!enc) {
      /* 后方省往前线送一半 */
      var front = neighbors(p).filter(function (n) { return n.owner === facId; })
        .sort(function (a, b) { return b.troops - a.troops; })[0];
      var hasFoe = neighbors(p).some(function (n) { return n.owner !== facId; });
      if (!hasFoe && p.troops >= 3 && Math.random() < 0.5) {
        var weak = neighbors(p).filter(function (n) { return n.owner === facId; })
          .sort(function (a, b) { return a.troops - b.troops; })[0];
        if (weak) {
          var half = Math.ceil(p.troops / 2);
          p.troops -= half;
          weak.troops += half;
          p.acted = true;
        }
      }
    }
  });

  /* 经商型：粮多卖粮换钱，断粮买粮救急 */
  var per = PERSONA_OF(F);
  if (per.pTrade > 0 && Math.random() < per.pTrade) {
    var fcap = foodCapOf(F);
    if ((F.food || 0) > fcap - 8) {
      var packs = Math.min(5, Math.floor((F.food - (fcap - 12)) / 3));
      if (packs > 0) { F.food -= packs * 3; F.gold += packs; F.sold = (F.sold || 0) + packs; }
    } else if (F.food < upkeepOf(F.id) * 2 && F.gold >= 6) {
      F.gold -= 6; F.food = (F.food || 0) + 12;
    }
  }

  /* 建设：钱多就修生产建筑，边境省补工事 */
  mine = S.provs.filter(function (p) { return p.owner === facId; });
  mine.sort(function () { return Math.random() - 0.5; });
  for (var bi = 0; bi < mine.length; bi++) {
    var bp = mine[bi];
    if (F.gold < 4) break;
    if (bp.blds.length < slotsOf(bp)) {
      var pick = null;
      if (bp.kind === 'city' && bldCount(bp, 'factory') < 1 && F.gold >= 10) pick = 'factory';
      else if (bldCount(bp, 'house') < 1 && F.gold >= 5) pick = 'house';
      else if (bldCount(bp, 'pasture') < 1 && F.gold >= 6) pick = 'pasture';
      else if (F.gold >= 4) pick = 'farm';
      if (pick) buildBld(bp, pick, F);
    } else if ((bp.works || 0) < WORKS.length - 1 &&
               F.gold >= WORKS[(bp.works || 0) + 1].cost + 6 &&
               Math.random() < 0.35 * PERSONA_OF(F).pWorks) {
      var border = neighbors(bp).some(function (n) { return n.owner !== facId; });
      if (border && !bp.capitalOf) buildWorks(bp, F);
    } else if (!bp.road && F.gold >= ROAD_COST + 8 && Math.random() < 0.25) {
      var bd = neighbors(bp).some(function (n) { return n.owner === facId || n.owner !== facId; });
      if (bd && neighbors(bp).some(function (n) { return n.owner === facId; })) buildRoad(bp, F);
    }
  }
}

/* ---------- 绘制 ---------- */
function addFx(kind, o) {
  var f = { kind: kind, t: 0, life: kind === 'text' ? 0.9 : 0.42 };
  for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) f[k] = o[k];
  if (f.x === undefined) f.x = CX;
  if (f.y === undefined) f.y = CY * 0.8;
  /* 文字特效最多同时留 4 条，避免 AI 连打时糊成一片 */
  if (kind === 'text') {
    var texts = 0;
    for (var i2 = fxArr.length - 1; i2 >= 0; i2--) {
      if (fxArr[i2].kind === 'text') { texts++; if (texts > 3) fxArr.splice(i2, 1); }
    }
  }
  fxArr.push(f);
}

/* 顶部通报条：回合、收税、灭国、敌军行动走这里，不糊在地图上 */
function toast(msg, color) {
  var box = document.getElementById('toast');
  var el = document.createElement('div');
  el.className = 'ti';
  el.textContent = msg;
  if (color) { el.style.borderColor = rgba(color, 0.45); el.style.color = color; }
  box.appendChild(el);
  while (box.children.length > 2) box.removeChild(box.firstChild);
  setTimeout(function () { el.classList.add('out'); }, 1150);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1600);
}

function hexPathOn(c, cx, cy, s) {
  c.beginPath();
  for (var i = 0; i < 6; i++) {
    var a = Math.PI / 3 * i;
    var px = cx + s * Math.cos(a), py = cy + s * Math.sin(a);
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
}
function hexPath(cx, cy, s) { hexPathOn(ctx, cx, cy, s); }

/* 底图（网格 + 海洋 + 氛围光）只在尺寸或海洋变化时重画一次，之后每帧直接贴图 */
var bgCv = null, bgSig = '';
function paintBase(g) {
  g.setTransform(SX, 0, 0, SY, 0, 0);
  g.clearRect(0, 0, MAPW, MAPH);
  g.fillStyle = '#060e0a';
  g.fillRect(0, 0, MAPW, MAPH);

  /* 战术网格 */
  g.strokeStyle = 'rgba(62,224,127,.05)';
  g.lineWidth = 1;
  for (var gx = 0; gx <= MAPW; gx += 24) {
    g.beginPath(); g.moveTo(gx + .5, 0); g.lineTo(gx + .5, MAPH); g.stroke();
  }
  for (var gy = 0; gy <= MAPH; gy += 24) {
    g.beginPath(); g.moveTo(0, gy + .5); g.lineTo(MAPW, gy + .5); g.stroke();
  }

  if (S) {
    /* 外圈海洋 */
    var seaCells = S.sea || [];
    for (var sc = 0; sc < seaCells.length; sc++) {
      var sp = ax2px(seaCells[sc].q, seaCells[sc].r);
      hexPathOn(g, sp.x, sp.y, T.s * 0.97);
      g.fillStyle = 'rgba(20,58,84,.62)';
      g.fill();
      g.strokeStyle = 'rgba(96,186,214,.22)';
      g.lineWidth = 1.1;
      g.stroke();
      g.strokeStyle = 'rgba(120,206,230,.20)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(sp.x - T.s * 0.28, sp.y + T.s * 0.06);
      g.quadraticCurveTo(sp.x - T.s * 0.1, sp.y - T.s * 0.1, sp.x + T.s * 0.06, sp.y + T.s * 0.06);
      g.quadraticCurveTo(sp.x + T.s * 0.2, sp.y + T.s * 0.2, sp.x + T.s * 0.3, sp.y + T.s * 0.04);
      g.stroke();
    }
  }

  /* 氛围光 */
  var rg = g.createRadialGradient(CX, CY, 20, CX, CY, 320);
  rg.addColorStop(0, 'rgba(62,224,127,.08)');
  rg.addColorStop(1, 'rgba(62,224,127,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, MAPW, MAPH);
}
function baseCanvas() {
  var sig = cvs.width + 'x' + cvs.height + '|' + (S
    ? (S.radius + ':' + (S.sea ? S.sea.length : 0) + ':' + (S.sea && S.sea[0] ? S.sea[0].q + ',' + S.sea[0].r : ''))
    : 'none');
  if (bgCv && bgSig === sig) return bgCv;
  var cv = document.createElement('canvas');
  cv.width = Math.max(1, cvs.width);
  cv.height = Math.max(1, cvs.height);
  paintBase(cv.getContext('2d'));
  bgCv = cv;
  bgSig = sig;
  return cv;
}

function drawTerrainMark(p, x, y, s) {
  var t = p.terrain;
  var k = s / 20;                       /* 随格子缩放 */
  ctx.save();
  ctx.translate(x - s * 0.46, y + s * 0.38);
  ctx.scale(k, k);
  ctx.globalAlpha = p.owner === 'neutral' ? 0.55 : 0.85;
  if (t === 'hill') {
    /* 两个实心土丘 */
    ctx.fillStyle = 'rgba(206,232,212,.95)';
    ctx.beginPath(); ctx.arc(-3.2, 3.2, 3.6, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(3.4, 3.4, 2.8, Math.PI, 0); ctx.fill();
  } else if (t === 'forest') {
    /* 两棵树 */
    ctx.fillStyle = 'rgba(150,226,172,.95)';
    ctx.beginPath(); ctx.moveTo(-3.6, -6.4); ctx.lineTo(-0.4, 0.6); ctx.lineTo(-6.8, 0.6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3, -4.2); ctx.lineTo(6, 1.8); ctx.lineTo(0, 1.8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,196,146,.95)';
    ctx.fillRect(-4.2, 0.6, 1.2, 3.2);
    ctx.fillRect(2.4, 1.8, 1.1, 3);
  } else if (t === 'mount') {
    /* 双峰 + 雪线 */
    ctx.fillStyle = 'rgba(198,212,224,.92)';
    ctx.beginPath(); ctx.moveTo(-7.6, 3.4); ctx.lineTo(-3.2, -4.2); ctx.lineTo(1.2, 3.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(236,246,255,.96)';
    ctx.beginPath(); ctx.moveTo(-1.2, 3.4); ctx.lineTo(3.4, -7); ctx.lineTo(8, 3.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,150,175,.9)';
    ctx.beginPath(); ctx.moveTo(3.4, -7); ctx.lineTo(5.2, -3.2); ctx.lineTo(4.4, -4); ctx.lineTo(3.6, -3.2); ctx.lineTo(2.8, -4); ctx.closePath(); ctx.fill();
  } else if (t === 'river') {
    ctx.strokeStyle = 'rgba(132,208,238,.95)';
    ctx.lineWidth = 1.6;
    for (var w2 = 0; w2 < 2; w2++) {
      ctx.beginPath();
      ctx.moveTo(-7, w2 * 4.6 - 1.6);
      ctx.quadraticCurveTo(-3.4, w2 * 4.6 - 4.6, 0, w2 * 4.6 - 1.6);
      ctx.quadraticCurveTo(3.4, w2 * 4.6 + 1.4, 7, w2 * 4.6 - 1.6);
      ctx.stroke();
    }
  }
  ctx.restore();

  if (p.granary) {
    ctx.save();
    ctx.translate(x - s * 0.5, y - s * 0.44);
    ctx.scale(k, k);
    ctx.fillStyle = 'rgba(255,192,66,.96)';
    ctx.beginPath();
    ctx.moveTo(-3.8, 0.4); ctx.lineTo(0, -3.6); ctx.lineTo(3.8, 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(-3.8, 0.4, 7.6, 3.8);
    ctx.fillStyle = 'rgba(40,30,10,.55)';
    ctx.fillRect(-1.1, 1.4, 2.2, 2.8);
    ctx.restore();
  }
}

function draw() {
  pulse += 0.05;
  /* 贴底图（缓存），再叠动态层 */
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  ctx.drawImage(baseCanvas(), 0, 0);
  ctx.setTransform(SX, 0, 0, SY, 0, 0);

  if (!S) return;

  var sel = S.sel ? S.provs.filter(function (p) { return p.id === S.sel; })[0] : null;
  var nbs = sel ? neighbors(sel) : [];

  for (var i = 0; i < S.provs.length; i++) {
    var p = S.provs[i];
    var c = colorOf(p.owner);
    var s = T.s;
    var x = p.pos.x, y = p.pos.y;

    /* 底 */
    hexPath(x, y, s * 0.94);
    ctx.fillStyle = p.owner === 'neutral' ? 'rgba(120,145,165,.10)' : rgba(c, 0.34);
    ctx.fill();

    /* 闪光 */
    if (p.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, p.flash);
      hexPath(x, y, s * 0.94);
      ctx.fillStyle = rgba(c, 0.35);
      ctx.fill();
      ctx.restore();
      p.flash -= 0.03;
    }

    /* 边框 */
    hexPath(x, y, s * 0.94);
    ctx.lineWidth = p.capitalOf ? 3 : (p.owner === 'neutral' ? 1.4 : 2.1);
    ctx.strokeStyle = p.owner === 'neutral' ? 'rgba(122,180,150,.34)' : rgba(c, p.capitalOf ? 1 : 0.92);
    ctx.stroke();

    /* 中立斜纹 */
    if (p.owner === 'neutral') {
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

    /* 地形 / 粮仓 */
    drawTerrainMark(p, x, y, s);

    /* 选中 / 可行动高亮 */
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
      ctx.strokeStyle = p.owner === S.factions[0].id ? 'rgba(76,232,140,.85)' : 'rgba(255,92,122,.82)';
      ctx.stroke();
    }

    /* 王城标记 */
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
    var fs = Math.max(11, Math.min(18, s * 0.62));
    ctx.save();
    ctx.font = '700 ' + fs + 'px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = p.owner === 'neutral' ? 'rgba(200,224,210,.78)' : '#ffffff';
    ctx.fillText(String(p.troops), x, y + ((p.works || 0) > 0 ? 1 : 2));
    ctx.restore();

    /* 工事：堑壕 = 短锯齿线，堡垒 = 实心城齿 */
    if ((p.works || 0) > 0) {
      ctx.save();
      ctx.translate(x, y + s * 0.42);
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

    /* 道路：琥珀色虚线十字 */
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

    /* 城市标记：小方块 */
    if (p.kind === 'city') {
      ctx.save();
      ctx.translate(x - s * 0.5, y - s * 0.5);
      ctx.fillStyle = 'rgba(255,213,79,.9)';
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.fillStyle = 'rgba(20,40,30,.85)';
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    /* 已行动 */
    if (p.acted && p.owner === S.factions[0].id) {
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
    f.t += 0.016;
    var k = f.t / f.life;
    if (k >= 1) { fxArr.splice(j, 1); continue; }
    ctx.save();
    if (f.kind === 'ring') {
      ctx.globalAlpha = Math.max(0, 0.85 * (1 - k));
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r0 + (f.r1 - f.r0) * k, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      var a = k < 0.12 ? k / 0.12 : (1 - (k - 0.12) / 0.88);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = f.color;
      ctx.font = '700 ' + (f.small ? 12 : 15) + 'px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.text, f.x, f.y - k * 14);
    }
    ctx.restore();
  }
}

/* ---------- 顶栏 / 面板 ---------- */
