'use strict';
let tubeResults = [], tubeQuery = '', tubeSubject = '';
function videoId(text) {
  const s = (text || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:/i.test(s) ? s : 'https://' + s);
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    let id = null;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/) || [])[1];
    }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}
const decode = s => new DOMParser().parseFromString(s, 'text/html').documentElement.textContent;
const clockText = s => (s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + pad(Math.floor(s % 60));
let apiLoading = null;
function loadPlayerApi() {
  if (window.YT && YT.Player) return Promise.resolve();
  if (!apiLoading) apiLoading = new Promise((res, rej) => {
    window.onYouTubeIframeAPIReady = res;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiLoading = null; s.remove(); rej(); };
    document.head.appendChild(s);
  });
  return apiLoading;
}
async function searchYouTube(q) {
  const cacheKey = 'search-' + q.toLowerCase();
  const hit = Store.get(cacheKey);
  if (hit && Date.now() - hit.at < 7 * 86400000) return hit.items;
  if (!navigator.onLine) throw new Error(T('You are offline. Saved videos and notes are below.'));
  const params = new URLSearchParams({ part: 'snippet', type: 'video', safeSearch: 'strict', videoEmbeddable: 'true', maxResults: '15', q, key: S.apiKey });
  let res, data;
  try { res = await fetch('https://www.googleapis.com/youtube/v3/search?' + params); data = await res.json(); }
  catch { throw new Error(T('Could not reach YouTube. Check your internet.')); }
  if (!res.ok) {
    const reason = data.error?.errors?.[0]?.reason || '';
    if (res.status === 429 || /quota|rateLimit|dailyLimit/i.test(reason)) throw new Error(T("Today's YouTube search limit is used up. It resets around 1 pm Nepal time. Paste a link or open a saved video meanwhile."));
    if (res.status === 400 || res.status === 403) throw new Error(T('YouTube rejected the request. Check your API key and its restrictions in Settings.'));
    throw new Error(T('YouTube search failed. Try again later.'));
  }
  const items = (data.items || []).filter(i => i.id?.videoId).map(i => ({ videoId: i.id.videoId, title: decode(i.snippet.title), channel: decode(i.snippet.channelTitle), thumb: i.snippet.thumbnails?.medium?.url || '' }));
  await Store.put({ id: cacheKey, type: 'search', at: Date.now(), items });
  return items;
}
const savedVideo = id => Store.get('video-' + id);
function saveVideo(v, done) {
  formDialog('Save to playlist', [
    { k: 'title', l: 'Title', req: true }, { k: 'subject', l: 'Subject', t: 'select', o: subjects() }
  ], { title: v.title, subject: v.subject || tubeSubject }, o => Store.put({ id: 'video-' + v.videoId, type: 'video', videoId: v.videoId, ...o }).then(done),
    savedVideo(v.videoId) && (() => Store.del('video-' + v.videoId)));
}

function watch(main, id) {
  const known = savedVideo(id) || tubeResults.find(v => v.videoId === id) || { videoId: id, title: T('YouTube video') };
  main.innerHTML = `<p><a href="#tube">← ${T('Back to Study Tube')}</a></p><div class="watch"><div class="list"><div id="stage"><div class="player"><iframe id="yt" title="${T('Video player')}" sandbox="allow-scripts allow-same-origin allow-presentation" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>
    <h2 id="vt">${esc(known.title)}</h2><p class="muted" id="perr"></p>
    <div class="row"><button id="keep">${savedVideo(id) ? T('Saved ✓ · edit') : T('Save to playlist')}</button><button id="end">${T('I finished watching')}</button></div></div>
    <div class="card"><h2>${T('Timestamped notes')}</h2><form id="nf" class="list"><textarea name="text" required placeholder="${T('Note at the current moment')}"></textarea><div class="row"><label class="f" style="width:130px">${T('Time (m:ss)')}<input name="at" placeholder="${T('now')}"></label><button class="primary">${T('Add note')}</button></div></form><div class="list" id="notes"></div></div></div>`;
  let player = null, ready = false, alive = true;
  cleanups.push(() => { alive = false; try { player?.destroy(); } catch { } });
  const frame = $('#yt', main);
  const q = new URLSearchParams({ enablejsapi: '1', rel: '0', iv_load_policy: '3', playsinline: '1', origin: location.origin });
  if (!navigator.onLine) $('#perr', main).textContent = T('You are offline. The video needs internet; your notes still work.');
  else {
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?${q}`;
    loadPlayerApi().then(() => {
      if (!alive || !frame.isConnected) return;
      player = new YT.Player(frame, {
        host: 'https://www.youtube-nocookie.com',
        events: {
          onReady: () => { ready = true; const title = player.getVideoData?.().title; if (title && !savedVideo(id)) { known.title = title; $('#vt', main).textContent = title; } },
          onStateChange: e => { if (e.data === YT.PlayerState.ENDED) finish(); },
          onError: () => { $('#perr', main).textContent = T('This video cannot be played here. Try another one.'); }
        }
      });
    }).catch(() => { $('#perr', main).textContent = T('Player controls could not load. Use "I finished watching" when done.'); });
  }
  const notes = () => {
    const list = Store.all('vnote').filter(n => n.videoId === id).sort((a, b) => a.at - b.at);
    const learned = Store.all('takeaway').filter(x => x.videoId === id);
    $('#notes', main).innerHTML = list.map(n => `<div class="item"><button data-go="${n.at}">${clockText(n.at)}</button><span class="grow">${esc(n.text)}</span><button class="ghost" data-x="${esc(n.id)}" aria-label="${T('Delete')}">✕</button></div>`).join('') +
      learned.map(x => `<div class="item"><span class="grow"><small class="muted">${T('I learned')} · ${bsText(x.date)}</small>\n${x.points.map(p => '• ' + esc(p)).join('\n')}</span></div>`).join('');
    on($('#notes', main), '[data-go]', el => { if (ready) { player.seekTo(+el.dataset.go, true); player.playVideo(); } else toast(T('The player is not ready')); });
    on($('#notes', main), '[data-x]', async el => { await Store.del(el.dataset.x); notes(); });
  };
  function finish() {
    if ($('#after', main)) return;
    try { player?.destroy(); } catch { }
    player = null; ready = false;
    $('#stage', main).innerHTML = `<form class="card" id="after"><h2>${T('Write 3 things you learned')}</h2>${[1, 2, 3].map(i => `<input name="p${i}" required aria-label="${i}" placeholder="${num(i)}.">`).join('')}<button class="primary">${T('Save')}</button><button type="button" id="again">${T('Watch again')}</button></form>`;
    $('#end', main).hidden = true;
    $('#again', main).onclick = () => render();
    $('#after', main).onsubmit = async e => {
      e.preventDefault();
      const points = [1, 2, 3].map(i => e.target.elements['p' + i].value.trim());
      if (points.some(p => !p)) return toast(T('Fill all three'));
      await Store.put({ type: 'takeaway', videoId: id, title: known.title, date: iso(), points });
      toast(T('Saved')); $('#stage', main).innerHTML = `<div class="card"><h2>${T('Well done.')}</h2><a class="btn" href="#tube">${T('Back to Study Tube')}</a></div>`; notes();
    };
  }
  $('#end', main).onclick = finish;
  $('#keep', main).onclick = () => saveVideo({ videoId: id, title: $('#vt', main).textContent, subject: savedVideo(id)?.subject }, () => { if ($('#keep', main)) $('#keep', main).textContent = T('Saved ✓ · edit'); });
  $('#nf', main).onsubmit = async e => {
    e.preventDefault();
    const f = e.target.elements, text = f.text.value.trim(), typed = f.at.value.trim();
    if (!text) return;
    let at = ready ? player.getCurrentTime() : 0;
    if (typed) {
      if (!/^\d+(:\d{1,2}){0,2}$/.test(typed)) return toast(T('Write the time like 4:35'));
      at = typed.split(':').reduce((a, b) => a * 60 + +b, 0);
    }
    await Store.put({ type: 'vnote', videoId: id, at: Math.floor(at), text });
    e.target.reset(); notes();
  };
  notes();
}

Views.tube = (main, param) => {
  if (param && videoId(param)) return watch(main, param);
  const videos = Store.all('video').reverse();
  main.innerHTML = `<h1>${T('Study Tube')}</h1>
    <form class="card" id="sf"><label class="f">${T('What do you want to learn?')}<input type="search" name="q" required value="${esc(tubeQuery)}"></label><button class="primary">${T('Search')}</button>
      ${S.apiKey ? '' : `<p class="muted">${T('Search needs your own YouTube API key.')} <a href="#settings">${T('Add it in Settings')}</a></p>`}<p class="muted" id="msg" role="status"></p></form>
    <div class="tiles results" id="res"></div>
    <div class="cols"><form class="card" id="pf"><label class="f">${T('Or paste a video link')}<input name="u" required inputmode="url"></label><button>${T('Open video')}</button></form>
    ${[...new Set(videos.map(v => v.subject))].map(s => `<div class="card"><h2>${esc(s)}</h2>${videos.filter(v => v.subject === s).map(v => `<div class="item"><a class="grow" href="#tube/${v.videoId}">${esc(v.title)}</a><button class="ghost" data-ed="${v.videoId}">${T('Edit')}</button></div>`).join('')}</div>`).join('') || `<div class="card">${empty(T('Videos you save appear here by subject.'))}</div>`}</div>`;
  const show = () => {
    $('#res', main).innerHTML = tubeResults.map(v => `<a class="card video" href="#tube/${esc(v.videoId)}">${v.thumb ? `<img class="thumb" src="${esc(v.thumb)}" alt="">` : ''}<strong>${esc(v.title)}</strong><small class="muted">${esc(v.channel)}</small></a>`).join('');
  };
  show();
  on(main, '#sf', async (f, e) => {
    e.preventDefault();
    const q = f.elements.q.value.trim(), msg = $('#msg', main);
    if (!q) return;
    if (!S.apiKey) { msg.textContent = T('Add your API key in Settings, or paste a link below.'); return; }
    tubeQuery = q; msg.textContent = T('Searching…');
    try { tubeResults = await searchYouTube(q); msg.textContent = tubeResults.length ? '' : T('No results. Try other words.'); show(); }
    catch (err) { msg.textContent = err.message; }
  }, 'submit');
  on(main, '#pf', (f, e) => { e.preventDefault(); const id = videoId(f.elements.u.value); id ? go('tube/' + id) : toast(T('That is not a YouTube video link')); }, 'submit');
  on(main, '[data-ed]', el => saveVideo(savedVideo(el.dataset.ed), () => { }));
};
