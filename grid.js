// Clue Grid: one-word clues, two teams, twenty words.
const { SEC, shuffle, inGame, byId, names, setPhase, opt, picked, fail } = require('./common');
const { GRID } = require('./words');

const other = (t) => (t === 'Red' ? 'Blue' : 'Red');
const team = (r, t) => inGame(r).filter((p) => p.d.team === t);
const leftFor = (r, t) => r.d.cells.filter((c) => c.kind === t && !c.open).length;
function finish(r, winner, news) {
  Object.assign(r.d, { winner, news });
  r.d.log.at(-1)?.lines.push(news);
  setPhase(r, 'over');
}
function turn(r, t, news) {
  if (/ran out|stopped/.test(news)) r.d.log.at(-1)?.lines.push(news === 'Time ran out.' ? `${r.d.turn} ran out of time.` : news);
  Object.assign(r.d, { turn: t, clue: null, news });
  if (++r.d.turns % 2) r.d.log.push({ round: (r.d.turns + 1) / 2, lines: [] }); // both teams have a turn in each round
  setPhase(r, 'clue', opt(r, 'minutes') * 60 * SEC);
}
const game = {
  id: 'grid', name: 'Clue Grid', min: 4, max: 30,
  tagline: 'Two teams, one-word clues. Find your words before they find theirs.',
  help: {
    idea: 'There are 20 words on the grid. Some belong to red, some to blue. Captains know which, and give one-word clues so their team can find them first.',
    steps: ['You’re put in red or blue. Sit with your team. Each team has a captain. Captains press and hold a pad to see whose words are whose, and let go to hide it.',
      'The captain types one word and a number, such as “river, 2”. It means two of your words fit “river”.',
      'The team talks it over. Tap a word to suggest it, then tap “Open” to choose it.',
      'If it’s yours, keep going. You can open up to one more word than the number.',
      'If it’s nobody’s word or the other team’s, your turn ends. Tap “End turn” to stop early.'],
    win: ['The first team to open all of its words wins.', 'If you open the bomb, your team loses on the spot.'],
    example: ['Red’s words include Shark and Bank. The red captain types “river, 2”.',
      'The team opens Shark. It’s red, so they carry on.',
      'Someone suggests Bridge. They open it, but it’s a blue word. That helps blue, and red’s turn is over.'],
    tips: ['Captains can’t give hints with their face, hands or extra words.', 'The clue can’t be a word that’s still on the grid.'],
    now: { roles: 'Find your team, then tap the button.', clue: 'The captain whose turn it is holds the pad to see their words, then types a clue. Everyone else waits.', guess: 'The team whose turn it is talks, taps a word and opens it.', over: 'The game is over and the whole grid is shown.' },
  },
  options: () => [{ key: 'minutes', label: 'Time per turn', values: [1, 2, 3, 5], def: 3, unit: ' min' }],
  start(r) {
    const ps = shuffle(inGame(r)), first = shuffle(['Red', 'Blue'])[0];
    ps.forEach((p, i) => { p.d = { team: i % 2 ? 'Blue' : 'Red', cap: i < 2 }; });
    const kinds = shuffle([...Array(7).fill(first), ...Array(6).fill(other(first)), ...Array(6).fill('none'), 'bomb']);
    const used = (r.usedGrid ||= []);
    if (used.length > GRID.length - 40) used.length = 0;
    const words = shuffle(GRID.filter((w) => !used.includes(w))).slice(0, 20);
    used.push(...words);
    r.d = { cells: words.map((w, i) => ({ w, kind: kinds[i], open: false })), turn: first, clue: null, news: '', winner: null, turns: 0, log: [] };
    setPhase(r, 'roles', 60 * SEC);
  },
  advance(r) {
    if (r.phase === 'roles') turn(r, r.d.turn, '');
    else if (r.phase === 'clue' || r.phase === 'guess') turn(r, other(r.d.turn), 'Time ran out.');
  },
  act(r, me, m) {
    const { d } = r, mine = me.d.team === d.turn;
    if (r.phase === 'roles') { if (m.target === 'ready') r.picks[me.id] = ['ready']; return game.check(r); }
    if (r.phase === 'clue') {
      if (!mine || !me.d.cap) fail('Only this team’s captain can give a clue.');
      const word = String(m.clue ?? '').trim().slice(0, 24), number = Number(m.number);
      if (!word || /\s/.test(word)) fail('The clue must be one word.');
      if (d.cells.some((c) => !c.open && c.w.toLowerCase() === word.toLowerCase())) fail('That word is on the grid.');
      if (!Number.isInteger(number) || number < 1 || number > 7) fail('Pick a number from 1 to 7.');
      d.clue = { word, number };
      d.guesses = number + 1;
      d.log.at(-1).lines.push(`${me.name} gave ${d.turn} the clue “${word}, ${number}”.`);
      d.news = '';
      return setPhase(r, 'guess', opt(r, 'minutes') * 60 * SEC);
    }
    if (r.phase !== 'guess') return;
    if (!mine || me.d.cap) fail('It’s not your turn to guess.');
    if (m.pass) return turn(r, other(d.turn), `${d.turn} stopped guessing.`);
    const cell = d.cells[m.cell];
    if (!cell || cell.open) return;
    if (!m.open) { r.picks[me.id] = r.picks[me.id]?.[0] === m.cell ? [] : [m.cell]; return; }
    cell.open = true;
    d.log.at(-1).lines.push(`${d.turn} opened ${cell.w}: ${cell.kind === d.turn ? 'right' : cell.kind === 'bomb' ? 'the bomb' : cell.kind === 'none' ? 'nobody’s word' : `${cell.kind}’s word`}.`);
    for (const id of Object.keys(r.picks)) if (r.picks[id][0] === m.cell) delete r.picks[id];
    if (cell.kind === 'bomb') return finish(r, other(d.turn), `${d.turn} opened ${cell.w}, and it was the bomb.`);
    for (const t of ['Red', 'Blue']) if (!leftFor(r, t)) return finish(r, t, `${t} found all their words.`);
    if (cell.kind !== d.turn) return turn(r, other(d.turn), `${cell.w} was ${cell.kind === 'none' ? 'nobody’s' : `${cell.kind}’s`} word.`);
    if (--d.guesses === 0) return turn(r, other(d.turn), `${d.turn} used every guess.`);
    d.news = `${cell.w} is right. ${d.guesses} guess${d.guesses === 1 ? '' : 'es'} left.`;
  },
  secret: (r, p) => ({ role: `${p.d.team}${p.d.cap ? ' captain' : ''}`, art: p.d.team.toLowerCase(), bad: p.d.team === 'Red' }),
  godExtra: (r) => ({ log: r.d.log }),
  check(r) { if (!r.god && r.phase === 'roles' && inGame(r).every((p) => picked(r, p))) game.advance(r); },
  left(r, p) {
    if (r.phase === 'over') return;
    const mates = team(r, p.d.team);
    if (mates.length < 2) return finish(r, other(p.d.team), `${p.d.team} doesn’t have enough players left.`);
    if (p.d.cap) mates[0].d.cap = true;
    game.check(r);
  },
  canSkip: (r) => (r.phase === 'clue' || r.phase === 'guess') && 'Skip this turn',
  view(r, me) {
    const { phase, d } = r, over = phase === 'over', mine = me.d?.team === d.turn, cap = me.d?.cap;
    const caps = (t) => team(r, t).find((p) => p.d.cap)?.name, tiles = {};
    for (const p of inGame(r)) tiles[p.id] = { note: `${p.d.team}${p.d.cap ? ' captain' : ''}`, badge: 0 };
    const giving = phase === 'clue' && mine && cap, guessing = phase === 'guess' && mine && !cap;
    const clue = d.clue && `${d.clue.word}, ${d.clue.number}`;
    const t = {
      roles: [me.d ? `You’re ${me.d.team}` : 'Clue Grid', me.d ? (cap ? 'You’re the captain. Only you and the other captain can see whose words are whose. Press and hold to look.' : `${caps(me.d.team)} is your captain. Sit with your team.`) : ''],
      clue: [giving ? 'Give a clue' : `${d.turn}’s turn`, giving ? 'Say it out loud too. No other hints.' : `Waiting for ${caps(d.turn)} to give a clue.`],
      guess: [clue, guessing ? 'Talk it over. Tap a word to suggest it, then open it.' : `${d.turn} is guessing.`],
      over: [`${d.winner} wins`, d.news],
    }[phase];
    const marks = {};
    if (phase === 'guess') for (const p of team(r, d.turn)) { const c = r.picks[p.id]?.[0]; if (c != null) (marks[c] ||= []).push(p.name); }
    return {
      title: t[0], sub: t[1], round: over || !d.turns ? '' : `Round ${Math.ceil(d.turns / 2)}`, mask: !!cap && !over, look: phase === 'roles' ? 'night' : over ? (d.winner === 'Red' ? 'vote' : 'night') : 'day',
      notes: d.news && !over ? [d.news] : [], tiles, hideTown: phase === 'clue' || phase === 'guess',
      score: phase !== 'roles' && { Red: leftFor(r, 'Red'), Blue: leftFor(r, 'Blue') },
      cells: phase === 'roles' ? null : d.cells.map((c, i) => ({ w: c.w, open: c.open, kind: c.open || cap || over ? c.kind : null, marks: marks[i] || [] })),
      giving, guessing, ready: phase === 'roles' && me.d && 'I’m with my team',
      foot: '', aloud: { roles: 'Two teams. Check your phone and sit with your team.', clue: `${d.news} ${d.turn}’s turn.`, guess: `The clue is ${clue}.`, over: `${d.news} ${d.winner} wins!` }[phase],
    };
  },
};
module.exports = game;
