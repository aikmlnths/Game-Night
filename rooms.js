// Bomb Swap: two teams, two rooms, three rounds of swapping people.
const { SEC, rand, shuffle, inGame, byId, names, setPhase, opt, choose, picked, tally, fail } = require('./common');

const ROLES = {
  bomber: ['Red', 'Bomber', 'End the last round in the same room as the VIP. Your whole team wins if you do.'],
  vip: ['Blue', 'VIP', 'End the last round in a different room from the Bomber. Your whole team wins if you do.'],
  red: ['Red', 'Red team', 'Get your Bomber into the same room as the VIP by the end.'],
  blue: ['Blue', 'Blue team', 'Keep your VIP away from the Bomber by the end.'],
  redspy: ['Red', 'Red spy', 'You play for red, but your colour screen shows blue.'],
  bluespy: ['Blue', 'Blue spy', 'You play for blue, but your colour screen shows red.'],
  gambler: ['Grey', 'Gambler', 'You’re on no team. In the last round, bet on who wins. You win if you’re right.'],
};
const ROOM = ['Room A', 'Room B'];
const swaps = (n, round) => (n >= 23 ? [4, 3, 2] : n >= 17 ? [3, 2, 1] : n >= 11 ? [2, 1, 1] : [1, 1, 1])[round - 1];
const inRoom = (r, k) => inGame(r).filter((p) => p.d.room === k);
const isCap = (r, p) => r.d.caps[p.d.room] === p.id;

function askFor(r, me) {
  if (r.phase !== 'round') return null;
  const targets = inRoom(r, me.d.room).filter((p) => p !== me).map((p) => p.id);
  return isCap(r, me) ? { count: r.d.k, targets } : { count: 1, targets };
}
function finish(r, winner) {
  r.d.winner = winner;
  r.d.log.at(-1)?.lines.push(winner ? `The Bomber and the VIP ended in ${winner === 'Red' ? 'the same room' : 'different rooms'}. ${winner} wins.` : r.d.off);
  setPhase(r, 'over');
}
function doSwap(r) {
  const log = r.d.log.at(-1);
  const moving = [0, 1].map((k) => {
    const cap = byId(r, r.d.caps[k]);
    const chosen = (r.picks[cap?.id] || []).map((id) => byId(r, id)).filter((p) => p?.d.room === k);
    const rest = shuffle(inRoom(r, k).filter((p) => p !== cap && !chosen.includes(p)));
    const go = [...chosen, ...rest].slice(0, r.d.k);
    log.lines.push(`${cap?.name}, captain of ${ROOM[k]}, sent ${names(go)} to ${ROOM[1 - k]}.${chosen.length < r.d.k ? ' They ran out of time, so the app chose at random.' : ''}`);
    return go;
  });
  moving.forEach((ps, k) => ps.forEach((p) => { p.d.room = 1 - k; }));
  r.d.moving = moving.map((ps) => ps.map((p) => p.id));
  setPhase(r, 'swap', 60 * SEC);
}
const game = {
  id: 'rooms', name: 'Bomb Swap', min: 6, max: 30,
  tagline: 'Two rooms, two teams. Smuggle the bomber in, or keep them out.',
  help: {
    idea: 'You’re secretly red or blue, and split across two rooms. Red wants its Bomber to end up with blue’s VIP. Blue wants to keep them apart.',
    steps: ['Use two rooms, or two far corners. Look at your card, then walk to the room it tells you.',
      'Round: talk to the people in your room. Work out who is on your side. You can tap “Show my colour” or “Show my card” and turn your phone to someone, but you never have to.',
      'Each room has a captain, who picks who gets sent to the other room. To change captain, tap the person you’d rather have. More than half the room has to agree.',
      'When time is up, the people who were picked walk to the other room.',
      'Play three rounds. Each one is shorter, and usually fewer people move.'],
    win: ['Red wins if the Bomber and the VIP are in the same room at the end.', 'Blue wins if they aren’t.'],
    example: ['Round 1: Asha is the Bomber, in Room A. She shows her card to Neel, whose colour screen is red.',
      'Neel tells her the VIP isn’t in Room A, so it must be in Room B. They need the captain to send Asha across.',
      'Round 3: the captain sends Asha to Room B. The VIP is still there, so red wins.'],
    tips: ['Spies show the wrong colour on “Show my colour”. Only the full card is certain.', 'With an odd number of players, one is the Gambler, who bets on the winner in round 3.'],
    now: { roles: 'Press and hold the pad to see your card, walk to your room, then tap “I’m in my room”.', round: 'Talk to people in your room. If you’re the captain, tap who to send away.', swap: 'Check whether you have to move. Tap the button once you’re in the right room.', over: 'The game is over and every card is shown.' },
    roles: [['Cards', Object.entries(ROLES).map(([k, x]) => [x[1], `${x[0]}. ${x[2]}`, k])]],
  },
  options: (n) => [
    { key: 'pace', label: 'Round lengths', values: ['3-2-1', '5-3-2'], def: '3-2-1', unit: ' min' },
    { key: 'spies', label: 'Spies', values: [false, true], def: n >= 10 },
  ],
  start(r) {
    const ps = shuffle(inGame(r)), half = Math.floor(ps.length / 2), roles = ['bomber', 'vip'];
    if (opt(r, 'spies') && half >= 2) roles.push('redspy', 'bluespy');
    while (roles.length < half * 2) roles.push('red', 'blue');
    if (ps.length % 2) roles.push('gambler');
    const dealt = shuffle(roles);
    ps.forEach((p, i) => { p.d = { role: dealt[i], room: i % 2, start: i % 2 }; });
    r.d = { round: 0, k: 0, caps: [0, 1].map((k) => rand(inRoom(r, k)).id), moving: [[], []], winner: null, bet: null, log: [] };
    setPhase(r, 'roles', 90 * SEC);
  },
  advance(r) {
    const { d } = r;
    if (r.phase === 'round') return doSwap(r);
    if (r.phase === 'swap' && d.round === 3) {
      const at = (role) => inGame(r).find((p) => p.d.role === role).d.room;
      return finish(r, at('bomber') === at('vip') ? 'Red' : 'Blue');
    }
    d.round++;
    d.log.push({ round: d.round, lines: [] });
    d.k = swaps(inGame(r).length, d.round);
    setPhase(r, 'round', opt(r, 'pace').split('-')[d.round - 1] * 60 * SEC);
  },
  act(r, me, { target, bet }) {
    if (bet) {
      if (me.d.role !== 'gambler' || r.d.round !== 3 || !['Red', 'Blue'].includes(bet)) fail('You can’t bet now.');
      r.d.bet = bet;
      return;
    }
    if (r.phase === 'roles' || r.phase === 'swap') {
      if (target === 'ready') r.picks[me.id] = ['ready'];
      return game.check(r);
    }
    choose(r, me, askFor(r, me), target);
    if (!isCap(r, me)) game.newCap(r, me.d.room);
  },
  newCap(r, k) {
    const room = inRoom(r, k), votes = room.filter((p) => !isCap(r, p) && r.picks[p.id]).map((p) => [r.picks[p.id][0]]);
    const { count, leaders } = tally(votes);
    if (leaders.length === 1 && leaders[0] !== r.d.caps[k] && count[leaders[0]] > room.length / 2) {
      r.d.caps[k] = leaders[0];
      r.d.log.at(-1)?.lines.push(`${byId(r, leaders[0])?.name} was voted captain of ${ROOM[k]}.`);
      room.forEach((p) => { delete r.picks[p.id]; });
    }
  },
  freeLook: true, // showing your card to people is the game
  hush: ['over'],
  secret: (r, p) => ({ role: `${ROLES[p.d.role][1]}, ${ROOM[p.d.room]}${isCap(r, p) ? ', captain' : ''}`, art: p.d.role, bad: ROLES[p.d.role][0] === 'Red' }),
  godExtra: (r) => ({ log: r.d.log }),
  brief: (r) => (r.phase === 'round' ? `Each captain sends ${r.d.k} to the other room.` : ''),
  check(r) {
    if (r.god) return;
    if (['roles', 'swap'].includes(r.phase) && inGame(r).every((p) => picked(r, p))) game.advance(r);
  },
  left(r, p) {
    if (r.phase === 'over') return;
    if (p.d.role === 'bomber' || p.d.role === 'vip' || [0, 1].some((k) => inRoom(r, k).length < 2)) { r.d.off = `${p.name} left, so this game can’t be finished.`; return finish(r, null); }
    if (r.d.caps[p.d.room] === p.id) r.d.caps[p.d.room] = rand(inRoom(r, p.d.room)).id;
    game.check(r);
  },
  canSkip: (r) => r.phase === 'round' && 'End this round now',
  view(r, me) {
    const { phase, d } = r, over = phase === 'over', role = me.d?.role, my = me.d?.room;
    const tiles = {}, cap = me.d && phase === 'round' && isCap(r, me), votes = {};
    if (phase === 'round' && me.d) for (const p of inRoom(r, my)) if (!isCap(r, p) && r.picks[p.id]) votes[r.picks[p.id][0]] = (votes[r.picks[p.id][0]] || 0) + 1;
    for (const p of inGame(r)) {
      if (!over && me.d && p.d.room !== my) continue;
      tiles[p.id] = { note: over ? `${ROLES[p.d.role][1]}, ${ROOM[p.d.room]}` : !me.d ? ROOM[p.d.room] : d.caps[p.d.room] === p.id ? 'Captain' : '', badge: cap ? 0 : votes[p.id] || 0 };
    }
    const people = (k) => names(d.moving[k].map((id) => byId(r, id)).filter(Boolean));
    const iMove = me.d && d.moving.flat().includes(me.id);
    const captain = me.d && byId(r, d.caps[my]);
    const t = {
      roles: [me.d ? `Go to ${ROOM[my]}` : 'Bomb Swap', 'Look at your card, then walk to your room.'],
      round: [`Round ${d.round} of 3`, !me.d ? '' : cap ? `You’re the captain of ${ROOM[my]}. Pick ${d.k} to send to the other room.` : `You’re in ${ROOM[my]}. ${captain?.name} is captain and will send ${d.k} away. To vote in a new captain, tap them.`],
      swap: [!me.d ? 'Swap rooms' : iMove ? `Walk to ${ROOM[my]}` : 'Stay where you are', `${people(0)} to Room B. ${people(1)} to Room A.`],
      over: [d.winner ? `${d.winner} wins` : 'Game called off', d.off || (d.winner === 'Red' ? 'The Bomber and the VIP ended in the same room.' : 'The VIP got away from the Bomber.')],
    }[phase];
    if (over && d.winner && inGame(r).some((p) => p.d.role === 'gambler')) t[1] += d.bet ? ` The Gambler bet on ${d.bet} and ${d.bet === d.winner ? 'wins too' : 'loses'}.` : ' The Gambler never placed a bet.';
    const colour = role && (role === 'redspy' ? 'Blue' : role === 'bluespy' ? 'Red' : ROLES[role][0]);
    return {
      title: t[0], sub: t[1], round: phase === 'swap' ? `Round ${d.round} of 3` : '', look: phase === 'swap' ? 'day' : over ? (d.winner === 'Red' ? 'vote' : 'night') : 'night',
      card: me.d && { art: role, team: ROLES[role][0], name: ROLES[role][1], help: ROLES[role][2], bad: ROLES[role][0] === 'Red', extra: `Your team: ${ROLES[role][0]}` },
      flash: me.d && !over && { colour, card: ROLES[role][1], team: ROLES[role][0] },
      notes: [], tiles, ask: me.d && askFor(r, me),
      ready: me.d && { roles: 'I’m in my room', swap: 'I’m in the right room' }[phase],
      buttons: role === 'gambler' && d.round === 3 && !over ? ['Red', 'Blue'].map((x) => ({ label: `Bet on ${x}`, send: { bet: x }, on: d.bet === x })) : [],
      foot: phase === 'round' && cap ? 'If you don’t choose in time, people are sent at random.' : '',
      aloud: { roles: 'Look at your card, then go to your room.', round: `Round ${d.round}. Start talking.`, swap: 'Time is up. Check your phone, and swap rooms.', over: d.winner ? `${d.winner} wins!` : 'Game called off.' }[phase],
    };
  },
};
module.exports = game;
