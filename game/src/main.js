// Moonpool game loop: cast, read the bobber, hook, play the tension,
// then log the catch and spend the day at the tackle shop.
import { SPECIES, SPOTS, GEAR, basketCapacity, gearPrice, pickSpecies, rollCatch } from './species.js';
import { drawScene, drawFish, W, H, ANGLER } from './scene.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// Seeded randomness for screenshot scenes; ordinary play uses Math.random.
let seed = Number(params.get('seed') || 0);
const rand = seed
  ? () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  : Math.random;
const between = (a, b) => a + rand() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const DAY_SECONDS = 210;
const HOURS = [
  { name: 'Dawn', icon: '🌅', until: 0.24 },
  { name: 'Day', icon: '☀️', until: 0.56 },
  { name: 'Dusk', icon: '🌇', until: 0.85 },
  { name: 'Night', icon: '🌙', until: 1.01 },
];

const state = {
  phase: 'idle', // idle | charging | flying | waiting | bite | fight | catch | dayEnd
  day: 1,
  dayT: 0.07,
  spot: 0,
  coins: 40,
  basket: [],
  caughtToday: 0,
  soldToday: 0,
  released: 0,
  luck: 0,
  gear: { rod: 0, line: 0, lure: 0, basket: 0 },
  aim: { x: 820, y: 575 },
  charge: 0,
  bobber: null,
  flight: null,
  wait: null,
  fight: null,
  pendingCatch: null,
  shadows: [],
  ripples: [],
  particles: [],
  paused: false,
  panelOpen: false,
  helpOpen: false,
  holding: false,
  reelTickAt: 0,
  toastUntil: 0,
};

function hourIndex() {
  return HOURS.findIndex((h) => state.dayT < h.until);
}
function basketValue() {
  return state.basket.reduce((sum, c) => sum + c.value, 0);
}

function toast(text, seconds = 2.2) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  state.toastUntil = performance.now() / 1000 + seconds;
}
function hint(html) { $('hint').innerHTML = html; }

function refreshHud() {
  const hour = HOURS[hourIndex()];
  $('clockPill').textContent = hour.icon + ' ' + hour.name + ' · Day ' + state.day;
  $('catchPill').textContent = '🐟 Caught ' + state.caughtToday +
    ' · basket ' + state.basket.length + '/' + basketCapacity(state.gear.basket);
  $('valuePill').textContent = '🧺 Basket ' + basketValue() + 'c';
  $('coinPill').textContent = '● ' + state.coins + ' coins';
  document.querySelectorAll('.spot').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.spot) === state.spot);
  });
}

// --- ambient fish shadows -------------------------------------------------
function spawnShadows() {
  state.shadows = [];
  const hour = hourIndex();
  for (let i = 0; i < 7; i++) {
    const species = pickSpecies(state.spot, hour, state.luck, rand);
    state.shadows.push({
      species,
      x: between(430, 1210),
      y: between(478, 662),
      len: between(58, 118) * (species.rarity >= 4 ? 1.35 : 1),
      dir: rand() < 0.5 ? -1 : 1,
      speed: between(14, 34),
      phase: between(0, 9),
      target: null,
    });
  }
}
function updateShadows(dt, t) {
  for (const s of state.shadows) {
    if (s.target) {
      const dx = s.target.x - s.x, dy = s.target.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const step = Math.min(d, 95 * dt);
      s.x += (dx / d) * step; s.y += (dy / d) * step;
      s.dir = dx >= 0 ? 1 : -1;
      if (d < 26) s.target = null;
    } else {
      s.x += s.dir * s.speed * dt;
      s.y += Math.sin(t * 0.8 + s.phase) * 7 * dt;
      if (s.x < 390) s.dir = 1;
      if (s.x > 1230) s.dir = -1;
      s.y = clamp(s.y, 468, 676);
    }
  }
}

function ripple(x, y, life = 1.1) {
  state.ripples.push({ x, y, age: 0, life });
}
function splash(x, y, count = 22, power = 1) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: between(-95, 95) * power,
      vy: between(-230, -60) * power,
      r: between(1.6, 4.2),
      age: 0, life: between(0.4, 0.85),
    });
  }
  ripple(x, y + 4, 1.3);
}
function updateFx(dt) {
  for (const r of state.ripples) r.age += dt;
  state.ripples = state.ripples.filter((r) => r.age < r.life);
  for (const p of state.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 640 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
}

// --- casting ---------------------------------------------------------------
function startCharge() {
  if (state.phase !== 'idle' || state.panelOpen || state.helpOpen) return;
  state.phase = 'charging';
  state.charge = 0;
  hint('Release to throw — farther casts reach warier fish');
}
function releaseCast() {
  if (state.phase !== 'charging') return;
  const power = 0.22 + state.charge * 0.78;
  const reach = (560 + state.gear.rod * 90) * power;
  const landX = clamp(430 + reach * clamp((state.aim.x - 430) / 700, 0.25, 1.15), 470, 1225);
  const landY = clamp(state.aim.y + (power - 0.6) * 40, 472, 668);
  state.flight = {
    t: 0, dur: 0.55 + power * 0.5,
    from: { x: ANGLER.x + 250, y: ANGLER.y - 140 },
    to: { x: landX, y: landY },
    power,
  };
  state.bobber = { x: state.flight.from.x, y: state.flight.from.y };
  state.phase = 'flying';
  state.charge = 0;
  sfx.cast();
  hint('The lure settles… watch the bobber, not the ripples');
}
function landBobber() {
  const { x, y } = state.flight.to;
  state.bobber = { x, y };
  state.flight = null;
  state.phase = 'waiting';
  sfx.plop();
  splash(x, y, 12, 0.55);
  // A nearby shadow is drawn in; bite timing rewards a well-placed cast.
  let nearest = null, best = 1e9;
  for (const s of state.shadows) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < best) { best = d; nearest = s; }
  }
  if (nearest) nearest.target = { x: x + between(-30, 30), y: y + between(6, 30) };
  const lureSpeed = 1 - state.gear.lure * 0.16;
  const placement = clamp(best / 420, 0, 1);
  state.wait = {
    biteAt: between(2.6, 5.4) * lureSpeed * (0.65 + placement * 0.8),
    nibbles: [between(0.9, 1.8), between(2.0, 3.2)].filter((n) => n < 4),
    age: 0, dip: 0, species: null,
  };
  hint(best < 150 ? 'A shadow turns toward your lure…' : 'Quiet water. Patience, or recast nearer a shadow (R)');
}
function recast() {
  if (!['waiting', 'bite'].includes(state.phase)) return;
  state.phase = 'idle'; state.bobber = null; state.wait = null;
  hint('Hold <b>SPACE</b> to charge your cast — release to throw');
}

// --- bite and fight ----------------------------------------------------------
function beginBite() {
  state.phase = 'bite';
  state.wait.species = pickSpecies(state.spot, hourIndex(), state.luck + state.gear.lure * 0.22, rand);
  state.wait.window = 0.95;
  sfx.bite();
  splash(state.bobber.x, state.bobber.y, 16, 0.8);
  hint('<b>NOW!</b> Press SPACE to hook it!');
}
function hookFish() {
  if (state.phase === 'waiting') {
    // Struck at a nibble: the fish spooks and the wait restarts longer.
    sfx.escape();
    toast('Too soon — that was only a nibble');
    state.wait.age = 0;
    state.wait.biteAt = between(3.5, 6);
    state.wait.nibbles = [between(1, 2)];
    splash(state.bobber.x, state.bobber.y, 10, 0.6);
    return;
  }
  if (state.phase !== 'bite') return;
  const species = state.wait.species;
  const startDistance = clamp((state.bobber.x - 350) / 58, 4.5, 15);
  state.fight = {
    species,
    distance: startDistance,
    startDistance,
    tension: 0.34,
    surging: false,
    surgeIn: between(1.2, 2.2),
    surgeFor: 0,
    strain: 0,
    slack: 0,
    x: state.bobber.x,
    y: state.bobber.y + 16,
    dir: -1,
    label: species.name,
  };
  state.phase = 'fight';
  state.wait = null;
  sfx.hook();
  splash(state.fight.x, state.fight.y, 30, 1.1);
  toast('Hooked a ' + species.name + '!');
  hint('Hold to reel while it rests — <b>let go when it runs</b>');
}
function loseFish(reason) {
  if (reason === 'snap') { sfx.snap(); toast('💥 The line snapped!'); }
  else { sfx.escape(); toast('It shook free…'); }
  if (state.fight) splash(state.fight.x, state.fight.y, 26, 1);
  state.fight = null; state.bobber = null; state.phase = 'idle';
  hint('Hold <b>SPACE</b> to charge your cast — release to throw');
}
function updateFight(dt, t) {
  const f = state.fight;
  const power = f.species.fight;
  if (f.surging) {
    f.surgeFor -= dt;
    if (f.surgeFor <= 0) { f.surging = false; f.surgeIn = between(1.4, 2.9) / (0.7 + power * 0.4); }
  } else {
    f.surgeIn -= dt;
    if (f.surgeIn <= 0) {
      f.surging = true;
      f.surgeFor = between(0.85, 1.5) * (0.7 + power * 0.45);
      splash(f.x, f.y - 6, 18, 0.9);
      sfx.splash();
    }
  }
  const redAt = 0.78 + state.gear.line * 0.05;
  if (state.holding) {
    const reelRate = (f.surging ? 0.55 : 2.35) * (1 + state.gear.rod * 0.12);
    f.distance -= reelRate * dt;
    f.tension += (f.surging ? 0.62 : 0.30) * power * dt;
    if (t - state.reelTickAt > 0.09) { sfx.reelTick(); state.reelTickAt = t; }
  } else {
    f.tension -= 0.52 * dt;
    f.distance += (f.surging ? 1.25 * power : 0.12) * dt;
  }
  f.tension = clamp(f.tension, 0, 1.08);
  f.distance = clamp(f.distance, 0, f.startDistance + 2.5);
  if (f.tension > redAt) f.strain += dt; else f.strain = Math.max(0, f.strain - dt * 1.6);
  if (f.tension < 0.07) f.slack += dt; else f.slack = 0;
  if (f.strain > 0.42 + state.gear.line * 0.2) return loseFish('snap');
  if (f.slack > 2.4) return loseFish('escape');
  if (f.distance >= f.startDistance + 2.4) return loseFish('escape');
  // Fish position tracks remaining distance; it lunges as it surges.
  const targetX = 392 + (f.distance / f.startDistance) * (state.bobber.x - 392);
  f.x += (targetX - f.x) * Math.min(1, dt * 2.6);
  f.y = clamp(state.bobber.y + 18 + Math.sin(t * 3.1) * 9, 486, 676);
  f.dir = f.surging ? 1 : -1;
  if (rand() < dt * (f.surging ? 9 : 2.5)) splash(f.x + between(-40, 40), f.y - 8, 7, 0.7);
  if (f.distance <= 0.35) landCatch();
}
function landCatch() {
  const caught = rollCatch(state.fight.species, rand);
  state.pendingCatch = caught;
  splash(state.fight.x, state.fight.y, 42, 1.25);
  state.fight = null; state.bobber = null;
  state.phase = 'catch';
  sfx.catchJingle(caught.species.rarity);
  showCatchCard(caught);
  refreshHud();
}

// --- catch card, log and shop ------------------------------------------------
function showCatchCard(caught) {
  const s = caught.species;
  $('catchTag').textContent = s.rarity >= 4 ? '✦ RARE CATCH ✦' : 'NEW CATCH';
  $('catchName').textContent = s.name;
  $('catchStars').textContent = '★'.repeat(caught.stars) + '☆'.repeat(3 - caught.stars);
  $('catchStats').textContent =
    caught.cm + ' cm · ' + caught.kg + ' kg · worth ' + caught.value + ' coins';
  $('catchFlavour').textContent = s.flavour;
  const art = $('catchArt').getContext('2d');
  art.clearRect(0, 0, 360, 150);
  const g = art.createLinearGradient(0, 0, 0, 150);
  g.addColorStop(0, 'rgba(70,130,160,0.35)'); g.addColorStop(1, 'rgba(16,40,70,0.55)');
  art.fillStyle = g;
  art.beginPath(); art.roundRect(0, 0, 360, 150, 16); art.fill();
  for (let i = 0; i < 14; i++) {
    art.fillStyle = 'rgba(255,255,255,0.35)';
    art.beginPath();
    art.arc(20 + ((i * 67) % 320), 18 + ((i * 41) % 115), 2 + (i % 3), 0, Math.PI * 2);
    art.fill();
  }
  drawFish(art, 180, 78, 250, 1, s, 1.2, 1, true);
  const full = state.basket.length >= basketCapacity(state.gear.basket);
  $('keepBtn').disabled = full;
  $('keepBtn').textContent = full ? 'Basket full — sell first (L)' : 'Keep in basket';
  $('catchCard').classList.remove('hidden');
}
function resolveCatch(keep) {
  const caught = state.pendingCatch;
  if (!caught) return;
  state.caughtToday += 1;
  if (keep) {
    state.basket.push(caught);
    toast(caught.species.name + ' kept · basket now ' + basketValue() + 'c');
  } else {
    state.released += 1;
    state.luck = Math.min(1, state.luck + 0.16);
    toast('Released with thanks — luck rises 🍀');
    splash(430, 560, 20, 0.8);
  }
  state.pendingCatch = null;
  state.phase = 'idle';
  $('catchCard').classList.add('hidden');
  hint('Hold <b>SPACE</b> to charge your cast — release to throw');
  refreshHud();
}
$('keepBtn').addEventListener('click', () => resolveCatch(true));
$('releaseBtn').addEventListener('click', () => resolveCatch(false));

function renderPanel() {
  const list = $('logList');
  list.innerHTML = '';
  if (!state.basket.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Nothing yet — the lake is waiting.';
    list.appendChild(li);
  }
  for (const c of [...state.basket].sort((a, b) => b.value - a.value)) {
    const li = document.createElement('li');
    const left = document.createElement('span');
    left.textContent = '★'.repeat(c.stars) + ' ' + c.species.name + ' · ' + c.cm + ' cm';
    const right = document.createElement('span');
    right.className = 'val';
    right.textContent = c.value + 'c';
    li.append(left, right);
    list.appendChild(li);
  }
  $('basketTotal').textContent = '· ' + basketValue() + 'c';
  $('sellBtn').disabled = !state.basket.length;
  $('sellBtn').textContent = state.basket.length
    ? 'Sell whole basket for ' + basketValue() + ' coins'
    : 'Basket is empty';
  $('dayWorth').textContent =
    'Day ' + state.day + ' so far: ' + state.caughtToday + ' caught, ' +
    state.released + ' released, ' + state.soldToday + 'c already sold. ' +
    'With the basket, today is worth ' + (state.soldToday + basketValue()) + 'c.';
  const shop = $('shopList');
  shop.innerHTML = '';
  for (const gear of GEAR) {
    const level = state.gear[gear.id];
    const maxed = level >= gear.levels.length - 1;
    const price = maxed ? null : gearPrice(gear, level);
    const row = document.createElement('div');
    row.className = 'shopItem';
    const text = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = gear.icon + ' ' + gear.levels[level];
    const lvl = document.createElement('span');
    lvl.className = 'lvl';
    lvl.textContent = '  ' + '●'.repeat(level + 1) + '○'.repeat(gear.levels.length - level - 1);
    title.appendChild(lvl);
    const blurb = document.createElement('small');
    blurb.textContent = maxed ? gear.blurb + ' (best there is)' :
      gear.blurb + ' Next: ' + gear.levels[level + 1] + '.';
    text.append(title, blurb);
    const buy = document.createElement('button');
    buy.type = 'button';
    buy.textContent = maxed ? 'MAX' : price + 'c';
    buy.disabled = maxed || state.coins < price;
    buy.addEventListener('click', () => {
      if (state.coins < price) { sfx.denied(); return; }
      state.coins -= price;
      state.gear[gear.id] += 1;
      sfx.buy();
      toast(gear.levels[state.gear[gear.id]] + ' equipped!');
      renderPanel(); refreshHud();
    });
    row.append(text, buy);
    shop.appendChild(row);
  }
}
function togglePanel(force) {
  state.panelOpen = force !== undefined ? force : !state.panelOpen;
  if (state.panelOpen) renderPanel();
  $('panel').classList.toggle('hidden', !state.panelOpen);
}
function toggleHelp(force) {
  state.helpOpen = force !== undefined ? force : !state.helpOpen;
  $('help').classList.toggle('hidden', !state.helpOpen);
}
$('logBtn').addEventListener('click', () => togglePanel());
$('closePanel').addEventListener('click', () => togglePanel(false));
$('helpBtn').addEventListener('click', () => toggleHelp());
$('closeHelp').addEventListener('click', () => toggleHelp(false));
$('sellBtn').addEventListener('click', () => {
  if (!state.basket.length) return;
  const total = basketValue();
  state.coins += total;
  state.soldToday += total;
  state.basket = [];
  sfx.coin();
  toast('Sold for ' + total + ' coins 💰');
  if (state.pendingCatch) {
    $('keepBtn').disabled = false;
    $('keepBtn').textContent = 'Keep in basket';
  }
  renderPanel(); refreshHud();
});
$('soundBtn').addEventListener('click', () => {
  setMuted(!isMuted());
  $('soundBtn').textContent = isMuted() ? '🔇' : '🔊';
});

// --- spots and the day ---------------------------------------------------------
function setSpot(index) {
  if (state.spot === index || ['fight', 'bite', 'catch'].includes(state.phase)) return;
  state.spot = index;
  state.phase = 'idle'; state.bobber = null; state.wait = null; state.flight = null;
  spawnShadows();
  toast(SPOTS[index].name);
  hint('Hold <b>SPACE</b> to charge your cast — release to throw');
  refreshHud();
}
document.querySelectorAll('.spot').forEach((el) => {
  el.addEventListener('click', () => setSpot(Number(el.dataset.spot)));
});
function endDay() {
  state.phase = 'dayEnd';
  state.bobber = null; state.fight = null; state.wait = null;
  sfx.dayEnd();
  $('dayEndTitle').textContent = 'Day ' + state.day + ' is done';
  $('dayEndStats').innerHTML =
    'Caught <b>' + state.caughtToday + '</b> · released <b>' + state.released + '</b><br>' +
    'Sold <b>' + state.soldToday + 'c</b> · basket still holds <b>' + basketValue() + 'c</b><br>' +
    'The day was worth <b>' + (state.soldToday + basketValue()) + ' coins</b>.';
  $('dayEnd').classList.remove('hidden');
}
$('nextDayBtn').addEventListener('click', () => {
  state.day += 1;
  state.dayT = 0.05;
  state.caughtToday = 0; state.soldToday = 0; state.released = 0;
  state.phase = 'idle';
  $('dayEnd').classList.add('hidden');
  spawnShadows(); refreshHud();
  toast('🌅 Dawn of day ' + state.day);
  hint('Hold <b>SPACE</b> to charge your cast — release to throw');
});

// --- input ---------------------------------------------------------------------
function pressAction() {
  if (state.panelOpen || state.helpOpen || state.paused) return;
  if (state.phase === 'idle') startCharge();
  else if (state.phase === 'waiting' || state.phase === 'bite') hookFish();
}
function releaseAction() {
  if (state.phase === 'charging') releaseCast();
}
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); state.holding = true; pressAction(); }
  else if (e.key === '1' || e.key === '2' || e.key === '3') setSpot(Number(e.key) - 1);
  else if (e.key === 'l' || e.key === 'L') togglePanel();
  else if (e.key === 'h' || e.key === 'H') toggleHelp();
  else if (e.key === 'm' || e.key === 'M') $('soundBtn').click();
  else if (e.key === 'p' || e.key === 'P') {
    state.paused = !state.paused;
    toast(state.paused ? 'Paused' : 'Back to the water');
  }
  else if (e.key === 'r' || e.key === 'R') recast();
  else if (e.key === 'Escape') { togglePanel(false); toggleHelp(false); }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') { state.holding = false; releaseAction(); }
});
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  state.aim.x = (e.clientX - r.left) / r.width * W;
  state.aim.y = (e.clientY - r.top) / r.height * H;
});
canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect();
  state.aim.x = (e.clientX - r.left) / r.width * W;
  state.aim.y = (e.clientY - r.top) / r.height * H;
  state.holding = true;
  pressAction();
});
window.addEventListener('pointerup', () => {
  if (state.holding) { state.holding = false; releaseAction(); }
});

// --- update and render -----------------------------------------------------------
function update(dt, t) {
  if (performance.now() / 1000 > state.toastUntil) $('toast').classList.remove('show');
  if (state.paused || state.panelOpen || state.helpOpen || state.phase === 'catch' || state.phase === 'dayEnd') {
    updateFx(dt);
    return;
  }
  state.dayT += dt / DAY_SECONDS;
  if (state.dayT >= 1) { state.dayT = 1; endDay(); return; }
  if (state.phase === 'charging') {
    state.charge = clamp(state.charge + dt * 0.85, 0, 1);
  } else if (state.phase === 'flying') {
    const f = state.flight;
    f.t += dt / f.dur;
    const k = Math.min(1, f.t);
    state.bobber.x = f.from.x + (f.to.x - f.from.x) * k;
    state.bobber.y = f.from.y + (f.to.y - f.from.y) * k - Math.sin(k * Math.PI) * 120;
    if (f.t >= 1) landBobber();
  } else if (state.phase === 'waiting') {
    const w = state.wait;
    w.age += dt;
    w.dip = Math.max(0, w.dip - dt * 2.4);
    if (w.nibbles.length && w.age >= w.nibbles[0]) {
      w.nibbles.shift();
      w.dip = 0.55;
      ripple(state.bobber.x, state.bobber.y + 5, 0.8);
      sfx.nibble();
      hint('A nibble… not yet. Wait for the plunge');
    }
    if (rand() < dt * 0.7) ripple(state.bobber.x + between(-26, 26), state.bobber.y + between(2, 14), 0.9);
    if (w.age >= w.biteAt) beginBite();
  } else if (state.phase === 'bite') {
    state.wait.window -= dt;
    state.wait.dip = 1;
    if (state.wait.window <= 0) {
      toast('Too slow — it spat the lure');
      sfx.escape();
      state.phase = 'idle'; state.bobber = null; state.wait = null;
      hint('Hold <b>SPACE</b> to charge your cast — release to throw');
    }
  } else if (state.phase === 'fight') {
    updateFight(dt, t);
  }
  updateShadows(dt, t);
  updateFx(dt);
  refreshHud();
}

function view(t) {
  const v = {
    t, dayT: state.dayT, spot: state.spot,
    shadows: state.shadows, ripples: state.ripples, particles: state.particles,
    bobber: null, bobberDip: 0, biteFlash: 0,
    lineTo: null, lineSag: 46, tension: 0,
    rodBend: 0.08, rodLift: 0, lean: 0,
    charge: state.phase === 'charging' ? state.charge : null,
    aim: state.aim, reeling: state.holding && state.phase === 'fight',
    hooked: null, fight: null,
  };
  if (state.phase === 'charging') { v.rodLift = state.charge * 0.8; v.lean = -0.4; }
  if (state.phase === 'flying' && state.bobber) {
    v.lineTo = state.bobber; v.lineSag = 12; v.rodLift = 0.35; v.lean = 0.5;
  }
  if ((state.phase === 'waiting' || state.phase === 'bite') && state.bobber) {
    v.bobber = state.bobber;
    v.bobberDip = state.wait ? state.wait.dip : 0;
    v.biteFlash = state.phase === 'bite' ? clamp(state.wait.window / 0.95, 0, 1) : 0;
    v.lineTo = { x: state.bobber.x, y: state.bobber.y - 12 };
    v.lineSag = 58;
  }
  if (state.phase === 'fight' && state.fight) {
    const f = state.fight;
    v.hooked = {
      x: f.x, y: f.y, dir: f.dir, species: f.species,
      len: 118 + f.species.fight * 46,
    };
    v.lineTo = { x: f.x + f.dir * v.hooked.len * 0.42, y: f.y - 6 };
    v.lineSag = 8 + (1 - f.tension) * 34;
    v.tension = f.tension;
    v.rodBend = 0.25 + f.tension * 0.75;
    v.lean = f.tension * 0.8;
    v.fight = {
      tension: clamp(f.tension, 0, 1),
      redAt: 0.78 + state.gear.line * 0.05,
      surging: f.surging,
      distance: f.distance, startDistance: f.startDistance,
      label: f.species.name,
    };
  }
  return v;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  drawScene(ctx, view(t));
  requestAnimationFrame(frame);
}

// --- screenshot scenes: real game states, staged deterministically ---------------
function stageShot(name) {
  state.coins = 186;
  state.caughtToday = 7;
  state.soldToday = 64;
  state.released = 2;
  state.gear = { rod: 1, line: 1, lure: 1, basket: 0 };
  const byId = (id) => SPECIES.find((s) => s.id === id);
  state.basket = [
    { species: byId('trout'), cm: 41, kg: 1.6, value: 31, stars: 2 },
    { species: byId('perch'), cm: 29, kg: 0.8, value: 14, stars: 2 },
    { species: byId('pike'), cm: 63, kg: 3.4, value: 44, stars: 3 },
    { species: byId('dace'), cm: 21, kg: 0.3, value: 7, stars: 1 },
  ];
  if (name === 'fight') {
    state.dayT = 0.74; state.spot = 1;
    state.bobber = { x: 905, y: 548 };
    state.phase = 'fight';
    state.holding = true;
    state.fight = {
      species: byId('pike'), distance: 6.4, startDistance: 11.5,
      tension: 0.63, surging: true, surgeIn: 0, surgeFor: 99,
      strain: 0, slack: 0, x: 812, y: 566, dir: 1, label: 'Stone Pike',
    };
    hint('Hold to reel while it rests — <b>let go when it runs</b>');
    toast('Hooked a Stone Pike!', 60);
    splash(812, 552, 34, 1.15);
    ripple(812, 578, 1.6); ripple(760, 592, 1.4);
  } else if (name === 'catch') {
    state.dayT = 0.93; state.spot = 2;
    state.phase = 'catch';
    state.pendingCatch = { species: byId('koi'), cm: 57, kg: 3.4, value: 118, stars: 3 };
    showCatchCard(state.pendingCatch);
    hint('A Moon Koi, under a real moon');
  } else if (name === 'log') {
    state.dayT = 0.8; state.spot = 2;
    togglePanel(true);
    hint('The day, counted — sell it or upgrade');
  } else if (name === 'cast') {
    state.dayT = 0.16; state.spot = 0;
    state.phase = 'waiting';
    state.bobber = { x: 838, y: 566 };
    state.wait = { biteAt: 99, nibbles: [], age: 0, dip: 0.4, species: null };
    hint('A shadow turns toward your lure…');
    ripple(838, 572, 1.5); ripple(790, 590, 1.2);
  }
  spawnShadows();
  if (name === 'cast') {
    state.shadows[0].x = 760; state.shadows[0].y = 592; state.shadows[0].dir = 1;
    state.shadows[0].len = 104;
  }
  refreshHud();
}

spawnShadows();
refreshHud();
if (params.get('shot')) stageShot(params.get('shot'));
requestAnimationFrame(frame);
