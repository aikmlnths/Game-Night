const { SEC, rand, shuffle, inGame, living, byId, names, setPhase, opt, choose, picked, tally } = require('./common');

const ROLES = {
  mafia: ['Mafia', 'Each night, agree with the other mafia on one person to kill. By day, act innocent.'],
  detective: ['Detective', 'Each night, check one person and learn whether they are mafia.'],
  doctor: ['Doctor', 'Each night, protect one person from the mafia. You can protect yourself.'],
  villager: ['Villager', 'You have no night power. Listen, spot the liars and vote them out.'],
};
const PROMPT = {
  mafia: 'Pick who dies tonight. If the mafia disagree, the most-picked person dies.',
  detective: 'Pick someone to check. In the morning, the answer is in “My secret notes”.',
  doctor: 'Pick someone to protect. You can pick yourself.',
  villager: 'You have no power, so tap anyone. It’s only a guess, and it keeps every phone equally busy.',
};
const maxMafia = (n) => Math.max(1, Math.ceil(n / 2) - 1);
const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
// Roles of the dead stay secret unless the host turns on “Reveal roles”.
const was = (r, p) => (opt(r, 'reveal') ? ` They were ${p.d.role === 'mafia' ? 'mafia' : p.d.role === 'villager' ? 'a villager' : `the ${p.d.role}`}.` : '');

const killsLeft = (r) => Math.min(opt(r, 'kills'), living(r).filter((p) => p.d.role !== 'mafia').length);
function askFor(r, me) {
  if (!me.d.alive) return null;
  const all = living(r);
  if (r.phase === 'night') return { count: me.d.role === 'mafia' ? killsLeft(r) : 1, targets: all.filter((p) => (p !== me || me.d.role === 'doctor') && !(me.d.role === 'mafia' && p.d.role === 'mafia')).map((p) => p.id) };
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
function endNight(r) {
  const pickers = (role) => living(r).filter((p) => p.d.role === role && r.picks[p.id]);
  const { count } = tally(pickers('mafia').flatMap((p) => r.picks[p.id].map((id) => [id])));
  const targets = shuffle(Object.keys(count)).sort((a, b) => count[b] - count[a]).slice(0, killsLeft(r));
  const saved = pickers('doctor').map((p) => r.picks[p.id][0]);
  for (const p of pickers('detective')) {
    const s = byId(r, r.picks[p.id][0]);
    if (s) p.d.notes.push(`Night ${r.d.day}: ${s.name} is ${s.d.role === 'mafia' ? '' : 'not '}mafia.`);
  }
  const dead = targets.filter((id) => !saved.includes(id)).map((id) => byId(r, id));
  dead.forEach((p) => { p.d.alive = false; p.d.fate = 'killed'; });
  r.d.news = dead.length ? dead.map((p) => `${p.name} was killed in the night.${was(r, p)}`).join(' ')
    : targets.length ? 'The mafia struck, but the doctor saved their target.' : 'A quiet night. Nobody died.';
  if (!won(r)) setPhase(r, 'day', opt(r, 'minutes') * 60 * SEC);
}
function endVote(r) {
  const { count, leaders } = tally(Object.values(r.picks).map((x) => [x[0]]));
  const out = leaders.length === 1 && leaders[0] !== 'skip' ? byId(r, leaders[0]) : null;
  if (out) { out.d.alive = false; out.d.fate = 'voted'; }
  r.d.news = out ? `${out.name} was voted out with ${count[out.id]} vote${count[out.id] === 1 ? '' : 's'}.${was(r, out)}`
    : leaders.length > 1 ? 'The vote was tied, so nobody goes.' : 'The town voted nobody out.';
  if (!won(r)) setPhase(r, 'result', 9 * SEC);
}

const game = {
  id: 'mafia', name: 'Mafia', min: 4, max: 30,
  tagline: 'The classic. Mafia kill at night, the town votes by day.',
  help: {
    idea: 'A few of you are secretly mafia. The town has to find them and vote them out before the mafia take over.',
    steps: ['Everyone taps their card to see a secret role. Hide it again before anyone looks.',
      'Night: everyone taps someone on their phone. The mafia pick who to kill, the doctor protects one person and the detective checks one. Villagers tap who they suspect, so nobody gives themselves away.',
      'Day: you learn who died, but not what they were. Talk it out. Accuse, defend, bluff.',
      'Vote: tap who should go. The person with the most votes is out, and their role stays secret. A tie means nobody goes.',
      'Repeat until one side wins. Every role is shown at the end. If you’re out, stay quiet and don’t say what you were.'],
    tips: ['The host can turn on “Reveal roles when someone dies” in the room. It makes the game easier for the town.'],
    win: ['The town wins when every mafia is out.', 'The mafia win when they are at least half of the people left.'],
    example: ['Night 1: Ravi and Asha are mafia and pick Neel. The doctor protects Sara. The detective checks Ravi.',
      'Day 1: Neel is dead. The detective now knows Ravi is mafia, but saying so makes them the next target. They hint that Ravi is too quiet.',
      'Vote: Ravi gets 5 votes and Sara gets 3. Ravi is out, but nobody is told what he was. The game goes on, so there’s still mafia in the room.'],
    now: { roles: 'Tap the card to see your role, then tap “I’m ready”.', night: 'Tap one person and wait. If you’re a villager, your tap is only a guess and does nothing.', day: 'The detective’s answers are in “My secret notes”. Everyone has that button, so opening it gives nothing away. Talk about who seems suspicious. Tap “Ready to vote” when you’ve heard enough.', vote: 'Tap the person you want out. You can change it until the vote closes.', result: 'See who was voted out. Night comes next.', over: 'The game is over and every role is shown.' },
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
    r.d = { day: 0, news: '', winner: null };
    setPhase(r, 'roles', 60 * SEC);
  },
  advance(r) {
    if (r.phase === 'roles' || r.phase === 'result') { r.d.day++; r.d.news = ''; setPhase(r, 'night', 60 * SEC); }
    else if (r.phase === 'night') endNight(r);
    else if (r.phase === 'day') setPhase(r, 'vote', 60 * SEC);
    else if (r.phase === 'vote') endVote(r);
  },
  act(r, me, { target }) {
    if (r.phase === 'roles' || r.phase === 'day') { if (me.d.alive && target === 'ready') r.picks[me.id] = ['ready']; }
    else choose(r, me, askFor(r, me), target);
    game.check(r);
  },
  hush: ['day', 'result', 'over'],
  secret: (r, p) => ({ role: ROLES[p.d.role][0], art: p.d.role, bad: p.d.role === 'mafia', dead: !p.d.alive, note: p.d.notes.at(-1) }),
  check(r) {
    if (r.god) return;
    const need = living(r).length, done = living(r).filter((p) => picked(r, p, r.phase === 'night' ? askFor(r, p).count : 1)).length;
    if (r.phase === 'day' ? done > need / 2 : ['roles', 'night', 'vote'].includes(r.phase) && done >= need) game.advance(r);
  },
  left(r) { if (!won(r)) game.check(r); },
  canSkip: (r) => r.phase === 'day' && 'Start the vote now',
  channels(r, me) {
    if (!me.d.alive) return { read: ['town', 'out'], write: 'out' };
    const bad = me.d.role === 'mafia';
    return { read: bad ? ['town', 'team'] : ['town'], write: r.phase === 'night' ? (bad ? 'team' : null) : r.phase === 'roles' ? null : 'town' };
  },
  view(r, me) {
    const { phase, d } = r, over = phase === 'over', bad = me.d?.role === 'mafia', alive = !!me.d?.alive;
    const { count } = phase === 'vote' ? tally(Object.values(r.picks).map((x) => [x[0]])) : { count: {} };
    const marks = phase === 'night' && bad ? tally(living(r).filter((p) => p.d.role === 'mafia' && r.picks[p.id]).flatMap((p) => r.picks[p.id].map((id) => [id]))).count : {};
    const tiles = {};
    for (const p of inGame(r)) {
      const show = over || (!p.d.alive && opt(r, 'reveal')) || (phase === 'night' && bad && p !== me && p.d.role === 'mafia');
      tiles[p.id] = { dead: !p.d.alive, note: show ? ROLES[p.d.role][0] : '', badge: count[p.id] || marks[p.id] || 0 };
    }
    const need = living(r).length, done = living(r).filter((p) => picked(r, p, phase === 'night' ? askFor(r, p).count : 1)).length;
    const mates = bad ? inGame(r).filter((p) => p !== me && p.d.role === 'mafia') : [];
    const t = {
      roles: ['Your secret role', ''], night: [`Night ${d.day}`, alive ? (bad && killsLeft(r) > 1 ? 'Pick two people who die tonight. If the mafia disagree, the most-picked die.' : PROMPT[me.d.role]) : 'You’re out. Don’t give anything away.'],
      day: [`Day ${d.day}`, d.news], vote: ['Who goes?', alive ? 'Tap someone to vote. You can change it until everyone has voted.' : 'You’re out, so you can’t vote.'],
      result: ['The vote is in', d.news], over: [d.winner === 'town' ? 'The town wins' : 'The mafia win', d.news],
    }[phase];
    return {
      title: t[0], sub: t[1], look: { day: 'day', vote: 'vote', result: 'vote', over: d.winner === 'town' ? 'day' : 'vote' }[phase] || 'night',
      card: me.d && { art: me.d.role, name: ROLES[me.d.role][0], help: ROLES[me.d.role][1], bad, extra: mates.length ? `With you: ${names(mates)}` : '' },
      fate: me.d?.fate && { how: me.d.fate, text: over ? 'The game is over. Tap Continue to see who was who.' : 'Stay quiet, and don’t say what you were. You can still watch.' },
      notes: me.d?.notes || [], noNotes: !over && phase !== 'roles' && phase !== 'night' && me.d && 'Nothing here yet. Only the detective learns things at night.', tiles, ask: me.d && askFor(r, me),
      ready: alive && { roles: 'I’m ready', day: 'Ready to vote' }[phase],
      foot: { night: `${done} of ${need} have chosen.`, vote: `${done} of ${need} have voted.`, day: `Voting starts when more than half are ready. ${done} of ${need} so far.` }[phase] || '',
      aloud: { roles: 'Look at your role. Keep it secret.', night: 'Night falls. Everyone, look at your phone and choose.', day: `Good morning. ${d.news}`, vote: 'Time to vote.', result: d.news, over: `${d.news} ${d.winner === 'town' ? 'The town wins!' : 'The mafia win!'}` }[phase],
    };
  },
};
module.exports = game;
