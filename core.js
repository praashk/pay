'use strict';
/* storage, helpers, shell */
const Views = {};
let S = { id: 'settings', type: 'settings', target: 120, theme: '', lang: 'en', cls: '', subjects: [], apiKey: '', restDay: 6, habits: [] };
const Store = {
  db: null, map: new Map(),
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('focusghar', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        this.db = r.result;
        const q = this.db.transaction('items').objectStore('items').getAll();
        q.onsuccess = () => { q.result.forEach(x => this.map.set(x.id, x)); res(); };
        q.onerror = () => rej(q.error);
      };
    });
  },
  tx(fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction('items', 'readwrite');
      fn(t.objectStore('items'));
      t.oncomplete = () => res();
      t.onerror = t.onabort = () => { toast(T('Could not save. Is storage full?')); rej(t.error); };
    });
  },
  put(o) {
    if (!o.id) o.id = o.type + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    if (!o.created) o.created = Date.now();
    this.map.set(o.id, o);
    return this.tx(s => s.put(o));
  },
  del(id) { this.map.delete(id); return this.tx(s => s.delete(id)); },
  get(id) { return this.map.get(id); },
  all(type) { return [...this.map.values()].filter(x => x.type === type).sort((a, b) => a.created - b.created); }
};

const $ = (s, r = document) => r.querySelector(s);
const on = (root, sel, fn, ev = 'click') => root.querySelectorAll(sel).forEach(el => el.addEventListener(ev, e => fn(el, e)));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n, 12)); };
const diffDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const weekday = s => new Date(s + 'T12:00:00').getDay();
const num = n => S.lang === 'ne' ? String(n).replace(/\d/g, d => '०१२३४५६७८९'[d]) : String(n);
function bsText(s, year = true) {
  const b = BS.toBS(s);
  if (!b) return s;
  const name = (S.lang === 'ne' ? BS.MONTHS_NE : BS.MONTHS)[b.m - 1];
  return `${num(b.d)} ${name}${year ? ' ' + num(b.y) : ''}`;
}
const adText = s => new Date(s + 'T12:00:00').toLocaleDateString(S.lang === 'ne' ? 'ne-NP' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
function toast(msg) { const t = $('#toast'); t.textContent = msg; clearTimeout(toast.h); toast.h = setTimeout(() => t.textContent = '', 3500); }
const subjects = () => S.subjects.length ? S.subjects : [T('General')];
const opts = (list, sel) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
const empty = text => `<p class="empty">${esc(text)}</p>`;
const ridge = () => `<svg class="ridge" viewBox="0 0 1200 240" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--m1)" d="M0 150 90 112 170 135 300 52 372 96 430 78 540 140 660 96 760 120 892 22 968 92 1020 70 1120 128 1200 104V240H0z"/><path fill="var(--snow)" d="M262 76 300 52 338 75 318 72 304 84 288 70zM845 58 892 22 932 59 912 55 898 70 879 54z"/><path fill="var(--m2)" d="M0 188 130 140 240 178 390 122 520 186 640 158 790 196 930 134 1050 180 1200 150V240H0z"/><path fill="var(--m3)" d="M0 212C200 180 340 232 560 214S920 190 1200 218V240H0z"/></svg>`;

/* CSP allows data: images only, so read the file as a data URL first */
function readPhoto(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const k = Math.min(1, 1200 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = img.width * k; c.height = img.height * k;
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', .8));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* one dialog form for every add / edit */
function formDialog(title, fields, values, onSave, onDelete) {
  const d = $('#dlg');
  const v = k => values[k] ?? '';
  d.innerHTML = `<form><h2>${esc(T(title))}</h2>${fields.map(f => {
    const a = `name="${f.k}" ${f.req ? 'required' : ''}`;
    let c;
    if (f.t === 'textarea') c = `<textarea ${a}>${esc(v(f.k))}</textarea>`;
    else if (f.t === 'select') c = `<select ${a}>${opts(f.o, v(f.k))}</select>`;
    else if (f.t === 'checkbox') return `<label class="row"><input type="checkbox" name="${f.k}" ${v(f.k) ? 'checked' : ''}> ${esc(T(f.l))}</label>`;
    else if (f.t === 'file') c = `<input type="file" accept="image/*" name="${f.k}">`;
    else c = `<input type="${f.t || 'text'}" ${a} ${f.t === 'number' ? 'step="any" min="0"' : ''} value="${esc(v(f.k))}">`;
    return `<label class="f">${esc(T(f.l))}${c}${f.t === 'date' ? '<span class="muted bs"></span>' : ''}</label>`;
  }).join('')}<div class="row between">${onDelete ? `<button type="button" class="danger" data-del>${T('Delete')}</button>` : '<span></span>'}
  <span class="row"><button type="button" data-x>${T('Cancel')}</button><button class="primary">${T('Save')}</button></span></div></form>`;
  const form = $('form', d);
  const showBs = () => form.querySelectorAll('input[type=date]').forEach(i => i.parentNode.querySelector('.bs').textContent = i.value ? bsText(i.value) : '');
  form.addEventListener('input', showBs); showBs();
  $('[data-x]', d).onclick = () => d.close();
  if (onDelete) $('[data-del]', d).onclick = async () => { if (!confirm(T('Delete this?'))) return; await onDelete(); d.close(); render(); };
  form.onsubmit = async e => {
    e.preventDefault();
    const out = {};
    for (const f of fields) {
      const el = form.elements[f.k];
      if (f.t === 'checkbox') out[f.k] = el.checked;
      else if (f.t === 'file') { if (el.files[0]) { try { out[f.k] = await readPhoto(el.files[0]); } catch { toast(T('Could not read that photo')); return; } } }
      else out[f.k] = el.value.trim();
      if (f.req && !out[f.k]) { el.focus(); return; }
    }
    await onSave(out); d.close(); toast(T('Saved')); render();
  };
  if (!d.open) d.showModal();
}

/* router */
const NAV = [['today', 'today', 'Today'], ['calendar', 'calendar', 'Calendar'], ['focus', 'focus', 'Focus'], ['log', 'log', 'Log'], ['mistakes', 'mistakes', 'Mistakes', 'wide'], ['tube', 'tube', 'Study Tube', 'wide'], ['tools', 'tools', 'Tools', 'wide'], ['settings', 'settings', 'Settings', 'wide last'], ['more', 'more', 'More', 'narrow']];
let route = 'today', param = '', cleanups = [];
function go(h) { if (location.hash === '#' + h) render(); else location.hash = h; }
function render() {
  cleanups.forEach(f => f()); cleanups = [];
  [route, param] = (location.hash.slice(1) || 'today').split('/');
  if (!Views[route]) route = 'today';
  document.documentElement.lang = S.lang;
  document.documentElement.dataset.theme = S.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  $('meta[name=theme-color]').content = document.documentElement.dataset.theme === 'dark' ? '#101329' : '#eef0f8';
  const inMore = ['mistakes', 'tube', 'tools', 'settings'].includes(route);
  $('#nav').innerHTML = `<div class="logo"><img src="icon-192.png" alt="">FocusGhar</div>` + NAV.map(([id, ic, label, cls]) => `<a href="#${id}" class="${cls || ''}" ${route === id || (id === 'more' && inMore) ? 'aria-current="page"' : ''}>${icon(ic)}${T(label)}</a>`).join('');
  $('#top').innerHTML = `<b class="brand">FocusGhar</b><button class="searchbtn" id="srch" aria-label="${T('Search')}">${icon('search')}<span>${T('Search')}</span><kbd class="searchbtn-k">/</kbd></button><div class="tools"><button class="addbtn" id="add-top" aria-label="${T('Quick add')}">${icon('plus')}<span>${T('Quick add')}</span></button><button class="ghost" id="lang">${S.lang === 'en' ? 'नेपाली' : 'English'}</button><button class="ghost" id="thm" aria-label="${T('Change theme')}">${icon('theme')}</button></div>`;
  $('#add-top').onclick = () => quickAdd();
  $('#fab').innerHTML = icon('plus');
  $('#srch').onclick = () => go('tools/search');
  $('#lang').onclick = () => { S.lang = S.lang === 'en' ? 'ne' : 'en'; Store.put(S); render(); };
  $('#thm').onclick = () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; Store.put(S); render(); };
  $('#fab').setAttribute('aria-label', T('Quick add'));
  const old = $('#main'), main = old.cloneNode(false); old.replaceWith(main);
  main.dataset.view = route;
  Views[route](main, param);
}
