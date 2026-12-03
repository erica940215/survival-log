/* ================= 流程優化：更順、更直觀 =================
   1. 房間清爽：裝飾、機器人、垃圾小圖預設收起（設定可開）
   2. 一個「下一步」：危險通知併進「現在可以」，最急的排最上面
   3. 任務帶路：任務卡可以點、有「前往」和「跳過」
   4. 🏠 事業大廳：農場、經營、成長、城市、自動化、商城集中一處
   5. 版面：泡泡不重疊、速度列不擋東西、提示不被切掉 */

/* ---- 1. 房間清爽 ---- */
const _wxLayerFlow = wxLayer;
wxLayer = function () {
  const s = _wxLayerFlow();
  if (UIS.roomDeco) return s;
  let junk = 0;
  return s.replace(/<span class="wx-(deco|bot|lux)"[^>]*>[^<]*<\/span>/g, '')
    .replace(/<span class="wx-junk"[^>]*>[^<]*<\/span>/g, m => (++junk <= 2 ? m : ''));
};
SACT.roomDecoTog = function () { UIS.roomDeco = !UIS.roomDeco; saveUI(); render(); };

/* ---- 2. 一個「下一步」 ---- */
const _sugRawFlow = suggestRaw;
suggestRaw = function () {
  const sv = S.sv;
  let L = _sugRawFlow.apply(this, arguments).slice();
  // 數值越低越急：衛生、精力、心態照數值排
  L.forEach(s => {
    if (s.label === '清理' && sv.hyg != null) s.pri = Math.max(s.pri, 100 - sv.hyg);
    if (s.label === '休息' && sv.sta != null) s.pri = Math.max(s.pri, 95 - sv.sta);
  });
  // 危險通知放進來（不重複）
  if (typeof nts === 'function') {
    try {
      nts().forEach((n, i) => {
        if (n.lv !== 'r' || !n.go) return;
        if (L.some(s => n.t.indexOf(s.label) >= 0 || s.label.indexOf(n.t) >= 0)) return;
        L.push({ pri: 96, ic: n.ic, label: n.t, why: n.sub || '危險', ntGo: i });
      });
    } catch (e) {}
  }
  return L.sort((a, b) => b.pri - a.pri).slice(0, 3);
};
const _sugDoFlow = SACT.sugDo;
SACT.sugDo = function (i) {
  const s = suggest()[Number(i)];
  if (s && s.ntGo != null) return SACT.ntGo(s.ntGo);
  return _sugDoFlow(i);
};
const _sugHTMLFlow = sugHTML;
sugHTML = function (cls) {
  const h = _sugHTMLFlow(cls); if (!h || !S.sv) return h;
  let more = 0; try { more = nts().length; } catch (e) {}
  const first = h.replace('<button class="sug-b"', '<button class="sug-b sug-top"');
  return more ? first.replace(/<\/div>$/, '<button class="sug-more" data-a="ntOpen">🔔 全部提醒 ' + more + ' 則 ›</button></div>') : first;
};

/* ---- 3. 任務帶路 ---- */
const _fqNextFlow = fqNext;
fqNext = function () {
  if (!isForever() || !S.sv || !S.sv.w) return null;
  const skip = (J.fqSkip || []);
  for (let i = 0; i < FQ.length; i++) { if (skip.indexOf(i) >= 0) continue; try { if (!FQ[i].ok()) return i; } catch (e) { return i; } }
  return null;
};
const _tidyQFlow = tidyQuest;
tidyQuest = function () {
  const h = _tidyQFlow(); const i = fqNext();
  if (i == null || h.indexOf('data-a="fqGo"') < 0) return h;
  return h.replace(/<div class="tq-2 fq" data-a="fqGo">🎯 (.*?) <span>›<\/span><\/div>/, '<div class="tq-2 fq"><span class="fq-n">🎯 $1</span><small class="fq-tip">' + FQ[i].tip + '</small><span class="fq-bt"><button data-a="fqGo">前往 ›</button><button class="sk" data-a="fqSkip">跳過</button></span></div>');
};
SACT.fqSkip = function () {
  const i = fqNext(); if (i == null) return;
  J.fqSkip = (J.fqSkip || []).concat([i]); _fqLast = null; if (typeof saveJournal === 'function') saveJournal();
  slog('⏭️ 先跳過「' + FQ[i].n + '」，之後想做隨時都能做。'); render();
};

/* ---- 4. 🏠 事業大廳 ---- */
function hubItems() {
  const b = typeof ntBadges === 'function' ? ntBadges() : {};
  const gOn = k => typeof grOn === 'function' && grOn(k);
  const ok = typeof bizAllowed === 'function' ? bizAllowed() : true;
  return [
    { ic: '🌾', n: '農場', d: '田、牧場、藥草', a: 'fmOpen', on: true, dot: b.farm },
    { ic: '🏪', n: '經營', d: '訂單、小店、釀造、烘焙', a: 'bzOpen', on: ok, why: '生活穩定後開放（食物夠 3 天、水夠、身體 OK）', dot: b.biz },
    { ic: '🌟', n: '成長', d: '解鎖路線、新玩法', a: 'grOpenHub', on: ok, why: '跟經營一起開放', dot: b.grow },
    { ic: '🤖', n: '自動化', d: '技能升級後自動幫你做事', a: 'grGoX', v: 'auto', on: ok && gOn('auto'), why: '任一技能到解鎖等級' },
    { ic: '🛍️', n: '高級商城', d: '用瓶蓋買奢侈品', a: 'grGoX', v: 'mall', on: ok && gOn('mall'), why: '成長路線第 2 階段' },
    { ic: '🏙️', n: '城市', d: '公寓、據點、重建', a: 'cityOpenHub', on: typeof cityOpen === 'function' && cityOpen(), why: '家園 Lv.3、或第 20 天、或聲望 40' },
    { ic: '🧭', n: '我想要…', d: '不知道去哪？用搜尋', a: 'verbsOpen', on: true }
  ];
}
function hubModal() {
  const L = hubItems();
  return '<div class="rt-modal" data-a="wmClose"><div class="rt-mbox wm-box" data-a="noop"><div class="rt-mh"><span class="rt-mic">🏠</span><div><b>我的事業</b><div class="meta">所有玩法都在這裡 · 開著時時間暫停</div></div><button class="btn ghost" data-a="wmClose" style="margin-left:auto">關閉</button></div><div class="hub-grid">' +
    L.map((x, i) => '<button class="hub-c' + (x.on ? '' : ' off') + '" data-a="hubGo" data-v="' + i + '"><span class="hub-ic">' + x.ic + (x.dot ? '<i class="nt-dot">' + x.dot + '</i>' : '') + '</span><b>' + x.n + (x.on ? '' : ' 🔒') + '</b><small>' + (x.on ? x.d : x.why) + '</small></button>').join('') +
    '</div><div class="setrow" style="margin-top:10px"><span>房間裝飾小圖</span><button class="pill' + (UIS.roomDeco ? ' on' : '') + '" data-a="roomDecoTog">' + (UIS.roomDeco ? '顯示中' : '已收起') + '</button></div></div></div>';
}
SACT.hubOpen = function () { UI.wm = 'hub'; UI.rtSel = null; UI.verbs = false; render(); };
SACT.hubGo = function (i) {
  const x = hubItems()[Number(i)]; if (!x) return;
  if (!x.on) { slog('🔒 ' + x.n + '：' + x.why + '。'); if (x.a === 'bzOpen' || x.a === 'grOpenHub') { UI.wm = null; return SACT.bzWhy ? SACT.bzWhy() : render(); } render(); return; }
  UI.wm = null;
  if (x.a === 'verbsOpen') return SACT.verbsOpen();
  if (SACT[x.a]) SACT[x.a](x.v); else render();
};
const _wmHTMLHub = wmHTML;
wmHTML = function () { return UI.wm === 'hub' ? hubModal() : _wmHTMLHub(); };
if (typeof QB_ALL === 'object') QB_ALL.hub = ['🏠', '事業', 'hubOpen'];

// 橫向右側：加 🏠 事業（自訂按鈕時不動）
const _lsRightHub = lsRight;
lsRight = function () {
  const h = _lsRightHub();
  if (UIS.qb || S.sv.out || h.indexOf('data-a="hubOpen"') >= 0 || h.indexOf('data-a="lsMenu"') < 0) return h;
  const b = typeof ntBadges === 'function' ? ntBadges() : {}, n = (b.biz || 0) + (b.grow || 0) + (b.farm || 0);
  const btn = '<button class="ls-btn" data-a="hubOpen">🏠<span>事業</span>' + (n ? '<i class="ls-dot"></i>' : '') + '</button>';
  const at = h.indexOf('<button class="ls-btn" data-a="verbsOpen"');
  return at >= 0 ? h.slice(0, at) + btn + h.slice(at) : h.replace('<button class="ls-btn menu"', btn + '<button class="ls-btn menu"');
};
// 直向：經營/成長/城市/農場 pill 收成一顆「🏠 事業」
const _rtPanelHub = rtPanel;
rtPanel = function () {
  let h = _rtPanelHub();
  const re = /<button class="pill" data-a="(fmOpen|bzOpen|grOpenHub|cityOpenHub)"[^>]*>.*?<\/button>/g;
  let n = 0; h = h.replace(re, () => (n++ ? '' : '<button class="pill hub-pill" data-a="hubOpen">🏠 事業</button>'));
  return h;
};

/* ---- 5. 版面 ---- */
// 「☑ 完成」字樣改在人物旁邊，不壓到對話泡泡
(function fxLoop() {
  requestAnimationFrame(fxLoop);
  try { if (!S || S.phase !== 'survive' || typeof evState !== 'function') return; const E = evState(); if (E && E.fx) E.fx.forEach(f => { if (!f.moved && /^☑/.test(f.txt)) { f.x += 1.4; f.y += 0.5; f.moved = 1; } }); } catch (e) {}
})();
