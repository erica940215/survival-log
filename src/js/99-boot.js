/* ================= 事件綁定 ================= */
$app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const a = b.getAttribute('data-a');
  sfx(a === 'buy' ? 'buy' : a === 'sleep' || a === 'watch' ? 'sleep' : 'click');
  if (typeof queueIntercept === 'function' && queueIntercept(a, b.getAttribute('data-v'))) return;
  if (ACT[a]) ACT[a](b.getAttribute('data-v'));
  else if (SACT[a]) SACT[a](b.getAttribute('data-v'));
});

// 數量直接輸入：只更新數值、不重畫，避免手機上點「買」時按鈕被重畫吃掉
function setQtyFromInput(el) {
  const k = el.getAttribute('data-qty');
  const v = Math.floor(Number(el.value));
  UI.qty[k] = Math.max(1, Math.min(99, isFinite(v) && v > 0 ? v : 1));
}
$app.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-qty]') && e.target.value !== '') setQtyFromInput(e.target); });
$app.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-qty]')) { setQtyFromInput(e.target); e.target.value = UI.qty[e.target.getAttribute('data-qty')]; } });
$app.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-qty]')) {
    setQtyFromInput(e.target);
    const btn = $app.querySelector('[data-a="buy"][data-v="' + e.target.getAttribute('data-qty') + '"]');
    if (btn && !btn.disabled) btn.click();
  }
});

/* ===== 防黑屏：任何畫面錯誤都顯示救援面板 ===== */
function crashPanel(err) {
  const msg = String((err && (err.stack || err.message)) || err).slice(0, 600).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  $app.innerHTML = '<div style="max-width:560px;margin:40px auto;padding:20px;background:#1e2530;color:#f3f0e6;border-radius:12px;font-size:14px;line-height:1.6">' +
    '<h3 style="color:#ecd27a;margin:0 0 8px">⚠️ 畫面出錯了（存檔還在）</h3>' +
    '<p>請截圖下面的錯誤訊息給我，我來修。</p>' +
    '<pre style="white-space:pre-wrap;background:#0d1117;color:#ff9a8a;padding:10px;border-radius:8px;font-size:11px;max-height:200px;overflow:auto">' + msg + '</pre>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
    '<button id="cr-retry" style="padding:8px 14px">🔄 再試一次</button>' +
    '<button id="cr-export" style="padding:8px 14px">💾 複製存檔碼</button>' +
    '<button id="cr-title" style="padding:8px 14px">🏠 回到標題</button>' +
    '<button id="cr-ui" style="padding:8px 14px">🧹 重設介面設定</button></div>' +
    '<p style="opacity:.7;font-size:12px;margin-top:10px">「重設介面設定」只清掉視窗/提示狀態，不會刪遊戲存檔。</p></div>';
  const on = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = f; };
  on('cr-retry', () => { try { _crashing = 0; render(); } catch (e) { crashPanel(e); } });
  on('cr-export', () => { const r = localStorage.getItem('survival-log-run') || ''; try { navigator.clipboard.writeText(r); alert('已複製'); } catch (e) { prompt('複製這段', r.slice(0, 5000)); } });
  on('cr-title', () => { try { S.phase = 'title'; } catch (e) {} UI = { tab: 'here', qty: {} }; try { SAVED = loadSavedRun(); } catch (e) {} _crashing = 0; try { render(); } catch (e) { crashPanel(e); } });
  on('cr-ui', () => { localStorage.removeItem('survival-log-ui'); location.reload(); });
}
let _crashing = 0;
const _renderSafe = render;
render = function () {
  if (_crashing) return;
  try { return _renderSafe.apply(this, arguments); }
  catch (e) { _crashing = 1; console.error(e); crashPanel(e); }
};
window.addEventListener('error', e => { if (!$app.innerHTML.trim()) crashPanel(e.error || e.message); });

function start(data) {
  if (data && data.S) { S = data.S; UI = data.UI || { tab: 'here', qty: {} }; }
  else { try { SAVED = loadSavedRun(); } catch (e) { console.error(e); SAVED = null; } }
  render();
}
if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ S, UI }));
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
else start((window.claude && window.claude.hot && window.claude.hot.data) || {});

// 給測試用
window.__slog = { get S() { return S; }, ACT, get SACT() { return SACT; }, hordeType, HORDES, hordeOn: d => hordeOn(d), ITEMS, render: () => render(), get UI() { return UI; }, get UIS() { return UIS; }, get J() { return J; } };
