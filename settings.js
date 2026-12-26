'use strict';
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (route === 'settings') render(); });
window.addEventListener('appinstalled', () => { installPrompt = null; });

function backupData() {
  const items = [...Store.map.values()].filter(x => x.type !== 'search').map(x => x.id === 'settings' ? { ...x, apiKey: '' } : x);
  return { app: 'FocusGhar', version: 1, exported: new Date().toISOString(), items };
}
async function restoreData(data) {
  const ok = data && data.app === 'FocusGhar' && Array.isArray(data.items) && data.items.every(x => x && typeof x.id === 'string' && typeof x.type === 'string');
  if (!ok) throw new Error('bad file');
  const key = S.apiKey;
  const next = Object.assign({ id: 'settings', type: 'settings', target: 120, theme: '', lang: 'en', cls: '', subjects: [], restDay: 6, habits: [] }, data.items.find(x => x.id === 'settings'), { apiKey: key });
  const items = [...data.items.filter(x => x.id !== 'settings'), next];
  /* one transaction: either the whole backup is restored or nothing changes */
  await Store.tx(s => { s.clear(); items.forEach(x => s.put(x)); });
  Store.map = new Map(items.map(x => [x.id, x]));
  S = next;
}

Views.settings = main => {
  main.innerHTML = `<h1>${T('Settings')}</h1><div class="cols">
  <form class="card" id="prof"><label class="f">${T('Class / level')}<input name="cls" value="${esc(S.cls)}"></label><label class="f">${T('Subjects, separated by commas')}<input name="subs" value="${esc(S.subjects.join(', '))}"></label>
    <label class="f">${T('Daily focus target (minutes)')}<input type="number" name="target" min="10" max="900" value="${esc(S.target)}"></label>
    <label class="f">${T('Rest day (no revision planned)')}<select name="rest">${opts(DAYS.map((d, i) => [i, T(d)]), S.restDay)}</select></label><button class="primary">${T('Save')}</button></form>
  <form class="card" id="keyf"><h2>${T('YouTube API key')}</h2><label class="f">${T('Stored only on this device, never in backups')}<input type="password" name="key" autocomplete="off" value="${esc(S.apiKey)}"></label>
    <div class="row"><button class="primary">${T('Save')}</button><button type="button" id="peek">${T('Show')}</button></div>
    <details><summary>${T('How to get a free key')}</summary><ol style="padding-left:20px"><li>${T('Open console.cloud.google.com and create a project.')}</li><li>${T('Enable "YouTube Data API v3".')}</li><li>${T('Under Credentials, create an API key.')}</li><li>${T('Restrict it to YouTube Data API v3 and to this website address.')}</li><li>${T('Paste it here.')}</li></ol></details></form>
  <div class="card"><h2>${T('Alerts and install')}</h2><p class="muted">${T('Keep FocusGhar open while the timer runs. A closed app cannot ring.')}</p>
    <button id="notif">${window.Notification && Notification.permission === 'granted' ? T('Alerts are on ✓') : T('Allow alerts')}</button>
    ${installPrompt ? `<button class="primary" id="inst">${T('Install app')}</button>` : `<p class="muted">${T('To install: use your browser menu, then "Install app" or "Add to Home screen".')}</p>`}</div>
  <div class="card"><h2>${T('Backup')}</h2><p class="muted">${T('Your data lives only in this browser. Export a backup every week.')}</p><button id="exp">${T('Export backup')}</button>
    <label class="f">${T('Import backup (replaces current data)')}<input type="file" id="imp" accept=".json,application/json"></label></div></div>`;
  on(main, '#prof', async (f, e) => {
    e.preventDefault();
    S.target = Math.min(900, Math.max(10, +f.elements.target.value || 120));
    S.cls = f.elements.cls.value.trim(); S.restDay = +f.elements.rest.value;
    S.subjects = [...new Set(f.elements.subs.value.split(/[,\n،]/).map(x => x.trim()).filter(Boolean))];
    await Store.put(S); toast(T('Saved'));
  }, 'submit');
  on(main, '#keyf', async (f, e) => { e.preventDefault(); S.apiKey = f.elements.key.value.trim(); await Store.put(S); toast(T('Saved')); }, 'submit');
  $('#peek', main).onclick = () => { const i = $('[name=key]', main); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#notif', main).onclick = async () => {
    if (!window.Notification) return toast(T('This browser does not support alerts.'));
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? T('Alerts are on ✓') : T('Alerts are blocked in browser settings.')); render();
  };
  if (installPrompt) $('#inst', main).onclick = async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; render(); };
  $('#exp', main).onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(backupData())], { type: 'application/json' }));
    a.download = `focusghar-backup-${iso()}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  on(main, '#imp', async el => {
    const file = el.files[0];
    if (!file || !confirm(T('Replace all current data with this backup?'))) { el.value = ''; return; }
    try { await restoreData(JSON.parse(await file.text())); toast(T('Backup restored')); render(); }
    catch { el.value = ''; toast(T('That is not a valid FocusGhar backup')); }
  }, 'change');
};

Views.more = main => {
  main.innerHTML = `<h1>${T('More')}</h1>${NAV.filter(n => n[3]?.startsWith('wide')).map(([id, ic, label]) => `<a class="btn" href="#${id}" style="justify-content:flex-start;min-height:60px">${icon(ic)}${T(label)}</a>`).join('')}`;
};

function quickAdd() {
  const d = $('#dlg');
  const items = [['Task', 'task'], ['Exam or event', 'event'], ['Mistake', 'mistake'], ['Flashcard', 'card'], ['Note', 'note'], ['Parked thought', 'thought']];
  d.innerHTML = `<div class="list"><h2>${T('Quick add')}</h2>${items.map(([l, k]) => `<button data-q="${k}">${T(l)}</button>`).join('')}<button class="ghost" data-x>${T('Cancel')}</button></div>`;
  $('[data-x]', d).onclick = () => d.close();
  on(d, '[data-q]', el => ({
    task: () => formDialog('Add task', [{ k: 'text', l: 'Task', req: true }, { k: 'date', l: 'Date (English calendar)', t: 'date', req: true }], { date: iso() }, o => Store.put({ type: 'task', done: false, ...o })),
    event: () => editEvent(), mistake: () => editMistake(), card: () => editCard(), note: () => editNote(), thought: () => park()
  })[el.dataset.q]());
  d.showModal();
}
