const { SEC, rand, shuffle, inGame, byId, names, setPhase, opt, choose, picked, tally, fail } = require('./common');
const { CATEGORIES } = require('./words');

const imp = (p) => p.d.imposter;
const askFor = (r, me) => (r.phase === 'vote' ? { count: 1, targets: inGame(r).filter((p) => p !== me).map((p) => p.id) } : null);
function finish(r, winner, news) {
  Object.assign(r.d, { winner, news });
  if (r.d.log[0]) r.d.log[0].lines.push(news);
  setPhase(r, 'over');
}
const game = {
  id: 'imposter', name: 'Imposter', min: 3, max: 30,
  tagline: 'Everyone knows the secret word except the imposter. Quick and funny.',
  help: {
    idea: 'Everyone sees the same secret word, except the imposter, who only sees the category. Find the imposter without giving the word away.',
    steps: ['Everyone presses and holds to see the word. The imposter sees “Imposter” and the category.',
      'Go around in the order on the screen. Each person says one word or short clue about the secret word.',
      'Do two laps, or one with a big group. Then argue about whose clue was odd.',
      'Vote for who you think is the imposter. Votes stay hidden until everyone is done.',
      'If you catch an imposter, they get one guess at the word from a list of eight.'],
    win: ['The group wins if an imposter is caught and guesses wrong.', 'The imposter wins if the vote misses or ties, or if they’re caught but guess the word.'],
    example: ['The word is Beach. Neel says “sand”, Sara says “waves” and Asha says “sunny”.',
      'Ravi is the imposter. He only knows the category is Places, so he says “crowded”.',
      'Most people vote for Ravi. He’s caught, looks at the list and guesses Zoo. The group wins.'],
    tips: ['Don’t say the word itself. A clue like “sand” is nearly too easy, so try something only people who know the word would link to it.', 'With 10 or more players there are usually two or more imposters, and they don’t know each other.'],
    now: { roles: 'Press and hold the pad to see your word, then tap “I’m ready”.', talk: 'Say one clue each, in the order shown. Then discuss who sounded unsure. To see your word again, tap “My word”. If there’s a god, they have to allow it.', vote: 'Tap the person you think is the imposter.', guess: 'The caught imposter picks one word from the list. Everyone else, don’t react.', over: 'The game is over. Look for the imposters in the list.' },
  },
  options: (n) => [
    { key: 'imposters', label: 'Imposters', values: [1, 2, 3, 4].slice(0, n >= 18 ? 4 : n >= 10 ? 3 : n >= 7 ? 2 : 1), def: n >= 18 ? 3 : n >= 10 ? 2 : 1 },
    { key: 'minutes', label: 'Talking time', values: [2, 3, 5, 8, 10], def: n >= 18 ? 8 : n > 9 ? 5 : 3, unit: ' min' },
  ],
  start(r) {
    const ps = shuffle(inGame(r)), count = opt(r, 'imposters');
    const used = (r.usedWords ||= []);
    const pool = Object.entries(CATEGORIES).flatMap(([c, ws]) => ws.map((w) => [c, w]));
    const [cat, word] = rand(pool.filter(([, w]) => !used.includes(w)));
    used.push(word);
    if (used.length > pool.length / 2) used.shift();
    ps.forEach((p, i) => { p.d = { imposter: i < count }; });
    const options = shuffle([word, ...shuffle(CATEGORIES[cat].filter((w) => w !== word)).slice(0, 7)]);
    r.d = { cat, word, options, order: shuffle(ps).map((p) => p.id), caught: null, winner: null, news: '', log: [] };
    setPhase(r, 'roles', 45 * SEC);
  },
  advance(r) {
    const { d } = r;
    if (r.phase === 'roles') return setPhase(r, 'talk', opt(r, 'minutes') * 60 * SEC);
    if (r.phase === 'talk') return setPhase(r, 'vote', 60 * SEC);
    if (r.phase === 'guess') return finish(r, 'crew', `${byId(r, d.caught)?.name} ran out of time to guess.`);
    if (r.phase !== 'vote') return;
    const { leaders, count } = tally(Object.values(r.picks).map((x) => [x[0]]));
    const by = (id) => names(inGame(r).filter((p) => r.picks[p.id]?.[0] === id));
    d.log = [{ title: 'The vote', lines: Object.keys(count).sort((a, b) => count[b] - count[a]).map((id) => `${byId(r, id)?.name} got ${count[id]} vote${count[id] === 1 ? '' : 's'}, from ${by(id)}.`) }];
    const out = leaders.length === 1 ? byId(r, leaders[0]) : null;
    if (!out) finish(r, 'imposter', 'The vote was tied, so the imposter got away.');
    else if (!imp(out)) finish(r, 'imposter', `You voted out ${out.name}, who knew the word.`);
    else { d.caught = out.id; setPhase(r, 'guess', 45 * SEC); }
  },
  act(r, me, { target, guess }) {
    if (r.phase === 'guess') {
      if (me.id !== r.d.caught || !r.d.options.includes(guess)) fail('Only the caught imposter can guess.');
      return guess === r.d.word ? finish(r, 'imposter', `${me.name} was caught, but guessed the word.`)
        : finish(r, 'crew', `${me.name} was caught and guessed ${guess}.`);
    }
    if (r.phase === 'vote') choose(r, me, askFor(r, me), target);
    else if (target === 'ready') r.picks[me.id] = ['ready'];
    game.check(r);
  },
  hush: ['guess', 'over'],
  secret: (r, p) => ({ role: imp(p) ? 'Imposter' : 'Knows the word', art: imp(p) ? 'imposter' : 'word', bad: imp(p) }),
  godExtra: (r) => ({ log: r.d.log }),
  brief: (r) => `The word is ${r.d.word}. Category: ${r.d.cat}.`,
  check(r) {
    if (r.god) return;
    const ps = inGame(r), done = ps.filter((p) => picked(r, p)).length;
    if (r.phase === 'talk' ? done > ps.length / 2 : ['roles', 'vote'].includes(r.phase) && done >= ps.length) game.advance(r);
  },
  left(r, p) {
    if (r.phase === 'over') return;
    if (!inGame(r).some(imp) || r.d.caught === p.id) finish(r, 'crew', `${p.name}, an imposter, left the game.`);
    else if (inGame(r).length < 3) finish(r, 'imposter', 'Too few people are left.');
    else game.check(r);
  },
  canSkip: (r) => r.phase === 'talk' && 'Start the vote now',
  view(r, me) {
    const { phase, d } = r, ps = inGame(r), over = phase === 'over', tiles = {};
    for (const p of ps) tiles[p.id] = { note: over && imp(p) ? 'Imposter' : p.id === d.caught ? 'caught' : '', badge: 0 };
    const done = ps.filter((p) => picked(r, p)).length, mine = me.id === d.caught;
    const order = d.order.map((id) => byId(r, id)).filter(Boolean);
    const count = ps.filter(imp).length;
    const t = {
      roles: ['Your secret word', ''], talk: [`${order[0]?.name} starts`, `One clue each, in this order. ${ps.length > 14 ? 'One lap is enough' : 'Do two laps'}, then argue.`],
      vote: ['Who’s the imposter?', 'Tap someone to vote. Votes stay hidden until everyone is done.'],
      guess: [mine ? 'You’re caught' : `Caught: ${byId(r, d.caught)?.name}`, mine ? 'Guess the word and you still win.' : 'They get one guess at the word.'],
      over: [d.winner === 'crew' ? 'The imposter loses' : 'The imposter wins', `${d.news} The word was ${d.word}.`],
    }[phase];
    return {
      title: t[0], sub: t[1], look: { talk: 'day', vote: 'vote', guess: 'vote', over: d.winner === 'crew' ? 'day' : 'vote' }[phase] || 'night',
      card: me.d && (imp(me) ? { art: 'imposter', name: 'Imposter', tiny: `Category: ${d.cat}. Imposters: ${count}.` }
        : { art: 'word', name: d.word, tiny: `Category: ${d.cat}. Imposters: ${count}.` }),
      cardLabel: 'word',
      notes: [], tiles, order: phase === 'talk' ? order.map((p) => p.name) : null, ask: me.d && askFor(r, me),
      ready: me.d && { roles: 'I’m ready', talk: 'Ready to vote' }[phase],
      buttons: phase === 'guess' && mine ? d.options.map((w) => ({ label: w, send: { guess: w } })) : [],
      foot: { talk: `Voting starts when more than half are ready. ${done} of ${ps.length} so far.`, vote: `${done} of ${ps.length} have voted.` }[phase] || '',
      aloud: { roles: 'Look at your word. Keep it secret.', talk: `${order[0]?.name} starts. One clue each.`, vote: 'Time to vote.', guess: `${byId(r, d.caught)?.name} is an imposter! One guess at the word.`, over: `${d.news} The word was ${d.word}.` }[phase],
    };
  },
};
module.exports = game;
