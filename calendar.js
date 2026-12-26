'use strict';
const KINDS = [['exam', 'Exam'], ['assignment', 'Assignment'], ['class', 'Class'], ['holiday', 'Holiday']];
let calYM = null, calSel = null;
const kindName = k => T((KINDS.find(x => x[0] === k) || [k, k])[1]);
function editEvent(ev, date) {
  formDialog(ev ? 'Edit event' : 'Add event', [
    { k: 'title', l: 'Title', req: true },
    { k: 'kind', l: 'Type', t: 'select', o: KINDS.map(([v, l]) => [v, T(l)]) },
    { k: 'subject', l: 'Subject', t: 'select', o: ['', ...subjects()] },
    { k: 'date', l: 'Date (English calendar)', t: 'date', req: true }
  ], ev || { date: date || iso(), kind: 'exam' }, o => Store.put({ ...(ev || { type: 'event' }), ...o }), ev && (() => Store.del(ev.id)));
}
const editChapter = c => formDialog(c ? 'Edit chapter' : 'Add chapter', [
  { k: 'subject', l: 'Subject', t: 'select', o: subjects() }, { k: 'name', l: 'Chapter', req: true }
], c || {}, o => Store.put({ ...(c || { type: 'chapter', done: false }), ...o }), c && (() => Store.del(c.id)));
const editMark = m => formDialog(m ? 'Edit mark' : 'Add marks', [
  { k: 'subject', l: 'Subject', t: 'select', o: subjects() }, { k: 'name', l: 'Test name', req: true },
  { k: 'got', l: 'Marks you got', t: 'number', req: true }, { k: 'full', l: 'Full marks', t: 'number', req: true },
  { k: 'date', l: 'Date (English calendar)', t: 'date', req: true }
], m || { date: iso() }, o => { if (!(+o.full > 0)) { toast(T('Full marks must be above 0')); return; } return Store.put({ ...(m || { type: 'mark' }), ...o }); }, m && (() => Store.del(m.id)));

/* spread unfinished chapters over the days left before the exam */
function revisionPlan(exam, from = iso()) {
  const chapters = Store.all('chapter').filter(c => !c.done && (!exam.subject || c.subject === exam.subject));
  const days = [];
  for (let d = from; d < exam.date && days.length < 400; d = addDays(d, 1))
    if (weekday(d) !== Number(S.restDay) || diffDays(from, exam.date) <= 7) days.push(d);
  if (!days.length || !chapters.length) return [];
  const used = Math.min(days.length, chapters.length), plan = [];
  for (let i = 0; i < used; i++) plan.push({
    date: days[Math.floor(i * days.length / used)],
    chapters: chapters.slice(Math.floor(i * chapters.length / used), Math.floor((i + 1) * chapters.length / used))
  });
  return plan;
}

Views.calendar = (main, tab) => {
  tab = tab || 'month';
  const tabs = [['month', 'Month'], ['exams', 'Exams & plan'], ['syllabus', 'Syllabus'], ['marks', 'Marks']];
  main.innerHTML = `<h1>${T('Calendar')}</h1><div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${T(l)}</button>`).join('')}</div><div class="list ${tab === 'month' ? 'month' : 'split'}" id="body"></div>`;
  on(main, '[data-tab]', el => go('calendar/' + el.dataset.tab));
  const body = $('#body', main), today = iso();
  const events = Store.all('event').sort((a, b) => a.date.localeCompare(b.date));
  const evRow = e => `<div class="item"><span class="grow"><strong>${esc(e.title)}</strong><br><small class="muted">${kindName(e.kind)}${e.subject ? ' · ' + esc(e.subject) : ''} · ${bsText(e.date)} (${adText(e.date)})</small></span><button data-ev="${esc(e.id)}">${T('Edit')}</button></div>`;
  const bindEv = () => on(body, '[data-ev]', el => editEvent(Store.get(el.dataset.ev)));

  if (tab === 'month') {
    const now = BS.toBS(today) || { y: BS.LAST, m: 12, d: 1 };
    calYM = calYM || { y: now.y, m: now.m };
    calSel = calSel || today;
    const { y, m } = calYM, first = BS.toAD(y, m, 1), len = BS.monthDays(y, m);
    const names = S.lang === 'ne' ? ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let cells = names.map(n => `<span class="h">${n}</span>`).join('') + '<span></span>'.repeat(weekday(first));
    for (let d = 1; d <= len; d++) {
      const ad = addDays(first, d - 1), has = events.filter(e => e.date === ad);
      cells += `<button class="${weekday(ad) === 6 ? 'sat' : ''} ${ad === today ? 'today' : ''}" data-d="${ad}" aria-pressed="${ad === calSel}" aria-label="${bsText(ad)}, ${adText(ad)}${has.length ? ', ' + esc(has.map(e => e.title).join(', ')) : ''}">${num(d)}<small>${+ad.slice(8)}</small>${has.length ? '<i></i>' : ''}${has.slice(0, 2).map(e => `<span class="ev">${esc(e.title)}</span>`).join('')}</button>`;
    }
    const month = (S.lang === 'ne' ? BS.MONTHS_NE : BS.MONTHS)[m - 1];
    const range = [first, addDays(first, len - 1)].map(x => new Date(x + 'T12:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }));
    body.innerHTML = `<div class="card"><div class="row between"><button id="prev" aria-label="${T('Previous month')}">‹</button><div style="text-align:center"><h2>${month} ${num(y)}</h2><small class="muted">${range[0]} – ${range[1]}</small></div><button id="next" aria-label="${T('Next month')}">›</button></div>
      <div class="cal">${cells}</div>${y >= BS.PROVISIONAL ? `<p class="muted">${T('Dates for this year are provisional. Check them against the official patro.')}</p>` : ''}
      <button id="tdy">${T('Go to today')}</button></div>
      <div class="card"><h2>${bsText(calSel)}</h2>${events.filter(e => e.date === calSel).map(evRow).join('') || empty(T('Nothing on this day.'))}<button class="primary" id="add">${T('Add event')}</button></div>`;
    const move = k => { let nm = m + k, ny = y; if (nm < 1) { nm = 12; ny--; } if (nm > 12) { nm = 1; ny++; } if (ny < BS.FIRST || ny > BS.LAST) return toast(T('No calendar data beyond this.')); calYM = { y: ny, m: nm }; calSel = BS.toAD(ny, nm, 1); render(); };
    $('#prev', body).onclick = () => move(-1);
    $('#next', body).onclick = () => move(1);
    $('#tdy', body).onclick = () => { calYM = null; calSel = null; render(); };
    on(body, '[data-d]', el => { calSel = el.dataset.d; render(); });
    $('#add', body).onclick = () => editEvent(null, calSel);
    bindEv();
  } else if (tab === 'exams') {
    const upcoming = events.filter(e => e.date >= today);
    const exams = upcoming.filter(e => e.kind === 'exam');
    body.innerHTML = `<button class="primary" id="add">${T('Add exam or assignment')}</button>${exams.map(e => {
      const plan = revisionPlan(e);
      return `<div class="card"><div class="row between"><h2>${esc(e.title)}</h2><strong>${T('{n} days left', { n: num(diffDays(today, e.date)) })}</strong></div>${evRow(e)}
      <details><summary>${T('Revision plan')}</summary><div class="list">${plan.map(p => `<div class="item"><span class="grow"><small class="muted">${bsText(p.date, false)}</small><br>${p.chapters.map(c => esc((e.subject ? '' : c.subject + ': ') + c.name)).join(', ')}</span></div>`).join('') || empty(T('Add unfinished chapters in Syllabus to get a plan.'))}</div></details></div>`;
    }).join('') || empty(T('No upcoming exams. Add your first one.'))}
    <div class="card"><h2>${T('Other upcoming')}</h2>${upcoming.filter(e => e.kind !== 'exam').map(evRow).join('') || empty(T('Nothing yet.'))}</div>
    <details class="card wideall"><summary>${T('Past events')}</summary>${events.filter(e => e.date < today).reverse().map(evRow).join('') || empty(T('Nothing yet.'))}</details>`;
    $('#add', body).onclick = () => editEvent();
    bindEv();
  } else if (tab === 'syllabus') {
    const all = Store.all('chapter');
    body.innerHTML = `<button class="primary" id="add">${T('Add chapter')}</button>${[...new Set([...subjects(), ...all.map(c => c.subject)])].map(s => {
      const list = all.filter(c => c.subject === s), done = list.filter(c => c.done).length;
      return `<div class="card"><div class="row between"><h2>${esc(s)}</h2><span class="muted">${num(done)}/${num(list.length)}</span></div><div class="bar"><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></div>
      ${list.map(c => `<div class="item"><input type="checkbox" data-c="${esc(c.id)}" ${c.done ? 'checked' : ''} aria-label="${esc(c.name)}"><span class="grow ${c.done ? 'done' : ''}">${esc(c.name)}</span><button class="ghost" data-e="${esc(c.id)}">${T('Edit')}</button></div>`).join('') || empty(T('No chapters yet.'))}</div>`;
    }).join('')}`;
    $('#add', body).onclick = () => editChapter();
    on(body, '[data-c]', async el => { const c = Store.get(el.dataset.c); c.done = el.checked; await Store.put(c); render(); }, 'change');
    on(body, '[data-e]', el => editChapter(Store.get(el.dataset.e)));
  } else {
    const marks = Store.all('mark').sort((a, b) => b.date.localeCompare(a.date));
    body.innerHTML = `<button class="primary" id="add">${T('Add marks')}</button><div class="card">${marks.map(m => `<div class="item"><span class="grow"><strong>${esc(m.subject)}</strong> · ${esc(m.name)}<br><small class="muted">${bsText(m.date)}</small></span><span>${num(m.got)}/${num(m.full)} (${num(Math.round(m.got / m.full * 100))}%)</span><button class="ghost" data-m="${esc(m.id)}">${T('Edit')}</button></div>`).join('') || empty(T('No marks recorded yet.'))}</div>`;
    $('#add', body).onclick = () => editMark();
    on(body, '[data-m]', el => editMark(Store.get(el.dataset.m)));
  }
};
