'use strict';
window.addEventListener('hashchange', () => { $('#dlg').close(); render(); scrollTo(0, 0); });
$('#fab').onclick = quickAdd;
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#dlg').open || e.target.closest('input,textarea,select')) return;
  if (e.key === '/') { e.preventDefault(); go('tools/search'); }
  if (e.key === 'n') { e.preventDefault(); quickAdd(); }
});
/* after a refresh the browser needs one touch before the end-of-session beep can be re-armed */
const rearm = () => { const t = Timer.get(); if (t && t.startedAt && !alarmAt) scheduleAlarm(t); };
document.addEventListener('pointerdown', rearm);
document.addEventListener('keydown', rearm);
$('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
Store.open().then(() => {
  S = Object.assign(S, Store.get('settings'));
  render();
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}).catch(() => { $('#main').textContent = 'Storage is blocked. Open FocusGhar outside private browsing.'; });
