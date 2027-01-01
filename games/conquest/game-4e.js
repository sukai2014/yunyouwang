/* =========================================================
   铁与旗 · 极简征服  v1.7.0 扩展层 · 第 e 部分
   战斗面板重写（兵种 / 将领 / 新指令）
   —— 在 game-3.js 之后按 a→f 顺序加载，只做"覆盖"，原三段保持不动
   ========================================================= */
/* ---------- 面板重写（含兵种 / 将领 / 新按钮） ---------- */
function unitBtn(p, me) {
  return UK.map(function (k) {
    var u = UNIT[k];
    var cost = recruitCost(k);
    var uu = comp(p);
    var dis = '';
    if (p.acted) dis = 'disabled';
    else if (me.gold < cost || (p.pop || 0) < 1 || p.troops >= troopCap(p)) dis = 'disabled';
    else if (k === 'art' && (me.mat || 0) < 1) dis = 'disabled';
    return '<button class="ub" data-u="' + k + '" ' + dis + '>' +
      '<span class="ubN">' + u.short + '</span><span class="ubC">' + cost + '✦</span>' +
      '<span class="ubH">' + (uu[k] || 0) + '</span></button>';
  }).join('');
}

var panelBusy = false;
function splitPanel(el) {
  var pr = el.querySelector('.pRow');
  var hasScroll = el.querySelector('.pScroll');
  if (!pr || hasScroll) return;
  panelBusy = true;
  var sc = document.createElement('div');
  sc.className = 'pScroll';
  while (el.firstChild && el.firstChild !== pr) sc.appendChild(el.firstChild);
  el.appendChild(sc);
  el.appendChild(pr);
  sc.scrollTop = 0;
  panelBusy = false;
}
function watchPanel() {
  var el = document.getElementById('panel');
  if (!el || el._mo) return;
  el._mo = new MutationObserver(function () {
    if (panelBusy) return;
    splitPanel(el);
  });
  el._mo.observe(el, { childList: true });
}
function renderPanel2() {
  var el = document.getElementById('panel');
  if (!el) return;
  if (!S) { el.innerHTML = ''; return; }
  syncAll();
  var me = S.factions[0];
  var m = mods();

  if (S.over) {
    el.innerHTML =cmdHead('战役终止') +
      '<div class="pTitle"><div class="pName">战役结束</div></div>' +
      '<div class="pHint">点「改设置」重开一局，或「再来一局」同配置再打。</div>';
    return;
  }

  if (S.phase === 'ai') {
    var who = S.aiQueue.length ? factionOf(S.aiQueue[0]) : null;
    var mineNow = 0;
    S.provs.forEach(function (q) { if (q.owner === me.id) mineNow++; });
    el.innerHTML =cmdHead('推演中') +
      '<div class="pTitle"><div class="pDot" style="--c:' + (who ? who.color : '#3ee07f') + '"></div>' +
      '<div class="pName">' + (who ? who.name + ' 正在行动' : '战场结算') + '</div></div>' +
      '<div class="stat"><span>己方省<b>' + mineNow + '</b></span><span>总省<b>' + S.provs.length +
      '</b></span><span>粮<b>' + Math.round(me.food || 0) + '</b></span></div>' +
      '<div class="pHint">敌方回合自动推演，你的兵不会被误操作。</div>';
    return;
  }

  if (S.pending) {
    var src = S.provs.filter(function (p) { return p.id === S.pending.from; })[0];
    var dst = S.provs.filter(function (p) { return p.id === S.pending.to; })[0];
    if (src && dst) {
      var f = forecast2(src, dst);
      var own = dst.owner === 'neutral' ? '中立' : (factionOf(dst.owner) || {}).name;
      var pct = Math.round(f.p * 100);
      var aT = Math.round(f.atk * 10) / 10, dT = Math.round(f.dp * 10) / 10;
      var aPct = Math.max(4, Math.min(96, Math.round(aT / (aT + dT) * 100)));
      var su = comp(src), du = comp(dst);
      var g = genAt(src);
      var hop = neighbors(src).indexOf(dst) >= 0 ? 1 : 2;
      el.innerHTML =
        cmdHead(dst.capitalOf ? '目标 · 王城' : ((dst.works || 0) > 0 ? '目标 · ' + workOf(dst).short : '目标 · 省')) +
        '<div class="pTitle"><div class="pDot" style="--c:' + colorOf(dst.owner) + '"></div>' +
        '<div class="pName">进攻 ' + esc(dst.name) + '</div>' +
        '<div class="pTag" style="background:' + rgba(f.color, 0.14) + ';color:' + f.color +
        ';border-color:' + rgba(f.color, 0.36) + '">' + f.tag + '</div></div>' +
        '<div class="barLab"><span>攻 <b>' + aT + '</b></span><span>守 <b>' + dT + '</b></span></div>' +
        '<div class="bar"><span class="barA" style="width:' + aPct + '%"></span>' +
        '<span class="barD" style="width:' + (100 - aPct) + '%"></span></div>' +
        '<div class="pre">' + esc(src.name) + ' → ' + esc(dst.name) +
        (hop === 2 ? ' · <span style="color:#ffbe3d">越一省</span>' : '') + '<br>' +
        '出击 <b>' + aT + '</b>（步 ' + su.inf + ' · 骑 ' + su.cav + ' · 炮 ' + su.art + '，留 1 守备）<br>' +
        esc(own) + ' 驻军 <b>' + dst.troops + '</b>（' + defLabel(dst) + '）' +
        ' · 胜率 <span class="k">' + pct + '%</span>' +
        (pct > 0 ? ' · 剩 <span class="k">' + f.surv + '</span> 兵' : ' · 攻不破，双方减员') +
        (g && g.perk === 'atk' ? '<br><span style="color:#ffd54f">★ ' + esc(g.n) + ' 随军：出击 +1</span>' : '') +
        (hasArt(src) && (dst.works || 0) > 0 ? '<br><span style="color:#ffbe3d">炮兵压制：无视一级工事</span>' : '') +
        (src.capitalOf === me.id ? '<br><span style="color:#ff9ea1">⚠ 王城出兵只剩 1 兵守备，被占即败</span>' : '') +
        '</div>' +
        '<div class="pHint">打不下也会砸掉对方一级工事（45%）；' +
        (src.road ? '这条路还能越一省打第三块。' : '骑兵可直接越一省出击，修路则全军都能越省。') + '</div>' +
        '<div class="pRow"><button class="bt" id="actGo">出击</button>' +
        '<button class="bg2" id="actNo">取消</button></div>';
      document.getElementById('actGo').onclick = function () {
        if (OPTS.confirmAtk && !this._ok) {
          this._ok = true;
          this.textContent = '再点确认';
          this.classList.add('warn');
          var self = this;
          setTimeout(function () {
            if (self) { self._ok = false; self.textContent = '出击'; self.classList.remove('warn'); }
          }, 2600);
          haptic(14);
          return;
        }
        resolveAttack(src, dst);
        S.pending = null; S.sel = null;
        renderTop(); renderPanel(); saveGame();
      };
      document.getElementById('actNo').onclick = function () { S.pending = null; renderPanel(); };
      return;
    }
  }

  if (S.sel) {
    var p2 = S.provs.filter(function (p) { return p.id === S.sel; })[0];
    if (p2 && p2.owner === me.id) {
      var canAct = !p2.acted && p2.troops > 0;
      var foe = neighbors(p2).filter(function (n) { return n.owner !== me.id; });
      var hint;
      if (p2.acted) hint = '本回合已行动过，下回合再说。';
      else if (p2.troops <= 0) hint = '这块地没兵了，先征兵。';
      else if (foe.length) hint = '再点相邻<span style="color:#ff9ea1">红边省</span>发起进攻；骑兵可越一省打，点「市场」换粮换物资。';
      else hint = '四周全是自己的地，用「移动」送兵去邻省。';

      var slots = slotsOf(p2), used = (p2.blds || []).length;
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
      var wc = worksCost(p2);
      var wNext = wLv < WORKS.length - 1 ? WORKS[wLv + 1] : null;
      var wBtn = wNext
        ? '<button class="bb work" id="actWork" ' + (me.gold < wc ? 'disabled' : '') +
          '><span>' + wNext.name + '</span><b>' + wc + '✦</b></button>'
        : '<button class="bb work" disabled><span>工事满级</span><b>要塞</b></button>';
      var rc = roadCost();
      var rBtn = p2.road
        ? '<button class="bb road" disabled><span>道路已通</span><b>—</b></button>'
        : '<button class="bb road" id="actRoad" ' + (me.gold < rc ? 'disabled' : '') +
          '><span>修路</span><b>' + rc + '✦</b></button>';
      var mktBtn = '<button class="bg2" id="actMarket">市场</button>';
      var g3 = genAt(p2);
      var meGen = me.gen;
      var genChip = meGen
        ? (g3 ? '<div class="tchip gen">★ ' + esc(g3.n) + ' · ' + esc(g3.perkName || genPerkName(g3.perk)) + '</div>'
          : '<div class="tchip">★ ' + esc(meGen.n) + ' · ' + esc(meGen.perkName || genPerkName(meGen.perk)) +
          (meGen.cd > 0 ? '（伤停 ' + meGen.cd + '）' : '') + '</div>')
        : '';
      var uu = comp(p2);
      var mixRow = '<div class="unitLedg"><span class="ulq i">步 <b>' + uu.inf + '</b></span>' +
        '<span class="ulq c">骑 <b>' + uu.cav + '</b></span>' +
        '<span class="ulq a">炮 <b>' + uu.art + '</b></span></div>';
      var genBtn = (meGen && !g3 && meGen.cd <= 0 && !meGen.moved)
        ? '<button class="bg2" id="actGen">调将到此</button>' : '';

      el.innerHTML =
        cmdHead(canAct ? '待令' : '已行动') +
        '<div class="pTitle"><div class="pDot" style="--c:' + colorOf(p2.owner) + '"></div>' +
        '<div class="pName">' + esc(p2.name) + '</div>' +
        (p2.kind === 'city' ? '<div class="pTag fort">城市</div>' : '<div class="pTag">乡村</div>') +
        '</div>' +
        '<div class="terra">' +
        '<div class="tchip">' + terrStr(p2) + '</div>' +
        (p2.granary ? '<div class="tchip gran">粮仓 +2 粮</div>' : '') +
        (p2.capitalOf ? '<div class="tchip gran">王城</div>' : '') +
        (p2.road ? '<div class="tchip">道路 · 可越省</div>' : '') +
        genChip +
        (isWinter() ? '<div class="tchip">冬 · 粮耗↑</div>' : (isAutumn() ? '<div class="tchip gran">秋 · 粮 +20%</div>' : '')) +
        chips +
        '</div>' +
        mixRow +
        '<div class="stat"><span>驻军<b>' + p2.troops + '</b></span>' +
        '<span>兵源<b>' + (p2.pop || 0) + '/' + popCapOf(p2) + '</b></span>' +
        '<span>税入<b>+' + p2.income + '</b></span>' +
        '<span>产粮<b>+' + (foodOfProv(p2) + m.foodAdd) + '</b></span></div>' +
        '<div class="bGrid">' + bBtns + wBtn + rBtn + '</div>' +
        '<div class="unitRow">' + unitBtn(p2, me) + '</div>' +
        '<div class="pHint">' + hint + '</div>' +
        '<div class="pRow">' + mktBtn +
        '<button class="bg2" id="actMove" ' + (canAct ? '' : 'disabled') + '>' +
        (S.mode === 'move' ? '取消移动' : '移动') + '</button>' + genBtn + '</div>';

      Array.prototype.forEach.call(el.querySelectorAll('.bb[data-b]'), function (btn) {
        btn.onclick = function () {
          if (buildBld(p2, btn.getAttribute('data-b'), me)) {
            toast(BLD[btn.getAttribute('data-b')].name + ' 建成', '#8dffb8');
            renderTop(); renderPanel(); saveGame();
          } else { flashPanel(); sfx('fail'); }
        };
      });
      Array.prototype.forEach.call(el.querySelectorAll('.ub[data-u]'), function (btn) {
        btn.onclick = function () {
          if (!recruit2(p2, btn.getAttribute('data-u'))) flashPanel();
        };
      });
      var wk = document.getElementById('actWork');
      if (wk) wk.onclick = function () {
        if (buildWorks(p2, me)) {
          toast(WORKS[(p2.works || 0)].name + ' 修好了', '#ffbe3d');
          renderTop(); renderPanel(); saveGame();
        } else { flashPanel(); sfx('fail'); }
      };
      var rd = document.getElementById('actRoad');
      if (rd) rd.onclick = function () {
        if (buildRoad(p2, me)) {
          toast('道路通了 · 全军可越一省出击', '#8dffb8');
          renderTop(); renderPanel(); saveGame();
        } else { flashPanel(); sfx('fail'); }
      };
      var gb = document.getElementById('actGen');
      if (gb) gb.onclick = function () {
        meGen.pid = p2.id;
        meGen.moved = true;
        toast(meGen.n + ' 已移驻 ' + p2.name, '#ffd54f');
        sfx('build');
        renderTop(); renderPanel(); saveGame();
      };
      var am = document.getElementById('actMarket');
      if (am) am.onclick = function () { openMarket(); };
      var mv = document.getElementById('actMove');
      if (mv) mv.onclick = function () {
        S.mode = S.mode === 'move' ? 'normal' : 'move';
        renderPanel();
        if (S.mode === 'move') toast('点一个相邻的己方省，把一半兵送过去', '#8dffb8');
      };
      return;
    }
  }

  var lg = S.factions.map(function (fa) {
    var n = 0;
    S.provs.forEach(function (q) { if (q.owner === fa.id) n++; });
    var arm = armyOf(fa.id);
    return '<div class="lgRow"><i style="--c:' + fa.color + '"></i><span' +
      (fa.id === me.id ? ' style="color:#3ee07f;font-weight:700"' : '') + '>' +
      esc(fa.name) + '</span><b>' + n + '</b></div>';
  }).join('');
  var meGen2 = me.gen;
  el.innerHTML =cmdHead('待选目标') +
    '<div class="pTitle"><div class="pName">选择你的领地</div></div>' +
    '<div class="pHint">点自己带兵的地块 → 再点相邻敌省进攻；「征兵」分步/骑/炮三档，骑兵能越一省。</div>' +
    (meGen2 ? '<div class="terra"><div class="tchip gen">★ ' + esc(meGen2.n) + ' · ' +
      esc(meGen2.perkName || genPerkName(meGen2.perk)) +
      (meGen2.cd > 0 ? '（伤停 ' + meGen2.cd + '）' : '') + '</div>' +
      ((S.pol || []).length ? '<div class="tchip gran">政策 ' + S.pol.length + '/' + POL_MAX + '</div>' : '') +
      ((S.tech || []).length ? '<div class="tchip">科技 ' + S.tech.length + '/9</div>' : '') + '</div>' : '') +
    '<div class="legend">' + lg + '</div>' +
    '<div class="pRow" style="margin:6px 0 0"><button class="bg2" id="actMarket2">打开市场</button></div>' +
    '<div class="pFoot"><span>兵 ' + armyOf(me.id) + ' · 粮 ' + Math.round(me.food || 0) +
    '</span><span>粮 ' + (foodOf(me.id) - upkeepOf(me.id) >= 0 ? '+' : '') +
    (foodOf(me.id) - upkeepOf(me.id)) + '/回合</span><span>第 ' + pad2(S.turn) + ' 回合</span></div>';
  var b2 = document.getElementById('actMarket2');
  if (b2) b2.onclick = function () { openMarket(); };
}

function renderTop2() {
  if (!S) return;
  syncAll();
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
  var polBtn = document.getElementById('btnPolicy');
  if (polBtn) polBtn.classList.toggle('hot', !!(S.polDraft && S.polDraft.length));
}


