const { SEC, rand, shuffle, inGame, living, byId, names, setPhase, opt, choose, picked, tally, fail } = require('./common');

const ROLES = {
  mafia: ['Mafia', 'Each night, agree with the other mafia on one person to kill. By day, act innocent.'],
  detective: ['Detective', 'Each night, check one person and learn whether they are mafia.'],
  doctor: ['Doctor', 'Each night, protect one person from the mafia. You can protect yourself.'],
  villager: ['Villager', 'You sleep through the night. By day, spot the liars and vote them out.'],
};
const TINY = { detective: 'checks one a night', doctor: 'saves one a night', villager: 'sleeps all night' };
const CALL = { mafia: 'Pick who dies tonight.', doctor: 'Pick someone to protect.', detective: 'Pick someone to check.' };
// How long each part of the night lasts when the app runs it, in seconds.
const PACE = 1;
const NIGHT = { sleep: 7, close: 4, turn: 45, least: 11, settle: 5, answer: 8 };
const secs = (n) => n * PACE * SEC;

const maxMafia = (n) => Math.max(1, Math.ceil(n / 2) - 1);
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// Roles of the dead stay secret unless the host turns on “Reveal roles”.
const was = (r, p) => (opt(r, 'reveal') ? ` They were ${p.d.role === 'mafia' ? 'mafia' : p.d.role === 'villager' ? 'a villager' : `the ${p.d.role}`}.` : '');
const killsLeft = (r) => Math.min(opt(r, 'kills'), living(r).filter((p) => p.d.role !== 'mafia').length);
const turn = (r) => r.d.turns[r.d.at];
const awake = (r, role = turn(r)) => living(r).filter((p) => p.d.role === role);

function askFor(r, me) {
  if (!me.d.alive) return null;
  const all = living(r);
  if (r.phase === 'night') {
    const { role } = me.d;
    if (role !== turn(r) || r.d.locked) return null;
    return { count: role === 'mafia' ? killsLeft(r) : 1, targets: all.filter((p) => (p !== me || role === 'doctor') && !(role === 'mafia' && p.d.role === 'mafia')).map((p) => p.id) };
  }
  if (r.phase === 'vote') return { count: 1, targets: all.filter((p) => p !== me).map((p) => p.id), skip: 'Vote nobody out' };
  return null;
}
function won(r) {
  const all = living(r), bad = all.filter((p) => p.d.role === 'mafia').length;
  if (bad && bad < all.length - bad) return false;
  r.d.winner = bad ? 'mafia' : 'town';
  setPhase(r, 'over');
  return true;
}

/* The night: everyone sleeps, and each role is woken in turn. A role is still
   called when its player is dead, so nobody can tell who was what. */
function startNight(r) {
  const calls = ['mafia', opt(r, 'doctor') && 'doctor', opt(r, 'detective') && 'detective'].filter(Boolean);
  Object.assign(r.d, { day: r.d.day + 1, news: '', at: 0, turns: r.god ? ['sleep', ...calls] : ['sleep', ...calls.flatMap((c) => [c, `close ${c}`])] });
  r.picks = {};
  startTurn(r);
}
function startTurn(r) {
  const picks = r.picks, t = turn(r);
  const n = t === 'sleep' ? NIGHT.sleep : t.startsWith('close') ? NIGHT.close : awake(r).length ? NIGHT.turn : NIGHT.least + Math.random() * NIGHT.settle;
  setPhase(r, 'night', secs(n));
  r.picks = picks; // choices made earlier tonight still count
  Object.assign(r.d, { since: Date.now(), locked: false, readUntil: 0 });
}
function nextTurn(r) {
  if (++r.d.at < r.d.turns.length) startTurn(r);
  else endNight(r);
}
const answer = (r) => {
  const p = awake(r, 'detective')[0], s = p && r.picks[p.id] && byId(r, r.picks[p.id][0]);
  return s ? `${s.name} is ${s.d.role === 'mafia' ? '' : 'not '}mafia.` : '';
};
// The moment a role has chosen, its phones go dark again. The mafia have to agree first.
function lockTurn(r, count) {
  const sets = awake(r).map((p) => (r.picks[p.id] || []).slice().sort().join());
  if (!awake(r).every((p) => picked(r, p, count)) || new Set(sets).size > 1) return;
  r.d.locked = true;
  if (turn(r) === 'detective') r.d.readUntil = Date.now() + 10 * SEC;
}
const reading = (r, me) => r.phase === 'night' && turn(r) === 'detective' && me.d.role === 'detective' && me.d.alive && Date.now() < r.d.readUntil;
function endNight(r) {
  const pickers = (role) => awake(r, role).filter((p) => r.picks[p.id]);
  const { count } = tally(pickers('mafia').flatMap((p) => r.picks[p.id].map((id) => [id])));
  const targets = shuffle(Object.keys(count)).sort((a, b) => count[b] - count[a]).slice(0, killsLeft(r));
  const saved = pickers('doctor').map((p) => r.picks[p.id][0]);
  const learned = answer(r);
  const entry = { round: r.d.day, lines: nightLines(r) };
  r.d.log.push(entry);
  if (learned) {
    const seen = byId(r, r.picks[awake(r, 'detective')[0].id][0]);
    (seen.d.checked ||= []).push(`Checked in round ${r.d.day}: ${seen.d.role === 'mafia' ? 'mafia' : 'not mafia'}`);
  }
  if (learned) awake(r, 'detective')[0].d.notes.push(`Round ${r.d.day}: ${learned}`);
  const dead = targets.filter((id) => !saved.includes(id)).map((id) => byId(r, id));
  dead.forEach((p) => { p.d.alive = false; p.d.fate = 'killed'; });
  r.d.news = dead.length ? dead.map((p) => `${p.name} was killed in the night.${was(r, p)}`).join(' ')
    : targets.length ? 'The mafia struck, but the doctor saved their target.' : 'A quiet night. Nobody died.';
  entry.lines.push(r.d.news.replace(/ They were .*$/, ''));
  if (!won(r)) setPhase(r, 'day', opt(r, 'minutes') * 60 * SEC);
}
function endVote(r) {
  const { count, leaders } = tally(Object.values(r.picks).map((x) => [x[0]]));
  const out = leaders.length === 1 && leaders[0] !== 'skip' ? byId(r, leaders[0]) : null;
  if (out) { out.d.alive = false; out.d.fate = 'voted'; }
  r.d.news = out ? `${out.name} was voted out with ${count[out.id]} vote${count[out.id] === 1 ? '' : 's'}.${was(r, out)}`
    : leaders.length > 1 ? 'The vote was tied, so nobody goes.' : 'The town voted nobody out.';
  r.d.log.at(-1)?.lines.push(r.d.news);
  if (!won(r)) setPhase(r, 'result', 9 * SEC);
}
/* The god's record of the game, round by round. */
const nameOf = (r, id) => byId(r, id)?.name;
function nightLines(r) {
  const lines = [], pickers = (role) => awake(r, role).filter((p) => r.picks[p.id]?.length);
  const hit = [...new Set(pickers('mafia').flatMap((p) => r.picks[p.id]))].map((id) => nameOf(r, id)).filter(Boolean);
  const safe = pickers('doctor').map((p) => nameOf(r, r.picks[p.id][0])).filter(Boolean);
  if (hit.length) lines.push(`Mafia chose ${hit.join(' and ')}.`);
  if (safe.length) lines.push(`Doctor protected ${safe[0]}.`);
  if (answer(r)) lines.push(`Detective checked ${nameOf(r, r.picks[awake(r, 'detective')[0].id][0])}: ${answer(r).includes(' not ') ? 'not mafia' : 'mafia'}.`);
  return lines;
}
// Marks beside a player in the god's list.
function tags(r, p) {
  const out = [...(p.d.checked || [])];
  if (r.phase === 'night') {
    const chosen = (role) => awake(r, role).some((q) => r.picks[q.id]?.includes(p.id));
    if (chosen('mafia')) out.push('Mafia’s target');
    if (chosen('doctor')) out.push('Protected');
    if (chosen('detective')) out.push(`Checked: ${p.d.role === 'mafia' ? 'mafia' : 'not mafia'}`);
  }
  return out;
}
function nightCall(r) {
  const t = turn(r), before = r.d.turns[r.d.at - 1];
  if (t === 'sleep') return 'Night falls. Everyone, close your eyes.';
  if (t.startsWith('close')) return `${cap(t.slice(6))}, close your eyes.`;
  return `${before in CALL ? `${cap(before)}, close your eyes. ` : ''}${cap(t)}, open your eyes. ${CALL[t]}`;
}

const game = {
  id: 'mafia', name: 'Mafia', min: 4, max: 30,
  tagline: 'The classic. Mafia kill at night, the town votes by day.',
  help: {
    idea: 'A few of you are secretly mafia. The town has to find them and vote them out before the mafia take over.',
    steps: ['Everyone presses and holds to see their secret role. Cup your hand over it, and let go to hide it.',
      'Night: everyone closes their eyes and puts their phone face up in their lap. The mafia are called first and tap who to kill. Then the doctor taps who to protect, and the detective taps who to check. As soon as you’ve chosen, your screen goes dark, so close your eyes again.',
      'The detective checks one person a night and sees the answer at once. It’s gone by morning, so they have to remember it.',
      'Villagers do nothing at night. Keep your eyes closed until morning.',
      'Day: open your eyes. You learn who died, but not what they were. Talk it out. Accuse, defend, bluff.',
      'Vote: tap who should go. The person with the most votes is out, and their role stays secret. A tie means nobody goes.',
      'Repeat until one side wins. Every role is shown at the end. If you’re out, stay quiet and don’t say what you were.'],
    win: ['The town wins when every mafia is out.', 'The mafia win when they are at least half of the people left.'],
    tips: ['The doctor and detective are called every night, even if they’re already out. That way nobody learns who they were.',
      'With no god, the host’s phone calls out each role, so turn its volume up.',
      'The host can turn on “Reveal roles when someone dies” in the room. It makes the game easier for the town.'],
    example: ['Night 1: Ravi and Asha are mafia and pick Neel. The doctor protects Sara. The detective checks Ravi and learns he’s mafia.',
      'Day 1: Neel is dead. The detective knows about Ravi, but saying so makes them the next target. They hint that Ravi is too quiet.',
      'Vote: Ravi gets 5 votes and Sara gets 3. Ravi is out, but nobody is told what he was. The game goes on, so there’s still mafia in the room.'],
    now: { roles: 'Press and hold the pad to see your role, then tap “I’m ready”.', night: 'Close your eyes and listen. Only the role being called opens its eyes and taps someone.', day: 'Talk about who seems suspicious. To check your role again, tap “My role”. If there’s a god, they have to allow it. Tap “Ready to vote” when you’ve heard enough.', vote: 'Tap the person you want out. You can change it until the vote closes.', result: 'See who was voted out. Night comes next.', over: 'The game is over and every role is shown.' },
    roles: [['Roles', Object.entries(ROLES).map(([k, x]) => [...x, k])]],
  },
  options: (n) => [
    { key: 'mafia', label: 'Mafia', values: range(maxMafia(n)), def: Math.max(1, Math.floor(n / 4)) },
    ...(n >= 12 ? [{ key: 'kills', label: 'Kills each night', values: [1, 2], def: n >= 18 ? 2 : 1 }] : []),
    { key: 'minutes', label: 'Discussion', values: [1, 2, 3, 5, 8], def: 3, unit: ' min' },
    { key: 'doctor', label: 'Doctor', values: [false, true], def: true },
    { key: 'detective', label: 'Detective', values: [false, true], def: true },
    { key: 'reveal', label: 'Reveal roles when someone dies', values: [false, true], def: false },
  ],
  start(r) {
    const ps = inGame(r), roles = Array(opt(r, 'mafia')).fill('mafia');
    if (opt(r, 'detective')) roles.push('detective');
    if (opt(r, 'doctor')) roles.push('doctor');
    while (roles.length < ps.length) roles.push('villager');
    const dealt = shuffle(roles);
    ps.forEach((p, i) => { p.d = { role: dealt[i], alive: true, notes: [] }; });
    r.d = { day: 0, news: '', winner: null, turns: [], at: 0, locked: false, readUntil: 0, log: [] };
    setPhase(r, 'roles', 60 * SEC);
  },
  advance(r) {
    if (r.phase === 'roles' || r.phase === 'result') startNight(r);
    else if (r.phase === 'night') nextTurn(r);
    else if (r.phase === 'day') setPhase(r, 'vote', 60 * SEC);
    else if (r.phase === 'vote') endVote(r);
  },
  act(r, me, { target }) {
    if (r.phase === 'roles' || r.phase === 'day') { if (me.d.alive && target === 'ready') r.picks[me.id] = ['ready']; }
    else if (r.phase === 'night' && target === 'seen') { if (reading(r, me)) r.d.readUntil = 0; } // the detective has read the answer
    else if (r.phase === 'night' && r.d.locked) return; // a late tap, after the choice is in
    else {
      const ask = askFor(r, me);
      choose(r, me, ask, target);
      if (r.phase === 'night') lockTurn(r, ask.count);
    }
    game.check(r);
  },
  turnOf: (r, p) => (r.phase === 'night' && p.d.alive && p.d.role === turn(r) ? (r.d.locked ? 'done' : 'wait') : null),
  hush: ['day', 'result', 'over'],
  secret: (r, p) => ({ role: ROLES[p.d.role][0], art: p.d.role, bad: p.d.role === 'mafia', dead: !p.d.alive, tags: tags(r, p) }),
  godExtra(r) {
    if (r.phase !== 'night') return { log: r.d.log };
    const t = turn(r), next = r.d.turns[r.d.at + 1];
    return {
      log: [...r.d.log, { round: r.d.day, lines: nightLines(r) }],
      next: t === 'sleep' ? 'Wake the mafia' : next ? `Wake the ${next}` : 'End the night',
      brief: t in CALL && !awake(r).length ? `The ${t} is out. Call them anyway, count to ten, then move on.` : '',
      tell: t === 'detective' && answer(r) ? { who: `${awake(r)[0].name} checked ${byId(r, r.picks[awake(r)[0].id][0]).name}`, text: answer(r) } : null,
    };
  },
  check(r) {
    if (r.god) return;
    if (r.phase === 'night') { // let a turn settle, and never end it so fast that it gives something away
      const all = awake(r);
      if (!all.length || !(turn(r) in CALL)) return;
      const split = !r.d.locked && all.every((p) => picked(r, p, askFor(r, p).count)); // the mafia have all picked, but not the same person
      if (r.d.locked || split) r.ends = Math.min(r.ends, Math.max(Date.now() + secs(split ? NIGHT.settle * 3 : turn(r) === 'detective' ? NIGHT.answer : NIGHT.settle), r.d.since + secs(NIGHT.least)));
      return;
    }
    const need = living(r).length, done = living(r).filter((p) => picked(r, p)).length;
    if (r.phase === 'day' ? done > need / 2 : ['roles', 'vote'].includes(r.phase) && done >= need) game.advance(r);
  },
  left(r) { if (!won(r)) game.check(r); },
  canSkip: (r) => r.phase === 'day' && 'Start the vote now',
  nightChat: false,
  channels(r, me) {
    if (!me.d.alive) return { read: ['town', 'out'], write: 'out' };
    return { read: ['town'], write: r.phase === 'night' || r.phase === 'roles' ? null : 'town' };
  },
  view(r, me) {
    const { phase, d } = r, over = phase === 'over', alive = !!me.d?.alive, role = me.d?.role;
    const { count } = phase === 'vote' ? tally(Object.values(r.picks).map((x) => [x[0]])) : { count: {} };
    const label = r.phase === 'over' || !r.d.day ? '' : `Round ${r.d.day}`, told = me.d && reading(r, me) ? answer(r) : '', up = phase === 'night' && alive && role === turn(r) && (!r.d.locked || !!told), ask = me.d && askFor(r, me);
    const marks = up && role === 'mafia' ? tally(awake(r).filter((p) => r.picks[p.id]).flatMap((p) => r.picks[p.id].map((id) => [id]))).count : {};
    const tiles = {};
    for (const p of inGame(r)) {
      const show = over || (!p.d.alive && opt(r, 'reveal')) || (up && role === 'mafia' && p !== me && p.d.role === 'mafia');
      tiles[p.id] = { dead: !p.d.alive, note: show ? ROLES[p.d.role][0] : '', badge: count[p.id] || marks[p.id] || 0 };
    }
    const need = living(r).length, done = living(r).filter((p) => picked(r, p)).length;
    const mates = role === 'mafia' ? inGame(r).filter((p) => p !== me && p.d.role === 'mafia') : [];
    const t = {
      roles: ['Your secret role', ''],
      night: up ? [told ? 'Your answer' : CALL[role].replace('.', ''), told ? 'Remember it, because it won’t be shown again. Then close your eyes.' : role === 'mafia' ? (killsLeft(r) > 1 ? 'Pick two people. Your screen goes dark once you all agree.' : 'Your screen goes dark once you all agree.') : role === 'doctor' ? 'You can pick yourself. Your screen goes dark as soon as you tap.' : 'One check a night. Tap someone, and you see the answer straight away.']
        : me.d && !alive ? ['Night', 'You’re out. Stay quiet, and don’t give anything away.'] : ['Eyes closed', 'Listen for your role. Villagers sleep until morning.'],
      day: ['Day', d.news], vote: ['Who goes?', alive ? 'Tap someone to vote. You can change it until everyone has voted.' : 'You’re out, so you can’t vote.'],
      result: ['The vote is in', d.news], over: [d.winner === 'town' ? 'The town wins' : 'The mafia win', d.news],
    }[phase];
    const last = d.turns.at(-1);
    return {
      title: t[0], sub: t[1], round: label, look: { day: 'day', vote: 'vote', result: 'vote', over: d.winner === 'town' ? 'day' : 'vote' }[phase] || 'night',
      sleep: phase === 'night' && !up && !!me.d && alive, noClock: phase === 'night' && !up, calm: phase === 'night' && d.at > 0, hideTown: phase === 'night' && (!up || !!told),
      card: me.d && { art: role, name: ROLES[role][0], tiny: TINY[role] || (mates.length ? `with ${names(mates)}` : 'works alone') },
      fate: me.d?.fate && { how: me.d.fate, text: over ? 'The game is over. Tap Continue to see who was who.' : 'Stay quiet, and don’t say what you were. You can still watch.' },
      told,
      notes: over ? me.d?.notes || [] : [], tiles, ask,
      ready: alive && { roles: 'I’m ready', day: 'Ready to vote' }[phase],
      foot: { vote: `${done} of ${need} have voted.`, day: `Voting starts when more than half are ready. ${done} of ${need} so far.` }[phase] || '',
      aloud: { roles: 'Look at your role. Keep it secret.', night: phase === 'night' ? nightCall(r) : '', day: `${r.god && last in CALL ? `${cap(last)}, close your eyes. ` : ''}Everyone, keep your phones down and open your eyes. Good morning. ${d.news}`, vote: 'Time to vote.', result: d.news, over: `${d.news} ${d.winner === 'town' ? 'The town wins!' : 'The mafia win!'}` }[phase],
    };
  },
};
module.exports = game;
