// The Last Lantern: everyone has a power, and the dead keep playing.
const { SEC, rand, shuffle, inGame, living, byId, names, setPhase, opt, choose, picked, tally } = require('./common');

// name, what it does, night prompt (missing = no choice to make)
const TOWN = {
  guard: ['Guard', 'Each night, pick someone. The Shadow can’t kill them that night. Not yourself, and not the same person twice in a row.', 'Pick someone to protect.'],
  jailer: ['Jailer', 'Each night, lock someone in. Whatever they try that night does nothing. Not the same person twice in a row.', 'Pick someone to lock in.'],
  seer: ['Seer', 'Each night, pick two people. Learn whether at least one of them is evil.', 'Pick two people to look at.'],
  tracker: ['Tracker', 'Each night, follow someone. Learn who they used a power on, if anyone.', 'Pick someone to follow.'],
  medium: ['Medium', 'Each night, pick a dead player. Learn whether they were good or evil.', 'Pick a dead player to speak to.'],
  avenger: ['Avenger', 'Each night, pick someone. If the Shadow kills you that night, they die too.', 'Pick who goes down with you if you die tonight.'],
  coroner: ['Coroner', 'Each night, learn the exact role of whoever was voted out that day.'],
  gossip: ['Gossip', 'On the first night you hear two names. Exactly one of them is evil.'],
  clerk: ['Clerk', 'On the first night you learn a role and two names. One of them has that role.'],
  friend: ['Old Friend', 'On the first night you learn the name of one person who is good.'],
  judge: ['Judge', 'Your vote counts twice while you’re alive. Nobody is told.'],
  ox: ['Ox', 'The first time the Shadow attacks you, you survive.'],
};
const EVIL = {
  shadow: ['The Shadow', 'From the second night, kill one person each night. If you are voted out, evil loses.', 'Pick who dies tonight.'],
  forger: ['Forger', 'Each night, pick someone. Tonight, good powers see them the wrong way round: good looks evil and evil looks good.', 'Pick whose record to forge.'],
  saboteur: ['Saboteur', 'Each night, pick someone. Their power goes wrong tonight, and they aren’t told.', 'Pick whose power to break.'],
  double: ['Double', 'You always look good to anyone who checks you.'],
};
const ROLES = { ...TOWN, ...EVIL };
const helpers = (n) => (n < 10 ? 1 : n < 13 ? 2 : n < 17 ? 3 : n < 21 ? 4 : n < 26 ? 5 : 6);
const BIG = 17; // from this many players, nights are deadlier so games stay short
// Deal `n` roles, using each once before repeating any.
const deal = (list, n) => { const out = []; while (out.length < n) out.push(...shuffle(list)); return out.slice(0, n); };
const evil = (p) => p.d.role in EVIL;
const yes = (b) => (b ? 'yes' : 'no');

function hasTargets(r, me) {
  const { role } = me.d;
  if (!ROLES[role][2] || (role === 'shadow' && r.d.day === 1)) return false;
  return role !== 'medium' || inGame(r).some((p) => !p.d.alive);
}
function askFor(r, me) {
  const others = living(r).filter((p) => p !== me).map((p) => p.id);
  if (r.phase === 'vote') {
    if (me.d.alive) return { count: 1, targets: others, skip: 'Vote nobody out' };
    return me.d.lastVote ? { count: 1, targets: others, skip: 'Save my last vote' } : null;
  }
  if (r.phase !== 'night' || !me.d.alive) return null;
  if (!hasTargets(r, me)) return { count: 1, targets: others };
  const { role } = me.d;
  if (role === 'medium') return { count: 1, targets: inGame(r).filter((p) => !p.d.alive).map((p) => p.id) };
  if (role === 'guard' || role === 'jailer') return { count: 1, targets: others.filter((id) => id !== me.d.last) };
  return { count: Math.min(others.length, role === 'seer' || (role === 'shadow' && r.d.big) ? 2 : 1), targets: others };
}
// Once someone has used their power, their choice is fixed and their phone goes dark.
const finished = (r, p) => r.phase === 'night' && p.d.alive && picked(r, p, Math.min(askFor(r, p).count, askFor(r, p).targets.length));
/* The god's record of the game, round by round. */
const bare = (role) => ROLES[role][0].replace(/^The /, '');
const powers = (r) => living(r).filter((p) => hasTargets(r, p) && finished(r, p)).sort((a, b) => (b.d.role === 'shadow') - (a.d.role === 'shadow'))
  .map((p) => [p, r.picks[p.id].map((id) => byId(r, id)).filter(Boolean)]);
const nightLines = (r) => powers(r).map(([p, t]) => `${bare(p.d.role)} (${p.name}) picked ${names(t)}.`);
const MARK = { shadow: 'Shadow’s target', guard: 'Protected', jailer: 'Locked in', seer: 'Checked by the Seer' };
function tags(r, p) {
  const now = r.phase === 'night' ? powers(r).filter(([q, t]) => MARK[q.d.role] && t.includes(p)).map(([q]) => MARK[q.d.role]) : [];
  return [...new Set([...(p.d.checked || []), ...now])];
}
const voters = (r) => inGame(r).filter((p) => p.d.alive || p.d.lastVote);

function won(r) {
  const all = living(r);
  if (!all.some((p) => p.d.role === 'shadow')) r.d.winner = 'good';
  else if (all.length <= 2 || (r.d.big && all.filter(evil).length * 2 >= all.length)) r.d.winner = 'evil';
  else return false;
  setPhase(r, 'over');
  return true;
}
function endNight(r) {
  const { d } = r, up = living(r), all = inGame(r);
  const entry = { round: d.day, lines: nightLines(r) }, had = new Map(up.map((p) => [p, p.d.notes.length]));
  for (const [p, t] of powers(r)) if (p.d.role === 'seer') t.forEach((x) => { (x.d.checked ||= []).push(`Checked in round ${d.day}`); });
  d.log.push(entry);
  const holders = (role) => up.filter((p) => p.d.role === role);
  const targets = (p) => (p && hasTargets(r, p) ? (r.picks[p.id] || []).map((id) => byId(r, id)).filter(Boolean) : []);
  const jailed = new Set(holders('jailer').filter((p) => !p.d.muddled).flatMap(targets));
  const use = (role) => holders(role).filter((p) => !jailed.has(p)).flatMap(targets);
  const broke = new Set(use('saboteur')), forged = new Set(use('forger'));
  const wrong = (p) => !!p.d.muddled || broke.has(p);
  const works = (p) => !jailed.has(p) && !wrong(p);
  const looksEvil = (p) => (evil(p) && p.d.role !== 'double') !== forged.has(p);
  const tell = (p, text) => p.d.notes.push(`Round ${d.day}: ${text}`);

  for (const p of up) {
    const { role } = p.d, t = targets(p), bad = wrong(p);
    if (role === 'guard' || role === 'jailer') p.d.last = t[0]?.id;
    if (!(role in TOWN) || !(['seer', 'tracker', 'medium', 'coroner'].includes(role) || (d.day === 1 && ['gossip', 'clerk', 'friend'].includes(role)))) continue;
    const others = all.filter((x) => x !== p);
    const good = shuffle(others.filter((x) => !evil(x))), foes = shuffle(others.filter(evil));
    // First-night knowledge still arrives when locked in, so nobody ends up with no power at all.
    if (role === 'gossip') tell(p, `exactly one of ${names(shuffle(bad ? good.slice(0, 2) : [good[0], foes[0]]))} is evil.`);
    else if (role === 'friend') tell(p, `${(bad ? foes : good)[0].name} is good.`);
    else if (role === 'clerk') {
      const a = good[0], [b, c] = shuffle(others.filter((x) => x.d.role !== a.d.role));
      const pair = bad ? [b, c] : [a, rand(others.filter((x) => x !== a))];
      tell(p, `the ${ROLES[a.d.role][0]} is either ${names(shuffle(pair)).replace(' and ', ' or ')}.`);
    } else if (jailed.has(p)) tell(p, 'you were locked in, so your power did nothing.');
    else if (role === 'coroner') {
      if (!d.lastOut) tell(p, 'nobody was voted out, so there was nothing to learn.');
      else tell(p, `${d.lastOut.name} was the ${ROLES[bad ? rand(Object.keys(ROLES).filter((x) => x !== d.lastOut.role)) : d.lastOut.role][0].replace(/^The /, '')}.`);
    } else if (role === 'seer') {
      if (t.length === 2) tell(p, `is ${names(t).replace(' and ', ' or ')} evil? ${yes(t.some(looksEvil) !== bad)}.`);
    } else if (!t.length) continue;
    else if (role === 'medium') tell(p, `${t[0].name} was ${looksEvil(t[0]) !== bad ? 'evil' : 'good'}.`);
    else if (role === 'tracker') {
      let seen = jailed.has(t[0]) ? [] : targets(t[0]);
      if (bad) seen = [rand(up.filter((x) => x !== t[0] && !seen.includes(x)))];
      tell(p, seen.length ? `${t[0].name} used a power on ${names(seen)}.` : `${t[0].name} didn’t use a power on anyone.`);
    }
  }

  for (const p of up) for (const x of p.d.notes.slice(had.get(p))) entry.lines.push(`${bare(p.d.role)} (${p.name}) was told: ${x.replace(/^Round \d+: /, '')}`);

  const dead = new Set(), safe = holders('guard').filter(works).flatMap(targets);
  for (const victim of use('shadow')) {
    if (safe.includes(victim)) continue;
    if (victim.d.role === 'ox' && !victim.d.hit && works(victim)) victim.d.hit = true;
    else {
      dead.add(victim);
      if (victim.d.role === 'avenger' && works(victim)) targets(victim).forEach((p) => dead.add(p));
    }
  }
  dead.forEach((p) => { p.d.alive = false; p.d.fate = 'killed'; });
  d.lastOut = null;
  d.news = dead.size ? `${names(shuffle(dead))} died in the night.` : d.day === 1 ? 'Everyone is still here. From tomorrow night, the Shadow kills.' : 'Nobody died last night.';
  entry.lines.push(d.news);
  if (!won(r)) setPhase(r, 'day', opt(r, 'minutes') * 60 * SEC);
}
function endVote(r) {
  const votes = [];
  for (const p of voters(r)) {
    const v = r.picks[p.id]?.[0];
    if (!v) continue;
    if (p.d.alive) votes.push([v, p.d.role === 'judge' && !p.d.muddled ? 2 : 1]);
    else if (v !== 'skip') { votes.push([v]); p.d.lastVote = false; }
  }
  const { count, leaders } = tally(votes);
  const out = leaders.length === 1 && leaders[0] !== 'skip' ? byId(r, leaders[0]) : null;
  if (out) { out.d.alive = false; out.d.fate = 'voted'; r.d.lastOut = { name: out.name, role: out.d.role }; }
  const list = Object.keys(count).filter((id) => id !== 'skip').sort((a, b) => count[b] - count[a]).map((id) => `${byId(r, id)?.name} ${count[id]}`);
  r.d.news = (out ? `${out.name} was voted out. The game goes on, so they weren’t the Shadow.` : leaders.length > 1 ? 'The vote was tied, so nobody goes.' : 'Nobody was voted out.')
    + (list.length ? ` Votes: ${list.join(', ')}.` : '');
  if (out?.d.role === 'shadow') r.d.news = `${out.name} was voted out, and they were the Shadow.`;
  r.d.log.at(-1)?.lines.push(r.d.news);
  if (!won(r)) setPhase(r, 'result', 10 * SEC);
}

const game = {
  id: 'lantern', name: 'The Last Lantern', min: 6, max: 30,
  tagline: 'Like Mafia, but everyone has a power and the dead still get a vote.',
  help: {
    idea: 'Everyone has a different secret power. One player is the Shadow, who kills at night, and a few evil helpers protect them. Good has to find the Shadow.',
    steps: ['Everyone presses and holds to see their power. Evil players also see who is on their side.',
      'Night: use your power on your phone. If you have nothing to choose, tap anyone you suspect. As soon as you’ve chosen, your screen goes dark and you can’t change it. Nobody dies on the first night.',
      'Day: read what your power told you under “My secret notes”. Open them, then press and hold to read. Share it, hide it or lie about it.',
      'Vote: the most votes goes. Roles are not shown, but if the Shadow goes, the game ends.',
      'If you die, you keep talking. You also have one last vote for the whole game, so save it for when it matters.'],
    win: ['Good wins as soon as the Shadow is dead.', 'Evil wins if the Shadow is alive when only two are left. With 17 or more players, evil also wins once they are half of those left.'],
    example: ['Night 1: the Seer looks at Ravi and Asha and learns that at least one is evil. The Gossip hears that Ravi or Neel is evil.',
      'Day 1: they compare notes. Ravi is in both, so he looks bad. Ravi says he’s the Guard.',
      'But the real Guard is Sara, and she speaks up. Now it’s Ravi’s word against hers, and the vote decides.'],
    tips: ['Evil players can chat with each other at night, but only until they choose. Talk first, then tap.', 'With 8 or more players, one good player may be “muddled”: their power gives wrong results and they don’t know it. If one fact doesn’t fit, that could be why.',
      'With 17 or more players, the Shadow kills two people a night and some powers appear twice.'],
    now: { roles: 'Press and hold the pad to see your power, then tap “I’m ready”.', night: 'Use your power, or tap anyone you suspect if you have nothing to choose.', day: 'Compare what you’ve learned. To check your power again, tap “My role”. If there’s a god, they have to allow it. Tap “Ready to vote” when you’ve heard enough.', vote: 'Tap the person you want out. If you’re dead, you can spend your one last vote or save it.', result: 'See how the vote went. Night comes next.', over: 'The game is over and every role is shown.' },
    roles: [['Good roles', Object.entries(TOWN).map(([k, x]) => [x[0], x[1], k])], ['Evil roles', Object.entries(EVIL).map(([k, x]) => [x[0], x[1], k])]],
  },
  options: (n) => [
    { key: 'minutes', label: 'Discussion', values: [2, 3, 5, 8], def: n > 9 ? 5 : 3, unit: ' min' },
    { key: 'muddled', label: 'Muddled player', values: [false, true], def: n >= 8 },
  ],
  start(r) {
    const ps = inGame(r), n = ps.length;
    const bad = ['shadow', ...deal(['forger', 'saboteur', 'double'], helpers(n))];
    const used = deal(Object.keys(TOWN), n - bad.length), dealt = shuffle([...bad, ...used]);
    ps.forEach((p, i) => { p.d = { role: dealt[i], alive: true, notes: [], lastVote: true }; });
    if (opt(r, 'muddled')) rand(ps.filter((p) => !evil(p))).d.muddled = true;
    const spare = shuffle(Object.keys(TOWN).filter((x) => !used.includes(x))).slice(0, 3);
    r.d = { day: 0, news: '', winner: null, lastOut: null, log: [], spare, big: n >= BIG };
    setPhase(r, 'roles', 90 * SEC);
  },
  advance(r) {
    if (r.phase === 'roles' || r.phase === 'result') { r.d.day++; r.d.news = ''; setPhase(r, 'night', 75 * SEC); }
    else if (r.phase === 'night') endNight(r);
    else if (r.phase === 'day') setPhase(r, 'vote', 75 * SEC);
    else if (r.phase === 'vote') endVote(r);
  },
  act(r, me, { target }) {
    if (r.phase === 'roles' || r.phase === 'day') { if (me.d.alive && target === 'ready') r.picks[me.id] = ['ready']; }
    else if (finished(r, me)) return; // a late tap, after the choice is in
    else choose(r, me, askFor(r, me), target);
    game.check(r);
  },
  count(r) {
    const who = r.phase === 'vote' ? voters(r) : living(r);
    return [who.filter((p) => picked(r, p, r.phase === 'night' ? Math.min(askFor(r, p).count, askFor(r, p).targets.length) : 1)).length, who.length];
  },
  turnOf: (r, p) => (r.phase === 'night' && p.d.alive ? (finished(r, p) ? 'done' : 'wait') : null),
  hush: ['day', 'result', 'over'],
  secret: (r, p) => ({ role: ROLES[p.d.role][0] + (p.d.muddled ? ' (muddled)' : ''), art: p.d.role, bad: evil(p), dead: !p.d.alive, tags: tags(r, p) }),
  godExtra: (r) => ({ log: r.phase === 'night' ? [...r.d.log, { round: r.d.day, lines: nightLines(r) }] : r.d.log }),
  check(r) {
    if (r.god) return;
    const [done, need] = game.count(r);
    if (r.phase === 'day' ? done > need / 2 : ['roles', 'night', 'vote'].includes(r.phase) && done >= need) game.advance(r);
  },
  left(r, p) { if (r.phase !== 'over') { r.d.news = `${p.name} left the game.`; if (!won(r)) game.check(r); } },
  canSkip: (r) => r.phase === 'day' && 'Start the vote now',
  channels(r, me) {
    const bad = evil(me), read = bad ? ['town', 'team'] : ['town'];
    return { read, write: r.phase === 'night' ? (bad && me.d.alive ? 'team' : null) : r.phase === 'roles' ? null : 'town' };
  },
  view(r, me) {
    const { phase, d } = r, over = phase === 'over', alive = !!me.d?.alive, bad = me.d && evil(me), done1 = !!me.d && finished(r, me);
    const tiles = {};
    for (const p of inGame(r)) {
      const show = over || (phase === 'night' && bad && p !== me && evil(p));
      tiles[p.id] = { dead: !p.d.alive, note: show ? ROLES[p.d.role][0] + (over && p.d.muddled ? ' (muddled)' : '') : !p.d.alive ? (p.d.lastVote ? 'one vote left' : 'no votes left') : '', badge: 0 };
    }
    const [done, need] = over ? [0, 0] : game.count(r);
    const mates = bad ? inGame(r).filter((p) => p !== me && evil(p)).map((p) => `${p.name} (${ROLES[p.d.role][0]})`) : [];
    const prompt = !alive ? 'You’re dead. Rest, and plan your last vote.' : hasTargets(r, me) ? (me.d.role === 'shadow' && d.big ? 'Pick two people who die tonight.' : ROLES[me.d.role][2])
      : 'You have nothing to choose tonight, so tap anyone. It keeps every phone equally busy.';
    const t = {
      roles: ['Your secret power', ''], night: done1 ? ['You’re done', 'Put your phone face down until morning.'] : ['Night', me.d ? prompt : ''], day: ['Day', d.news],
      vote: ['Who goes?', alive ? 'Most votes goes. You can change yours until everyone is done.' : me.d?.lastVote ? 'You have one vote left for the whole game. Spend it now or save it.' : 'You’ve used your last vote.'],
      result: ['The vote is in', d.news], over: [d.winner === 'good' ? 'Good wins' : 'Evil wins', d.news],
    }[phase];
    const extra = [mates.length && `With you: ${mates.join(', ')}.`, me.d?.role === 'shadow' && d.spare.length && `Not in this game, so safe to pretend: ${d.spare.map((x) => TOWN[x][0]).join(', ')}.`].filter(Boolean).join(' ');
    return {
      title: t[0], sub: t[1], round: over || !d.day ? '' : `Round ${d.day}`, sleep: done1, look: { day: 'day', vote: 'vote', result: 'vote', over: d.winner === 'good' ? 'day' : 'vote' }[phase] || 'night',
      card: me.d && { art: me.d.role, name: ROLES[me.d.role][0], help: me.d.role === 'shadow' && d.big ? ROLES.shadow[1].replace('one person', 'two people') : ROLES[me.d.role][1], bad, extra: `${bad ? 'You are evil.' : 'You are good.'} ${extra}` },
      fate: me.d?.fate && { how: me.d.fate, text: over ? 'The game is over. Tap Continue to see who was who.' : 'You’re not finished. Keep talking, and save your one last vote for when it matters.' },
      notes: me.d?.notes || [], noNotes: !over && phase !== 'roles' && phase !== 'night' && me.d && 'Nothing here yet.', tiles, ask: me.d && !done1 ? askFor(r, me) : null,
      ready: alive && { roles: 'I’m ready', day: 'Ready to vote' }[phase],
      foot: { night: `${done} of ${need} have chosen.`, vote: `${done} of ${need} are done.`, day: `Voting starts when more than half are ready. ${done} of ${need} so far.` }[phase] || '',
      aloud: { roles: 'Look at your power. Keep it secret.', night: 'Night falls. Everyone, look at your phone and choose.', day: `Good morning. ${d.news}`, vote: 'Time to vote.', result: d.news.split(' Votes:')[0], over: `${d.news} ${d.winner === 'good' ? 'Good wins!' : 'Evil wins!'}` }[phase],
    };
  },
};
module.exports = game;
