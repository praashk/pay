'use strict';
/* flashcards */
function gradeCard(c, g, today = iso()) {
  if (g === 'again') { c.interval = 0; c.ease = Math.max(1.3, c.ease - .2); c.due = today; c.seen = Date.now(); }
  else {
    if (g === 'hard') { c.ease = Math.max(1.3, c.ease - .15); c.interval = Math.max(1, Math.round(c.interval * 1.2)); }
    else if (g === 'good') c.interval = c.interval ? Math.round(c.interval * c.ease) : 1;
    else { c.ease += .15; c.interval = c.interval ? Math.round(c.interval * c.ease * 1.3) : 4; }
    c.due = addDays(today, c.interval);
  }
  return c;
}
const editCard = c => formDialog(c ? 'Edit flashcard' : 'Add flashcard', [
  { k: 'subject', l: 'Subject', t: 'select', o: subjects() }, { k: 'front', l: 'Question (front)', t: 'textarea', req: true }, { k: 'back', l: 'Answer (back)', t: 'textarea', req: true }
], c || {}, o => Store.put({ ...(c || { type: 'card', interval: 0, ease: 2.5, due: iso() }), ...o }), c && (() => Store.del(c.id)));
const editNote = (n, kind = 'note') => formDialog(n ? 'Edit note' : kind === 'formula' ? 'Add formula' : 'Add note', [
  { k: 'subject', l: 'Subject', t: 'select', o: subjects() }, { k: 'title', l: 'Title', req: true }, { k: 'text', l: kind === 'formula' ? 'Formula and when to use it' : 'Note', t: 'textarea', req: true }
], n || {}, o => Store.put({ ...(n || { type: 'note', kind }), ...o }), n && (() => Store.del(n.id)));
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const editRoutine = r => formDialog(r ? 'Edit class' : 'Add class', [
  { k: 'day', l: 'Day', t: 'select', o: DAYS.map((d, i) => [i, T(d)]) }, { k: 'start', l: 'Starts', t: 'time', req: true }, { k: 'end', l: 'Ends', t: 'time' },
  { k: 'subject', l: 'Subject', t: 'select', o: subjects() }, { k: 'room', l: 'Room or teacher' }
], r || { day: new Date().getDay() }, o => Store.put({ ...(r || { type: 'routine' }), ...o }), r && (() => Store.del(r.id)));

/* blurting */
const STOP = new Set('the a an and or of to in is are was were be it its this that these those for on at by with as from has have had not but if then than so we you they he she can will which what when how into also their there such'.split(' '));
const words = s => (s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(w => w.length > 2 && !STOP.has(w));
function compareBlurt(note, mine) {
  const stem = w => w.replace(/(ing|ed|es|s)$/, '') || w;
  const got = new Set(words(mine).map(stem)), all = [...new Set(words(note))];
  const hit = all.filter(w => got.has(stem(w)));
  return { pct: all.length ? Math.round(hit.length / all.length * 100) : 0, missed: all.filter(w => !got.has(stem(w))), html: esc(note).replace(/[\p{L}\p{M}\p{N}]+/gu, w => words(w).length && !got.has(stem(w.toLowerCase())) ? `<mark>${w}</mark>` : w) };
}

/* weekly review */
function weekData(today = iso()) {
  const from = addDays(today, -6), inWeek = d => d >= from && d <= today;
  const ses = sessions().filter(s => inWeek(s.date));
  const names = [...new Set([...S.subjects, ...ses.map(s => s.subject)])];
  const hours = names.map(n => ({ n, h: ses.filter(s => s.subject === n).reduce((a, s) => a + s.seconds, 0) / 3600 })).sort((a, b) => b.h - a.h);
  const days = Store.all('day').filter(d => inWeek(d.date) && d.goal);
  const mistakes = Store.all('mistake');
  const logs = Store.all('log').filter(l => inWeek(l.date));
  return {
    from, ses, hours, total: hours.reduce((a, x) => a + x.h, 0), goals: days.length, met: days.filter(d => d.goalDone).length,
    fixed: mistakes.filter(m => m.fixed && inWeek(m.fixed)).length, due: mistakes.filter(m => !m.fixed && m.due <= today).length,
    neglected: hours.filter(x => S.subjects.includes(x.n) && x.h < .5).map(x => x.n), logs
  };
}
function suggestions(w) {
  const out = [];
  const exam = nextExam();
  if (exam && diffDays(iso(), exam.date) <= 21) out.push(T('{x} is close. Follow its revision plan each day.', { x: exam.title }));
  if (w.neglected.length) out.push(T('Give {x} one 25 minute session this week.', { x: w.neglected[w.neglected.length - 1] }));
  if (w.due) out.push(T('Retry your {n} due mistakes before starting new work.', { n: num(w.due) }));
  const rated = w.ses.filter(s => s.rating);
  const by = {};
  rated.forEach(s => { (by[s.preset] = by[s.preset] || []).push(s.rating); });
  const best = Object.entries(by).filter(([, r]) => r.length >= 2).map(([p, r]) => [p, r.reduce((a, b) => a + b, 0) / r.length]).sort((a, b) => b[1] - a[1])[0];
  if (best) out.push(T('You focus best with {x}. Use it for your hardest task.', { x: presetName(best[0]) }));
  const tired = w.logs.filter(l => l.energy && l.energy <= 2).length;
  if (tired >= 2) out.push(T('Energy was low on several days. Protect your sleep.'));
  if (w.goals < 4) out.push(T('Write one main goal each morning.'));
  else if (w.met < w.goals / 2) out.push(T('Try smaller daily goals that you can finish.'));
  if (w.ses.length < 4) out.push(T('Aim for one short session every study day.'));
  return out.slice(0, 3);
}

function searchAll(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const out = [], add = (label, text, href) => { if (text.toLowerCase().includes(q)) out.push({ label, text, href }); };
  const join = (...a) => a.filter(Boolean).join(' · ');
  for (const x of Store.map.values()) {
    if (x.type === 'task') add('Task', x.text, 'today');
    else if (x.type === 'day') add('Goal', x.goal || '', 'today');
    else if (x.type === 'event') add('Event', join(x.title, x.subject), 'calendar/exams');
    else if (x.type === 'chapter') add('Chapter', join(x.subject, x.name), 'calendar/syllabus');
    else if (x.type === 'mark') add('Marks', join(x.subject, x.name), 'calendar/marks');
    else if (x.type === 'mistake') add('Mistake', join(x.subject, x.chapter, x.question, x.correct, x.mine, x.why), 'mistakes');
    else if (x.type === 'card') add('Flashcard', join(x.front, x.back), 'tools/cards');
    else if (x.type === 'note') add(x.kind === 'formula' ? 'Formula' : 'Note', join(x.subject, x.title, x.text), x.kind === 'formula' ? 'tools/formulas' : 'tools/notes');
    else if (x.type === 'routine') add('Class', join(x.subject, x.room), 'tools/routine');
    else if (x.type === 'session') add('Session', join(x.subject, x.task, x.note), 'tools/review');
    else if (x.type === 'log') add('Daily Log', join(x.learned, x.confused, x.tomorrow), 'log');
    else if (x.type === 'thought') add('Thought', x.text, 'focus');
    else if (x.type === 'video') add('Video', join(x.subject, x.title), 'tube/' + x.videoId);
    else if (x.type === 'vnote') add('Video note', x.text, 'tube/' + x.videoId);
    else if (x.type === 'takeaway') add('I learned', join(x.title, ...x.points), 'tube/' + x.videoId);
  }
  return out.slice(0, 50);
}

const TOOLS = [['cards', 'cards', 'Flashcards'], ['blurt', 'blurt', 'Blurting'], ['routine', 'routine', 'Class routine'], ['notes', 'notes', 'Subject notes'], ['formulas', 'formulas', 'Formula sheet'], ['review', 'review', 'Weekly review'], ['search', 'search', 'Search']];
Views.tools = (main, tab) => {
  if (!TOOLS.some(t => t[0] === tab)) {
    main.innerHTML = `<h1>${T('Tools')}</h1><div class="tiles">${TOOLS.map(([k, i, l]) => `<a class="tile" href="#tools/${k}">${icon(i)}${T(l)}</a>`).join('')}</div>`;
    return;
  }
  main.innerHTML = `<p><a href="#tools">← ${T('Tools')}</a></p><h1>${T(TOOLS.find(t => t[0] === tab)[2])}</h1><div class="list" id="body"></div>`;
  const body = $('#body', main);
  if (tab === 'cards') {
    const all = Store.all('card'), due = all.filter(c => c.due <= iso()).sort((a, b) => (a.seen || 0) - (b.seen || 0));
    const c = due[0];
    body.innerHTML = `${c ? `<div class="card"><p class="muted">${esc(c.subject)} · ${T('{n} left', { n: num(due.length) })}</p><h2 style="white-space:pre-wrap">${esc(c.front)}</h2><button class="primary" id="flip">${T('Show answer')}</button>
      <div class="list" id="back" hidden><p style="white-space:pre-wrap">${esc(c.back)}</p><div class="row">${[['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']].map(([k, l]) => `<button data-g="${k}">${T(l)}</button>`).join('')}</div></div></div>` : `<div class="card">${empty(all.length ? T('All done for today.') : T('No flashcards yet. Add your first one.'))}</div>`}
      <button class="primary" id="add">${T('Add flashcard')}</button>
      ${all.length ? `<details class="card"><summary>${T('All cards ({n})', { n: num(all.length) })}</summary>${all.map(x => `<div class="item"><span class="grow">${esc(x.front)}<br><small class="muted">${esc(x.subject)} · ${bsText(x.due, false)}</small></span><button data-e="${esc(x.id)}">${T('Edit')}</button></div>`).join('')}</details>` : ''}`;
    if (c) {
      $('#flip', body).onclick = e => { $('#back', body).hidden = false; e.target.hidden = true; };
      on(body, '[data-g]', async el => { await Store.put(gradeCard(c, el.dataset.g)); render(); });
    }
    $('#add', body).onclick = () => editCard();
    on(body, '[data-e]', el => editCard(Store.get(el.dataset.e)));
  } else if (tab === 'blurt') {
    const notes = Store.all('note').filter(n => n.kind !== 'formula');
    if (!notes.length) { body.innerHTML = `<div class="card">${empty(T('Blurting compares against your notes. Add a note first.'))}<a class="btn" href="#tools/notes">${T('Add note')}</a></div>`; return; }
    body.innerHTML = `<form class="card" id="bf"><label class="f">${T('Topic')}<select name="n">${opts(notes.map(n => [n.id, n.subject + ' · ' + n.title]))}</select></label><label class="f">${T('Without looking, write all you remember')}<textarea name="t" required style="min-height:220px"></textarea></label><button class="primary">${T('Compare with my notes')}</button></form><div class="card" id="out" hidden></div>`;
    $('#bf', body).onsubmit = e => {
      e.preventDefault();
      const n = Store.get(e.target.elements.n.value), r = compareBlurt(n.text, e.target.elements.t.value), out = $('#out', body);
      out.hidden = false;
      out.innerHTML = `<h2>${T('About {n}% of the key words recalled', { n: num(r.pct) })}</h2><p class="muted">${T('Highlighted words are missing from what you wrote. Check the meaning yourself; other wording is not detected.')}</p><p style="white-space:pre-wrap">${r.html}</p>`;
      out.scrollIntoView({ behavior: 'smooth' });
    };
    on(body, '[name=n]', () => { $('#out', body).hidden = true; $('[name=t]', body).value = ''; }, 'change');
  } else if (tab === 'routine') {
    const all = Store.all('routine').sort((a, b) => a.start.localeCompare(b.start));
    body.innerHTML = `<button class="primary" id="add">${T('Add class')}</button>${DAYS.map((d, i) => { const l = all.filter(r => +r.day === i); return l.length ? `<div class="card"><h2>${T(d)}${i === new Date().getDay() ? ' · ' + T('today') : ''}</h2>${l.map(r => `<div class="item"><strong>${num(r.start)}${r.end ? '–' + num(r.end) : ''}</strong><span class="grow">${esc(r.subject)}${r.room ? ' · ' + esc(r.room) : ''}</span><button class="ghost" data-e="${esc(r.id)}">${T('Edit')}</button></div>`).join('')}</div>` : ''; }).join('') || `<div class="card">${empty(T('No classes added yet.'))}</div>`}`;
    $('#add', body).onclick = () => editRoutine();
    on(body, '[data-e]', el => editRoutine(Store.get(el.dataset.e)));
  } else if (tab === 'notes' || tab === 'formulas') {
    const kind = tab === 'notes' ? 'note' : 'formula';
    const all = Store.all('note').filter(n => (n.kind || 'note') === kind);
    body.innerHTML = `<button class="primary" id="add">${T(kind === 'note' ? 'Add note' : 'Add formula')}</button>${[...new Set(all.map(n => n.subject))].map(s => `<div class="card"><h2>${esc(s)}</h2>${all.filter(n => n.subject === s).map(n => `<details class="item" style="display:block"><summary>${esc(n.title)}</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(n.text)}</p><button data-e="${esc(n.id)}">${T('Edit')}</button></details>`).join('')}</div>`).join('') || `<div class="card">${empty(T('Nothing yet.'))}</div>`}`;
    $('#add', body).onclick = () => editNote(null, kind);
    on(body, '[data-e]', el => editNote(Store.get(el.dataset.e), kind));
  } else if (tab === 'review') {
    const w = weekData();
    if (!w.ses.length && !w.goals && !w.logs.length && !w.fixed) { body.innerHTML = `<div class="card">${empty(T('Your review appears after you study or log a day.'))}<a class="btn" href="#focus">${T('Start Focus')}</a></div>`; return; }
    const max = Math.max(...w.hours.map(x => x.h), .01), tips = suggestions(w);
    body.innerHTML = `<p class="muted">${bsText(w.from)} – ${bsText(iso())}</p>
      <div class="stats"><div><strong>${num(w.total.toFixed(1))}</strong><span>${T('hours')}</span></div><div><strong>${num(w.met)}/${num(w.goals)}</strong><span>${T('goals met')}</span></div><div><strong>${num(w.fixed)}</strong><span>${T('mistakes fixed')}</span></div></div>
      <div class="card"><h2>${T('Hours per subject')}</h2>${w.hours.map(x => `<div><div class="row between"><span>${esc(x.n)}</span><span>${num(x.h.toFixed(1))}</span></div><div class="bar"><i style="width:${x.h / max * 100}%"></i></div></div>`).join('')}</div>
      <div class="card"><h2>${T('Neglected subjects')}</h2><p>${w.neglected.map(esc).join(', ') || T('None this week.')}</p></div>
      <div class="card"><h2>${T('Suggestions')}</h2><ol style="padding-left:20px">${tips.map(t => `<li>${esc(t)}</li>`).join('') || `<li>${T('Keep your current rhythm.')}</li>`}</ol></div>`;
  } else {
    body.innerHTML = `<input type="search" id="q" aria-label="${T('Search')}" placeholder="${T('Search everything')}"><div class="card" id="hits">${empty(T('Type to search.'))}</div>`;
    const q = $('#q', body);
    q.oninput = () => { $('#hits', body).innerHTML = searchAll(q.value).map(r => `<div class="item"><a class="grow" href="#${esc(r.href)}"><small class="muted">${T(r.label)}</small><br>${esc(r.text.slice(0, 120))}</a></div>`).join('') || empty(q.value ? T('No matches.') : T('Type to search.')); };
    q.focus();
  }
};
