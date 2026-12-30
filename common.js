// Shared helpers for every game.
const { randomInt } = require('crypto');

class GameError extends Error {}
const fail = (msg) => { throw new GameError(msg); };
const SEC = 1000;
const rand = (list) => list[randomInt(list.length)];
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const inGame = (r) => r.players.filter((p) => p.in);
const living = (r) => r.players.filter((p) => p.in && p.d.alive);
const byId = (r, id) => r.players.find((p) => p.id === id);
const names = (ps) => {
  const n = ps.map((p) => p.name);
  return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
};

function setPhase(r, phase, ms) {
  r.phase = phase;
  r.ends = ms ? Date.now() + ms : 0;
  r.picks = {};
  if (r.god) { // a person runs the game: they start the clock, and tell the story before phones show it
    r.suggest = ms || 0;
    r.ends = 0;
    r.hush = !!r.game.hush?.includes(phase);
  }
  r.step++;
}
// How many people are playing. The god, if there is one, isn't.
const size = (r) => (r.phase === 'lobby' ? r.players.length - (r.god ? 1 : 0) : r.n);
// The chosen value of a lobby option, or its default for this many players.
function opt(r, key) {
  const o = r.game.options(size(r)).find((x) => x.key === key);
  if (!o) return 1; // an option this group size doesn't have
  const v = r.opts[r.game.id]?.[key];
  return o.values.includes(v) ? v : o.def;
}
// Picks are always lists of ids. With count > 1, tapping again removes a pick.
function choose(r, me, ask, target) {
  if (!ask) fail('There is nothing to choose right now.');
  if (target === 'skip' && ask.skip) { r.picks[me.id] = ['skip']; return; }
  if (!ask.targets.includes(target)) fail('You can’t pick them.');
  if (ask.count === 1) { r.picks[me.id] = [target]; return; }
  const now = r.picks[me.id] || [];
  r.picks[me.id] = now.includes(target) ? now.filter((x) => x !== target) : [...now, target].slice(-ask.count);
}
const picked = (r, p, count = 1) => (r.picks[p.id] || []).length >= count;
function tally(votes) {
  const count = {};
  for (const [id, weight = 1] of votes) count[id] = (count[id] || 0) + weight;
  const top = Math.max(0, ...Object.values(count));
  return { count, leaders: Object.keys(count).filter((id) => count[id] === top) };
}

module.exports = { GameError, fail, SEC, rand, shuffle, inGame, living, byId, names, setPhase, opt, size, choose, picked, tally };
