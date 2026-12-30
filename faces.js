// Every character a player can be. Each is drawn from the same head, so moods work on all of them.
// Slots, back to front: back, body, skin, mask, eyes, mouth, over, top.
const FACES = (() => {
  const INK = '#2a1420';
  const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const l = (d, c = INK, w = 2.6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const c = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const star = (x, y, s, fill) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10 3-3l7 .6-5.400 4.600L6.200 9.500 0 5.600-6.200 9.500l1.600-7.300L-10-2.400l7-.6z" fill="${fill}"/>`;
  const MOUTH = { smile: l('M43 61q7 6 14 0'), grin: p('M41 60q9 12 18 0z', '#7a1f2e') + p('M43 60h14l-1 3H44z', '#fff'), smirk: l('M44 62q7 3 13-3'), flat: l('M44 62h12'), oh: '<ellipse cx="50" cy="63" rx="4" ry="5" fill="#7a1f2e"/>', fangs: l('M41 60q9 6 18 0') + p('M44 62l2 5 2-4zM52 63l2 4 2-5z', '#fff'), none: '' };
  const SHORT = 'M28 44q-2-26 22-26t22 26q-5-3-6-11-14 5-30 0-3 8-8 11z', LONG = 'M24 46q0-28 26-28t26 28v36H24z', FRINGE = 'M28 48q0-29 22-29t22 29q-10-4-14-15-10 12-30 15z', CAP = 'M27 46q-3-31 23-31t23 31q-23-12-46 0z';
  const COWL = 'M25 54q-3-38 25-38t25 38q-6 5-14 3-11-6-22 0-8 2-14-3z', DOMINO = 'M31 46q8-7 19-1 11-6 19 1 0 10-9 10-7 0-10-6-3 6-10 6-9 0-9-10z';
  const CAPE = (f) => p('M8 104q2-34 28-30l14 8 14-8q26-4 28 30z', f);
  const list = [];
  const add = (group, name, bg, o) => list.push({ group, name, bg, skin: '#e0a878', body: '#3b2a5c', mouth: 'smile', ...o });

  /* heroes, all invented here */
  add('Superheroes', 'Comet', '#2b3f9e', { back: CAPE('#ffb52e'), body: '#0fa3a3', mask: p(COWL, '#0fa3a3') + p('M50 16l5 14-5 9-5-9z', '#ffd84d'), mouth: 'grin', over: star(50, 90, .9, '#ffd84d') });
  add('Superheroes', 'Storm Queen', '#5a2a9c', { skin: '#8f5a3a', back: p(LONG, '#f2f0ff') + CAPE('#2a1452'), body: '#7b4be0', mask: p(DOMINO, '#ffd23e'), mouth: 'smirk', top: p(FRINGE, '#f2f0ff') + p('M52 12l-9 13h6l-3 11 11-15h-6l4-9z', '#ffd23e'), over: p('M52 82l-7 9h5l-2 8 9-11h-5l3-6z', '#ffd23e') });
  add('Superheroes', 'Hoot', '#1d3a4f', { skin: '#c98a5b', back: CAPE('#4b2f1f'), body: '#7a4a28', mask: p(COWL, '#8a5a32') + p('M27 32 24 9l15 10zM73 32 76 9 61 19z', '#8a5a32') + c(41, 47, 10, '#ffd98a') + c(59, 47, 10, '#ffd98a') + p('M46 52h8l-4 8z', '#ff9a2e') });
  add('Superheroes', 'Rocket', '#ff7a3c', { skin: '#f3c7a0', body: '#f4f4fa', back: '', mouth: 'grin', top: p('M22 50q-3-40 28-40t28 40l-6 3q0-24-22-24T28 53z', '#f4f4fa') + p('M28 40q22-14 44 0l1-6q-22-15-46 0z', '#e23b4e') + p('M50 2l6 11H44z', '#e23b4e'), over: c(50, 90, 6, '#e23b4e') + c(50, 90, 2.500, '#fff') });
  add('Superheroes', 'Frostbite', '#bfe9ff', { skin: '#a9d8f2', body: '#2f7fc0', mouth: 'smirk', back: p('M22 58 16 34l10 4zM78 58l6-24-10 4z', '#eefaff'), top: p('M26 46 20 24l12 6 2-18 12 12 6-20 8 19 13-9-2 17 9-3-7 18q-4-10-12-13-14 5-23 0-8 4-12 13z', '#eefaff'), over: p('M50 80l8 10-8 10-8-10z', '#eefaff') });
  add('Superheroes', 'Ember', '#3a1024', { skin: '#c98a5b', body: '#c81e2c', back: p('M20 60Q8 34 26 26 24 8 42 12 50-6 60 12 78 6 76 28q16 10 4 32z', '#ff6a1f'), mask: p(DOMINO, '#7a0f1c'), mouth: 'grin', top: p('M28 46q-4-16 8-20-2-12 10-10 4-12 12 0 12-4 10 10 10 6 4 20-6-12-14-12-14 6-22 0-6 4-8 12z', '#ffc53a') });
  add('Superheroes', 'Moss', '#0f5b3c', { skin: '#8fc77a', body: '#2d6b2f', back: p('M20 74Q10 30 50 12q40 18 30 62z', '#3f8f3a'), mouth: 'smile', mask: p('M31 54q-4-4-3-9 8 1 9 8zM69 54q4-4 3-9-8 1-9 8z', '#5aa84a'), top: p('M27 46Q28 22 50 14q22 8 23 32-10-2-15-12-4 6-8 6t-8-6q-5 10-15 12z', '#4fa544') + l('M50 16v20M38 24l4 8M62 24l-4 8', '#2d6b2f', 2) + c(66, 22, 5, '#ff7fae') + c(66, 22, 2, '#ffe07a') });
  add('Superheroes', 'Volt', '#ffd21f', { skin: '#f0bd92', body: '#1d1d2b', mouth: 'grin', top: p('M27 45 18 30l12 0-4-16 14 8 6-18 9 16 12-10 0 15 13-3-8 23q-6-12-22-12T27 45z', '#23b5ff'), mask: p('M28 41h44v14H56l-6-5-6 5H28z', '#1d1d2b') + c(41, 48, 8.500, '#c9f3ff') + c(59, 48, 8.500, '#c9f3ff'), over: p('M52 82l-7 9h5l-2 8 9-11h-5l3-6z', '#23b5ff') });

  /* legends */
  add('Legends', 'Pirate', '#1f7f8c', { skin: '#c98a5b', body: '#f4ead8', back: p('M26 50q-4 20 2 30h8V50zM74 50q4 20-2 30h-8V50z', '#2a1a1a'), under: p('M33 58q17 26 34 0-2 18-17 19-15-1-17-19z', '#2a1a1a'), mouth: 'grin', top: p('M12 36q10-26 38-28 28 2 38 28-14-6-38-6t-38 6z', '#1c1c2a') + p('M12 36q38-14 76 0l-1 4q-37-13-74 0z', '#ffc83d') + c(50, 21, 6, '#fff') + l('M41 29l18-5M41 24l18 5', '#fff', 2.500), over: p('M52 42h15l-2 11q-6 4-11 0z', '#1c1c2a') + l('M30 40l24 4M66 44l6-4', '#1c1c2a', 2.500) });
  add('Legends', 'Ninja', '#b3202c', { skin: '#e0a878', body: '#20202e', mouth: 'none', mask: '', back: p('M72 34l18-6-6 10 9 4-20 2z', '#e23b4e'), hood: p('M24 52q-3-40 26-40t26 40q0 30-26 30T24 52zM30 42v13q20 6 40 0V42q-20-7-40 0z', '#20202e', 'fill-rule="evenodd"') + p('M25 32q25-9 50 0v8q-25-8-50 0z', '#e23b4e'), over: '' });
  add('Legends', 'Knight', '#5b7a3a', { skin: '#f0bd92', body: '#9aa7b8', mouth: 'flat', back: p('M50 14Q54-6 78 2 66 6 62 18z', '#d62f45'), hood: p('M23 54q-3-44 27-44t27 44q0 28-15 30l-4-22H42l-4 22Q23 82 23 54zM30 40v16h15l5-7 5 7h15V40q-20-8-40 0z', '#c3cdd9', 'fill-rule="evenodd"') + l('M50 11v28', '#8795a8', 3) + c(29, 34, 1.800, '#8795a8') + c(71, 34, 1.800, '#8795a8') });
  add('Legends', 'Wizard', '#3a2a7a', { skin: '#f3c7a0', body: '#5b3fc0', under: p('M29 56q2 44 21 46 19-2 21-46-6 8-13 4-8-4-16 0-7 4-13-4z', '#f2f2f8'), mouth: 'smile', top: p('M16 38q34-14 68 0-3 6-8 4-26-9-52 0-5 2-8-4z', '#4a30a8') + p('M27 34Q40 22 46 0q20 10 27 34-23-8-46 0z', '#5b3fc0') + star(50, 22, .6, '#ffd84d') + star(61, 29, .3, '#ffd84d'), over: l('M35 41q5-4 10-1M55 40q5-3 10 1', '#f2f2f8', 3.500) });
  add('Legends', 'Queen', '#d94f86', { skin: '#8f5a3a', back: p(LONG, '#1c1220'), body: '#a3236a', mouth: 'smile', top: p(FRINGE, '#1c1220') + p('M29 26 26 6l12 9L50 0l12 15 12-9-3 20q-21-8-42 0z', '#ffc83d') + c(50, 17, 3, '#e23b4e') + c(37, 20, 2, '#2fb7e0') + c(63, 20, 2, '#2fb7e0'), over: c(28, 60, 3, '#ffc83d') + c(72, 60, 3, '#ffc83d') + l('M38 84q12 9 24 0', '#ffc83d', 3) });
  add('Legends', 'Maharaja', '#0f7a6a', { skin: '#b97a4e', body: '#c8264a', under: '', mouth: 'smile', over: p('M50 57q-9-5-15 1-3 3-7 0 3 8 11 6 7-1 11-5 4 4 11 5 8 2 11-6-4 3-7 0-6-6-15-1z', '#1c1220') + l('M36 84q14 10 28 0', '#ffc83d', 3), top: p('M24 42Q18 10 50 10t26 32q-26-14-52 0z', '#ff9a2e') + l('M28 36Q44 14 66 14M34 38q16-18 38-14M26 28q8-12 20-15', '#e0701a', 2.500) + c(50, 27, 5, '#ffe28a') + c(50, 27, 2.800, '#d62f45') + p('M50 22Q44 4 56 0q4 12-6 22z', '#f4f4fa') });
  add('Legends', 'Viking', '#4c6fa5', { skin: '#f3c7a0', body: '#6b4a2f', under: p('M28 50q0 42 22 44 22-2 22-44-5 10-12 8-10-4-20 0-7 2-12-8z', '#d9772e'), mouth: 'grin', top: p('M26 34Q8 32 10 8q8 14 22 14zM74 34q18-2 16-26-8 14-22 14z', '#f4ead8') + p('M25 42q0-30 25-30t25 30q-25-9-50 0z', '#9aa7b8') + p('M24 38q26-10 52 0v7q-26-10-52 0z', '#c98f2e') + p('M46 12h8v26h-8z', '#c98f2e') });
  add('Legends', 'Explorer', '#c98f3a', { skin: '#c98a5b', body: '#8a6a3a', back: p('M66 30q18 10 8 40-6 2-8-4 6-18-4-30z', '#4b2a1c'), mouth: 'grin', top: p('M29 44q2-12 21-12t21 12q-10-7-21-7t-21 7z', '#4b2a1c') + p('M10 38q40-14 80 0-4 5-10 3-30-9-60 0-6 2-10-3z', '#7a4f28') + p('M29 34q0-24 21-24t21 24q-21-7-42 0z', '#94632f') + p('M29 29q21-7 42 0v5q-21-7-42 0z', '#4b2a1c'), over: l('M28 80l20 14 24-14', '#4b2a1c', 3) });

  /* spooky and strange */
  add('Spooky', 'Vampire', '#4a0d24', { skin: '#e9dff0', back: p('M6 104q0-44 24-40l20 18 20-18q24-4 24 40z', '#c21d38'), body: '#17101f', mouth: 'fangs', top: p('M27 46q-4-30 23-30t23 30q-3-10-9-14l-14 8-14-8q-6 4-9 14z', '#17101f'), eye: '#c21d38' });
  add('Spooky', 'Zombie', '#5f7a2a', { skin: '#9cc26a', body: '#6a5a7a', mouth: 'none', over: p('M41 60h18v6H41z', '#3a2030') + p('M43 60h3v4h-3zM50 62h3v4h-3zM55 60h3v3h-3z', '#fff') + l('M60 32l8 6M61 38l5-6', '#5a7a35', 2) + l('M32 56l5 4', '#5a7a35', 2), top: p('M28 40q0-22 22-22t22 20l-6-6-5 7-6-8-7 7-6-8-6 9z', '#33402a') });
  add('Spooky', 'Robot', '#2a6f8f', { skin: '#b8c6d3', square: 1, body: '#7f92a5', mouth: 'none', mask: p('M32 38h36v18H32z', '#17303f'), eye: '#4df0d0', robot: 1, over: p('M39 61h22v7H39z', '#17303f') + l('M44 61v7M50 61v7M56 61v7', '#b8c6d3', 1.800), top: l('M50 22V10', '#7f92a5', 3) + c(50, 8, 5, '#ff5a5a') + p('M20 42h7v14h-7zM73 42h7v14h-7z', '#ff9a2e') });
  add('Spooky', 'Alien', '#251a5e', { skin: '#7be08a', body: '#5b3fc0', wide: 1, mouth: 'smile', big: 1, top: l('M38 22Q34 12 26 10M62 22q4-10 12-12', '#7be08a', 3) + c(25, 9, 4, '#ffe14d') + c(75, 9, 4, '#ffe14d') });
  add('Spooky', 'Witch', '#d96a1f', { skin: '#a9cf7f', back: p(LONG, '#5a2a8a'), body: '#1f1630', mouth: 'smirk', top: p('M28 46q4-16 22-16t22 16q-12-8-22-8t-22 8z', '#5a2a8a') + p('M10 36q40-16 80 0-3 6-9 4-31-10-62 0-6 2-9-4z', '#1f1630') + p('M29 32Q42 18 58-2q4 6 0 12 10 8 13 22-21-8-42 0z', '#1f1630') + p('M31 26q19-6 38 0l2 6q-21-8-42 0z', '#ff9a2e'), over: c(60, 57, 2, '#6f9a4a') });
  add('Spooky', 'Ghost', '#34406e', { skin: '#f4f6ff', body: 'none', mouth: 'oh', ghost: 1, over: '<ellipse cx="35" cy="58" rx="4" ry="2.500" fill="#ffb5c8"/><ellipse cx="65" cy="58" rx="4" ry="2.500" fill="#ffb5c8"/>' });
  add('Spooky', 'Mummy', '#b98a3a', { skin: '#efe3c4', body: '#e0d0a8', mouth: 'none', mask: p('M29 42h42v13H29z', '#3a2a1a'), eye: '#ffd21f', over: l('M30 30q20 8 40-2M28 37q22 2 44-1M29 60q20 4 42-3M32 67q18 4 36-2M24 84q26 8 52-2M20 94q30 8 60-2', '#c3ae7a', 2) + p('M70 32l13-5-5 9z', '#efe3c4') });
  add('Spooky', 'Bones', '#17303f', { skin: '#f4f0e4', body: '#22222e', mouth: 'none', mask: c(41, 48, 8, '#1c1c2a') + c(59, 48, 8, '#1c1c2a'), eye: '#ff6a3c', skull: 1, over: p('M47 55h6l-3 6z', '#1c1c2a') + l('M38 66h24M42 63v6M47 63v6M53 63v6M58 63v6', '#1c1c2a', 2), top: p('M58 24l8 6-3 1 5 6', 'none', 'stroke="#b9b09a" stroke-width="2"') });

  /* sweet and innocent */
  const cheeks = '<ellipse cx="34" cy="57" rx="4.500" ry="3" fill="#ff7f9a" opacity=".55"/><ellipse cx="66" cy="57" rx="4.500" ry="3" fill="#ff7f9a" opacity=".55"/>';
  const hood = (f, inner) => p('M20 56q-4-46 30-46t30 46q0 34-30 34T20 56z', f) + (inner || '');
  add('Sweet', 'Angel', '#8fc8f5', { skin: '#f3c7a0', back: p('M26 78Q2 84 4 54q12 6 22 4zM74 78q24 6 22-24-12 6-22 4z', '#fff'), body: '#fff', under: cheeks, top: p('M27 48q-6-10 2-16 0-10 10-10 4-8 12-4 10-4 14 6 10 2 7 12 4 6-1 12-3-10-9-12-14 6-24 0-7 2-11 12z', '#ffd36a') + '<ellipse cx="50" cy="9" rx="17" ry="4.500" fill="none" stroke="#ffe14d" stroke-width="4"/>' });
  add('Sweet', 'Fairy', '#b57be8', { skin: '#8f5a3a', back: p('M24 80Q-4 60 10 36q16 6 22 30zM76 80q28-20 14-44-16 6-22 30z', '#d9fbff', 'opacity=".9"'), body: '#ff8fc0', under: cheeks, mouth: 'grin', top: p('M28 44q0-24 22-24t22 24q-22-14-44 0z', '#4b2030') + c(28, 24, 10, '#4b2030') + c(72, 24, 10, '#4b2030') + star(50, 26, .7, '#ffe14d') });
  add('Sweet', 'Bunny', '#ffc2d8', { skin: '#f3c7a0', back: p('M34 26Q22-6 34-4t10 26zM66 26Q78-6 66-4T56 22z', '#fff') + p('M36 20q-6-20-2-20t5 19zM64 20q6-20 2-20t-5 19z', '#ff9fbd') + hood('#fff'), body: '#fff', under: cheeks, top: p('M29 42q4-14 21-14t21 14q-8-5-21-5t-21 5z', '#7a3b1d'), over: '' });
  add('Sweet', 'Panda', '#7fc97f', { skin: '#e0a878', back: c(26, 18, 11, '#1c1c2a') + c(74, 18, 11, '#1c1c2a') + hood('#fff'), body: '#1c1c2a', under: cheeks, mouth: 'grin', top: p('M28 42q2-18 22-18t22 18q-6-6-12-6l-10 5-10-5q-6 0-12 6z', '#1c1c2a') });
  add('Sweet', 'Kitten', '#ff9a5c', { skin: '#f0bd92', back: p('M22 36 20 4l22 14zM78 36 80 4 58 18z', '#5b5470') + p('M26 24l-1-11 9 7zM74 24l1-11-9 7z', '#ff9fbd') + hood('#5b5470'), body: '#5b5470', under: cheeks + l('M22 56l12 2M22 63l12-1M78 56l-12 2M78 63l-12-1', '#5b5470', 1.800), top: p('M29 42q4-14 21-14t21 14q-8-5-21-5t-21 5z', '#2a1a1a') });
  add('Sweet', 'Baby', '#8fe0d0', { skin: '#f6cfae', body: '#ffe07a', under: cheeks, mouth: 'none', wide: 1, top: l('M50 22q-6-10 2-12 8 0 4 6', '#7a4a28', 3), over: '<ellipse cx="50" cy="64" rx="9" ry="6" fill="#ff7f9a"/>' + c(50, 64, 3.500, '#fff') });
  add('Sweet', 'Unicorn', '#cfa8ff', { skin: '#f3c7a0', back: hood('#fff') + p('M74 24q18 14 8 50-10 0-10-10z', '#ff7fb8') + p('M70 22q12 12 6 40-8-2-8-12z', '#6fd0ff'), body: '#fff', under: cheeks, mouth: 'grin', top: p('M29 42q4-14 21-14t21 14q-8-5-21-5t-21 5z', '#ff7fb8') + p('M44 18 51-6l6 24z', '#ffd23e') + l('M46 12l9-3M45 17l12-4', '#e09a1a', 1.800) });
  add('Sweet', 'Honeybee', '#ffe27a', { skin: '#b97a4e', back: l('M38 14Q34 2 28 2M62 14q4-12 10-12', INK, 2.600) + c(27, 3, 4, INK) + c(73, 3, 4, INK) + hood('#ffc21f'), body: '#ffc21f', stripes: 1, under: cheeks, mouth: 'smile', top: p('M29 42q4-14 21-14t21 14q-8-5-21-5t-21 5z', '#2a1a1a') });

  /* cool grown-ups */
  const shades = (f = '#14141f') => p('M29 42h19l2 3 2-3h19l-1 9q-3 6-9 6-8 0-10-9h-2q-2 9-10 9-6 0-9-6z', f) + l('M34 46l5 0M56 46l5 0', '#fff', 2);
  add('Cool', 'Rockstar', '#2a1040', { skin: '#f0bd92', body: '#14141f', mouth: 'grin', top: p('M42 28Q36 2 50-6q14 8 8 34-8-4-16 0z', '#ff3f8e') + p('M50 26Q48 6 52-4q6 10 3 30z', '#ff9ac4'), over: shades() + p('M30 78l10 10-6 2zM70 78 60 88l6 2z', '#c3cdd9') + c(28, 60, 2.500, '#ffc83d') });
  add('Cool', 'DJ', '#12a5a0', { skin: '#6d432c', body: '#ff5a3c', mouth: 'grin', top: p(SHORT, '#1c1c2a') + l('M24 48Q22 12 50 12t26 36', '#f4f4fa', 6) + p('M18 42h11v20H22q-4 0-4-6zM82 42H71v20h7q4 0 4-6z', '#ffd21f'), over: shades('#5a2ad0') });
  add('Cool', 'Secret agent', '#5a6472', { skin: '#c98a5b', body: '#14141f', mouth: 'flat', top: p('M28 42q-1-25 22-25 25 0 22 25-3-10-8-13-18 4-28-2-6 5-8 15z', '#1c1c2a'), over: shades() + p('M38 78l12 10 12-10 2 26H36z', '#fff') + p('M47 86h6l3 18H44z', '#c21d38') + l('M73 50q5 8-1 16', '#d8dee6', 2) });
  add('Cool', 'Grandma', '#c88fc0', { skin: '#f3c7a0', back: c(50, 12, 12, '#e4e4ee'), body: '#7a5ab0', under: l('M31 60l4 2M69 60l-4 2', '#d9a27a', 2), mouth: 'smile', top: p(CAP, '#e4e4ee'), over: '<g fill="none" stroke="#c21d38" stroke-width="2.800"><circle cx="41" cy="48" r="9"/><circle cx="59" cy="48" r="9"/></g>' + [34, 40, 46, 54, 60, 66].map((x, i) => c(x, 80 + [0, 3, 5, 5, 3, 0][i], 3, '#fff')).join('') });
  add('Cool', 'Cowboy', '#e0a34a', { skin: '#e0a878', body: '#8a3f22', under: p('M33 60q17 20 34 0-1 14-17 16-16-2-17-16z', '#7a4a28', 'opacity=".55"'), mouth: 'smirk', top: p('M6 34q8 10 22 5 22-8 44 0 14 5 22-5-2 16-20 14-24-8-48 0Q8 50 6 34z', '#6b3f1f') + p('M28 38Q26 10 40 10q10 6 20 0 14 0 12 28-22-8-44 0z', '#7f4d28') + p('M28 32q22-8 44 0v6q-22-8-44 0z', '#c21d38'), over: p('M32 78q18 12 36 0L50 98z', '#c21d38') });
  add('Cool', 'Chef', '#e8503a', { skin: '#f3c7a0', body: '#fff', mouth: 'smile', over: p('M50 58q-7-5-13 0-4 3-7 1 4 7 11 4 5-1 9-3 4 2 9 3 7 3 11-4-3 2-7-1-6-5-13 0z', '#4b2a1c') + c(44, 88, 2, '#8a8a9a') + c(56, 88, 2, '#8a8a9a') + c(44, 96, 2, '#8a8a9a') + c(56, 96, 2, '#8a8a9a'), top: p('M30 38Q14 32 22 18q6-8 14-4 6-14 20-8 4-4 14 2 14 2 10 18-2 8-10 12z', '#fff') + p('M30 30h40v12q-20-7-40 0z', '#e4e4ee') });
  add('Cool', 'Astronaut', '#141b45', { skin: '#8f5a3a', body: '#f4f4fa', back: c(50, 46, 40, '#f4f4fa') + c(50, 46, 33, '#26336e') + c(26, 24, 1.500, '#fff'), mouth: 'grin', top: p(SHORT, '#1c1220'), over: '<circle cx="50" cy="46" r="33" fill="#bfe6ff" opacity=".16"/>' + l('M27 34q5-12 16-16', '#fff', 4) + p('M42 86h16v9H42z', '#e23b4e') });
  add('Cool', 'Surfer', '#2fb0e8', { skin: '#d9985f', back: p('M22 46q0-30 28-30t28 30q4 20-4 34-8 0-8-10H34q0 10-8 10-8-14-4-34z', '#ffdf7a'), body: '#ff7a5c', mouth: 'grin', top: p('M27 48q-1-31 24-31 24 0 22 31-10-6-13-18-10 14-33 18z', '#ffe89a'), over: l('M36 82q14 9 28 0', '#fff', 3) + c(50, 87, 3, '#2fb0e8') });

  /* everyday faces */
  const BG = ['#ff8a5c', '#2fb7a3', '#f2b632', '#5b8def', '#e4577b', '#8e63d2', '#4aa95a', '#d9793a'], SKIN = ['#f3c7a0', '#c98a5b', '#8f5a3a', '#e0a878', '#6d432c', '#b97a4e'], HAIR = ['#2a1a1a', '#4b2a1c', '#1c1c2a', '#7a3b1d', '#3a2430', '#a3602c'], SHIRT = ['#fff0e0', '#3b2a5c', '#c8324a', '#1f5f7a', '#ffd35c', '#2c3a4f', '#7fd0c0'];
  for (let n = 0; n < 20; n++) {
    const h = HAIR[(n * 7) % 6], s = n % 8;
    const back = { 1: LONG, 5: 'M25 44q0-25 25-25t25 25v20q-6 6-12 4H37q-6 2-12-4z', 7: 'M66 28q20 4 14 38-2 8-8 4 4-20-8-30z' }[s];
    const top = [p(SHORT, h), p(FRINGE, h), c(50, 13, 9, h) + p('M28 43q0-24 22-24t22 24q-22-14-44 0z', h),
      [[32, 32, 9], [41, 23, 10], [54, 21, 10], [66, 28, 9], [71, 39, 6], [28, 42, 6]].map(([x, y, r]) => c(x, y, r, h)).join(''),
      p('M28 44q-2-22 22-22t22 22z', h) + p('M27 37q0-22 23-22t23 22z', '#c8324a') + p('M27 34h52q4 5-2 7H27z', '#8f1f33'),
      p('M28 45q0-26 22-26t22 26q-4-10-8-12-14 6-28 0-6 4-8 12z', h), p('M27 40q-2-26 23-26t23 26z', '#2c5f7a') + p('M25 34h50v9H25z', '#1d4459') + c(50, 12, 5, '#ffd35c'),
      p('M28 43q0-24 22-24t22 24q-14-6-20-14-6 10-24 14z', h)][s];
    add('Everyday', ['Ari', 'Bela', 'Chiku', 'Dino', 'Echo', 'Fizz', 'Gogo', 'Hari', 'Indu', 'Jojo', 'Kiki', 'Lalu', 'Momo', 'Nivi', 'Ollie', 'Pinky', 'Quin', 'Riya', 'Sunny', 'Tara'][n], BG[(n * 3 + (n >> 3)) % 8], { skin: SKIN[(n * 5 + 1) % 6], body: SHIRT[(n * 3 + 2) % 7], back: back ? p(back, h) : '', top, mouth: n % 3 === 1 ? 'grin' : 'smile',
      under: n % 5 === 3 && [0, 3, 4, 6].includes(s) ? p('M29 50q2 26 21 26t21-26q-4 8-10 8-11-5-22 0-6 0-10-8z', h) : '',
      over: n % 7 === 2 ? '<g fill="none" stroke="#2a1420" stroke-width="2.400"><circle cx="41" cy="48" r="8"/><circle cx="59" cy="48" r="8"/><path d="M49 47h2"/></g>' : '' });
  }

  // mood: '' awake, 'sleep' at night, 'out' when dead.
  const draw = (f, mood) => {
    const line = f.robot || f.eye ? f.eye : f.mask && /1c1c2a|17303f|3a2a1a/.test(f.mask) ? '#fff' : INK;
    const eyes = mood === 'out' ? l('m37 45 7 7m0-7-7 7m19-7 7 7m0-7-7 7', line, 3) : mood === 'sleep' ? l('M36 48q5 4 10 0m8 0q5 4 10 0', line)
      : f.robot ? c(41, 47, 4.500, f.eye) + c(59, 47, 4.500, f.eye) : f.skull ? c(42, 49, 3, f.eye) + c(60, 49, 3, f.eye)
      : f.big ? '<g fill="#14141f"><ellipse cx="38" cy="47" rx="9" ry="11" transform="rotate(-18 38 47)"/><ellipse cx="62" cy="47" rx="9" ry="11" transform="rotate(18 62 47)"/></g>' + c(41, 43, 2.500, '#fff') + c(65, 43, 2.500, '#fff')
      : `<g fill="#fff"><ellipse cx="41" cy="48" rx="5" ry="5.500"/><ellipse cx="59" cy="48" rx="5" ry="5.500"/></g>${c(42, 49, 2.900, f.eye || INK)}${c(60, 49, 2.900, f.eye || INK)}`;
    const mouth = mood === 'out' && f.mouth !== 'none' ? l('M44 64q6-5 12 0') : MOUTH[f.mouth];
    const body = f.body === 'none' ? '' : p('M12 104q2-26 26-28h24q24 2 26 28z', f.body) + (f.stripes ? p('M16 88q34 10 68 0l2 7q-36 10-72 0z', INK) : '');
    const neck = p('M42 66h16v12q-8 8-16 0z', f.skin) + p('M42 70q8 6 16 0v4q-8 6-16 0z', '#000', 'opacity=".14"');
    const head = f.ghost ? p('M20 104V46q0-32 30-32t30 32v58l-10-8-10 8-10-8-10 8-10-8z', f.skin) : f.square ? neck + `<rect x="27" y="22" width="46" height="51" rx="9" fill="${f.skin}"/>`
      : f.wide ? neck + `<ellipse cx="50" cy="46" rx="27" ry="26" fill="${f.skin}"/>` : neck + c(28, 50, 5, f.skin) + c(72, 50, 5, f.skin) + `<ellipse cx="50" cy="48" rx="22" ry="25" fill="${f.skin}"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${p('M0 0h100v100H0z', f.bg)}${p('M0 0h100L0 78z', '#fff', 'opacity=".14"')}${f.back || ''}${body}${head}${f.under || ''}${f.hood || ''}${f.mask || ''}${eyes}${mouth}${f.top || ''}${f.over || ''}</svg>`;
  };
  return list.map((f) => ({ name: f.name, group: f.group, draw: (mood) => draw(f, mood) }));
})();
if (typeof module !== 'undefined') module.exports = FACES;
