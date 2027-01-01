function pad2(n) { return n < 10 ? '0' + n : String(n); }

function renderTop() {
  if (!S) return;
  var me = S.factions[0];
  var mine = 0;
  S.provs.forEach(function (p) { if (p.owner === me.id) mine++; });
  document.getElementById('turnTxt').textContent = '第 ' + pad2(S.turn) + ' 回合';
  var ct = document.getElementById('capTurn');
  if (ct) ct.textContent = '回合 · ' + seasonNow().name + '季';
  document.getElementById('landTxt').textContent = '领地 ' + mine + '/' + S.provs.length +
    (S.over ? ' · 已结束' : (S.phase === 'ai' ? ' · 敌方行动' : ' · 待令'));
  var mt = document.getElementById('matTxt');
  if (mt) mt.textContent = String(me.mat || 0);
  document.getElementById('goldTxt').textContent = String(me.gold);
  var ft = document.getElementById('foodTxt');
  if (ft) ft.textContent = String(Math.round(me.food || 0));
  document.getElementById('btnEnd').disabled = S.phase !== 'player' || !!S.over;
}

function flashPanel() {
  var el = document.getElementById('panel');
  el.style.transition = 'none';
  el.style.background = 'rgba(255,92,122,.22)';
  setTimeout(function () {
    el.style.transition = 'background .3s';
    el.style.background = 'linear-gradient(180deg,rgba(11,22,17,.97),rgba(6,12,10,.99))';
  }, 90);
}

function cmdHead(right) {
  return '<div class="cmdHead"><div class="l">指令</div><div class="r">' + (right || '') + '</div></div>';
}

function renderPanel() {
  var el = document.getElementById('panel');
  if (!S) { el.innerHTML = ''; return; }
  var me = S.factions[0];

  if (S.over) {
    el.innerHTML = cmdHead('战役终止') +
      '<div class="pTitle"><div class="pName">战役结束</div></div>' +
      '<div class="pHint">点「改设置」重开一局，或「再来一局」同配置再打。</div>';
    return;
  }

  if (S.phase === 'ai') {
    var who = S.aiQueue.length ? factionOf(S.aiQueue[0]) : null;
    var mineNow = 0;
    S.provs.forEach(function (q) { if (q.owner === me.id) mineNow++; });
    el.innerHTML = cmdHead('推演中') +
      '<div class="pTitle"><div class="pDot" style="--c:' + (who ? who.color : '#3ee07f') + '"></div>' +
      '<div class="pName">' + (who ? who.name + ' 正在行动' : '战场结算') + '</div></div>' +
      '<div class="stat"><span>己方省<b>' + mineNow + '</b></span><span>总省<b>' + S.provs.length +
      '</b></span><span>粮<b>' + Math.round(me.food || 0) + '</b></span></div>' +
      '<div class="pHint">敌方回合自动推演，你的兵不会被误操作。</div>';
    return;
  }

  /* 进攻确认 */
  if (S.pending) {
    var src = S.provs.filter(function (p) { return p.id === S.pending.from; })[0];
    var dst = S.provs.filter(function (p) { return p.id === S.pending.to; })[0];
    if (src && dst) {
      var f = forecast(src, dst);
      var own = dst.owner === 'neutral' ? '中立' : (factionOf(dst.owner) || {}).name;
      var pct = Math.round(f.p * 100);
      var aT = atkTroops(src), dT = Math.round(f.dp * 10) / 10;
      var aPct = Math.max(4, Math.min(96, Math.round(aT / (aT + dT) * 100)));
      el.innerHTML =
        cmdHead(dst.capitalOf ? '目标 · 王城' : ((dst.works || 0) > 0 ? '目标 · ' + workOf(dst).short : '目标 · 省')) +
        '<div class="pTitle"><div class="pDot" style="--c:' + colorOf(dst.owner) + '"></div>' +
        '<div class="pName">进攻 ' + dst.name + '</div>' +
        '<div class="pTag" style="background:' + rgba(f.color, 0.14) + ';color:' + f.color +
        ';border-color:' + rgba(f.color, 0.36) + '">' + f.tag + '</div></div>' +
        '<div class="barLab"><span>攻 <b>' + aT + '</b></span><span>守 <b>' + dT + '</b></span></div>' +
        '<div class="bar"><span class="barA" style="width:' + aPct + '%"></span>' +
        '<span class="barD" style="width:' + (100 - aPct) + '%"></span></div>' +
        '<div class="pre">' + src.name + ' → ' + dst.name + ' · 出击 <b>' + aT + '</b>（留 1 守备）<br>' +
        own + ' 驻军 <b>' + dst.troops + '</b>' + (defLabel(dst) ? '（' + defLabel(dst) + '）' : '') +
        ' · 胜率 <span class="k">' + pct + '%</span>' +
        (pct > 0 ? ' · 剩 <span class="k">' + f.surv + '</span> 兵' : ' · 攻不破，双方减员') +
        (src.capitalOf === me.id ? '<br><span style="color:#ff9ea1">⚠ 王城出兵只剩 1 兵守备，被占即败</span>' : '') +
        '</div>' +
        '<div class="pHint">打不下也会砸掉对方一级工事（45%），要塞是磨出来的；' +
        (src.road ? '这条路还能越一省打第三块。' : '修路后可以越一省出击。') + '</div>' +
        '<div class="pRow"><button class="bt" id="actGo">出击</button>' +
        '<button class="bg2" id="actNo">取消</button></div>';
      document.getElementById('actGo').onclick = function () {
        resolveAttack(src, dst);
        S.pending = null; S.sel = null;
        renderTop(); renderPanel(); saveGame();
      };
      document.getElementById('actNo').onclick = function () { S.pending = null; renderPanel(); };
      return;
    }
  }

  /* 选中己方省 */
  if (S.sel) {
    var p2 = S.provs.filter(function (p) { return p.id === S.sel; })[0];
    if (p2 && p2.owner === me.id) {
      var canAct = !p2.acted && p2.troops > 0;
      var foe = neighbors(p2).filter(function (n) { return n.owner !== me.id; });
      var hint;
      if (p2.acted) hint = '本回合已行动过，下回合再说。';
      else if (p2.troops <= 0) hint = '这块地没兵了，先征兵。';
      else if (foe.length) hint = '再点相邻<span style="color:#ff9ea1">红边省</span>发起进攻；修了路可以越一省打，点「市场」换粮换物资。';
      else hint = '四周全是自己的地，用「移动」送兵去邻省。';

      var slots = slotsOf(p2), used = p2.blds.length;
      var chips = '';
      BLD_LIST.forEach(function (k) {
        var n = bldCount(p2, k);
        if (n) chips += '<div class="tchip gran">' + BLD[k].name + (n > 1 ? '×' + n : '') + '</div>';
      });
      if ((p2.works || 0) > 0) chips += '<div class="tchip">' + workOf(p2).short + ' ×' + mulTxt(workOf(p2).def) + '</div>';
      var bBtns = BLD_LIST.map(function (k) {
        var b = BLD[k], n = bldCount(p2, k);
        var dis = used >= slots || me.gold < b.cost || (b.cityOnly && p2.kind !== 'city') ? 'disabled' : '';
        return '<button class="bb" data-b="' + k + '" ' + dis + '><span>' + b.name +
          (n ? '<span class="ct">' + n + '</span>' : '') + '</span><b>' + b.cost + '✦</b></button>';
      }).join('');
      var wLv = p2.works || 0;
      var wNext = wLv < WORKS.length - 1 ? WORKS[wLv + 1] : null;
      var wBtn = wNext
        ? '<button class="bb work" id="actWork" ' + (me.gold < wNext.cost ? 'disabled' : '') +
          '><span>' + wNext.name + '</span><b>' + wNext.cost + '✦</b></button>'
        : '<button class="bb work" disabled><span>工事满级</span><b>要塞</b></button>';
      var rBtn = p2.road
        ? '<button class="bb road" disabled><span>道路已通</span><b>—</b></button>'
        : '<button class="bb road" id="actRoad" ' + (me.gold < ROAD_COST ? 'disabled' : '') +
          '><span>修路</span><b>' + ROAD_COST + '✦</b></button>';
      var mktBtn = '<button class="bg2" id="actMarket">市场</button>';

      el.innerHTML =
        cmdHead(canAct ? '待令' : '已行动') +
        '<div class="pTitle"><div class="pDot" style="--c:' + colorOf(p2.owner) + '"></div>' +
        '<div class="pName">' + p2.name + '</div>' +
        (p2.kind === 'city' ? '<div class="pTag fort">城市</div>' : '<div class="pTag">乡村</div>') +
        '</div>' +
        '<div class="terra">' +
        '<div class="tchip">' + terrStr(p2) + '</div>' +
        (p2.granary ? '<div class="tchip gran">粮仓 +2 粮</div>' : '') +
        (p2.capitalOf ? '<div class="tchip gran">王城</div>' : '') +
        (p2.road ? '<div class="tchip">道路 · 可越省</div>' : '') +
        (isWinter() ? '<div class="tchip">冬 · 粮耗↑</div>' : (isAutumn() ? '<div class="tchip gran">秋 · 粮 +20%</div>' : '')) +
        chips +
        '</div>' +
        '<div class="stat"><span>驻军<b>' + p2.troops + '</b></span>' +
        '<span>兵源<b>' + (p2.pop || 0) + '/' + popCapOf(p2) + '</b></span>' +
        '<span>税入<b>+' + p2.income + '</b></span>' +
        '<span>产粮<b>+' + foodOfProv(p2) + '</b></span></div>' +
        '<div class="bGrid">' + bBtns + wBtn + rBtn + '</div>' +
        '<div class="pHint">' + hint + '</div>' +
        '<div class="pRow">' +
        '<button class="bt" id="actRec" ' +
        (me.gold < 4 || p2.troops >= terrainOf(p2).capMax || (p2.pop || 0) < 1 ? 'disabled' : '') +
        '>征兵 −4✦</button>' + mktBtn +
        '<button class="bg2" id="actMove" ' + (canAct ? '' : 'disabled') + '>' +
        (S.mode === 'move' ? '取消移动' : '移动') + '</button></div>';

      Array.prototype.forEach.call(el.querySelectorAll('.bb[data-b]'), function (btn) {
        btn.onclick = function () {
          if (buildBld(p2, btn.getAttribute('data-b'), me)) {
            toast(BLD[btn.getAttribute('data-b')].name + ' 建成', '#8dffb8');
            renderTop(); renderPanel(); saveGame();
          } else flashPanel();
        };
      });
      if (wNext) {
        document.getElementById('actWork').onclick = function () {
          if (buildWorks(p2, me)) {
            toast(wNext.name + ' 修好了', '#ffbe3d');
            renderTop(); renderPanel(); saveGame();
          } else flashPanel();
        };
      }
      var rd = document.getElementById('actRoad');
      if (rd) rd.onclick = function () {
        if (buildRoad(p2, me)) {
          toast('道路通了 · 可越一省出击', '#8dffb8');
          renderTop(); renderPanel(); saveGame();
        } else flashPanel();
      };
      document.getElementById('actMarket').onclick = function () { openMarket(); };
      document.getElementById('actRec').onclick = function () { recruit(p2); };
      document.getElementById('actMove').onclick = function () {
        S.mode = S.mode === 'move' ? 'normal' : 'move';
        renderPanel();
      };
      return;
    }
  }

  /* 待选：势力态势 */
  var lg = S.factions.map(function (fa) {
    var n = 0;
    S.provs.forEach(function (q) { if (q.owner === fa.id) n++; });
    return '<div class="lgRow"><i style="--c:' + fa.color + '"></i><span' +
      (fa.id === me.id ? ' style="color:#3ee07f;font-weight:700"' : '') + '>' +
      fa.name + '</span><b>' + n + '</b></div>';
  }).join('');
  el.innerHTML = cmdHead('待选目标') +
    '<div class="pTitle"><div class="pName">选择你的领地</div></div>' +
    '<div class="pHint">点自己带兵的地块 → 再点相邻敌省进攻；「征兵 −4✦」把金币换成兵。</div>' +
    '<div class="legend">' + lg + '</div>' +
    '<div class="pRow" style="margin:6px 0 0"><button class="bg2" id="actMarket2">打开市场</button></div>' +
    '<div class="pFoot"><span>兵 ' + armyOf(me.id) + ' · 粮 ' + Math.round(me.food || 0) +
    '</span><span>粮 ' + (foodOf(me.id) - upkeepOf(me.id) >= 0 ? '+' : '') +
    (foodOf(me.id) - upkeepOf(me.id)) + '/回合</span><span>第 ' + pad2(S.turn) + ' 回合</span></div>';
}

/* ---------- 战报导出 ---------- */
function exportReport() {
  if (!S) return;
  var lines = [];
  lines.push('铁与旗 · 极简征服 · 对局战报');
  lines.push(document.getElementById('overTitle').textContent + ' ｜ ' +
    document.getElementById('overSub').textContent);
  lines.push(document.getElementById('overStat').textContent.replace(/\s+/g, ' ').trim());
  lines.push(document.getElementById('overEval').textContent);
  lines.push('');
  var rep = document.getElementById('overRep');
  if (rep) lines.push(rep.innerText.replace(/\n{3,}/g, '\n\n').trim());
  lines.push('');
  lines.push('地图 ' + S.radius + ' 环 / ' + S.provs.length + ' 省 · 剩余 ' + seasonNow().name + '季');
  var txt = lines.join('\n');
  try { if (navigator.clipboard) navigator.clipboard.writeText(txt); } catch (e) { /* 忽略 */ }
  try {
    var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '铁与旗战报-T' + S.turn + '.txt';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
    toast('战报已导出（同时复制到剪贴板）', '#8dffb8');
  } catch (e) { toast('导出失败，可长按复制', '#ff9ea1'); }
}

/* ---------- 存档 ---------- */
function saveGame() {
  if (!S || S.over) return;
  try {
    var data = {
      v: 4, radius: S.radius, turn: S.turn,
      sea: S.sea || [],
      factions: S.factions.map(function (f) {
        return { name: f.name, color: f.color, gold: f.gold, food: f.food, alive: f.alive, capitalId: f.capitalId, isPlayer: f.isPlayer, aggro: f.aggro,
          peak: f.peak, battles: f.battles, wins: f.wins, loses: f.loses, takes: f.takes, starveTurns: f.starveTurns, deadTurn: f.deadTurn, killedBy: f.killedBy,
          mat: f.mat, sold: f.sold, persona: f.persona, bought: f.bought };
      }),
      log: (S.log || []).slice(-40),
      stat: S.stat || null,
      provs: S.provs.map(function (p) {
        return { q: p.q, r: p.r, owner: p.owner, troops: p.troops, income: p.income, fort: p.fort,
          capitalOf: p.capitalOf, acted: p.acted, terrain: p.terrain, granary: p.granary,
          kind: p.kind, pop: p.pop, blds: p.blds, works: p.works, road: !!p.road };
      })
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* 忽略 */ }
}
function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 忽略 */ }
}
function loadSave() {
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    var d = JSON.parse(raw);
    if (!d || !d.provs || (d.v !== 1 && d.v !== 2 && d.v !== 3 && d.v !== 4)) return null;
    return d;
  } catch (e) { return null; }
}
function restore(data) {
  T.R = data.radius;
  T.s = hexSizeFor(data.radius);
  var provs = buildProvinces(data.radius);
  byKey = {};
  provs.forEach(function (p) { byKey[key(p.q, p.r)] = p; });
  var facs = data.factions.map(function (f, i) {
    return { id: 'f' + i, name: f.name, color: f.color, gold: f.gold,
      food: f.food === undefined ? 20 : f.food, alive: f.alive, capitalId: f.capitalId,
      isPlayer: i === 0, aggro: f.aggro || 1.1,
      peak: f.peak || 0, battles: f.battles || 0, wins: f.wins || 0, loses: f.loses || 0,
      takes: f.takes || 0, starveTurns: f.starveTurns || 0, deadTurn: f.deadTurn || 0, killedBy: f.killedBy || null,
      mat: f.mat === undefined ? 0 : f.mat, sold: f.sold || 0,
      persona: f.persona || PERSONAS[i % 3].key, bought: f.bought || 0 };
  });
  data.provs.forEach(function (sp) {
    var p = byKey[key(sp.q, sp.r)];
    if (!p) return;
    p.owner = sp.owner; p.troops = sp.troops; p.income = sp.income;
    p.fort = sp.fort; p.capitalOf = sp.capitalOf; p.acted = sp.acted;
    p.terrain = sp.terrain || 'plain';
    p.granary = !!sp.granary;
    /* v3 新字段；老档按首都=城市、要塞=堡垒 兜底 */
    p.kind = sp.kind || (sp.capitalOf ? 'city' : 'rural');
    p.works = sp.works === undefined ? (sp.fort ? 2 : 0) : sp.works;
    p.pop = sp.pop === undefined ? (p.kind === 'city' ? 12 : 6) : sp.pop;
    p.blds = (sp.blds || []).filter(function (k) { return !!BLD[k]; });
    p.road = !!sp.road;
  });
  S = {
    radius: data.radius, sea: data.sea || buildSea(data.radius),
    factions: facs, provs: provs, turn: data.turn,
    order: facs.map(function (f) { return f.id; }),
    log: data.log || [],
    stat: data.stat || { battles: 0, wins: 0, loses: 0, takes: 0, elims: 0, starve: 0, hardest: null },
    preQueue: [], postQueue: [], aiStage: 'pre',
    phase: 'player', sel: null, mode: 'normal', pending: null, aiQueue: [], over: null, intro: false
  };
  document.getElementById('setup').style.display = 'none';
  renderTop(); renderPanel();
}

/* ---------- 设置页 ---------- */
var setupCfg = { radius: 2, count: 3, rows: [] };

function buildSetupRows() {
  var list = document.getElementById('flist');
  var cfg = setupCfg;
  while (cfg.rows.length < cfg.count) {
    var i = cfg.rows.length;
    cfg.rows.push({ name: i === 0 ? '你（青方）' : DEFAULT_NAMES[i], color: PALETTE[i % PALETTE.length] });
  }
  cfg.rows.length = cfg.count;
  /* 保证颜色不重复 */
  var seen = {};
  cfg.rows.forEach(function (row, i) {
    if (seen[row.color]) {
      for (var k = 0; k < PALETTE.length; k++) {
        if (!seen[PALETTE[k]]) { row.color = PALETTE[k]; break; }
      }
    }
    seen[row.color] = 1;
  });

  list.innerHTML = '';
  cfg.rows.forEach(function (row, i) {
    var wrap = document.createElement('div');
    wrap.className = 'frow';
    var sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'sw';
    sw.style.setProperty('--c', row.color);
    sw.title = '换颜色';
    sw.onclick = function () {
      var used = cfg.rows.map(function (r) { return r.color; });
      var idx = PALETTE.indexOf(row.color);
      for (var step = 1; step <= PALETTE.length; step++) {
        var c = PALETTE[(idx + step) % PALETTE.length];
        if (used.indexOf(c) < 0 || used.filter(function (u) { return u === c; }).length > 1) {
          row.color = c; break;
        }
      }
      sw.style.setProperty('--c', row.color);
      if (S) { /* 无 */ }
    };
    var inp = document.createElement('input');
    inp.value = row.name;
    inp.maxLength = 8;
    inp.oninput = function () { row.name = inp.value || DEFAULT_NAMES[i]; };
    wrap.appendChild(sw);
    wrap.appendChild(inp);
    if (i === 0) {
      var tag = document.createElement('span');
      tag.className = 'you';
      tag.textContent = '你';
      wrap.appendChild(tag);
    }
    list.appendChild(wrap);
  });
}

function showSetup() {
  document.getElementById('setup').style.display = '';
  document.getElementById('over').classList.remove('show');
  var s = loadSave();
  var btn = document.getElementById('btnContinue');
  if (s) {
    btn.hidden = false;
    btn.textContent = '继续上次战役（第 ' + s.turn + ' 回合 · ' + (s.radius === 2 ? '小图' : s.radius === 3 ? '中图' : '大图') + '）';
  } else {
    btn.hidden = true;
  }
  buildSetupRows();
  document.getElementById('fnVal').textContent = String(setupCfg.count);
}

/* 地图档位 */
Array.prototype.forEach.call(document.querySelectorAll('#seg button'), function (b) {
  b.onclick = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#seg button'), function (x) { x.classList.remove('on'); });
    b.classList.add('on');
    setupCfg.radius = parseInt(b.dataset.r, 10);
  };
});
document.getElementById('fnMinus').onclick = function () {
  if (setupCfg.count > 2) { setupCfg.count--; document.getElementById('fnVal').textContent = String(setupCfg.count); buildSetupRows(); }
};
document.getElementById('fnPlus').onclick = function () {
  if (setupCfg.count < 6) { setupCfg.count++; document.getElementById('fnVal').textContent = String(setupCfg.count); buildSetupRows(); }
};
document.getElementById('btnStart').onclick = function () {
  clearSave();
  var facs = setupCfg.rows.slice(0, setupCfg.count).map(function (r, i) {
    return { name: (r.name || '').slice(0, 8) || (i === 0 ? '你（青方）' : DEFAULT_NAMES[i]), color: r.color };
  });
  newGame({ radius: setupCfg.radius, factions: facs });
  saveGame();
  notifyPlay();
};
document.getElementById('btnContinue').onclick = function () {
  var d = loadSave();
  if (!d) { showSetup(); return; }
  restore(d);
  notifyPlay();
};
document.getElementById('btnAgain').onclick = function () {
  document.getElementById('over').classList.remove('show');
  showSetup();
};
document.getElementById('btnSetup').onclick = function () {
  document.getElementById('over').classList.remove('show');
  showSetup();
};
document.getElementById('btnEnd').onclick = endTurn;
document.getElementById('btnRules').onclick = function () {
  document.getElementById('rules').classList.add('show');
};
document.getElementById('btnRulesClose').onclick = function () {
  document.getElementById('rules').classList.remove('show');
};
document.getElementById('mkClose').onclick = closeMarket;
document.getElementById('btnExport').onclick = exportReport;
document.addEventListener('click', function (e) {
  if (e.target && e.target.id === 'actMarket2') openMarket();
});

/* ---------- 键盘：桌面 / 平板外接键盘 ---------- */
document.addEventListener('keydown', function (e) {
  var t = e.target;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  var mk = document.getElementById('market'), ru = document.getElementById('rules');
  if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
    if (S && S.phase === 'player' && !S.over) { e.preventDefault(); endTurn(); }
  } else if (e.key === 'Escape') {
    if (mk.classList.contains('show')) { closeMarket(); return; }
    if (ru.classList.contains('show')) { ru.classList.remove('show'); return; }
    if (S) { S.sel = null; S.pending = null; S.mode = 'normal'; renderPanel(); }
  } else if (e.key === 'm' || e.key === 'M') {
    if (mk.classList.contains('show')) closeMarket(); else openMarket();
  } else if (e.key === '?' || e.key === 'h' || e.key === 'H') {
    ru.classList.toggle('show');
  }
});

/* ---------- 输入 ---------- */
function pixelToHex(px, py) {
  var x = (px - CX) / T.s, y = (py - CY) / T.s;
  var qf = (2 / 3) * x;
  var rf = (-1 / 3) * x + (SQ3 / 3) * y;
  var q = Math.round(qf), r = Math.round(rf);
  var s = Math.round(-qf - rf);
  var dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - (-qf - rf));
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q, r: r };
}

cvs.addEventListener('pointerdown', function (ev) {
  ev.preventDefault();
  if (!S || S.phase !== 'player' || S.over) return;
  var rect = cvs.getBoundingClientRect();
  if (!rect.width) return;
  var px = (ev.clientX - rect.left) / rect.width * MAPW;
  var py = (ev.clientY - rect.top) / rect.height * MAPH;
  var h = pixelToHex(px, py);
  var p = provAt(h.q, h.r);
  if (!p) {
    S.sel = null; S.pending = null; S.mode = 'normal';
    renderPanel();
    return;
  }
  tapProvince(p);
}, { passive: false });

/* ---------- 上报给游戏馆（若挂到站点里） ---------- */
var reported = false;
function notifyPlay() {
  if (reported) return;
  reported = true;
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'yunyouwang:play', game: 'conquest' }, '*');
    }
  } catch (e) { /* 忽略 */ }
}

/* ---------- 启动 ---------- */
fit();
var saved = loadSave();
/* 不再重置 setupCfg：buildSetupRows 会按 count 补齐行，重置会丢掉已建好的行 */
setupCfg.count = Math.max(2, Math.min(6, setupCfg.count));
showSetup();

requestAnimationFrame(function loop() {
  draw();
  requestAnimationFrame(loop);
});

/* ---------- 调试钩子 ---------- */
window.__cg = {
  renderTop: renderTop,
  renderPanel: renderPanel,
  get S() { return S; },
  newGame: newGame,
  restore: restore,
  endTurn: endTurn,
  aiPlay: aiPlay,
  resolveAttack: resolveAttack,
  forecast: forecast,
  incomeOf: incomeOf,
  foodOf: foodOf,
  armyOf: armyOf,
  upkeepOf: upkeepOf,
  terrainOf: terrainOf,
  popCapOf: popCapOf,
  troopCap: troopCap,
  buildRoad: buildRoad,
  doTrade: doTrade,
  foodCapOf: foodCapOf,
  seasonNow: seasonNow,
  seasonKey: seasonKey,
  isWinter: isWinter,
  isAutumn: isAutumn,
  isBesieged: isBesieged,
  canStrike: canStrike,
  fireEvent: fireEvent,
  openMarket: openMarket,
  exportReport: exportReport,
  buildBld: buildBld,
  buildWorks: buildWorks,
  workOf: workOf,
  bldCount: bldCount,
  matOf: matOf,
  gameOver: gameOver,
  neighbors: neighbors,
  provAt: provAt,
  fit: fit,
  pxOf: ax2px,
  get T() { return T; },
  /* 同步推演：让 AI 代打玩家，用于自动化测试 */
  simTurn: function (aiAll) {
    if (!S || S.over) return;
    if (aiAll) {
      aiPlay(S.factions[0].id);
    }
    var i;
    for (i = 0; i < S.factions.length; i++) {
      if (S.factions[i].isPlayer || !S.factions[i].alive) continue;
      aiPlay(S.factions[i].id);
      if (S.over) return;
    }
    newTurn();
  }
};
