// Moonpool species table: who lives where, when they feed, how they fight.
// spot: 0 Reed Shallows, 1 Stone Drop, 2 Lantern Deep.
// hours: [dawn, day, dusk, night] appetite weights.
export const SPOTS = [
  { name: 'Reed Shallows', depth: 'shallow', tint: '#2e7d74' },
  { name: 'Stone Drop', depth: 'mid', tint: '#256b8a' },
  { name: 'Lantern Deep', depth: 'deep', tint: '#1d4e79' },
];

export const SPECIES = [
  { id: 'dace', name: 'Silver Dace', spot: [5, 2, 0], hours: [3, 4, 2, 0],
    cm: [14, 26], kg: [0.1, 0.5], value: 6, fight: 0.25, rarity: 1,
    body: '#c8d6dd', belly: '#eef4f2', fin: '#8fb3bd', stripe: '#7fa6b5',
    flavour: 'A bright coin of a fish, quick as a blink.' },
  { id: 'perch', name: 'Amber Perch', spot: [4, 3, 0], hours: [3, 4, 3, 0],
    cm: [18, 34], kg: [0.3, 1.1], value: 11, fight: 0.45, rarity: 1,
    body: '#d99a3d', belly: '#f6dfae', fin: '#b35f2a', stripe: '#8a4a1f',
    flavour: 'Striped like late sunlight through reeds.' },
  { id: 'tench', name: 'Moss Tench', spot: [4, 1, 1], hours: [2, 2, 4, 1],
    cm: [24, 44], kg: [0.8, 2.6], value: 16, fight: 0.55, rarity: 2,
    body: '#5d7a3a', belly: '#c9cf9a', fin: '#40552a', stripe: '#47602e',
    flavour: 'Slow, heavy, and smelling faintly of pondweed.' },
  { id: 'trout', name: 'Ember Trout', spot: [1, 5, 1], hours: [4, 2, 4, 0],
    cm: [26, 48], kg: [0.6, 2.2], value: 24, fight: 0.8, rarity: 2,
    body: '#7d8f6a', belly: '#f2e3c2', fin: '#c96f3b', stripe: '#d4573b',
    flavour: 'It runs upstream in its heart even on your line.' },
  { id: 'pike', name: 'Stone Pike', spot: [0, 5, 2], hours: [2, 3, 3, 1],
    cm: [40, 78], kg: [1.5, 5.5], value: 38, fight: 1.05, rarity: 3,
    body: '#4e6e5d', belly: '#d8e2c8', fin: '#33473c', stripe: '#cfe0b0',
    flavour: 'A grey-green ambush with a grin full of needles.' },
  { id: 'catfish', name: 'Whisker Catfish', spot: [0, 2, 5], hours: [0, 1, 3, 5],
    cm: [45, 92], kg: [2.5, 9], value: 46, fight: 1.0, rarity: 3,
    body: '#4a4a63', belly: '#b9b4c9', fin: '#33334a', stripe: '#6a6a8c',
    flavour: 'It tastes the dark with its whiskers and approves of you.' },
  { id: 'eel', name: 'Glass Eel', spot: [1, 1, 4], hours: [0, 0, 3, 5],
    cm: [38, 70], kg: [0.4, 1.4], value: 52, fight: 0.9, rarity: 4,
    body: '#9fd8d2', belly: '#e8fff8', fin: '#5fb3ac', stripe: '#d8fff2',
    flavour: 'Half ribbon, half rumour. It ties knots in moonlight.' },
  { id: 'koi', name: 'Moon Koi', spot: [0, 1, 5], hours: [0, 0, 2, 6],
    cm: [36, 64], kg: [1.2, 4.2], value: 95, fight: 1.15, rarity: 5,
    body: '#f4ead2', belly: '#fffaf0', fin: '#e8b34b', stripe: '#e4572e',
    flavour: 'The lake keeps one pale lantern of its own. Tonight it bit.' },
  { id: 'sturgeon', name: 'Lantern Sturgeon', spot: [0, 2, 5], hours: [1, 1, 3, 4],
    cm: [70, 130], kg: [6, 18], value: 120, fight: 1.35, rarity: 5,
    body: '#5b6b7a', belly: '#cfd8dc', fin: '#3d4a56', stripe: '#ffd76a',
    flavour: 'Older than the dock, armoured like a slow comet.' },
  { id: 'sunfish', name: 'Dawn Sunfish', spot: [3, 2, 0], hours: [6, 2, 0, 0],
    cm: [15, 28], kg: [0.2, 0.8], value: 18, fight: 0.4, rarity: 2,
    body: '#f0b84b', belly: '#ffe9b0', fin: '#e07b39', stripe: '#c95d2a',
    flavour: 'It only wakes for the first gold minute of the day.' },
];

export const GEAR = [
  { id: 'rod', name: 'Longer rod', icon: '🎣', base: 60,
    blurb: 'Charge casts fly farther and land softer.',
    levels: ['Bamboo rod', 'Ash rod', 'Carbon rod', 'Moonwood rod'] },
  { id: 'line', name: 'Stronger line', icon: '🧵', base: 55,
    blurb: 'The red zone starts later; snaps forgive more.',
    levels: ['Twine line', 'Braided line', 'Silk-steel line', 'Starlight line'] },
  { id: 'lure', name: 'Brighter lure', icon: '✨', base: 70,
    blurb: 'Bites come sooner and rarer fish take notice.',
    levels: ['Bread lure', 'Copper spinner', 'Glow grub', 'Lantern lure'] },
  { id: 'basket', name: 'Bigger basket', icon: '🧺', base: 45,
    blurb: 'Carry more of the day before you must sell.',
    levels: ['Cloth basket', 'Wicker basket', 'Creel', 'Cold creel'] },
];

export function basketCapacity(level) { return 6 + level * 4; }
export function gearPrice(gear, level) { return Math.round(gear.base * Math.pow(1.9, level)); }

// Weighted pick for a bite at a spot and hour; luck nudges rarity upward.
export function pickSpecies(spot, hour, luck, rand) {
  let total = 0;
  const weights = SPECIES.map((s) => {
    const w = s.spot[spot] * (0.25 + s.hours[hour]) *
      (s.rarity >= 4 ? 0.35 + luck * 0.5 : 1);
    total += w;
    return w;
  });
  let roll = rand() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollCatch(species, rand) {
  const t = Math.pow(rand(), 1.6); // most fish modest, a few are monsters
  const cm = species.cm[0] + t * (species.cm[1] - species.cm[0]);
  const kg = species.kg[0] + Math.pow(t, 1.3) * (species.kg[1] - species.kg[0]);
  const value = Math.max(2, Math.round(species.value * (0.55 + t * 1.15)));
  const stars = t > 0.82 ? 3 : t > 0.45 ? 2 : 1;
  return { species, cm: Math.round(cm), kg: Math.round(kg * 10) / 10, value, stars, t };
}
