/* Hawk scoring core. Pure functions, no DOM. Browser: window.HawkCore. Node: module.exports. */
(function (root) {
  const DEFAULT_SI = [7, 15, 3, 11, 1, 17, 9, 13, 5, 8, 16, 4, 12, 2, 18, 10, 14, 6];
  const DEFAULT_PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];
  const V = 3;
  // Preset courses (men's tees). Source: golfpass.com scorecards, Dec 2026. Check against the card in the cart.
  const COURSES = [
    { id: 'shadow-glen', name: 'Shadow Glen (Olathe)',
      par: [4, 5, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 4, 3, 4, 4, 5],
      si: [6, 10, 14, 18, 4, 2, 12, 16, 8, 1, 7, 15, 3, 13, 17, 5, 9, 11],
      tees: [['Black', 74.6, 136], ['Black/Green', 73.2, 134], ['Green', 72.4, 132], ['Green/Silver', 70.9, 127], ['Silver', 70.1, 126], ['Silver/Gold', 68.4, 124], ['Gold', 67.1, 120]] },
    { id: 'falcon-lakes', name: 'Falcon Lakes (Basehor)',
      par: [4, 4, 3, 4, 5, 4, 4, 3, 4, 4, 4, 4, 5, 4, 3, 5, 3, 4],
      si: [6, 10, 18, 8, 16, 2, 12, 14, 4, 3, 9, 1, 13, 5, 15, 17, 11, 7],
      tees: [['Black', 74.5, 132], ['Black/Blue', 73.2, 128], ['Blue', 72.1, 128], ['Blue/White', 71.1, 125], ['White', 70.2, 122], ['White/Gold', 68.3, 119], ['Gold', 67.3, 116], ['Gold/Red', 65.0, 111], ['Red', 63.0, 105]] },
    { id: 'topeka-cc', name: 'Topeka Country Club',
      par: [4, 4, 4, 3, 5, 3, 4, 4, 4, 4, 3, 5, 3, 4, 5, 4, 4, 4],
      si: [9, 13, 5, 17, 1, 7, 11, 15, 3, 10, 12, 14, 8, 2, 4, 16, 6, 18],
      tees: [['Blue', 72.7, 132], ['White', 71.2, 130], ['Gold', 68.9, 124]] },
    { id: 'firekeeper', name: 'Firekeeper (Mayetta)',
      par: [4, 4, 4, 5, 3, 5, 3, 4, 4, 4, 5, 4, 3, 5, 4, 3, 4, 4],
      si: [13, 5, 7, 1, 17, 9, 15, 11, 3, 12, 10, 4, 16, 2, 8, 18, 14, 6],
      tees: [['Notah', 77.1, 137], ['Eagle', 74.3, 130], ['Buffalo', 71.8, 126], ['Bear', 69.6, 122]] },
    { id: 'denton-cc', name: 'Denton Country Club (Argyle, TX)',
      par: [4, 4, 3, 4, 4, 4, 4, 3, 5, 4, 5, 3, 4, 4, 4, 3, 5, 4],
      si: [4, 2, 8, 10, 6, 14, 12, 18, 16, 7, 15, 17, 1, 9, 3, 11, 5, 13],
      tees: [['Black', 72.4, 135], ['Blue', 71.0, 133], ['White', 68.0, 120]] },
    { id: 'rose-creek', name: 'Rose Creek (Edmond, OK)',
      par: [4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 4, 4, 3, 5, 3, 4, 4, 5],
      si: [6, 16, 2, 14, 4, 8, 12, 18, 10, 5, 1, 7, 11, 13, 17, 3, 9, 15],
      tees: [['Black', 73.0, 123], ['Blue', 70.7, 117], ['White', 68.0, 111]] },
    { id: 'blue-hills', name: 'Blue Hills CC (Kansas City, MO)',
      par: [5, 4, 4, 4, 3, 5, 4, 3, 4, 4, 4, 3, 5, 3, 4, 4, 4, 5],
      si: [7, 13, 3, 1, 15, 5, 9, 17, 11, 14, 8, 16, 2, 18, 4, 6, 12, 10],
      tees: [['Black', 75.8, 134], ['Blue', 74.2, 133], ['Blue/White', 73.2, 131], ['White', 72.2, 130],
             ['White/Gold', 71.4, 123], ['Gold', 69.9, 121], ['Gold/Red', 68.9, 116], ['Red', 66.8, 112]] },
    { id: 'falcon-ridge', name: 'Falcon Ridge (Lenexa, KS)',
      par: [4, 4, 4, 4, 3, 5, 3, 5, 4, 4, 5, 3, 4, 3, 5, 3, 5, 4],
      si: [17, 5, 9, 1, 15, 7, 11, 13, 3, 8, 4, 18, 2, 16, 14, 10, 12, 6],
      tees: [['Black', 72.7, 136], ['Blue', 70.5, 126], ['White', 69.3, 122]] },
    { id: 'paynes-valley', name: "Payne's Valley (Hollister, MO)",
      par: [4, 3, 4, 5, 3, 4, 4, 5, 4, 3, 4, 4, 5, 4, 4, 3, 4, 5],
      si: [3, 7, 17, 11, 9, 13, 15, 5, 1, 16, 12, 18, 2, 10, 4, 14, 8, 6],
      tees: [['Tiger', 75.6, 132], ['Gold', 73.2, 125], ['White', 69.4, 119], ['Red', 64.0, 102]] },
    { id: 'tpc-sawgrass', name: 'TPC Sawgrass Stadium (Ponte Vedra, FL)',
      par: [4, 5, 3, 4, 4, 4, 4, 3, 5, 4, 5, 4, 3, 4, 4, 5, 3, 4],
      si: [11, 15, 17, 9, 3, 13, 1, 7, 5, 12, 8, 16, 18, 4, 6, 10, 14, 2],
      tees: [['The Players', 76.8, 155], ['Blue', 73.9, 148], ['Blue/White', 72.3, 144], ['White', 70.8, 138], ['White/Green', 68.1, 126], ['Green', 65.8, 116]] },
    // 9-hole course played twice. Hole handicaps: GolfPass front nine, back nine = front + 1. Ratings: 18-hole (18Birdies).
    { id: 'falcon-valley', name: 'Falcon Valley (Lenexa, KS)',
      par: [5, 3, 4, 5, 3, 4, 4, 4, 4, 5, 3, 4, 5, 3, 4, 4, 4, 4],
      si: [7, 11, 5, 3, 17, 15, 1, 9, 13, 8, 12, 6, 4, 18, 16, 2, 10, 14],
      tees: [['Black', 73.8, 135], ['Blue', 71.0, 127], ['White', 69.4, 122], ['Red', 66.2, 118]] },
    // 27-hole club; pars and hole handicaps from the club card (Jerry's photo, 2027-01-01). Ratings/slopes: 18Birdies for
    // Clear Creek/Heartland Hills; the other two combos borrow those (not published), so treat them as estimates.
    { id: 'shawnee-gcc', name: 'Shawnee G&CC: Clear Creek / Heartland Hills',
      par: [4, 3, 5, 4, 3, 4, 4, 5, 4, 3, 5, 5, 4, 4, 3, 5, 3, 4],
      si: [12, 16, 4, 8, 18, 6, 14, 2, 10, 13, 5, 1, 9, 11, 15, 3, 17, 7],
      tees: [['Blue', 72.1, 138], ['Blue/White', 70.9, 135], ['White', 69.4, 130], ['White/Gold', 66.6, 125], ['Gold', 65.2, 121], ['Gold/Red', 64.0, 116], ['Red', 62.9, 111]] },
    { id: 'shawnee-gcc-cc-ch', name: 'Shawnee G&CC: Clear Creek / Chapel Creek',
      par: [4, 3, 5, 4, 3, 4, 4, 5, 4, 5, 4, 3, 5, 4, 4, 4, 3, 4],
      si: [12, 16, 4, 8, 18, 6, 14, 2, 10, 3, 11, 15, 7, 13, 1, 5, 17, 9],
      tees: [['Blue', 72.1, 138], ['White', 69.4, 130], ['Gold', 65.2, 121], ['Red', 62.9, 111]] },
    // Both nines use odd handicaps on the card, so Heartland Hills (played first) keeps them and Chapel Creek gets +1 (even).
    { id: 'shawnee-gcc-hh-ch', name: 'Shawnee G&CC: Heartland Hills / Chapel Creek',
      par: [3, 5, 5, 4, 4, 3, 5, 3, 4, 5, 4, 3, 5, 4, 4, 4, 3, 4],
      si: [13, 5, 1, 9, 11, 15, 3, 17, 7, 4, 12, 16, 8, 14, 2, 6, 18, 10],
      tees: [['Blue', 72.1, 138], ['White', 69.4, 130], ['Gold', 65.2, 121], ['Red', 62.9, 111]] }
  ];
  function applyCourse(r, id, tee) {
    const c = COURSES.find(x => x.id === id);
    if (!c) { r.course.preset = ''; return; }
    const t = c.tees.find(x => x[0] === tee) || c.tees[Math.floor(c.tees.length / 2)];
    Object.assign(r.course, { preset: c.id, tee: t[0], name: c.name + ' · ' + t[0], par: c.par.slice(), si: c.si.slice(), rating: t[1], slope: t[2] });
  }

  function blankHole() { return { bet: null, hawk: null, picks: [], dice: [], presses: 0, pressBy: [], undo: [], hammers: [], declined: false, scores: {} }; }

  function newRound(players) {
    players = players || [
      { name: 'Player 1', hi: 10 }, { name: 'Player 2', hi: 10 },
      { name: 'Player 3', hi: 10 }, { name: 'Player 4', hi: 10 }
    ];
    return {
      v: V,
      game: 'hawk',          // 'hawk' or 'sixes' (6/6/6 dice game, 4 players)
      carts: [0, 1, 2, 3],   // 6/6/6 seats: driver 1, passenger 1, driver 2, passenger 2
      id: Date.now().toString(36),
      updatedAt: Date.now(),
      course: { name: '', par: DEFAULT_PAR.slice(), si: DEFAULT_SI.slice(), slope: 113, rating: 72 },
      players,
      orders: [{ from: 0, order: players.map((_, i) => i) }], // tee-flip order; a re-flip adds an entry
      baseBet: 2,
      rules: {
        scoring: 'low',       // 'low' net off low man, 'full', 'gross'
        allowance: 100,
        loneMult: 1,          // lone Hawk: 1x each opponent
        dumpMult: 2,          // partner dumps the Hawk: bet doubles
        payout: 'pot',        // 'pot' fixed hole value split by side, 'split' each loser pays bet split among winners, 'each' every loser pays every winner
        loserHawkHoles: 2,    // the player losing the most is Hawk on the last N holes
        maxHammers: 5,
        pointValue: 1, pressAdd: 1, nineSweep: false, ninePay: 'pairs', // 9 Point
        segments: ['drivers', 'cross', 'carts'] // 6/6/6 pairing for holes 1-6, 7-12, 13-18
      },
      holes: Array.from({ length: 18 }, blankHole)
    };
  }

  function courseHandicap(hi, c) {
    const slope = Number(c.slope) || 113, rating = Number(c.rating);
    const par = c.par.reduce((a, b) => a + Number(b || 0), 0);
    return Math.round(Number(hi || 0) * slope / 113 + (rating > 0 ? rating - par : 0));
  }
  // A player can play a different tee: his own slope and rating, same pars and hole handicaps.
  function teeFor(r, p) {
    const c = COURSES.find(x => x.id === r.course.preset);
    const t = c && p.tee && c.tees.find(x => x[0] === p.tee);
    return t ? Object.assign({}, r.course, { rating: t[1], slope: t[2] }) : r.course;
  }
  function playingHandicaps(r) {
    const ch = r.players.map(p => Math.round(courseHandicap(p.hi, teeFor(r, p)) * (r.rules.allowance / 100)));
    if (r.rules.scoring === 'gross') return ch.map(() => 0);
    if (r.rules.scoring === 'low') { const low = Math.min(...ch); return ch.map(x => x - low); }
    return ch;
  }
  function strokesOnHole(ph, si) {
    if (ph <= 0) return ph < 0 ? -strokesOnHole(-ph, 19 - si) : 0;
    return Math.floor(ph / 18) + ((ph % 18) >= si ? 1 : 0);
  }

  function orderAt(r, h) {
    let o = r.orders[0];
    for (const x of r.orders) if (x.from <= h && x.from >= o.from) o = x;
    return o;
  }
  // Who is Hawk on hole h. totals = money before hole h (for the "loser is Hawk" holes).
  function hawkFor(r, h, totals) {
    const hole = r.holes[h];
    if (hole.hawk != null) return hole.hawk;
    const o = orderAt(r, h);
    const lateFrom = 18 - (Number(r.rules.loserHawkHoles) || 0);
    if (h >= lateFrom && totals && totals.some(t => t !== 0)) {
      const low = Math.min(...totals);
      return o.order.find(i => totals[i] === low);
    }
    return o.order[(h - o.from) % o.order.length];
  }
  // A locked hole keeps the strokes and bet it was played with, whatever changes in Setup later.
  function lockedStrokes(hole, n) { const l = hole.lock; return l && Array.isArray(l.strokes) && l.strokes.length === n ? l.strokes.slice() : null; }
  function baseBetFor(r, h) {
    if (r.holes[h].lock && isFinite(Number(r.holes[h].lock.bet))) return Number(r.holes[h].lock.bet);
    const b = r.holes[h].bet;
    return b != null && b !== '' && isFinite(Number(b)) ? Number(b) : Number(r.baseBet);
  }
  const has = v => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v));

  // Replays the Hawk's picks: a player index = take him, 'dump' = the taken player dumps the Hawk
  // (he becomes Hawk, bet doubles, may take someone else), 'alone' = current Hawk plays alone. No limit on dumps.
  function resolvePicks(picks, hawk) {
    const st = { hawk, partner: null, dumps: 0, alone: false, dumped: [] };
    for (const x of picks || []) {
      if (typeof x === 'number' && st.partner == null && !st.alone && x !== st.hawk && !st.dumped.includes(x)) st.partner = x;
      else if (x === 'dump' && st.partner != null) { st.dumped.push(st.hawk); st.hawk = st.partner; st.partner = null; st.dumps++; }
      else if (x === 'alone' && st.partner == null) st.alone = true;
    }
    return st;
  }

  // Sides and money for one hole. hawk = the Hawk who teed off (before any dump).
  function scoreHole(r, h, hawk) { // Hawk
    const hole = r.holes[h], P = r.players, n = P.length;
    const ph = playingHandicaps(r), si = Number(r.course.si[h]) || (h + 1);
    const strokes = lockedStrokes(hole, n) || ph.map(p => strokesOnHole(p, si));
    // A blank score counts as par: only birdies and bogeys need entering.
    const par = Number(r.course.par[h]) || 4;
    const gross = P.map((_, i) => has(hole.scores[i]) ? Number(hole.scores[i]) : par);
    const net = gross.map((g, i) => g - strokes[i]);
    const out = { hawk, origHawk: hawk, net, strokes, delta: Array(n).fill(0), complete: false, bet: baseBetFor(r, h) };
    const hm = hole.hammers.slice(0, r.rules.maxHammers);
    const counted = hole.declined ? hm.length - 1 : hm.length;
    let mult = Math.pow(2, Math.max(0, counted));
    const pk = resolvePicks(hole.picks, hawk);
    Object.assign(out, { hawk: pk.hawk, partner: pk.partner, dumps: pk.dumps, alone: pk.alone, dumped: pk.dumped });
    mult *= Math.pow(Number(r.rules.dumpMult) || 1, pk.dumps);
    if (pk.alone) mult *= Number(r.rules.loneMult) || 1;
    const hawkSide = pk.alone ? [pk.hawk] : pk.partner != null ? [pk.hawk, pk.partner] : null;
    out.mult = mult;
    out.value = out.bet * mult * (n - 1);
    if (!hawkSide) return out;
    const otherSide = P.map((_, i) => i).filter(i => !hawkSide.includes(i));
    // Hole value = bet x the bigger side's head count. Each side splits it evenly:
    // 2v2 each player wins/loses the bet; lone Hawk wins/loses the bet from each opponent; in 2v3 the pair wins or loses 1.5x.
    out.value = out.bet * mult * Math.max(hawkSide.length, otherSide.length);
    out.hawkSide = hawkSide; out.otherSide = otherSide;
    let winner;
    if (hole.declined && hm.length) { winner = hm[hm.length - 1]; out.conceded = true; }
    else {
      const best = s => Math.min(...s.map(i => net[i]));
      out.hawkBest = best(hawkSide); out.otherBest = best(otherSide);
      winner = out.hawkBest < out.otherBest ? 'hawk' : out.hawkBest > out.otherBest ? 'other' : 'push';
    }
    out.complete = true; out.winner = winner;
    if (winner === 'push') return out;
    const W = winner === 'hawk' ? hawkSide : otherSide, L = winner === 'hawk' ? otherSide : hawkSide;
    const unit = out.bet * mult;
    let wEach, lEach;
    if (r.rules.payout === 'each') { wEach = unit * L.length; lEach = unit * W.length; }
    else if (r.rules.payout === 'split') { lEach = unit; wEach = unit * L.length / W.length; }
    else { wEach = out.value / W.length; lEach = out.value / L.length; }
    W.forEach(i => out.delta[i] = wEach); L.forEach(i => out.delta[i] = -lEach);
    return out;
  }

  /* ---------- 6/6/6 dice game (4 players, two carts) ----------
     Seats: r.carts = [driver1, passenger1, driver2, passenger2] (player indexes).
     Three 6-hole matches, each with its own pairing. Hole value = dice in dollars, a 2 (goucher) is $0.
     Each Pre$$ adds a die to that hole and every later hole of that 6-hole match. Hammer doubles that hole only. */
  const PAIRINGS = {
    drivers: { name: 'Drivers', teams: c => [[c[0], c[2]], [c[1], c[3]]] },
    cross: { name: 'Drivers and passengers', teams: c => [[c[0], c[3]], [c[1], c[2]]] },
    carts: { name: 'Cart partners', teams: c => [[c[0], c[1]], [c[2], c[3]]] }
  };
  const dieVal = d => (d === 2 ? 0 : Number(d) || 0);
  function isSoloDice(r) { return r.rules.diceMode === 'solo'; }
  function sixesSegment(h) { return Math.floor(h / 6); }
  function diceCount(r, h) {
    const seg = sixesSegment(h);
    let n = 1;
    for (let k = seg * 6; k <= h; k++) n += Number(r.holes[k].presses || 0); // a Pre$$ counts on its own hole and the rest of the match
    return n;
  }
  function scoreSixesHole(r, h) {
    const hole = r.holes[h], P = r.players, n = P.length;
    const ph = playingHandicaps(r), si = Number(r.course.si[h]) || (h + 1);
    const strokes = lockedStrokes(hole, n) || ph.map(p => strokesOnHole(p, si));
    // A blank score counts as par: only birdies and bogeys need entering.
    const par = Number(r.course.par[h]) || 4;
    const gross = P.map((_, i) => has(hole.scores[i]) ? Number(hole.scores[i]) : par);
    const net = gross.map((g, i) => g - strokes[i]);
    const seg = sixesSegment(h), solo = isSoloDice(r);
    const pairing = solo ? { name: 'Every player for himself' } : PAIRINGS[(r.rules.segments || [])[seg]] || PAIRINGS.drivers;
    const carts = r.carts || [0, 1, 2, 3];
    // Solo: head to head, so 1v1 keeps the two sides (hammer back and decline work); 3-5 players have no sides.
    const [A, B] = solo ? (n === 2 ? [[0], [1]] : [null, null]) : pairing.teams(carts);
    // Each hammer doubles the number of dice (a declined hammer doesn't count). Value = sum of the dice, 2s are $0.
    const hm = hole.hammers.slice(0, r.rules.maxHammers);
    const counted = Math.max(0, hole.declined ? hm.length - 1 : hm.length);
    const count = diceCount(r, h) * Math.pow(2, counted), dice = (hole.dice || []).slice(0, count);
    const rolled = dice.length === count && dice.every(d => d >= 1 && d <= 6);
    const mult = 1;
    const base = dice.reduce((a, d) => a + dieVal(d), 0);
    const out = { sixes: true, solo, seg, pairing: pairing.name, hawkSide: A, otherSide: B, net, strokes, delta: Array(n).fill(0),
      complete: false, diceCount: count, pressDice: diceCount(r, h), dice, rolled, mult, base, value: base * mult, bet: base };
    if (solo && n > 2) {
      // Every pair is its own match: each player wins the dice total from every player with a worse net score.
      if (!P.some((_, i) => has(hole.scores[i])) && !hm.length && !(hole.dice || []).length) return out;
      const lo = Math.min(...net), hi = Math.max(...net);
      out.winner = lo === hi ? 'push' : 'pairs';
      out.beats = net.map(x => net.filter(y => y > x).length - net.filter(y => y < x).length);
      if (!rolled && out.winner !== 'push') return out;
      out.complete = true;
      if (out.winner === 'push' || !out.value) return out;
      out.delta = out.beats.map(b => b * out.value);
      return out;
    }
    let winner;
    if (hole.declined && hm.length) { winner = hm[hm.length - 1]; out.conceded = true; }
    else {
      if (!P.some((_, i) => has(hole.scores[i])) && !hm.length && !(hole.dice || []).length) return out; // hole not started
      const best = s => Math.min(...s.map(i => net[i]));
      out.hawkBest = best(A); out.otherBest = best(B);
      winner = out.hawkBest < out.otherBest ? 'hawk' : out.hawkBest > out.otherBest ? 'other' : 'push';
    }
    out.winner = winner; // known before the roll, so the app can say who's rolling for it
    if (!rolled && winner !== 'push') return out;
    out.complete = true;
    if (winner === 'push' || !out.value) return out;
    const W = winner === 'hawk' ? A : B, L = winner === 'hawk' ? B : A;
    W.forEach(i => out.delta[i] = out.value); L.forEach(i => out.delta[i] = -out.value);
    return out;
  }

  /* ---------- 9 Point (3 players) ----------
     9 points a hole by net score: 3-3-3 all tie, 5-2-2 one low, 4-4-1 two tie low, 5-3-1 all different;
     optional sweep 9-0-0 when the low score beats both others by 2+. Money: each pair settles the point
     difference x point value. Pre$$ (only the player down the most) raises the point value from that hole on. */
  function ninePoints(net, sweep) {
    const [a, b, c] = net, s = net.slice().sort((x, y) => x - y);
    if (sweep && s[1] - s[0] >= 2) return net.map(x => x === s[0] ? 9 : 0);
    if (s[0] === s[2]) return [3, 3, 3];
    if (s[0] === s[1]) return net.map(x => x === s[0] ? 4 : 1);
    if (s[1] === s[2]) return net.map(x => x === s[0] ? 5 : 2);
    return net.map(x => x === s[0] ? 5 : x === s[1] ? 3 : 1);
  }
  function ninePointValue(r, h) {
    let n = 0;
    for (let k = 0; k <= h; k++) n += (r.holes[k].pressBy || []).length;
    return { presses: n, value: Number(r.rules.pointValue || 1) + n * Number(r.rules.pressAdd || 1) };
  }
  function scoreNineHole(r, h) {
    const hole = r.holes[h], P = r.players, n = P.length;
    const ph = playingHandicaps(r), si = Number(r.course.si[h]) || (h + 1);
    const strokes = lockedStrokes(hole, n) || ph.map(p => strokesOnHole(p, si));
    const par = Number(r.course.par[h]) || 4;
    const net = P.map((_, i) => (has(hole.scores[i]) ? Number(hole.scores[i]) : par) - strokes[i]);
    const pv = ninePointValue(r, h);
    const out = { nine: true, net, strokes, delta: Array(n).fill(0), complete: false, pointValue: pv.value, presses: pv.presses, bet: pv.value, mult: 1 };
    out.points = ninePoints(net, r.rules.nineSweep);
    if (!P.some((_, i) => has(hole.scores[i]))) return out; // hole not started (all pars would be 3-3-3 anyway)
    out.complete = true;
    if (r.rules.ninePay === 'avg') out.delta = out.points.map(p => (p - 3) * pv.value);
    else out.delta = out.points.map(p => (3 * p - 9) * pv.value); // each pair pays the point difference
    return out;
  }

  function scoreRound(r) {
    const n = r.players.length, totals = Array(n).fill(0), holes = [];
    const sixes = r.game === 'sixes' && (isSoloDice(r) ? n >= 2 && n <= 5 : n === 4);
    const nine = r.game === 'nine' && n === 3;
    for (let h = 0; h < 18; h++) {
      const res = nine ? scoreNineHole(r, h) : sixes ? scoreSixesHole(r, h) : scoreHole(r, h, hawkFor(r, h, totals.slice()));
      res.before = totals.slice();
      holes.push(res);
      if (res.complete) res.delta.forEach((d, i) => totals[i] += d);
    }
    const out = { holes, totals: totals.map(t => Math.round(t * 100) / 100), settle: settle(totals) };
    out.sides = scoreSides(r, out);
    return out;
  }

  /* ---------- Side bets: head-to-head matches between two players, alongside the main game ----------
     Each hole: lower net score wins the hole amount; a winning birdie doubles it, an eagle or better triples it
     (gross vs par). Ties push. A hole counts once any score is entered on it or the main game finished it. */
  function scoreSides(r, S) {
    const n = r.players.length;
    return (r.sides || []).filter(sb => sb.a !== sb.b && sb.a >= 0 && sb.b >= 0 && sb.a < n && sb.b < n).map(sb => {
      const a = sb.a, b = sb.b, amt = Number(sb.amount) || 0, holes = [];
      let total = 0; // + means a is up
      for (let h = 0; h < 18; h++) {
        const H = S.holes[h], hole = r.holes[h];
        const started = H.complete || Object.values(hole.scores || {}).some(has);
        if (!started || !H.net || H.net[a] == null || H.net[b] == null) { holes.push(null); continue; }
        const par = Number(r.course.par[h]) || 4, G = i => H.net[i] + (H.strokes[i] || 0);
        const gr = sb.scoring === 'gross', na = gr ? G(a) : H.net[a], nb = gr ? G(b) : H.net[b];
        if (na === nb) { holes.push({ winner: null, amount: 0 }); continue; }
        const w = na < nb ? a : b, gross = gr ? G(w) : H.net[w]; // net bet: net birdie counts (a par with a pop doubles)
        const mult = gross <= par - 2 ? 3 : gross === par - 1 ? 2 : 1;
        const v = amt * mult; total += w === a ? v : -v;
        holes.push({ winner: w, amount: v, mult });
      }
      return { id: sb.id, a, b, amount: amt, scoring: sb.scoring === 'gross' ? 'gross' : 'net', holes, total };
    });
  }

  function settle(totals) {
    const cents = totals.map(t => Math.round(t * 100));
    const cred = [], debt = [];
    cents.forEach((c, i) => { if (c > 0) cred.push([i, c]); else if (c < 0) debt.push([i, -c]); });
    cred.sort((a, b) => b[1] - a[1]); debt.sort((a, b) => b[1] - a[1]);
    const out = []; let ci = 0, di = 0;
    while (ci < cred.length && di < debt.length) {
      const amt = Math.min(cred[ci][1], debt[di][1]);
      out.push({ from: debt[di][0], to: cred[ci][0], amount: amt / 100 });
      cred[ci][1] -= amt; debt[di][1] -= amt;
      if (!cred[ci][1]) ci++; if (!debt[di][1]) di++;
    }
    return out;
  }

  const api = { scoreSides, isSoloDice, ninePoints, ninePointValue, teeFor, PAIRINGS, diceCount, dieVal, COURSES, applyCourse, V, resolvePicks, newRound, blankHole, courseHandicap, playingHandicaps, strokesOnHole, orderAt, hawkFor, baseBetFor, scoreHole, scoreRound, settle, DEFAULT_SI, DEFAULT_PAR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HawkCore = api;
})(this);
