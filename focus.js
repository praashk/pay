'use strict';
const PRESETS = [['25/5', 25, 5], ['50/10', 50, 10], ['52/17', 52, 17], ['90/20', 90, 20], ['flow', 0, 0], ['custom', 30, 5]];
const presetName = p => p === 'flow' ? 'Flowtime' : p === 'custom' ? T('Custom') : p;
/* timer lives in localStorage as timestamps, so it survives refresh and throttled tabs */
const Timer = {
  get() { try { return JSON.parse(localStorage.getItem('fg-timer')); } catch { return this.mem || null; } },
  set(v) { try { v ? localStorage.setItem('fg-timer', JSON.stringify(v)) : localStorage.removeItem('fg-timer'); } catch { } this.mem = v; },
  elapsed(t, now = Date.now()) { return (t.banked + (t.startedAt ? now - t.startedAt : 0)) / 1000; }
};
function recommend(task) {
  const hist = Store.all('session').filter(s => s.phase !== 'break' && s.preset);
  const stats = {};
  hist.forEach(s => { const x = stats[s.preset] = stats[s.preset] || { n: 0, done: 0 }; x.n++; if (s.completed) x.done++; });
  const best = Object.entries(stats).filter(([, x]) => x.done >= 3).sort((a, b) => b[1].done - a[1].done || b[1].done / b[1].n - a[1].done / a[1].n)[0];
  const q = (task || '').toLowerCase();
  if (/mock|past paper|full paper|model question|essay|project/.test(q)) return { p: '90/20', why: T('long work needs a long block') };
  if (/write|code|program|creative|design/.test(q)) return { p: 'flow', why: T('this work is better without interruptions') };
  if (best) return { p: best[0], why: T('you finish this one most often') };
  if (/numerical|problem|solve|math|derivation|exercise/.test(q)) return { p: '50/10', why: T('problem solving needs time to settle in') };
  return { p: '25/5', why: T('an easy start') };
}

/* sounds */
const Sound = {
  ctx: null, nodes: [], name: '', vol: .4,
  audio() { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); return this.ctx; },
  stop() { this.nodes.forEach(n => { try { n.stop ? n.stop() : n.disconnect(); } catch { } }); this.nodes = []; this.name = ''; },
  play(name) {
    this.stop(); if (!name) return;
    const c = this.audio(), len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (name === 'rain') d[i] = w * .35 + (Math.random() < .0009 ? Math.random() * 1.6 - .8 : 0);
      else { last = (last + .02 * w) / 1.02; d[i] = last * 3.2; }
    }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const gain = c.createGain(); gain.gain.value = this.vol;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'rain' ? 5000 : name === 'fan' ? 420 : 1400;
    src.connect(f); f.connect(gain); gain.connect(c.destination); src.start();
    this.nodes = [src, f, gain]; this.gain = gain; this.name = name;
    if (name === 'fan') {
      const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 95; og.gain.value = .04 * this.vol; o.connect(og); og.connect(c.destination); o.start(); this.nodes.push(o, og);
    }
  }
};
let alarmAt = null, alarmKey = '';
/* schedule the beep on the audio clock so it is on time even in a throttled tab */
function scheduleAlarm(t) {
  cancelAlarm();
  if (!t || !t.startedAt || !t.work) return;
  try {
    const c = Sound.audio(), left = Math.max(0, t.work * 60 - Timer.elapsed(t));
    alarmAt = [0, .45, .9].map(k => {
      const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + left + k;
      o.frequency.value = 880; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.35, at + .02); g.gain.linearRampToValueAtTime(0, at + .35);
      o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + .4); return o;
    });
  } catch { }
}
function cancelAlarm() { (alarmAt || []).forEach(o => { try { o.stop(); o.disconnect(); } catch { } }); alarmAt = null; }

function startTimer(o) {
  const t = { ...o, startedAt: Date.now(), banked: 0, date: iso() };
  Timer.set(t); scheduleAlarm(t);
  if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
}
/* runs app-wide: notices a finished timer on any screen */
function tick() {
  const t = Timer.get();
  if (!t) { document.title = 'FocusGhar'; return; }
  const el = Timer.elapsed(t), left = t.work ? Math.max(0, t.work * 60 - el) : el;
  const txt = `${pad(Math.floor(left / 60))}:${pad(Math.floor(left % 60))}`;
  document.title = txt + ' · FocusGhar';
  if ($('#clock')) $('#clock').textContent = num(txt);
  if ($('#arc')) $('#arc').style.strokeDashoffset = 603.2 * (1 - (t.work ? Math.min(1, el / (t.work * 60)) : (el % 1500) / 1500));
  if (t.work && el >= t.work * 60 && !t.over) {
    t.over = true; t.banked = t.work * 60000; t.startedAt = null; Timer.set(t);
    if (window.Notification && Notification.permission === 'granted') {
      const body = t.phase === 'break' ? T('Break is over.') : T('Session complete. Well done.');
      navigator.serviceWorker?.ready.then(r => r.showNotification('FocusGhar', { body })).catch(() => { });
    }
    navigator.vibrate?.([200, 100, 200]);
    toast(t.phase === 'break' ? T('Break is over.') : T('Session complete. Well done.'));
    if (route === 'focus') render();
  }
}
setInterval(tick, 500);
document.addEventListener('visibilitychange', tick);

function park() {
  formDialog('Park a thought', [{ k: 'text', l: 'It can wait until after study', req: true }], {}, o => Store.put({ type: 'thought', ...o }));
}
const parkList = () => Store.all('thought').map(x => `<div class="item"><span class="grow">${esc(x.text)}</span><button class="ghost" data-th="${esc(x.id)}" aria-label="${T('Delete')}">✕</button></div>`).join('');
const soundUI = () => `<div class="row" style="justify-content:center">${[['rain', 'Rain'], ['brown', 'Brown noise'], ['fan', 'Fan']].map(([k, l]) => `<button data-snd="${k}" aria-pressed="${Sound.name === k}">${T(l)}</button>`).join('')}</div>
  <input type="range" id="vol" min="0" max="1" step=".05" value="${Sound.vol}" aria-label="${T('Volume')}">`;
function bindSound(root) {
  on(root, '[data-snd]', el => { const k = el.dataset.snd; Sound.name === k ? Sound.stop() : Sound.play(k); root.querySelectorAll('[data-snd]').forEach(b => b.setAttribute('aria-pressed', b.dataset.snd === Sound.name)); });
  on(root, '#vol', el => { Sound.vol = +el.value; if (Sound.name) Sound.play(Sound.name); }, 'change');
}

async function endSession(t, completed) {
  cancelAlarm();
  const seconds = Math.round(Math.min(Timer.elapsed(t), t.work ? t.work * 60 : 1e9));
  Timer.set(null);
  if (t.phase === 'break' || seconds < 60) { if (t.phase !== 'break') toast(T('Under a minute, not saved.')); return render(); }
  const s = { type: 'session', date: t.date, subject: t.subject, task: t.task, preset: t.preset, seconds, completed, phase: 'work', rating: 0, note: '' };
  await Store.put(s);
  const rest = t.preset === 'flow' ? Math.max(3, Math.round(seconds / 300)) : t.rest;
  go('focus/done-' + s.id + '-' + rest);
}

Views.focus = (main, param) => {
  const t = Timer.get();
  if (t) {
    const rest = t.phase === 'break';
    main.innerHTML = `<section class="full" aria-label="${T('Focus Room')}"><p class="muted" style="text-align:center">${rest ? T('Break') : esc(t.subject) + ' · ' + presetName(t.preset)}</p>
      <h2 style="text-align:center">${esc(t.task || '')}</h2><div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/><circle class="arc" id="arc" cx="100" cy="100" r="96"/></svg><div class="clock" id="clock" role="timer"></div></div>
      <div class="row" style="justify-content:center">
        ${t.over ? `<button class="primary" id="fin">${rest ? T('Back to study') : T('Rate this session')}</button>` :
        `<button class="primary" id="pause">${t.startedAt ? T('Pause') : T('Resume')}</button><button id="fin">${rest ? T('Skip break') : t.work ? T('End early') : T('Finish and take a break')}</button>`}
        ${rest ? '' : `<button id="park">${T('Park a thought')}</button>`}<a class="btn" href="#today">${T('Minimise')}</a></div>
      ${soundUI()}${ridge()}</section>`;
    tick();
    const p = $('#pause', main);
    if (p) p.onclick = () => {
      if (t.startedAt) { t.banked += Date.now() - t.startedAt; t.startedAt = null; cancelAlarm(); Timer.set(t); }
      else { t.startedAt = Date.now(); Timer.set(t); scheduleAlarm(t); }
      render();
    };
    $('#fin', main).onclick = () => endSession(t, !!t.over || (!t.work && Timer.elapsed(t) >= 600));
    if (!rest) $('#park', main).onclick = park;
    bindSound(main);
    return;
  }
  if (param && param.startsWith('done-')) {
    const bits = param.split('-'), rest = +bits.pop(), s = Store.get(bits.slice(1).join('-'));
    if (s) {
      main.innerHTML = `<form class="card" id="rate"><h1>${T('{n} minutes done', { n: num(Math.round(s.seconds / 60)) })}</h1>
        <fieldset style="border:0"><legend>${T('How focused were you?')}</legend><div class="row">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-r="${i}" aria-pressed="${s.rating === i}">${num(i)}</button>`).join('')}</div></fieldset>
        <label class="f">${T('One line: what did you do?')}<input name="note" maxlength="200" value="${esc(s.note)}"></label>
        <button class="primary big">${T('Save and take a {n} min break', { n: num(rest) })}</button><button type="button" id="skip">${T('Save without a break')}</button></form>
        ${Store.all('thought').length ? `<div class="card"><h2>${T('Parked thoughts')}</h2>${parkList()}</div>` : ''}`;
      let rating = s.rating;
      on(main, '[data-r]', el => { rating = +el.dataset.r; main.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', b === el)); });
      const save = () => { s.rating = rating; s.note = $('[name=note]', main).value.trim(); return Store.put(s); };
      $('#rate', main).onsubmit = async e => { e.preventDefault(); await save(); if (rest > 0) startTimer({ phase: 'break', work: rest, preset: s.preset, subject: s.subject, task: T('Stand up, drink water') }); go('focus'); };
      $('#skip', main).onclick = async () => { await save(); go('today'); };
      on(main, '[data-th]', async el => { await Store.del(el.dataset.th); render(); });
      return;
    }
  }
  const tasks = Store.all('task').filter(x => x.date === iso() && !x.done);
  const goal = Store.get('day-' + iso())?.goal || '';
  const last = Store.all('session').pop();
  const rec = recommend(tasks[0]?.text || goal);
  let preset = rec.p, touched = false;
  main.innerHTML = `<h1>${T('Focus Room')}</h1><form class="card" id="go">
    <label class="f">${T('Subject')}<select name="subject">${opts(subjects(), last?.subject)}</select></label>
    <label class="f">${T('Task')}<input name="task" required maxlength="140" list="tl" value="${esc(tasks[0]?.text || goal)}"><datalist id="tl">${tasks.map(x => `<option value="${esc(x.text)}">`).join('')}</datalist></label>
    <div class="presets">${PRESETS.map(p => `<button type="button" data-p="${p[0]}" aria-pressed="${p[0] === preset}">${presetName(p[0])}</button>`).join('')}</div>
    <p class="muted" id="rec"></p>
    <div class="row" id="cust" hidden><label class="f" style="flex:1">${T('Study minutes')}<input type="number" name="w" min="1" max="300" value="30"></label><label class="f" style="flex:1">${T('Break minutes')}<input type="number" name="r" min="0" max="60" value="5"></label></div>
    <button class="primary big">${icon('play')}${T('Start Focus')}</button></form>
    <div class="card"><div class="row between"><h2>${T('Parked thoughts')}</h2><button id="park">${T('Add')}</button></div>${parkList() || empty(T('Empty. Good.'))}</div>`;
  const show = () => {
    main.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === preset));
    $('#cust', main).hidden = preset !== 'custom';
    const r = recommend($('[name=task]', main).value);
    $('#rec', main).textContent = T('Suggested: {p}', { p: presetName(r.p) }) + ' — ' + r.why;
  };
  on(main, '[data-p]', el => { preset = el.dataset.p; touched = true; show(); });
  on(main, '[name=task]', el => { if (!touched) preset = recommend(el.value).p; show(); }, 'input');
  show();
  $('#go', main).onsubmit = e => {
    e.preventDefault();
    const f = e.target.elements, p = PRESETS.find(x => x[0] === preset);
    let work = p[1], rest = p[2];
    if (preset === 'custom') { work = Math.min(300, Math.max(1, +f.w.value || 30)); rest = Math.min(60, Math.max(0, +f.r.value || 0)); }
    const task = f.task.value.trim(); if (!task) return f.task.focus();
    startTimer({ phase: 'work', preset, work, rest, subject: f.subject.value, task });
    render();
  };
  $('#park', main).onclick = park;
  on(main, '[data-th]', async el => { await Store.del(el.dataset.th); render(); });
};
