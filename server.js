// Game Night: party games played through a link. No dependencies: run `node server.js`.
// Rooms live in memory, so a restart ends any game in progress.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { randomInt, randomUUID } = require('crypto');
const { GameError, fail, byId, setPhase, opt, size, rand, SEC } = require('./common');

const FACES = require('./faces');
// To add a game, write a file like the others and list it here.
const GAMES = ['lantern', 'rooms', 'imposter', 'grid', 'mafia'].map((id) => require(`./${id}`));
const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 30;
const MAX_ROOMS = 2000;
const ROOM_TTL = 3 * 60 * 60 * SEC;
const FONT = 'font/woff2';
const FILES = { '/fonts/title.woff2': ['title.woff2', FONT], '/fonts/body.woff2': ['body.woff2', FONT], '/icons.js': ['icons.js', 'text/javascript; charset=utf-8'], '/faces.js': ['faces.js', 'text/javascript; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'] };
const GOD = {
  idea: 'You don’t play. You run the game from your phone, see every secret and tell the story.',
  steps: ['In the lobby, the host picks you under “God”.', 'Read out the line at the top of your screen, or say it in your own words.', 'The list shows every player’s role and what they’ve picked. A green tick means they’re done.', 'In Mafia, you wake each role in turn at night. When the detective checks someone, their phone shows the answer, and yours shows who was checked and what the detective now knows.', 'Tap the big button at the bottom to move on, such as “End the night” or “Call the vote”. Nothing moves until you do.', 'When something is revealed, only you see it at first. Tell the story, then tap “Show it on every phone”.', 'Under the script is a log of each round: who was chosen, who was checked, and what happened. Earlier rounds stay there too.', 'Start a timer whenever you like. When it runs out, every phone says so, but the game waits for you.'],
  tips: ['After the start, players have to ask you to see their role or word again. In Bomb Swap they don’t, because showing cards is part of the game. Tap Allow or No at the top of your screen.', 'Keep your screen hidden. It shows everyone’s role.', 'If you have to go, tap Leave. The app takes over and the game carries on.'],
};
// The guides behind the question mark, sent once as a script rather than with every update.
const HELP = `window.HELP = ${JSON.stringify({ god: GOD, games: GAMES.map((g) => ({ id: g.id, name: g.name, min: g.min, max: g.max, ...g.help })) })};`;
const rooms = new Map();

function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do code = Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('');
  while (rooms.has(code));
  return code;
}
const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 14);
const online = (p) => Date.now() - p.seen < 12 * SEC;
const playing = (r) => r.phase !== 'lobby';
function passHost(r) {
  const next = r.players.find(online) || r.players[0];
  if (next) r.host = next.id;
}
const hostOnly = (r, me) => { if (r.host !== me.id) fail('Only the host can do that.'); };
const lobbyOnly = (r) => { if (playing(r)) fail('A game is already running.'); };

function channels(r, me) {
  if (playing(r) && me.id === r.god) return { read: ['town', 'team', 'out'], write: 'town' };
  if (!playing(r) || r.phase === 'over') return { read: ['town'], write: 'town' };
  return (me.in && r.game.channels?.(r, me)) || { read: [], write: null };
}
// What the god's main button does in each phase.
const NEXT = { roles: 'Start the game', night: 'End the night', day: 'Call the vote', talk: 'Call the vote', vote: 'Close the vote', result: 'Start the night', round: 'End the round', swap: 'Everyone has moved', guess: 'End the guessing', clue: 'Skip this turn' };
function godView(r) {
  const word = (x) => (typeof x === 'number' ? r.d.cells[x].w : x === 'ready' ? 'Ready' : x === 'skip' ? 'No vote' : byId(r, x)?.name);
  const list = r.players.filter((p) => p.in).map((p) => {
    const g = r.game.view(r, p), picks = r.picks[p.id] || [];
    const at = r.game.turnOf?.(r, p); // whose turn it is at night, and whether they've chosen
    const asked = at || g.ready || (g.ask && r.phase !== 'round');
    const need = g.ready ? 1 : Math.min(g.ask?.count || 0, g.ask?.targets.length || 0);
    return { id: p.id, ...r.game.secret(r, p), pick: picks.map(word).filter(Boolean).join(', '), wait: at ? at === 'wait' : !!asked && picks.length < need && picks[0] !== 'skip', asked: !!asked };
  });
  const g = r.game.view(r, { id: 'god', in: false, d: null });
  return { title: r.phase === 'roles' ? 'Roles are out' : r.phase === 'night' ? 'Night' : g.title, round: g.round, look: g.look, sub: '', score: g.score, cells: r.d.cells && r.phase !== 'roles' ? r.d.cells.map((c) => ({ w: c.w, open: c.open, kind: c.kind, marks: [] })) : null,
    god: { script: g.aloud || '', brief: r.game.brief?.(r) || '', list, next: NEXT[r.phase] || null, ...r.game.godExtra?.(r), asks: Object.keys(r.asks).filter((id) => lookState(r, id) === 'wait').map((id) => ({ id, name: byId(r, id)?.name })).filter((x) => x.name), hush: r.hush, suggest: r.suggest, clock: r.ends > 0 } };
}
// With a god, a player who wants to see their role again needs the god's yes. It lasts 30 seconds.
const lookState = (r, id) => { const a = r.asks[id]; return !a || Date.now() > a.until ? 'none' : a.state; };
function gameView(r, me) {
  if (me.id === r.god) return godView(r);
  const g = r.game.view(r, me);
  if (r.god && r.hush) return { title: 'Phones down', sub: `Listen to ${byId(r, r.god).name}.`, look: 'night', hideTown: true, hush: true };
  if (r.god && g.card && !r.game.freeLook && !['roles', 'over'].includes(r.phase)) {
    g.askLook = lookState(r, me.id);
    if (g.askLook !== 'ok') g.card = null;
  }
  if (r.god && ['day', 'talk'].includes(r.phase)) g.foot = `${byId(r, r.god).name} will call the vote.`;
  return g;
}
// Everything one player is allowed to see. Secrets of others never leave the server.
function view(r, me) {
  const g = playing(r) ? gameView(r, me) : null;
  const ch = r.hush && me.id !== r.god ? { read: [], write: null } : channels(r, me), n = size(r), host = r.host === me.id;
  return {
    code: r.code, step: r.step, phase: r.phase, gameNo: r.gameNo, host: r.host, god: r.god, count: n,
    left: r.ends && !g?.noClock ? Math.max(0, r.ends - Date.now()) : null,
    me: { id: me.id, name: me.name, in: me.in, pick: r.picks[me.id] || [] },
    players: r.players.map((p) => ({ id: p.id, name: p.name, look: p.look, online: online(p), in: p.in })),
    game: { id: r.game.id, name: r.game.name, min: r.game.min, max: r.game.max },
    games: playing(r) ? null : GAMES.map(({ id, name, tagline, min, max }) => ({ id, name, tagline, min, max })),
    options: playing(r) ? null : r.game.options(n).map(({ key, label, unit = '' }) => { const v = opt(r, key); return { key, label, value: v, text: typeof v === 'boolean' ? (v ? 'On' : 'Off') : v + unit }; }),
    skip: (host && !r.god && playing(r) && r.phase !== 'over' && r.game.canSkip(r)) || null,
    g,
    chat: r.chat.filter((c) => ch.read.includes(c.to)).slice(-60),
    say: ch.write,
    quiet: !!(me.in && r.phase === 'night' && !r.hush && r.game.channels && r.game.nightChat !== false && me.d.alive && !ch.write), // shows a closed chat, so mafia phones don't stand out
  };
}
function addPlayer(r, name, want) {
  name = cleanName(name) || fail('Type your name first.');
  if (r.players.length >= MAX_PLAYERS) fail('This room is full.');
  if (r.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) fail('That name is taken. Try another.');
  const free = FACES.map((_, i) => i).filter((i) => !r.players.some((p) => p.look === i));
  const look = free.includes(want) ? want : rand(free); // the one they used last time, if it's free
  const p = { look, id: randomUUID().slice(0, 8), token: randomUUID(), name, in: false, d: null, seen: Date.now() };
  r.players.push(p);
  return p;
}
function toLobby(r) {
  r.players.forEach((p) => { p.in = false; p.d = null; });
  r.d = {};
  r.hush = false;
  r.asks = {};
  r.chat = [];
  setPhase(r, 'lobby');
}

// With no god, the app runs the game again from where it is.
function dropGod(r) {
  r.god = null;
  if (!playing(r)) return;
  r.hush = false;
  r.step++;
  if (r.phase === 'over') return;
  r.ends = Date.now() + (r.suggest || 60 * SEC);
  r.game.check(r);
}
const actions = {
  state() {},
  game(r, me, { id }) {
    hostOnly(r, me); lobbyOnly(r);
    r.game = GAMES.find((g) => g.id === id) || fail('No such game.');
  },
  option(r, me, { key, dir }) {
    hostOnly(r, me); lobbyOnly(r);
    const o = r.game.options(size(r)).find((x) => x.key === key) || fail('No such option.');
    const at = o.values.indexOf(opt(r, key)) + (dir < 0 ? -1 : 1);
    const next = typeof o.def === 'boolean' ? !opt(r, key) : o.values[Math.max(0, Math.min(o.values.length - 1, at))];
    (r.opts[r.game.id] ||= {})[key] = next;
  },
  look(r, me, { look }) { // choose a character nobody else has
    lobbyOnly(r);
    if (!FACES[look]) fail('No such character.');
    const by = r.players.find((p) => p.look === look && p !== me);
    if (by) fail(`${by.name} already has that one.`);
    me.look = look;
  },
  host(r, me, { target }) { // hand the room to someone else
    hostOnly(r, me);
    r.host = (byId(r, target) || fail('They’ve left.')).id;
  },
  start(r, me) {
    hostOnly(r, me); lobbyOnly(r);
    const n = size(r), { min, max, name } = r.game;
    if (n < min || n > max) fail(`${name} needs ${min} to ${max} players.`);
    r.players.forEach((p) => { p.in = p.id !== r.god; });
    r.n = n;
    r.gameNo++;
    r.asks = {};
    r.chat = [];
    r.game.start(r);
  },
  act(r, me, body) {
    if (body.step !== r.step || !playing(r) || r.phase === 'over' || r.hush) return; // tap from a phase that has ended
    if (!me.in) fail('You’re watching this game.');
    r.game.act(r, me, body);
  },
  god(r, me, { target }) { // choose who runs the game, or hand it back to the app
    hostOnly(r, me);
    if (!target) return dropGod(r);
    lobbyOnly(r);
    r.god = (byId(r, target) || fail('They’ve left.')).id;
  },
  next(r, me, { step }) {
    if (me.id !== r.god) fail('Only the god can do that.');
    if (step !== r.step || !playing(r)) return;
    if (r.hush) { r.hush = false; r.step++; } else if (r.phase !== 'over') r.game.advance(r);
  },
  look_ask(r, me) {
    if (!r.god || !me.in || !playing(r) || r.phase === 'over') return;
    if (lookState(r, me.id) !== 'ok') r.asks[me.id] = { state: 'wait', until: Date.now() + 120 * SEC };
  },
  look_answer(r, me, { target, yes }) {
    if (me.id !== r.god) fail('Only the god can do that.');
    if (r.asks[target]) r.asks[target] = { state: yes ? 'ok' : 'no', until: Date.now() + (yes ? 30 : 5) * SEC };
  },
  look_done(r, me) { if (lookState(r, me.id) === 'ok') delete r.asks[me.id]; },
  clock(r, me, { set, add }) {
    if (me.id !== r.god) fail('Only the god can do that.');
    if (!playing(r)) return;
    if (set === 0) r.ends = 0;
    else if (set) r.ends = Date.now() + Math.min(60, Math.max(1, Number(set) || 1)) * 60 * SEC;
    else if (add && r.ends) r.ends = Math.max(Date.now(), r.ends) + 60 * SEC;
  },
  skip(r, me, { step }) {
    hostOnly(r, me);
    if (step === r.step && playing(r) && r.game.canSkip(r)) r.game.advance(r);
  },
  lobby(r, me) { if (me.id !== r.god) hostOnly(r, me); if (playing(r)) toLobby(r); },
  chat(r, me, { text }) {
    const to = channels(r, me).write || fail('You can’t chat right now.');
    text = String(text ?? '').trim().slice(0, 200);
    if (!text) return;
    if (Date.now() - (me.lastChat || 0) < 500) fail('Slow down a little.');
    me.lastChat = Date.now();
    r.chat.push({ n: ++r.chatN, name: me.name, to, text });
    if (r.chat.length > 300) r.chat.shift();
  },
  kick(r, me, { target }) {
    hostOnly(r, me); lobbyOnly(r);
    if (target === me.id) return;
    r.players = r.players.filter((p) => p.id !== target);
    if (r.god === target) r.god = null;
  },
  leave(r, me, { host }) {
    r.players = r.players.filter((p) => p !== me);
    delete r.picks[me.id];
    for (const id of Object.keys(r.picks)) if (r.picks[id].includes(me.id)) delete r.picks[id];
    if (r.host === me.id) { // the host names who takes over; otherwise anyone who is here
      if (byId(r, host)) r.host = host; else passHost(r);
    }
    if (r.god === me.id && r.players.length) dropGod(r);
    if (!r.players.length) rooms.delete(r.code);
    else if (me.in && playing(r) && r.phase !== 'over') {
      if (r.players.some((p) => p.in)) r.game.left(r, me); else toLobby(r);
    }
    return { left: true };
  },
};

function handle(body) {
  const { action, token } = body;
  if (action === 'create') {
    if (rooms.size >= MAX_ROOMS) fail('The server is full. Try again later.');
    const r = { code: newCode(), players: [], host: null, god: null, asks: {}, hush: false, n: 0, gameNo: 0, suggest: 0, game: GAMES[0], opts: {}, d: {}, step: 0, phase: 'lobby', ends: 0, picks: {}, chat: [], chatN: 0, touched: Date.now() };
    const me = addPlayer(r, body.name, body.look);
    r.host = me.id;
    rooms.set(r.code, r);
    return { token: me.token, state: view(r, me) };
  }
  const r = rooms.get(String(body.code ?? '').toUpperCase());
  if (!r) return { error: 'No room with that code. It may have ended.', gone: true };
  r.touched = Date.now();
  if (action === 'join') {
    const me = addPlayer(r, body.name, body.look);
    return { token: me.token, state: view(r, me) };
  }
  const me = r.players.find((p) => p.token === token);
  if (!me) return { error: 'You’re not in this room.', gone: true };
  me.seen = Date.now();
  if (!Object.hasOwn(actions, action)) fail('Unknown action.');
  return actions[action](r, me, body) || { state: view(r, me) };
}

setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    if (now - r.touched > ROOM_TTL) { rooms.delete(r.code); continue; }
    try { if (r.ends && now >= r.ends && !r.god) r.game.advance(r); } catch (e) { console.error(e); toLobby(r); }
    const host = byId(r, r.host);
    if (!host || now - host.seen > 45 * SEC) passHost(r);
  }
}, 500);

const server = http.createServer((req, res) => {
  const send = (status, type, data) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(data);
  };
  const json = (status, data) => send(status, 'application/json', JSON.stringify(data));
  const url = req.url.split('?')[0];
  if (req.method === 'POST' && url === '/api') {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (d) => { raw += d; if (raw.length > 4000) req.destroy(); });
    req.on('end', () => {
      try {
        const body = JSON.parse(raw);
        if (!body || typeof body !== 'object') fail('Bad request.');
        json(200, handle(body));
      } catch (e) {
        if (e instanceof GameError) return json(200, { error: e.message });
        if (e instanceof SyntaxError) return json(400, { error: 'Bad request.' });
        console.error(e);
        json(500, { error: 'Something went wrong on the server.' });
      }
    });
  } else if (req.method !== 'GET') send(405, 'text/plain', 'Not allowed');
  else if (url === '/help.js') send(200, 'text/javascript; charset=utf-8', HELP);
  else if (url === '/health') send(200, 'text/plain', 'ok');
  else if (Object.hasOwn(FILES, url)) send(200, FILES[url][1], fs.readFileSync(path.join(__dirname, FILES[url][0])));
  else if (/^\/([a-z]{4})?$/i.test(url)) send(200, 'text/html; charset=utf-8', fs.readFileSync(path.join(__dirname, 'index.html')));
  else send(404, 'text/plain', 'Not found');
});
server.listen(PORT, () => {
  console.log(`Game Night is running.\n  On this computer: http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces()))
    for (const n of list) if (n.family === 'IPv4' && !n.internal) console.log(`  Phones on same Wi-Fi: http://${n.address}:${PORT}`);
});
