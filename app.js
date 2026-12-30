// The page every phone opens. The server decides what each player sees; this draws it.
{
const $ = (id) => document.getElementById(id);
const app = $('app');
let late = false, S = null, last = '', token = null, code = '', deadline = 0, shown = false, seen = false, busy = false, timer = 0, misses = 0, epoch = 0, loud = false;

/* ---------- small helpers ---------- */
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') e.onclick = v;
    else if (k === 'html') e.innerHTML = v; // only used with the fixed drawings below
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat(Infinity).filter((x) => x != null && x !== false && x !== ''));
  return e;
}
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3000);
}
function speak(text) {
  try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } catch {}
}

/* ---------- drawings ---------- */
const icon = (k) => `<svg class="ico" viewBox="0 0 512 512" aria-hidden="true">${ICONS[k] || ICONS.back}</svg>`;
const BG = ['#ff8a5c', '#2fb7a3', '#f2b632', '#5b8def', '#e4577b', '#8e63d2', '#4aa95a', '#d9793a'];
const SKIN = ['#f3c7a0', '#c98a5b', '#8f5a3a', '#e0a878', '#6d432c', '#b97a4e'];
const HAIR = ['#2a1a1a', '#4b2a1c', '#1c1c2a', '#7a3b1d', '#3a2430', '#a3602c'];
const SHIRT = ['#fff0e0', '#3b2a5c', '#c8324a', '#1f5f7a', '#ffd35c', '#2c3a4f', '#7fd0c0'];
// A cartoon player. The same number always gives the same character.
function avatar(n, mood) {
  const skin = SKIN[(n * 5 + 1) % 6], hair = HAIR[(n * 7) % 6], shirt = SHIRT[(n * 3 + 2) % 7], style = n % 8, bg = BG[(n * 3 + (n >> 3)) % 8];
  const back = { 1: '<path d="M24 46q0-28 26-28t26 28v34H24z"/>', 5: '<path d="M25 44q0-25 25-25t25 25v20q-6 6-12 4H37q-6 2-12-4z"/>', 7: '<path d="M66 28q20 4 14 38-2 8-8 4 4-20-8-30z"/>' }[style] || '';
  const top = ['<path d="M28 44q-2-26 22-26t22 26q-5-3-6-11-14 5-30 0-3 8-8 11z"/>',
    '<path d="M28 48q0-29 22-29t22 29q-10-4-14-15-10 12-30 15z"/>',
    '<circle cx="50" cy="13" r="9"/><path d="M28 43q0-24 22-24t22 24q-22-14-44 0z"/>',
    '<circle cx="32" cy="32" r="9"/><circle cx="41" cy="23" r="10"/><circle cx="54" cy="21" r="10"/><circle cx="66" cy="28" r="9"/><circle cx="71" cy="39" r="6"/><circle cx="28" cy="42" r="6"/>',
    '<path d="M28 44q-2-22 22-22t22 22z"/><path fill="#c8324a" d="M27 37q0-22 23-22t23 22z"/><path fill="#8f1f33" d="M27 34h52q4 5-2 7H27z"/>',
    '<path d="M28 45q0-26 22-26t22 26q-4-10-8-12-14 6-28 0-6 4-8 12z"/>',
    '<path fill="#2c5f7a" d="M27 40q-2-26 23-26t23 26z"/><path fill="#1d4459" d="M25 34h50v9H25z"/><circle fill="#ffd35c" cx="50" cy="12" r="5"/>',
    '<path d="M28 43q0-24 22-24t22 24q-14-6-20-14-6 10-24 14z"/>'][style];
  const eyes = mood === 'out' ? '<path d="m37 45 7 7m0-7-7 7m19-7 7 7m0-7-7 7" stroke="#2a1420" stroke-width="3" stroke-linecap="round"/>'
    : mood === 'sleep' ? '<path d="M36 48q4 4 8 0m12 0q4 4 8 0" stroke="#2a1420" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    : '<g fill="#fff"><ellipse cx="41" cy="48" rx="5" ry="5.5"/><ellipse cx="59" cy="48" rx="5" ry="5.5"/></g><g fill="#2a1420"><circle cx="42" cy="49" r="2.9"/><circle cx="60" cy="49" r="2.9"/></g>';
  const mouth = mood === 'out' ? '<path d="M44 64q6-5 12 0" stroke="#2a1420" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    : n % 3 === 1 ? '<path d="M42 60q8 11 16 0z" fill="#7a1f2e"/><path d="M44 60h12l-1 2.5H45z" fill="#fff"/>' : '<path d="M43 61q7 6 14 0" stroke="#2a1420" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  const beard = n % 5 === 3 && [0, 3, 4, 6].includes(style) ? `<path fill="${hair}" d="M29 50q2 26 21 26t21-26q-4 8-10 8-11-5-22 0-6 0-10-8z"/>` : '';
  const specs = n % 7 === 2 ? '<g fill="none" stroke="#2a1420" stroke-width="2.4"><circle cx="41" cy="48" r="8"/><circle cx="59" cy="48" r="8"/><path d="M49 47h2"/></g>' : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="${bg}" d="M0 0h100v100H0z"/><path fill="#fff" opacity=".16" d="M0 0h100L0 78z"/><g fill="${hair}">${back}</g><path fill="${shirt}" d="M12 104q2-26 26-28h24q24 2 26 28z"/><path fill="${skin}" d="M42 66h16v12q-8 8-16 0z"/><path fill="#000" opacity=".14" d="M42 70q8 6 16 0v4q-8 6-16 0z"/><circle fill="${skin}" cx="28" cy="50" r="5"/><circle fill="${skin}" cx="72" cy="50" r="5"/><ellipse fill="${skin}" cx="50" cy="48" rx="22" ry="25"/>${beard}<g fill="${hair}">${top}</g>${eyes}${specs}${mouth}</svg>`;
}
const SKYLINE = 'M0 240V150l28-24 28 24v-44h46v52l22-18 24 20v-70h12V74h22v16h12v66l30-26 30 26v-46h40v-24l28-20 28 20v60h34v-34l26-22 26 22v114z';
const windows = (c) => `<g fill="${c}"><path d="M20 158h12v15H20zM68 122h11v14H68zM86 122h11v14H86zM68 150h11v14H68zM160 106h11v14h-11zM178 132h11v14h-11zM216 162h12v15h-12zM262 128h11v14h-11zM306 108h12v15h-12zM330 136h12v15h-12zM392 156h12v15h-12z"/></g>`;
const town = (fill, win, front) => `<svg class="sky-town" viewBox="0 0 440 240" preserveAspectRatio="xMidYMax slice"><path fill="${fill}" opacity=".5" transform="matrix(1.2 0 0 1.25 -60 -66)" d="${SKYLINE}"/><path fill="${fill}" d="${SKYLINE}"/>${windows(win)}<path fill="${front}" d="M0 214q110-22 220-6t220-4v36H0z"/></svg>`;
const SCENES = {
  night: `<svg class="sky-top" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice"><g fill="#fff">${[[30, 40], [80, 90], [130, 30], [190, 70], [240, 24], [350, 130], [20, 150], [160, 140], [60, 210], [220, 190], [370, 230], [300, 200]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.3 : 2.2}" opacity="${i % 2 ? 0.5 : 0.9}"/>`).join('')}</g><circle cx="318" cy="74" r="78" fill="#ffd9a0" opacity=".1"/><circle cx="318" cy="74" r="44" fill="#ffe2b8"/><g fill="#eebf8c"><circle cx="304" cy="62" r="8"/><circle cx="332" cy="84" r="11"/><circle cx="326" cy="52" r="4"/></g></svg>${town('#431f55', '#ffcf6b', '#260f33')}`,
  day: `<svg class="sky-top" viewBox="0 0 390 300" preserveAspectRatio="xMidYMin slice"><circle cx="320" cy="70" r="90" fill="#fff" opacity=".22"/><circle cx="320" cy="70" r="46" fill="#fff0b8"/><g fill="#fff" opacity=".6"><path d="M10 96q4-20 26-16 10-22 34-10 24-6 26 18 20 0 18 16H2q-2-6 8-8z"/><path d="M190 164q4-16 22-13 8-16 28-8 20-4 20 14 16 0 14 12h-92q-2-5 8-5z"/></g></svg>${town('#d9705c', '#ffe9a8', '#a8424a')}`,
  vote: `<svg class="sky-top" viewBox="0 0 390 760" preserveAspectRatio="xMidYMin slice"><g fill="#fff" opacity=".07"><path d="M195-40-120 760H60zM195-40 130 760h130zM195-40l135 800h180z"/></g><circle cx="195" cy="-20" r="150" fill="#ff9a7a" opacity=".22"/></svg>${town('#5e0d2a', '#ff9c5b', '#3a0719')}`,
};

/* ---------- server ---------- */
async function call(action, extra = {}) {
  const res = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, code, token, ...extra }) });
  return res.json();
}
async function send(action, extra) {
  if (busy) return false;
  busy = true;
  const mine = ++epoch; // replies to older polls are now out of date
  try {
    const r = await call(action, extra);
    if (r.error) { toast(r.error); if (r.gone && S) home(); return false; }
    if (r.left) { home(); return true; }
    if (r.token) enter(r);
    else if (mine === epoch) update(r.state);
    return true;
  } catch { toast('No connection. Try again.'); return false; }
  finally { busy = false; }
}
const act = (extra) => send('act', { step: S.step, ...extra });
function enter(r) {
  token = r.token; code = r.state.code;
  store.set('party-' + code, token);
  history.replaceState(null, '', '/' + code);
  update(r.state); poll(); awake();
}
async function poll() {
  clearTimeout(timer);
  if (!token) return;
  const mine = epoch, tok = token;
  try {
    const r = await call('state');
    if (tok !== token) return;
    misses = 0;
    if (r.gone) { toast('This room has ended, or you were removed.'); return home(); }
    if (r.state && mine === epoch && !busy) update(r.state);
  } catch { if (++misses === 3) toast('Reconnecting…'); }
  clearTimeout(timer);
  if (token) timer = setTimeout(poll, 1200);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && token) { poll(); awake(); } });
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch {} }

/* ---------- start screen ---------- */
function setLook(look) {
  document.body.dataset.look = look;
  if ($('scene').dataset.look !== look) { $('scene').dataset.look = look; $('scene').innerHTML = SCENES[look]; }
  document.querySelector('meta[name=theme-color]').content = { night: '#1c0d2e', day: '#ffb58a', vote: '#8c1233' }[look];
}
function setDock(...kids) {
  $('dock').replaceChildren(...kids.filter(Boolean));
  $('dock').hidden = !$('dock').children.length;
  document.querySelector('main').style.paddingBottom = `${$('dock').hidden ? 28 : $('dock').offsetHeight + 22}px`;
}
function home() {
  if (code) store.set('party-' + code, null);
  S = null; token = null; code = ''; last = '';
  clearTimeout(timer); history.replaceState(null, '', '/'); start();
}
function start() {
  setLook('night');
  document.body.style.overflow = '';
  for (const id of ['chat', 'clueform', 'flash', 'help']) $(id).hidden = true;
  const invited = code;
  const name = h('input', { id: 'name', maxLength: 14, placeholder: 'Your name', autocomplete: 'nickname', value: store.get('party-name') || '' });
  const room = h('input', { id: 'room', maxLength: 4, placeholder: 'Room code', autocapitalize: 'characters', autocomplete: 'off', value: invited, hidden: !!invited, 'aria-label': 'Room code' });
  const go = (action) => {
    const n = name.value.trim();
    if (!n) { toast('Type your name first.'); return name.focus(); }
    store.set('party-name', n);
    if (action === 'join') {
      code = room.value.trim().toUpperCase();
      if (!/^[A-Z]{4}$/.test(code)) { toast('The room code is 4 letters.'); return room.focus(); }
    }
    send(action, { name: n });
  };
  const make = h('button', { className: invited ? 'btn alt' : 'btn', type: 'button', id: 'make', on: () => go('create') }, invited ? 'Start my own room' : 'Create a room');
  const join = h('button', { className: invited ? 'btn' : 'btn alt', type: 'submit', id: 'join' }, invited ? `Join room ${invited}` : 'Join');
  const form = h('form', { className: 'stack' }, h('label', { htmlFor: 'name' }, 'Your name'), name, invited ? [join, make] : [make, h('div', { className: 'row' }, room, join)]);
  form.onsubmit = (e) => { e.preventDefault(); go(invited || room.value.trim() ? 'join' : 'create'); };
  document.body.dataset.page = 'home';
  setDock();
  app.replaceChildren(h('div', { className: 'home' }, helpButton(),
    h('h1', { className: 'logo' }, h('span', {}, 'Game'), h('span', {}, 'Night')),
    h('p', { className: 'tag' }, invited ? `You’re invited to room ${invited}` : 'Five party games. One link.'),
    h('div', { className: 'crew', html: [6, 1, 12, 3, 10].map((n) => `<i>${avatar(n)}</i>`).join('') }),
    h('div', { className: 'panel' }, form),
    h('p', { className: 'fine' }, 'Icons by game-icons.net, CC BY 3.0')));
}

/* ---------- pieces ---------- */
function people() {
  const lobby = S.phase === 'lobby', ask = S.g?.ask, tiles = S.g?.tiles, host = S.host === S.me.id;
  return h('div', { className: 'people' + (S.players.length > 20 ? ' crowd' : S.players.length > 9 ? ' many' : '') }, S.players.map((p) => {
    const t = tiles?.[p.id], mine = p.id === S.me.id;
    if (tiles && !t && (p.in || S.phase === 'round' || S.phase === 'swap')) return null;
    const can = ask?.targets.includes(p.id), sel = S.me.pick.includes(p.id), swapLook = lobby && mine;
    const note = [mine && 'You', p.id === S.god && 'God', !lobby && !p.in && p.id !== S.god && 'Watching', t?.note, !p.online && 'Offline'].filter(Boolean).join(', ');
    const el = h(can || swapLook ? 'button' : 'div', { className: 'who' + (t?.dead ? ' dead' : '') + (sel ? ' sel' : '') + (ask && !can ? ' dim' : '') + (p.online ? '' : ' off'), 'data-key': p.id },
      h('span', { className: 'face', html: avatar(p.look, t?.dead ? 'out' : S.phase === 'night' ? 'sleep' : '') }), h('b', {}, p.name), note ? h('small', {}, note) : null,
      p.id === S.host && lobby ? h('span', { className: 'crown', title: 'Host', html: icon('vip') }) : null,
      t?.badge ? h('span', { className: 'badge' }, String(t.badge)) : sel ? h('span', { className: 'badge tick' }, '✓') : null);
    if (can) { el.onclick = () => act({ target: p.id }); el.setAttribute('aria-pressed', String(sel)); }
    if (swapLook) { el.onclick = () => send('look'); el.setAttribute('aria-label', `${p.name}, tap to change your character`); }
    if (lobby && host && !mine) el.append(h('button', { className: 'kick', 'aria-label': `Remove ${p.name}`, on: () => { if (confirm(`Remove ${p.name}?`)) send('kick', { target: p.id }); } }, h('i', {}, '×')));
    return el;
  }));
}
function card(c) {
  const tone = c.team || (c.bad ? 'Evil' : 'Good');
  if (!shown) return h('button', { className: 'rolecard back', 'data-key': 'card', on: () => { shown = seen = true; render(); } }, h('span', { className: 'art', html: icon('back') }), h('strong', {}, 'Tap to reveal'), h('p', {}, 'Make sure nobody can see your screen'));
  return h('button', { className: 'rolecard ' + tone, 'data-key': 'card', on: () => { shown = false; render(); } },
    h('span', { className: 'art', html: icon(c.art) }), h('strong', {}, c.name), h('p', {}, c.help), c.extra ? h('p', { className: 'extra' }, c.extra) : null, h('p', { className: 'hide' }, 'Tap to hide'));
}
function flash(big, small, colour, art) {
  $('flash').className = colour;
  $('flash').replaceChildren(h('span', { className: 'art', html: icon(art) }), h('b', {}, big), h('span', {}, small), h('span', {}, 'Tap to close'));
  $('flash').hidden = false;
}
$('flash').onclick = () => { $('flash').hidden = true; };

/* ---------- the question mark: rules for any game, any time ---------- */
const helpButton = () => h('button', { className: 'help', 'data-key': 'help', 'aria-label': 'How to play', on: () => openHelp() }, '?');
let helpFrom = null;
function openHelp(id) {
  helpFrom = document.activeElement?.dataset?.key;
  drawHelp(id || S?.game.id || HELP.games[0].id);
  $('help').hidden = false; $('help').scrollTop = 0;
  document.body.style.overflow = 'hidden';
  $('helpclose').focus({ preventScroll: true });
}
function closeHelp() {
  $('help').hidden = true; document.body.style.overflow = '';
  if (helpFrom) document.querySelector(`[data-key="${CSS.escape(helpFrom)}"]`)?.focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('help').hidden) closeHelp(); });
function drawHelp(id) {
  const x = HELP.games.find((g) => g.id === id), playing = !!S?.g, isGod = !!S && S.me.id === S.god;
  $('help').dataset.game = id;
  const part = (name, ...kids) => h('section', {}, h('h2', {}, name), kids);
  const list = (tag, items) => h(tag, {}, items.map((t) => h('li', {}, t)));
  const god = () => part('If you’re the god', h('p', {}, HELP.god.idea), list('ol', HELP.god.steps), list('ul', HELP.god.tips));
  $('help').replaceChildren(h('div', { className: 'sheet' },
    h('div', { className: 'helptop' }, h('h1', { id: 'helptitle' }, x.name), h('button', { className: 'help', id: 'helpclose', 'aria-label': 'Close the rules', on: closeHelp }, '×')),
    playing ? null : h('div', { className: 'chips' }, HELP.games.map((g) => h('button', { 'aria-pressed': String(g.id === id), on: () => { drawHelp(g.id); $('help').scrollTop = 0; } }, g.name))),
    playing && !isGod && x.now[S.phase] ? h('div', { className: 'now' }, h('b', {}, 'Right now'), h('p', {}, S.g.hush ? 'Listen to the god. Your phone will catch up in a moment.' : x.now[S.phase])) : null,
    isGod ? god() : null,
    part('The idea', h('p', {}, x.idea), h('p', { className: 'soft' }, `${x.min} to ${x.max} players`)),
    part('Step by step', list('ol', x.steps)),
    part('How you win', list('ul', x.win)),
    part('An example', list('ol', x.example)),
    x.tips ? part('Good to know', list('ul', x.tips)) : null,
    (x.roles || []).map(([name, roles]) => part(name, h('ul', { className: 'roles' }, roles.map(([n, t, art]) => h('li', {}, h('span', { className: /Evil/.test(name) || art === 'mafia' || /^(bomber|red)/.test(art) ? 'bad' : '', html: icon(art) }), h('p', {}, h('b', {}, n), h('br'), t)))))),
    isGod ? null : god(),
    h('button', { className: 'btn', on: closeHelp }, S ? 'Back to the game' : 'Close')));
}

/* ---------- lobby ---------- */
function lobby() {
  const host = S.host === S.me.id, n = S.players.length, count = S.count, url = location.origin + '/' + S.code, g = S.game;
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('Link copied.'); } catch { prompt('Copy this link:', url); } };
  const range = (x) => `${x.min} to ${x.max} players`;
  const menu = h('div', { className: 'menu' }, (host ? S.games : S.games.filter((x) => x.id === g.id)).map((x) => {
    const on = x.id === g.id;
    return h(host ? 'button' : 'div', { className: `game ${x.id}${on ? ' on' : ''}`, 'data-key': 'game-' + x.id, ...(host ? { 'aria-pressed': String(on), on: () => send('game', { id: x.id }) } : {}) },
      h('span', { className: 'cover', html: icon(x.id) }), h('span', { className: 'info' }, h('b', {}, x.name), h('small', {}, x.tagline), h('em', {}, range(x))), on && host ? h('span', { className: 'badge tick' }, '✓') : null);
  }));
  const god = S.players.find((p) => p.id === S.god);
  const godRow = h('div', { className: 'panel' }, h('h2', {}, 'God'), h('p', { className: 'soft', style: 'margin:4px 0 12px' }, god ? `${god.name} sits out, sees every role, runs the timers and tells the story.` : 'Nobody. The app runs the game and everyone plays.'),
    host ? h('select', { id: 'godpick', 'data-key': 'god', 'aria-label': 'Who is god', onchange: (e) => send('god', { target: e.target.value || null }) },
      h('option', { value: '', selected: !god }, 'No god, the app runs it'), S.players.map((p) => h('option', { value: p.id, selected: p.id === S.god }, p.id === S.me.id ? `${p.name} (you)` : p.name))) : null);
  const options = h('div', { className: 'panel' }, S.options.map((o) => {
    const set = (dir) => () => send('option', { key: o.key, dir });
    return h('div', { className: 'set' }, h('span', {}, o.label), typeof o.value === 'boolean'
      ? h('button', { className: 'tog', 'data-key': o.key, disabled: !host, 'aria-pressed': String(o.value), 'aria-label': o.label, on: set(1) }, o.text)
      : h('div', { className: 'step' }, host && h('button', { 'aria-label': `Less: ${o.label}`, 'data-key': o.key + '-', on: set(-1) }, '−'), h('b', {}, o.text), host && h('button', { 'aria-label': `More: ${o.label}`, 'data-key': o.key + '+', on: set(1) }, '+')));
  }), h('div', { className: 'set' }, h('span', {}, 'Read announcements aloud on this phone'),
    h('button', { className: 'tog', 'data-key': 'loud', 'aria-pressed': String(loud), 'aria-label': 'Read announcements aloud on this phone', on: () => { loud = !loud; if (loud) speak('Sound is on.'); render(); } }, loud ? 'On' : 'Off')));
  const short = g.min - count;
  setDock(host ? h('button', { className: 'btn go', 'data-key': 'start', disabled: short > 0 || count > g.max, on: () => send('start') }, short > 0 ? `Need ${short} more player${short === 1 ? '' : 's'}` : count > g.max ? `Too many players for ${g.name}` : `Start ${g.name}`)
    : h('p', { className: 'wait' }, 'Waiting for the host to start'));
  return h('div', { className: 'stack' },
    h('div', { className: 'ticket' }, h('div', {}, h('small', {}, 'Room code'), h('div', { className: 'code' }, S.code)),
      h('div', { className: 'stack' }, h('a', { className: 'btn wa', href: 'https://wa.me/?text=' + encodeURIComponent(`Join our game night: ${url}`), target: '_blank', rel: 'noopener' }, 'WhatsApp'),
        navigator.share ? h('button', { className: 'btn alt', on: () => navigator.share({ title: 'Game Night', text: 'Join our game night', url }).catch(() => {}) }, 'Share link') : h('button', { className: 'btn alt', on: copy }, 'Copy link'))),
    h('div', { className: 'bar' }, h('h2', {}, `Players ${n}`), h('span', { className: 'soft' }, 'Tap yours to change it')), people(),
    h('h2', {}, host ? 'Pick a game' : 'Up next'), menu, h('button', { className: 'btn alt', 'data-key': 'rules', on: () => openHelp(g.id) }, `How to play ${g.name}`), godRow, options);
}

/* ---------- any game ---------- */
function clueGrid(g) {
  const mine = S.me.pick[0];
  return h('div', { className: 'grid' + (g.giving || g.cells.every((c) => c.kind) ? ' key' : '') }, g.cells.map((c, i) => {
    const can = g.guessing && !c.open;
    const label = c.open || c.kind ? { none: 'nobody', bomb: 'bomb' }[c.kind] || c.kind : c.marks.join(', ');
    return h(can ? 'button' : 'div', { className: `cell ${c.kind || ''}${c.open ? ' open' : ''}${mine === i && g.guessing ? ' mine' : ''}`, 'data-key': 'c' + i, ...(can ? { on: () => act({ cell: i }) } : {}) }, c.w, label ? h('small', {}, label) : null);
  }));
}
function guessBar(g) {
  const mine = S.me.pick[0], sel = mine != null ? g.cells[mine] : null;
  return h('div', { className: 'row' }, h('button', { className: 'btn go', 'data-key': 'open', disabled: !sel, on: () => act({ cell: mine, open: true }) }, sel ? `Open ${sel.w}` : 'Tap a word'),
    h('button', { className: 'btn alt', 'data-key': 'pass', on: () => { if (confirm('End your team’s turn?')) act({ pass: true }); } }, 'End turn'));
}
// The person running the game: script, clock, everyone's secrets, and one big button.
function godScreen(g) {
  const x = g.god, over = S.phase === 'over', waiting = x.list.filter((p) => p.wait), asked = x.list.filter((p) => p.asked).length;
  const mins = Math.max(1, Math.round(x.suggest / 60000)), quiet = !waiting.length || ['day', 'talk'].includes(S.phase);
  const next = () => { if (quiet || x.hush || confirm(`Still waiting for ${waiting.length}. ${x.next} anyway?`)) send('next', { step: S.step }); };
  setDock(x.hush ? h('button', { className: 'btn', 'data-key': 'next', on: next }, 'Show it on every phone')
    : over ? h('button', { className: 'btn go', 'data-key': 'lobby', on: () => send('lobby') }, 'Play again') : h('button', { className: 'btn go', 'data-key': 'next', on: next }, x.next));
  const info = Object.fromEntries(x.list.map((p) => [p.id, p]));
  return h('div', { className: 'stack' }, h('div', { className: 'head' }, h('h1', {}, g.title)),
    h('div', { className: 'script' }, h('b', {}, x.hush ? 'Only you can see this. Tell the story.' : 'Read this out'), h('p', {}, x.script)),
    x.brief ? h('p', { className: 'foot' }, x.brief) : null,
    over || x.hush || S.phase === 'result' ? null : h('div', { className: 'panel clockrow' }, h('b', {}, 'Timer'), x.clock
      ? [h('button', { className: 'btn alt', 'data-key': 'add', on: () => send('clock', { add: 1 }) }, 'Add 1 min'), h('button', { className: 'btn alt', 'data-key': 'stopc', on: () => send('clock', { set: 0 }) }, 'Stop')]
      : [...new Set([1, mins, mins + 2])].sort((a, b) => a - b).map((m) => h('button', { className: 'btn alt', 'data-key': 'm' + m, on: () => send('clock', { set: m }) }, `${m} min`))),
    g.score ? h('div', { className: 'score' }, ['Red', 'Blue'].map((t) => h('span', { className: t }, t, h('b', {}, String(g.score[t])), 'left'))) : null,
    g.cells ? clueGrid(g) : null,
    asked && !over && !x.hush ? h('p', { className: 'foot' }, waiting.length ? `${asked - waiting.length} of ${asked} ${['day', 'talk'].includes(S.phase) ? 'are ready to vote' : 'are done'}` : 'Everyone is done') : null,
    h('ul', { className: 'secrets' }, S.players.filter((p) => info[p.id]).map((p) => {
      const s = info[p.id];
      return h('li', { className: s.dead ? 'dead' : '' }, h('span', { className: 'face', html: avatar(p.look, s.dead ? 'out' : '') }), h('div', {}, h('b', {}, p.name), h('span', { className: 'chip' + (s.bad ? ' bad' : '') }, h('i', { html: icon(s.art) }), s.role),
        s.pick && s.pick !== 'Ready' ? h('small', {}, `Picked ${s.pick}`) : null, s.note && S.phase !== 'night' ? h('small', {}, s.note) : null),
        s.asked && !over && !x.hush ? h('span', { className: 'state' + (s.wait ? '' : ' ok') }, s.wait ? '…' : '✓') : null);
    })),
    h('div', { className: 'hosttools' }, over ? null : h('button', { className: 'link', on: () => { if (confirm('Stop this game for everyone?')) send('lobby'); } }, 'Stop this game')));
}
function screen() {
  if (S.g.god) return godScreen(S.g);
  const g = S.g, host = S.host === S.me.id, over = S.phase === 'over', reveal = S.phase === 'roles' && g.card;
  const readyDone = S.me.pick[0] === 'ready', extra = g.buttons || [];
  const btn = (b, i) => h('button', { className: b.on ? 'btn' : 'btn alt', 'data-key': 'b' + i, on: () => act(b.send) }, b.label);
  setDock(
    extra.length && extra.length < 3 ? h('div', { className: 'row' }, extra.map(btn)) : null,
    g.guessing ? guessBar(g) : null,
    g.ask?.skip ? h('button', { className: S.me.pick[0] === 'skip' ? 'btn' : 'btn alt', 'data-key': 'skipvote', on: () => act({ target: 'skip' }) }, g.ask.skip) : null,
    g.ready && (!reveal || seen || readyDone) ? h('button', { className: 'btn go', 'data-key': 'ready', disabled: readyDone, on: () => act({ target: 'ready' }) }, readyDone ? 'Waiting for the others' : g.ready) : null,
    over ? (host && !g.hush ? h('button', { className: 'btn go', 'data-key': 'lobby', on: () => send('lobby') }, 'Play again') : g.hush ? null : h('p', { className: 'wait' }, 'Waiting for the next game')) : null);
  return h('div', { className: 'stack' },
    over && !g.hush ? h('div', { className: 'trophy', html: icon('trophy') + Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${BG[i % 8]};animation-delay:${(i % 7) * 0.18}s"></i>`).join('') }) : null,
    h('div', { className: 'head' }, h('h1', {}, g.title), (g.sub || !S.me.in) && h('p', {}, S.me.in || g.hush ? g.sub : 'You’re watching. You’ll be in the next game.')),
    g.card && (reveal || shown) ? card(g.card) : null,
    g.score ? h('div', { className: 'score' }, ['Red', 'Blue'].map((t) => h('span', { className: t }, t, h('b', {}, String(g.score[t])), 'left'))) : null,
    g.cells ? clueGrid(g) : null,
    g.notes?.length ? h('div', { className: 'panel notes' }, g.cells ? null : h('h2', {}, 'What you’ve learned'), g.notes.map((x) => h('p', {}, x))) : null,
    g.order ? h('ol', { className: 'order' }, g.order.map((x) => { const p = S.players.find((y) => y.name === x); return h('li', {}, h('span', { className: 'face', html: avatar(p?.look ?? 0) }), h('b', {}, x)); })) : null,
    g.flash ? h('div', { className: 'row' },
      h('button', { className: 'btn ' + g.flash.colour, 'data-key': 'f1', on: () => flash(g.flash.colour, S.me.name, g.flash.colour, 'red') }, 'Show my colour'),
      h('button', { className: 'btn alt', 'data-key': 'f2', on: () => flash(g.flash.card, `${S.me.name}, team ${g.flash.team}`, g.flash.team, g.card.art) }, 'Show my card')) : null,
    g.hideTown || reveal || g.order || extra.length > 2 ? null : people(),
    extra.length > 2 ? h('div', { className: 'choices' }, extra.map(btn)) : null,
    g.foot && h('p', { className: 'foot' }, g.foot),
    !over && host ? h('div', { className: 'hosttools' }, S.god ? h('button', { className: 'link', on: () => { if (confirm('Let the app run the rest of this game?')) send('god', { target: null }); } }, 'Let the app take over') : null, S.skip ? h('button', { className: 'link', 'data-key': 'skip', on: () => { if (confirm(`${S.skip}?`)) send('skip', { step: S.step }); } }, S.skip) : null,
      h('button', { className: 'link', 'data-key': 'stop', on: () => { if (confirm('Stop this game for everyone?')) send('lobby'); } }, 'Stop this game')) : null);
}

function render() {
  const key = document.activeElement?.dataset?.key, look = S.g?.look || 'night', g = S.g;
  setLook(look);
  delete document.body.dataset.page;
  const open = [...app.querySelectorAll('details[open]')].map((d) => d.dataset.key);
  const peek = g?.card && !['roles', 'over'].includes(S.phase);
  app.replaceChildren(h('header', {},
    S.left != null ? h('span', { className: 'clock', id: 'clock' }) : h('span', { className: 'soft' }, g ? S.game.name : 'Lobby'),
    peek ? h('button', { className: 'link', 'data-key': 'peek', on: () => { shown = !shown; render(); } }, `${shown ? 'Hide' : 'Show'} my ${g.cardLabel || 'role'}`) : null,
    h('div', { className: 'right' }, h('button', { className: 'link', 'data-key': 'leave', on: () => { if (confirm('Leave this room?')) send('leave'); } }, 'Leave'), helpButton())), g ? screen() : lobby());
  for (const d of app.querySelectorAll('details')) if (open.includes(d.dataset.key)) d.open = true;
  if (key) document.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  $('clueform').hidden = !g?.giving;
  tick(); renderChat();
}
function renderChat() {
  $('chat').hidden = S.phase === 'roles' || (!S.say && !S.chat.length);
  $('chatform').hidden = !S.say;
  $('chat').dataset.say = S.say || '';
  $('chattitle').textContent = (S.say === 'team' ? 'Private team chat' : S.say === 'out' ? 'Chat with others who are out' : 'Chat') + (S.chat.length ? ` (${S.chat.length})` : '');
  $('chatinput').placeholder = S.say === 'team' ? 'Only your team sees this' : 'Message';
  const box = $('msgs'), sig = `${S.step}-${S.chat.length}-${S.chat.at(-1)?.n ?? 0}`;
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.replaceChildren(...(S.chat.length ? S.chat.map((c) => h('p', { className: c.to === 'team' ? 'mafia' : '' }, h('b', {}, c.name + ' '), c.to !== 'town' ? h('i', {}, `(${c.to}) `) : null, c.text)) : [h('p', { className: 'soft' }, 'No messages yet.')]));
  box.scrollTop = box.scrollHeight;
}
function update(state) {
  const { left, ...rest } = state;
  deadline = left == null ? 0 : Date.now() + left;
  const sig = JSON.stringify(rest);
  if (sig === last) return;
  const moved = !S || S.step !== state.step;
  S = state; last = sig;
  if (moved) {
    late = false;
    shown = false; $('flash').hidden = true;
    if (S.phase === 'roles') seen = false;
    $('chat').open = S.say === 'team';
    if (S.phase === 'clue') $('clue').value = '';
    try { if (S.g) navigator.vibrate?.(120); } catch {}
    if (loud && !S.god && S.g?.aloud) speak(S.g.aloud);
  }
  render();
  if (moved) scrollTo(0, 0);
  if (moved && !$('help').hidden) drawHelp($('help').dataset.game); // keep “Right now” true
}
function tick() {
  const c = $('clock'); if (!c) return;
  const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  c.classList.toggle('low', s <= 10);
  if (!s && S.god && !late) { late = true; toast('Time’s up.'); try { navigator.vibrate?.([200, 100, 200]); } catch {} if (loud) speak('Time’s up.'); }
  if (s) late = false;
}
setInterval(tick, 250);

$('chatform').onsubmit = async (e) => {
  e.preventDefault();
  const box = $('chatinput'), text = box.value.trim();
  if (text && await send('chat', { text }) && box.value.trim() === text) box.value = '';
};
$('clueform').onsubmit = (e) => { e.preventDefault(); act({ clue: $('clue').value, number: Number($('cluenum').value) }); };

/* ---------- boot: rejoin the room in the address, or show the start screen ---------- */
code = (location.pathname.match(/^\/([a-z]{4})$/i)?.[1] || '').toUpperCase();
token = code && store.get('party-' + code);
(async () => {
  if (token) {
    try {
      const r = await call('state');
      if (r.state) { update(r.state); poll(); awake(); return; }
      store.set('party-' + code, null);
    } catch { toast('Reconnecting…'); poll(); return; }
    token = null;
  }
  start();
})();
}
