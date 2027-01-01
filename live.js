/* Live outings: several groups, one shared leaderboard (Firebase Realtime Database).
   Each phone saves its own round first, then sends its group's names, hole scores and strokes when there's signal.
   Dollars, bets and handicap indexes stay on the phone unless the scorekeeper shares his screen with his own group: that
   puts the whole round under a separate, longer group code, readable only by phones that have it. Each group is stored under its phone's own anonymous id,
   and database.rules.json lets a phone write only that one entry. */
(function (root) {
  /* ---------- Pure part (also used by the tests) ---------- */
  const has = v => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));
  const isDone = h => h.done === true;
  // One group's entry. Strokes are each player's full course handicap: "off the low man" strokes only compare inside a group.
  function payload(R, C, name) {
    return {
      name: String(name || '').trim().slice(0, 30) || 'Group',
      p: R.players.map(pl => {
        const ch = C.courseHandicap(pl.hi, C.teeFor(R, pl));
        return {
          n: String(pl.name || 'Player').slice(0, 30),
          g: R.holes.map((h, k) => { if (!isDone(h)) return ''; const s = h.scores[R.players.indexOf(pl)]; return has(s) ? Math.min(99, Math.max(1, Math.round(Number(s)))) : Number(R.course.par[k]) || 4; }).join(','),
          k: R.holes.map((_, k) => C.strokesOnHole(ch, Number(R.course.si[k]) || k + 1)).join(',')
        };
      })
    };
  }
  const nums = s => { const a = String(s || '').split(','); return Array.from({ length: 18 }, (_, i) => a[i] === undefined || a[i] === '' ? null : Number(a[i])); };
  const plist = g => Object.values((g && g.p) || {}).filter(Boolean);
  function board(par, groups, mode) {
    const rows = [];
    Object.entries(groups || {}).forEach(([id, g]) => plist(g).forEach(p => {
      const G = nums(p.g), K = nums(p.k); let thru = 0, tot = 0;
      G.forEach((s, h) => { if (s == null) return; thru++; tot += s - (mode === 'net' ? K[h] || 0 : 0) - (Number(par[h]) || 4); });
      rows.push({ id, group: g.name, name: p.n, thru, toPar: tot });
    }));
    rows.sort((a, b) => (b.thru > 0) - (a.thru > 0) || a.toPar - b.toPar || b.thru - a.thru || a.name.localeCompare(b.name));
    rows.forEach((r, i) => {
      if (!r.thru) { r.pos = ''; return; }
      const first = rows.findIndex(x => x.thru && x.toPar === r.toPar), tied = rows.filter(x => x.thru && x.toPar === r.toPar).length > 1;
      r.pos = (tied ? 'T' : '') + (first + 1);
    });
    return rows;
  }
  // Holes skipped between two posted ones (wraps 18 to 1, so a shotgun start works).
  const gaps = R => R.holes.map((h, k) => !isDone(h) && isDone(R.holes[(k + 17) % 18]) && isDone(R.holes[(k + 1) % 18]) ? k + 1 : 0).filter(Boolean);
  const sameCourse = (a, b) => ['par', 'si'].every(k => a[k].map(Number).join() === b[k].map(Number).join());
  const WORDS = ['EAGLE', 'BIRDIE', 'FAIRWAY', 'BUNKER', 'DRIVER', 'PUTTER', 'WEDGE', 'GREEN', 'LINKS', 'CADDIE', 'DIVOT', 'BOGEY', 'DORMIE', 'MULLIGAN', 'FADE', 'DRAW', 'ROUGH', 'PIN', 'FORE', 'SHANK', 'CHIP', 'FLOP', 'STINGER', 'ACE'];
  function newCode(digits = 4) { const r = crypto.getRandomValues(new Uint32Array(2)); return WORDS[r[0] % WORDS.length] + String(r[1] % 10 ** digits).padStart(digits, '0'); }
  const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // A shared screen comes from someone else's phone, so rebuild it field by field: numbers are numbers, words are from a list.
  function cleanRound(x, C) {
    const num = (v, d) => v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? d : Number(v), opt = (v, list) => list.includes(v) ? v : list[0];
    const arr = v => Array.isArray(v) ? v : Object.values(v || {}), txt = (v, n) => String(v ?? '').slice(0, n), obj = v => v && typeof v === 'object' ? v : {};
    if (!x || x.v !== C.V) return null;
    const P = arr(x.players).slice(0, 6).map(p => ({ name: txt(p && p.name, 30), hi: num(p && p.hi, 0), tee: p && p.tee ? txt(p.tee, 30) : null })), n = P.length;
    if (n < 2) return null;
    const who = v => Number.isInteger(v) && v >= 0 && v < n, D = C.newRound(P), r = obj(x.rules), c = obj(x.course), dr = D.rules;
    const order = (o, size) => { o = arr(o); return o.length === size && new Set(o).size === size && o.every(who) ? o : null; };
    return Object.assign(D, {
      game: opt(x.game, ['hawk', 'wolf', 'sixes', 'nine']), id: txt(x.id, 20), updatedAt: num(x.updatedAt, Date.now()), pointsOnly: x.pointsOnly === true, baseBet: num(x.baseBet, 2),
      carts: order(x.carts, 4) || [0, 1, 2, 3],
      orders: (o => o.length && o[0].from === 0 ? o : D.orders)(arr(x.orders).slice(0, 18).map(o => ({ from: num(obj(o).from, 0), order: order(obj(o).order, n) })).filter(o => o.order)),
      course: { name: txt(c.name, 60), preset: txt(c.preset, 40), tee: txt(c.tee, 30), slope: num(c.slope, 113), rating: num(c.rating, 72), par: D.course.par.map((d, i) => num(obj(c.par)[i], d)), si: D.course.si.map((d, i) => num(obj(c.si)[i], d)) },
      rules: { scoring: opt(r.scoring, ['low', 'full', 'gross']), payout: opt(r.payout, ['pot', 'split', 'each']), ninePay: opt(r.ninePay, ['pairs', 'avg']), diceMode: opt(r.diceMode, ['teams', 'solo']), nineSweep: r.nineSweep === true,
        ...Object.fromEntries(['allowance', 'loneMult', 'dumpMult', 'loserHawkHoles', 'maxHammers', 'pointValue', 'pressAdd'].map(k => [k, num(r[k], dr[k])])), segments: dr.segments.map((d, i) => { const v = obj(r.segments)[i]; return Object.keys(C.PAIRINGS).includes(v) ? v : d; }) },
      sides: arr(x.sides).slice(0, 30).map(obj).filter(b => who(b.a) && who(b.b)).map(b => ({ id: txt(b.id, 20), a: b.a, b: b.b, amount: num(b.amount, 0), scoring: opt(b.scoring, ['net', 'gross']) })),
      holes: D.holes.map((h, i) => { const o = obj(obj(x.holes)[i]), l = obj(o.lock); return Object.assign(h, {
        bet: num(o.bet, null), hawk: who(o.hawk) ? o.hawk : null, declined: o.declined === true, done: o.done === true, presses: Math.min(99, num(o.presses, 0)),
        picks: arr(o.picks).slice(0, 60).filter(p => who(p) || p === 'dump' || p === 'alone'), dice: arr(o.dice).slice(0, 200).map(d => num(d, 0)), pressBy: arr(o.pressBy).slice(0, 60).filter(who),
        hammers: arr(o.hammers).slice(0, 30).filter(z => ['hawk', 'other', 'all'].includes(z)), scores: Object.fromEntries(P.map((_, k) => [k, num(obj(o.scores)[k], null)])) },
        o.lock ? { lock: { strokes: arr(l.strokes).slice(0, 6).map(z => num(z, 0)), bet: num(l.bet, 0) } } : {}); })
    });
  }
  // What the group's phones get: the whole round (less the undo history) and the hole on screen.
  const screen = (R, cur, group) => JSON.stringify({ R: { ...R, holes: R.holes.map(h => { const { undo, ...x } = h; return x; }) }, cur, group });
  const isGroupCode = c => /^[A-Z]{3,8}\d{6}$/.test(c);
  const pure = { cleanRound, screen, isGroupCode, payload, board, gaps, sameCourse, newCode, cleanCode, nums };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  /* ---------- Phone part ---------- */
  const LKEY = 'press-live';
  function create(host) {
    const cfg = root.PRESS_LIVE_CONFIG, { C, esc, ask } = host;
    const $ = s => document.querySelector(s);
    // L: what this phone is connected to. Kept in localStorage, so a reload in a dead spot loses nothing.
    let L = null, fb = null, starting = null, unsub = null, online = false, timer = null, inflight = '', last = null;
    let mode = 'net', found = null, msg = '', busy = false, ended = false, refused = false, hiddenAt = 0;
    let vTimer = null, vInflight = '', unview = null, viewEnded = false; // sharing my screen / watching a scorekeeper's
    const form = { name: '', group: '', code: '' };
    try { L = JSON.parse(localStorage.getItem(LKEY)); } catch (e) {}
    const keep = () => { try { L ? localStorage.setItem(LKEY, JSON.stringify(L)) : localStorage.removeItem(LKEY); } catch (e) {} };
    const scoring = () => !!(L && L.role === 'score');
    const linked = () => scoring() && host.round().id === L.roundId;
    const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

    function sdk() {
      if (root.PressFB) return Promise.resolve(root.PressFB);
      return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'live-sdk.js?v=0078d0fd'; s.onload = () => ok(root.PressFB); s.onerror = () => { s.remove(); no(new Error('offline')); }; document.head.appendChild(s); });
    }
    let app = null;
    function start() {
      if (fb) return Promise.resolve(fb);
      if (starting) return starting;
      return starting = (async () => {
        const F = await sdk();
        if (!app) {
          const a = F.initializeApp(cfg);
          app = { F, auth: F.initializeAuth(a, { persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence] }), db: F.getDatabase(a) };
          if (cfg.emulator) { F.connectAuthEmulator(app.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectDatabaseEmulator(app.db, '127.0.0.1', 9000); }
          F.onValue(F.ref(app.db, '.info/connected'), s => { online = s.val() === true; status(); });
        }
        await app.auth.authStateReady();
        const user = app.auth.currentUser || (await F.signInAnonymously(app.auth)).user;
        fb = Object.assign(app, { uid: user.uid, at: p => F.ref(app.db, p) });
        return fb;
      })().finally(() => { starting = null; });
    }
    // Reconnect after a reload. With no signal yet, keep trying quietly.
    function resume() {
      if (!L) return;
      start().then(() => { listen(); flush(); watch(); sendView(); }, () => setTimeout(resume, 15000));
    }
    function listen() {
      if (unsub || !L || !fb) return;
      const code = L.code;
      unsub = fb.F.onValue(fb.at('outings/' + code), s => {
        if (!L || L.code !== code) return;
        const v = s.val(); if (!v || !v.meta) return;
        ended = false; L.groups = v.groups || {};
        // The organizer took this group down: stop sending rather than putting it back.
        if (scoring() && L.sent && !L.dirty && !inflight && !L.groups[fb.uid]) { L.role = 'watch'; L.removed = true; }
        keep(); status(); if (view()) draw();
      }, () => { unsub = null; if (L && L.code === code) { ended = true; status(); if (view()) draw(); } });
    }
    const view = () => location.hash === '#live' && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName || '');

    // ---- Sharing my screen with my group ----
    function viewChanged() { if (!linked() || !L.view) return; clearTimeout(vTimer); vTimer = setTimeout(sendView, 600); }
    function sendView() {
      if (!fb || !linked() || !L.view) return;
      const json = screen(host.round(), host.cur(), L.group), v = L.view;
      if (json === v.sent || json === vInflight) return;
      vInflight = json;
      fb.F.set(fb.at('views/' + v.code), { owner: fb.uid, outing: L.code, at: fb.F.serverTimestamp(), json }).then(() => { if (vInflight === json) vInflight = ''; v.sent = json; keep(); }, () => { if (vInflight === json) vInflight = ''; });
    }
    const shareScreen = () => run(async () => {
      await wait(start(), 12000);
      for (let n = 0; ; n++) {
        const code = newCode(6), json = screen(host.round(), host.cur(), L.group);
        try { await wait(fb.F.set(fb.at('views/' + code), { owner: fb.uid, outing: L.code, at: fb.F.serverTimestamp(), json }), 12000); L.view = { code, sent: json }; keep(); return; }
        catch (e) { if (n >= 2 || /timeout/.test(e.message)) throw e; }
      }
    });
    function dropView() { if (!L || !L.view || !fb) return Promise.resolve(); const c = L.view.code; clearTimeout(vTimer); return fb.F.remove(fb.at('views/' + c)); }
    // ---- Watching my scorekeeper's screen ----
    function show(json) {
      let d, R; try { d = JSON.parse(json); R = cleanRound(d.R, C); } catch (e) {}
      if (!R) return false;
      host.watchRound({ R, cur: Math.min(17, Math.max(0, Math.trunc(Number(d.cur)) || 0)), label: String(d.group || 'Your group').slice(0, 30) }); return true;
    }
    function watch() {
      if (unview || !fb || !L || L.role !== 'view') return;
      const code = L.viewCode;
      unview = fb.F.onValue(fb.at('views/' + code), s => { const v = s.val(); if (!L || L.viewCode !== code || !v) return; viewEnded = false; if (v.json !== L.vjson) { L.vjson = v.json; keep(); show(v.json); } status(); },
        () => { unview = null; if (L && L.viewCode === code) { viewEnded = true; status(); if (view()) draw(); } });
    }
    const denied = e => /permission/i.test(e.message + e.code);
    const seeGroup = () => run(async () => {
      const code = cleanCode(form.code);
      if (!isGroupCode(code)) { msg = 'Group codes are a word and six numbers, like EAGLE482713. Ask your scorekeeper for it.'; return; }
      return follow(code);
    });
    async function follow(code) {
      await wait(start(), 12000);
      let v, o; try { v = (await wait(fb.F.get(fb.at('views/' + code)), 12000)).val(); o = (await wait(fb.F.get(fb.at('outings/' + String(v.outing).replace(/[^A-Z0-9]/g, ''))), 12000)).val(); }
      catch (e) { if (denied(e)) { msg = 'No group with that code. Check it with your scorekeeper.'; return; } throw e; }
      attach(v.outing, 'view', o.meta); L.viewCode = code; L.vjson = v.json; L.groups = o.groups || {}; keep();
      if (!show(v.json)) { leave(); msg = 'Your scorekeeper\'s phone has a different version of PRE$$. Close and reopen the app on both phones, then try again.'; return; }
      watch(); location.hash = 'play';
    }

    function changed() {
      viewChanged();
      if (!linked()) return status();
      const key = JSON.stringify(payload(host.round(), C, L.group));
      if (key === L.sent && !inflight) { if (L.dirty) { L.dirty = false; keep(); } return status(); }
      L.dirty = true; keep(); status();
      clearTimeout(timer); timer = setTimeout(flush, 400);
    }
    // Sends the whole group entry every time, so a late or repeated send can't leave a half-updated card.
    function flush() {
      if (!fb || !linked() || !L.dirty) return;
      const p = payload(host.round(), C, L.group), key = JSON.stringify(p), code = L.code;
      if (key === inflight) return;
      inflight = key;
      fb.F.set(fb.at(`outings/${code}/groups/${fb.uid}`), { ...p, at: fb.F.serverTimestamp() }).then(() => {
        if (inflight === key) inflight = '';
        if (!L || L.code !== code) return;
        refused = false; L.sent = key;
        if (linked() && JSON.stringify(payload(host.round(), C, L.group)) === key) L.dirty = false;
        keep(); status(); if (view()) draw();
      }, () => { if (inflight === key) inflight = ''; refused = true; status(); if (view()) draw(); });
    }

    function state() {
      if (ended) return 'Outing closed';
      if (L.role === 'view' && viewEnded) return 'Sharing stopped';
      if (L.role !== 'score') return online ? 'Watching live' : 'No signal';
      if (!linked()) return 'Round not connected';
      if (refused && L.dirty) return 'Not accepted';
      if (L.dirty) return online ? 'Sending…' : 'Saved here, waiting for signal';
      return online ? 'Live ✓' : 'No signal, all scores sent';
    }
    function status() { const e = $('#sync'); if (e && L) e.textContent = state(); const s = $('#lvState'); if (s && L) s.textContent = state(); }

    // Leaving a hole that has scores on it posts it, in case nobody tapped the button.
    function tick(cur) {
      const R = host.round();
      if (last && last.id === R.id && last.cur !== cur && linked()) {
        const h = R.holes[last.cur];
        if (h && h.done === undefined && (Object.values(h.scores || {}).some(has) || C.scoreRound(R).holes[last.cur].complete)) { h.done = true; host.store(); changed(); }
      }
      if (last && last.cur !== cur) viewChanged();
      last = { id: R.id, cur };
    }
    function postButton(cur) {
      if (!linked()) return '';
      const d = isDone(host.round().holes[cur]);
      return d ? `<div class="row" style="margin-top:12px"><b class="sp pos">Hole ${cur + 1} is on the leaderboard</b><button id="lvOff">Take off</button></div>`
        : `<button id="lvPost" class="pri" style="width:100%;margin-top:12px">Hole ${cur + 1} done: post to leaderboard</button>`;
    }
    function bindPost(cur) {
      const h = host.round().holes[cur];
      if ($('#lvPost')) $('#lvPost').onclick = () => { h.done = true; const all = host.round().holes.every(isDone); last = null; if (!all) host.go((cur + 1) % 18); host.save(); if (all) location.hash = 'live'; };
      if ($('#lvOff')) $('#lvOff').onclick = () => { h.done = false; host.save(); };
    }

    const why = e => /timeout|offline|network/i.test(String(e && (e.code || e.message))) ? 'No signal. Try again when you have a bar or two.' : 'That didn\'t work. Try again in a minute.';
    async function run(fn) { if (busy) return; busy = true; msg = ''; draw(); try { await fn(); } catch (e) { msg = why(e); } busy = false; draw(); }
    const groupName = () => form.group.trim() || (host.round().players[0].name || 'My') + '\'s group';
    function attach(code, role, meta) {
      if (unsub) { unsub(); unsub = null; }
      if (unview) { unview(); unview = null; }
      viewEnded = false;
      L = { code, role, owner: meta.owner === fb.uid, name: meta.name, course: (c => ({ ...c, par: c.par.map(Number), si: c.si.map(Number) }))(JSON.parse(meta.course)), group: groupName().slice(0, 30), roundId: role === 'score' ? host.round().id : null, dirty: role === 'score', sent: '', groups: {} };
      ended = refused = false; found = null; inflight = ''; last = null; keep(); listen(); flush(); status();
    }
    const startOuting = () => run(async () => {
      const R = host.round(), name = (form.name.trim() || R.course.name || 'Golf outing').slice(0, 40);
      await wait(start(), 12000);
      const c = R.course, meta = { owner: fb.uid, name, course: JSON.stringify({ name: String(c.name || '').slice(0, 60), preset: c.preset || '', tee: c.tee || '', par: c.par.map(Number), si: c.si.map(Number), slope: Number(c.slope) || 113, rating: Number(c.rating) || 0 }) };
      for (let n = 0; ; n++) { // a code already taken is refused by the rules, so try another
        const code = newCode();
        try { await wait(fb.F.set(fb.at(`outings/${code}/meta`), { ...meta, createdAt: fb.F.serverTimestamp() }), 12000); attach(code, 'score', meta); return; }
        catch (e) { if (n >= 2 || /timeout/.test(e.message)) throw e; }
      }
    });
    const find = () => run(async () => {
      const code = cleanCode(form.code);
      if (isGroupCode(code)) return follow(code);
      if (!/^[A-Z]{3,8}\d{4}$/.test(code)) { msg = 'Codes are a word and four numbers, like EAGLE4827, or six numbers for a group code.'; return; }
      await wait(start(), 12000);
      let s; try { s = await wait(fb.F.get(fb.at('outings/' + code)), 12000); } catch (e) { if (/permission/i.test(e.message + e.code)) { msg = 'No outing with that code. Check it with whoever started it.'; return; } throw e; }
      const v = s.val(); found = { code, meta: v.meta, groups: v.groups || {} };
    });
    function join(fresh) {
      const c = JSON.parse(found.meta.course);
      if (fresh) host.fresh(c);
      attach(found.code, 'score', found.meta); host.save();
    }
    function leave() { if (unsub) { unsub(); unsub = null; } if (unview) { unview(); unview = null; } dropView().catch(() => {}); const was = L && L.role === 'view'; L = null; viewEnded = false; if (was) host.watchRound(null); inflight = ''; ended = refused = false; keep(); $('#sync').textContent = 'This phone only'; draw(); }

    const rel = at => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : new Date(at).toLocaleDateString(); };
    const par$ = v => v === 0 ? 'E' : v > 0 ? '+' + v : '−' + -v;
    const clean = n => String(n).trim().toLowerCase();
    const link = c => location.origin + location.pathname + '#join=' + c;
    async function share(btn, text, code) { try { if (navigator.share) await navigator.share({ text, url: link(code) }); else { await navigator.clipboard.writeText(text + ' ' + link(code)); $(btn).textContent = 'Copied'; } } catch (e) { if (e.name !== 'AbortError') $(btn).textContent = 'Blocked here. Read them the code.'; } }
    const field = (id, label, val, ph, extra = '') => `<label style="display:block;margin-top:10px"><span class="lbl">${label}</span><input id="${id}" value="${esc(val)}" placeholder="${esc(ph)}" ${extra}></label>`;
    const note = '<p class="note">Goes online for anyone with the code: names, hole scores and strokes. Dollars, bets and handicap indexes don\'t.</p>';

    function lobby() {
      const R = host.round();
      return `${msg ? `<div class="card" role="alert"><b>${esc(msg)}</b></div>` : ''}
      <div class="card"><h2>Join an outing</h2><p class="lbl" style="margin:0">Got a code? One phone per group keeps score. Anyone else can watch. A group code (six numbers) shows your scorekeeper's whole screen.</p>
        ${field('lvCode', 'Code', form.code, 'EAGLE4827', 'autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="16"')}
        <button id="lvFind" class="pri" style="width:100%;margin-top:10px" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : 'Find outing'}</button>
        <p class="note">If PRE$$ is on your home screen, open it from there and type the code. A link from a text opens in the browser, which keeps separate scores.</p></div>
      <div class="card"><h2>Start an outing</h2><p class="lbl" style="margin:0">Uses the course in Setup${R.course.name ? ': ' + esc(R.course.name) : ''}. Set that first, because every group gets it.</p>
        ${field('lvName', 'Outing name', form.name, R.course.name || 'Saturday game', 'maxlength="40"')}
        ${field('lvGroup', 'Your group\'s name', form.group, groupName(), 'maxlength="30"')}
        <button id="lvStart" class="pri" style="width:100%;margin-top:10px" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : 'Start and get a code'}</button>${note}</div>`;
    }
    // After an outing code: in a group (view only), keeping score, or just the leaderboard.
    function preview() {
      const R = host.round(), c = JSON.parse(found.meta.course), gs = Object.entries(found.groups), used = host.scored(R), same = sameCourse(R.course, c), pick = found.pick;
      const choice = (id, title, sub, pri) => `<button id="${id}" class="${pri ? 'pri' : ''}" style="width:100%;margin-top:10px;padding:10px 14px;text-align:left">${title}<span style="display:block;font-weight:400;font-size:14px;opacity:.85">${sub}</span></button>`;
      return `${msg ? `<div class="card" role="alert"><b>${esc(msg)}</b></div>` : ''}<div class="card"><h2>${esc(found.meta.name)}</h2><div class="lbl">${esc(c.name || '')}</div>
        ${!pick ? `${gs.length ? `<p class="note">Groups in so far:</p>${gs.map(([, g]) => `<div style="padding:4px 0"><b>${esc(g.name)}</b> <span class="lbl">${plist(g).map(p => esc(p.n)).join(', ')}</span></div>`).join('')}` : '<p class="note">No groups in yet.</p>'}
        ${choice('lvPickView', 'I\'m in a group', 'View only. See your scorekeeper\'s holes, bets and money, plus the overall leaderboard.', true)}
        ${choice('lvPickScore', 'I\'m keeping score for my group', 'One phone per group.')}
        ${choice('lvWatch', 'Just show me the leaderboard', 'Scores for every group, no money.')}
        <button id="lvBack" style="width:100%;margin-top:10px">Back</button>`
      : pick === 'view' ? `<p style="margin:10px 0 0">Type your <b>group code</b>: a word and six numbers.</p><p class="note">It's different from the outing code, because it shows your group's money. Your scorekeeper gets it on his Live tab: he taps "Let my group see my screen".</p>
        ${field('lvCode', 'Group code', form.code, 'EAGLE482713', 'autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="16"')}
        <button id="lvFollow" class="pri" style="width:100%;margin-top:10px" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : 'See my group\'s screen'}</button><button id="lvUnpick" style="width:100%;margin-top:10px">Back</button>`
      : `${gs.length ? `<p class="note">Already being scored: ${gs.map(([, g]) => esc(g.name)).join(', ')}. If yours is there, go back and pick "I'm in a group".</p>` : ''}
        ${field('lvGroup', 'Your group\'s name', form.group, groupName(), 'maxlength="30"')}
        ${used && same ? '<button id="lvUse" class="pri" style="width:100%;margin-top:10px">Use the round on this phone</button>' : ''}
        <button id="lvFresh" class="${used && same ? '' : 'pri'}" style="width:100%;margin-top:10px">${used ? 'Start a new round' : 'Start keeping score'}</button>
        ${used ? '<p class="note">A new round saves the one on this phone to Past rounds first.</p>' : ''}<button id="lvUnpick" style="width:100%;margin-top:10px">Back</button>${note}`}</div>`;
    }
    function joined() {
      const R = host.round(), par = L.course.par, rows = board(par, L.groups, mode), me = fb && fb.uid, warn = [];
      if (ended) warn.push('This outing was closed by the organizer or is over 30 days old. The scores below are the last ones this phone saw.');
      if (L.removed) warn.push('The organizer took your group off the board, so this phone stopped sending. Your round is still on this phone.');
      if (refused && L.dirty && !ended) warn.push('The leaderboard isn\'t taking your scores. Outings stop taking scores after 7 days. Your round is safe on this phone.');
      if (scoring() && !linked()) warn.push('The round on this phone isn\'t the one you started this outing with, so it isn\'t being sent. To go back, open that one from Past rounds on the Tally tab.');
      if (linked()) {
        const g = gaps(R); if (g.length) warn.push(`Not posted yet: hole ${g.join(', ')}. Open it on the Hole tab and tap post.`);
        if (!sameCourse(R.course, L.course)) warn.push('Your course in Setup doesn\'t match the outing, so your strokes and score to par may be off.');
        const blank = R.players.filter(p => /^Player( \d+)?$/.test(p.name)); if (blank.length) warn.push('Some players have no name yet. Add names and handicaps in Setup.');
        const others = Object.entries(L.groups).filter(([id]) => id !== me).flatMap(([, x]) => plist(x).map(p => clean(p.n)));
        const dup = R.players.filter(p => !blank.includes(p) && others.includes(clean(p.name))); if (dup.length) warn.push(`${dup.map(p => p.name).join(', ')} also shows up in another group. Only one phone should keep score for each group.`);
      }
      const card = ([id, g]) => `<details data-lg="${esc(id)}" style="padding:8px 0;border-top:1px solid var(--line)"><summary style="cursor:pointer;min-height:36px"><b>${esc(g.name)}</b> <span class="lbl">${id === me ? 'this phone · ' : ''}updated ${rel(g.at)}</span></summary>
        ${[0, 9].map(o => `<div class="scroll"><table style="font-size:13px"><thead><tr><th>Hole</th>${par.slice(o, o + 9).map((_, i) => `<th style="text-align:right">${o + i + 1}</th>`).join('')}</tr><tr><td class="lbl">Par</td>${par.slice(o, o + 9).map(x => `<td class="lbl" style="text-align:right">${esc(x)}</td>`).join('')}</tr></thead><tbody>${plist(g).map(p => { const G = nums(p.g), K = nums(p.k); return `<tr><td>${esc(p.n.slice(0, 9))}</td>${G.slice(o, o + 9).map((s, i) => `<td style="text-align:right" class="${s == null ? '' : s < par[o + i] ? 'pos' : s > par[o + i] ? 'neg' : ''}">${s == null ? '' : s}${K[o + i] ? `<sup class="lbl" style="line-height:0">${K[o + i] > 0 ? '•'.repeat(Math.min(3, K[o + i])) : '◦'.repeat(Math.min(3, -K[o + i]))}</sup>` : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`).join('')}
        ${L.owner && id !== me ? `<button data-lrm="${esc(id)}" style="color:var(--lose);margin-top:8px">Remove this group</button>` : ''}</details>`;
      return `<div class="card"><div class="row"><div class="sp"><h2 style="margin-bottom:2px">${esc(L.name)}</h2><div class="lbl" id="lvState">${state()}</div></div><div style="text-align:right"><div class="lbl">Code</div><div class="num" style="font-size:24px">${esc(L.code)}</div></div></div>
          <button id="lvShare" class="pri" style="width:100%;margin-top:10px">Share the code</button></div>
        ${msg ? `<div class="card" role="alert"><b>${esc(msg)}</b></div>` : ''}
        ${linked() && !ended ? `<div class="card">${L.view ? `<div class="row"><h2 class="sp" style="margin:0">Your group's screen</h2><div style="text-align:right"><div class="lbl">Group code</div><div class="num" style="font-size:24px">${esc(L.view.code)}</div></div></div>
          <button id="lvGroupShare" class="pri" style="width:100%;margin-top:10px">Share with your group</button><button id="lvStop" style="width:100%;margin-top:8px">Stop showing my screen</button>`
          : `<h2>Your group's screen</h2><button id="lvScreen" class="pri" style="width:100%" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : 'Let my group see my screen'}</button>`}
          <p class="note">View only. Anyone with the group code sees everything you do, including bets, dollars and handicaps, so give it only to your group. Other groups just see the leaderboard.</p></div>` : ''}
        ${L.role === 'watch' ? `<div class="card"><h2>In one of these groups?</h2><p class="lbl" style="margin:0">Type your group's code to see your scorekeeper's whole screen.</p>${field('lvCode', 'Group code', form.code, 'EAGLE482713', 'autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="16"')}
          <button id="lvFollow" class="pri" style="width:100%;margin-top:10px" ${busy ? 'disabled' : ''}>${busy ? 'Connecting…' : 'See my group\'s screen'}</button></div>` : ''}
        ${L.role === 'view' ? `<div class="card"><b>${viewEnded ? 'Your scorekeeper stopped showing his screen. Hole and Tally show the last thing this phone saw.' : 'Hole, Tally and Setup show your scorekeeper\'s screen. You can look at everything but can\'t change it.'}</b></div>` : ''}
        ${warn.map(w => `<div class="card" role="status"><b>${esc(w)}</b></div>`).join('')}
        <div class="card"><div class="row" style="margin-bottom:8px"><h2 class="sp" style="margin:0">Leaderboard</h2><button data-lm="net" class="${mode === 'net' ? 'on' : ''}">Net</button><button data-lm="gross" class="${mode === 'gross' ? 'on' : ''}">Gross</button></div>
          ${rows.length ? `<div class="scroll"><table id="lvBoard"><thead><tr><th></th><th>Player</th><th>Thru</th><th>To par</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.pos}</td><td style="white-space:normal"><b>${esc(r.name)}</b> <span class="lbl">${esc(r.group)}</span></td><td>${!r.thru ? '–' : r.thru === 18 ? 'F' : r.thru}</td><td class="num" style="font-size:20px">${r.thru ? par$(r.toPar) : '–'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lbl">Waiting for the first group.</p>'}
          <p class="note">A hole counts once its group posts it. Net uses each player's full course handicap, even if his group plays off the low man.</p></div>
        <div class="card"><h2>Scorecards</h2>${Object.entries(L.groups).map(card).join('') || '<p class="lbl">No groups yet.</p>'}<p class="note">• is a stroke on that hole.</p></div>
        <div class="card"><button id="lvLeave" style="width:100%">${L.role === 'view' ? 'Stop watching' : 'Leave outing'}</button>${L.owner && !ended ? '<button id="lvEnd" style="width:100%;margin-top:8px;color:var(--lose)">Close outing and delete its scores</button>' : ''}</div>`;
    }
    function draw() {
      const box = $('#v-live'); if (!box || location.hash !== '#live') return;
      const open = new Set([...box.querySelectorAll('details[open]')].map(d => d.dataset.lg));
      box.innerHTML = L ? joined() : found ? preview() : lobby();
      box.querySelectorAll('details').forEach(d => { d.open = open.has(d.dataset.lg); });
      const on = (s, fn) => { const e = $(s); if (e) e.onclick = fn; };
      for (const [id, k] of [['#lvCode', 'code'], ['#lvName', 'name'], ['#lvGroup', 'group']]) { const e = $(id); if (e) e.oninput = () => { form[k] = e.value; }; }
      on('#lvFind', find); on('#lvStart', startOuting); on('#lvUse', () => join(false)); on('#lvFresh', () => join(true));
      on('#lvWatch', () => { attach(found.code, 'watch', found.meta); draw(); }); on('#lvBack', () => { found = null; msg = ''; draw(); });
      on('#lvShare', () => share('#lvShare', `${L.name} live scores on PRE$$. Code: ${L.code}`, L.code));
      on('#lvScreen', shareScreen); on('#lvGroupShare', () => share('#lvGroupShare', `Follow our group on PRE$$, bets and all. Group code: ${L.view.code}`, L.view.code));
      on('#lvStop', () => ask('Stop showing your screen? Your group won\'t get any more updates. The leaderboard keeps going.', () => run(async () => { await wait(start(), 12000); await wait(dropView(), 12000); L.view = null; keep(); })));
      on('#lvFollow', seeGroup);
      const pick = p => () => { found.pick = p; form.code = ''; msg = ''; draw(); };
      on('#lvPickView', pick('view')); on('#lvPickScore', pick('score')); on('#lvUnpick', pick(null));
      on('#lvLeave', () => ask(L.dirty && linked() ? 'Leave now? Some scores haven\'t been sent yet and won\'t reach the leaderboard. Your round stays on this phone.' : 'Leave this outing? Your round stays on this phone, and scores already posted stay on the board.', leave));
      on('#lvEnd', () => ask('Close the outing for everyone? The leaderboard is deleted and can\'t be brought back. Each phone keeps its own round.', () => run(async () => { await wait(start(), 12000); if (unsub) { unsub(); unsub = null; } try { await wait(fb.F.remove(fb.at('outings/' + L.code)), 12000); } catch (e) { listen(); throw e; } leave(); })));
      box.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => { mode = b.dataset.lm; draw(); });
      box.querySelectorAll('[data-lrm]').forEach(b => b.onclick = () => ask(`Take ${L.groups[b.dataset.lrm].name} off the leaderboard?`, () => run(async () => { await wait(start(), 12000); await wait(fb.F.remove(fb.at(`outings/${L.code}/groups/${b.dataset.lrm}`)), 12000); })));
    }

    // iPhones freeze the connection when the screen locks: reconnect right away instead of waiting for a timeout.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (fb && L && Date.now() - hiddenAt > 10000) { fb.F.goOffline(fb.db); fb.F.goOnline(fb.db); }
    });
    // Firebase waits longer and longer between tries (up to 5 minutes). Keep it short so scores go out soon after a dead spot.
    setInterval(() => { if (fb && L && !online && !document.hidden) { fb.F.goOffline(fb.db); fb.F.goOnline(fb.db); } }, 25000);
    const m = /^#join=([A-Za-z0-9]+)/.exec(location.hash);
    if (m) { form.code = cleanCode(m[1]); history.replaceState(null, '', '#live'); }
    if (linked()) { // reopen on the hole after the last one posted (shotgun starts too)
      const H = host.round().holes, k = H.map((h, i) => isDone(h) && !isDone(H[(i + 1) % 18]) ? i : -1).filter(i => i >= 0).pop();
      if (k !== undefined) host.go((k + 1) % 18);
    }
    document.querySelectorAll('.lvOnly').forEach(e => e.classList.remove('hide'));
    if (L && L.role === 'view' && !show(L.vjson)) { L = null; keep(); }
    if (L && L.role !== 'score' && m && isGroupCode(form.code) && form.code !== L.viewCode) setTimeout(find, 0);
    status(); if (L) setTimeout(() => { changed(); resume(); }, 0); else if (m) setTimeout(find, 0);
    return { changed, tick, draw, postButton, bindPost };
  }
  root.PressLive = Object.assign({ create }, pure);
})(typeof window !== 'undefined' ? window : this);
