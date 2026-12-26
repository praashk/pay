'use strict';
const HABITS = [['study', 'Study'], ['revision', 'Revision'], ['reading', 'Reading'], ['sleep', 'Good sleep'], ['water', 'Water'], ['exercise', 'Exercise']];
let logDate = null;
Views.log = main => {
  const date = logDate || iso(), id = 'log-' + date;
  const log = Store.get(id) || { id, type: 'log', date, checks: {}, learned: '', confused: '', tomorrow: '', mood: 0, energy: 0 };
  const save = () => Store.put(log);
  const habits = [...HABITS.map(([k, l]) => [k, T(l), false]), ...S.habits.map(h => [h.id, h.name, true])];
  const faces = { mood: ['😞', '🙁', '😐', '🙂', '😄'], energy: ['🪫', '😴', '😐', '💪', '⚡'] };
  main.innerHTML = `<h1>${T('Daily Log')}</h1>
  <label class="f">${T('Day')}<input type="date" id="ld" value="${date}" max="${iso()}"><span>${bsText(date)}</span></label>
  <div class="card"><h2>${T('Checklist')}</h2>${habits.map(([k, l, own]) => `<div class="item"><label class="row grow"><input type="checkbox" data-h="${esc(k)}" ${log.checks[k] ? 'checked' : ''}> ${esc(l)}</label>${own ? `<button class="ghost" data-rh="${esc(k)}" aria-label="${T('Delete')}">✕</button>` : ''}</div>`).join('')}
    <form class="row" id="addh"><input name="n" placeholder="${T('Add your own')}" required style="flex:1;width:auto"><button>${T('Add')}</button></form></div>
  <div class="card tall">${[['learned', 'What did I learn today?'], ['confused', 'What confused me?'], ['tomorrow', 'What will I learn tomorrow?']].map(([k, l]) => `<label class="f">${T(l)}<textarea data-f="${k}">${esc(log[k])}</textarea></label>`).join('')}<p class="muted">${T("Tomorrow's plan shows on the next day's home screen.")}</p></div>
  <div class="card">${['mood', 'energy'].map(k => `<fieldset style="border:0"><legend>${T(k === 'mood' ? 'Mood' : 'Energy')}</legend><div class="row">${faces[k].map((f, i) => `<button data-m="${k}" data-v="${i + 1}" aria-pressed="${log[k] === i + 1}" aria-label="${i + 1} / 5">${f}</button>`).join('')}</div></fieldset>`).join('')}</div>
  <p class="muted">${T('Saved automatically.')}</p>`;
  on(main, '#ld', el => { logDate = el.value && el.value < iso() ? el.value : null; render(); }, 'change');
  on(main, '[data-h]', el => { log.checks[el.dataset.h] = el.checked; save(); }, 'change');
  on(main, '[data-f]', el => { log[el.dataset.f] = el.value; save(); }, 'input');
  on(main, '[data-m]', el => { log[el.dataset.m] = +el.dataset.v; save(); main.querySelectorAll(`[data-m=${el.dataset.m}]`).forEach(b => b.setAttribute('aria-pressed', b === el)); });
  on(main, '#addh', async (f, e) => { e.preventDefault(); const name = f.elements.n.value.trim(); if (!name) return; S.habits.push({ id: 'h' + Date.now(), name }); await Store.put(S); render(); }, 'submit');
  on(main, '[data-rh]', async el => { if (!confirm(T('Delete this?'))) return; S.habits = S.habits.filter(h => h.id !== el.dataset.rh); await Store.put(S); render(); });
};

/* mistake book */
const TAGS = [['concept', 'Concept'], ['careless', 'Careless'], ['forgot', 'Forgot'], ['time', 'Time pressure']];
const STEPS = [1, 3, 7, 21];
const tagName = k => T((TAGS.find(t => t[0] === k) || [k, k])[1]);
function reviewMistake(m, ok, today = iso()) {
  if (!ok) { m.step = 0; m.fixed = false; m.lapses = (m.lapses || 0) + 1; }
  else m.step++;
  if (m.step >= STEPS.length) m.fixed = today;
  else m.due = addDays(today, STEPS[m.step]);
  return m;
}
const editMistake = m => formDialog(m ? 'Edit mistake' : 'Add mistake', [
  { k: 'subject', l: 'Subject', t: 'select', o: subjects() }, { k: 'chapter', l: 'Chapter', req: true },
  { k: 'question', l: 'Question', t: 'textarea', req: true }, { k: 'mine', l: 'My mistake', t: 'textarea' },
  { k: 'why', l: 'Why it happened', t: 'textarea' }, { k: 'correct', l: 'Correct method', t: 'textarea', req: true },
  ...TAGS.map(([k, l]) => ({ k: 'tag_' + k, l, t: 'checkbox' })), { k: 'photo', l: 'Photo (optional)', t: 'file' }
], m ? { ...m, ...Object.fromEntries(m.tags.map(t => ['tag_' + t, true])) } : {}, o => {
  const tags = TAGS.map(t => t[0]).filter(k => o['tag_' + k]);
  TAGS.forEach(([k]) => delete o['tag_' + k]);
  return Store.put({ ...(m || { type: 'mistake', step: 0, due: addDays(iso(), STEPS[0]), fixed: false }), ...o, tags });
}, m && (() => Store.del(m.id)));

function weakAreas() {
  const by = {};
  Store.all('mistake').forEach(m => {
    const k = m.subject + ' · ' + m.chapter.trim();
    by[k] = by[k] || { name: k, n: 0 }; by[k].n += 1 + (m.lapses || 0);
  });
  return Object.values(by).filter(x => x.n > 1).sort((a, b) => b.n - a.n).slice(0, 5);
}
Views.mistakes = (main, param) => {
  const all = Store.all('mistake'), today = iso();
  const due = all.filter(m => !m.fixed && m.due <= today);
  if (param === 'review' && due.length) {
    const m = due[0];
    main.innerHTML = `<h1>${T('Try it first')}</h1><p class="muted">${T('{n} left', { n: num(due.length) })} · ${esc(m.subject)} · ${esc(m.chapter)}</p>
      <div class="card"><p style="white-space:pre-wrap">${esc(m.question)}</p>${m.photo ? `<details><summary>${T('Show photo (may include the answer)')}</summary><img class="photo" src="${esc(m.photo)}" alt="${T('Photo of the question')}"></details>` : ''}
      <label class="f">${T('Your attempt')}<textarea id="try"></textarea></label><button class="primary" id="show">${T('Show answer')}</button></div><div class="card" id="ans" hidden>
      <h3>${T('Correct method')}</h3><p style="white-space:pre-wrap">${esc(m.correct)}</p>
      ${m.mine ? `<h3>${T('What went wrong last time')}</h3><p style="white-space:pre-wrap">${esc(m.mine)}${m.why ? '\n' + esc(m.why) : ''}</p>` : ''}
      <div class="row"><button class="primary" id="yes">✓ ${T('I got it')}</button><button id="no">✗ ${T('Not yet')}</button></div></div><a href="#mistakes">${T('Back to all mistakes')}</a>`;
    $('#show', main).onclick = () => { $('#ans', main).hidden = false; };
    const answer = async ok => { await Store.put(reviewMistake(m, ok)); render(); };
    $('#yes', main).onclick = () => answer(true);
    $('#no', main).onclick = () => answer(false);
    return;
  }
  const weak = weakAreas();
  main.innerHTML = `<h1>${T('Mistake Book')}</h1>
    ${due.length ? `<a class="btn" href="#mistakes/review">${T('{n} mistakes to retry', { n: num(due.length) })}</a>` : ''}
    <div class="card main">${[...all].reverse().map(m => `<div class="item"><span class="grow"><strong>${esc(m.subject)} · ${esc(m.chapter)}</strong><br>${esc(m.question.slice(0, 100))}<br><small class="muted">${m.tags.map(tagName).join(', ')}${m.tags.length ? ' · ' : ''}${m.fixed ? T('Fixed ✓') : T('Next try: {d}', { d: bsText(m.due, false) })}</small></span><button data-m="${esc(m.id)}">${T('Edit')}</button></div>`).join('') || empty(T('No mistakes saved. Add the next one you make.'))}</div>
    <div class="list side"><button class="primary big" id="add">${T('Add mistake')}</button>
    <div class="card"><h2>${T('Repeated weak areas')}</h2><div class="list">${weak.map(w => `<div class="item"><span class="grow">${esc(w.name)}</span><strong>${num(w.n)}×</strong></div>`).join('') || empty(T('Appears when one chapter trips you up twice.'))}</div></div></div>`;
  $('#add', main).onclick = () => editMistake();
  on(main, '[data-m]', el => editMistake(Store.get(el.dataset.m)));
};
