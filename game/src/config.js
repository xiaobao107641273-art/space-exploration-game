// Every tuning number, colour and name in one place. The galaxy is a fixed 7200x4800
// logical area; the renderer scales a 1280x720 view of it to the window, so no rule
// below depends on the screen size.
export const GALAXY = { width: 7200, height: 4800 };

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 16,
  turnSpeed: 3.4,
  thrust: 300,
  maxSpeed: 460,
  drag: 0.14,
  brake: 240,
  hull: 100,
  fuel: 100,
  cargo: 10,
  laserCooldown: 0.22,
  laserSpeed: 760,
  laserRange: 620,
  scanRange: 300,
  scanTime: 2.5,
  dockRange: 260,
  scoopRange: 340,
};

export const ECONOMY = {
  startCredits: 60,
  fuelPrice: 1, // credits per unit of fuel at the station
  repairPrice: 2, // credits per hull point
  titaniumPrice: 9,
  relicPrice: 0, // relics are kept for the expedition score, never sold
  surveyGrant: 25, // credits paid per planet surveyed
  anomalyGrant: 40,
  salvage: 30, // credits from a destroyed pirate
};

export const UPGRADES = [
  { id: 'engine', name: 'Ion Engine Mk II', desc: '+35% thrust, +15% top speed', cost: 120, max: 3 },
  { id: 'tank', name: 'Fuel Tank', desc: '+60 max fuel', cost: 90, max: 3 },
  { id: 'cargo', name: 'Cargo Racks', desc: '+10 cargo space', cost: 70, max: 3 },
  { id: 'shield', name: 'Shield Plating', desc: '+40 max hull, slow repair', cost: 110, max: 3 },
  { id: 'scanner', name: 'Long-Range Scanner', desc: '+140 scan range, faster scans', cost: 80, max: 2 },
];

export const PIRATE = {
  radius: 14,
  hull: 40,
  speed: 240,
  fireRange: 430,
  fireInterval: 1.7,
  boltSpeed: 420,
  boltDamage: 6,
  spawnInterval: 26,
  maxActive: 3,
};

export const ASTEROID = {
  minRadius: 14,
  maxRadius: 42,
  countPerBelt: 42,
  hitDamage: 8,
};

export const PALETTE = {
  space0: '#05070f',
  space1: '#0a1024',
  nebulaA: '#2a1b4d',
  nebulaB: '#0d2f45',
  nebulaC: '#4d1b2e',
  star: '#fff7d6',
  text: '#e8eef7',
  muted: '#9aa7bd',
  dim: '#5d6b82',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2c3a55',
  accent: '#5fd4ff',
  gold: '#f2c94c',
  green: '#6fe3a5',
  red: '#ff6b5e',
  orange: '#ff9f43',
  fuel: '#5fd4ff',
  hull: '#6fe3a5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best expedition score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-expedition.best';

/** The five star systems, in the order the expedition is meant to reach them. */
export const SYSTEMS = [
  {
    id: 'solara', name: 'Solara', colour: '#ffd27a', starRadius: 84, x: 950, y: 950,
    blurb: 'Home system. Meridian Station orbits here.',
    planets: [
      { name: 'Verdant', kind: 'terran', colour: '#4da96b', radius: 46, orbit: 340, size: 1.0 },
      { name: 'Cinder', kind: 'rocky', colour: '#b06a45', radius: 30, orbit: 560, size: 0.7 },
    ],
    anomaly: { name: 'Derelict Freighter', kind: 'derelict', x: 1500, y: 520 },
    gasGiant: null,
  },
  {
    id: 'theros', name: 'Theros', colour: '#7ad4ff', starRadius: 70, x: 2650, y: 750,
    blurb: 'Blue giant. Ocean world Aqua, desert Dune, gas giant Zephyrus.',
    planets: [
      { name: 'Aqua', kind: 'ocean', colour: '#3f8fd2', radius: 44, orbit: 330, size: 1.0 },
      { name: 'Dune', kind: 'desert', colour: '#d2a24d', radius: 36, orbit: 520, size: 0.8 },
      { name: 'Zephyrus', kind: 'gas', colour: '#c9a86a', radius: 62, orbit: 740, size: 1.4 },
    ],
    anomaly: { name: 'Signal Source', kind: 'signal', x: 3100, y: 1250 },
    gasGiant: 'Zephyrus',
  },
  {
    id: 'kryos', name: 'Kryos', colour: '#a8d8ff', starRadius: 64, x: 5250, y: 1150,
    blurb: 'Cold blue star. Ice world Glaciem and metal-rich Ferrum.',
    planets: [
      { name: 'Glaciem', kind: 'ice', colour: '#cfe8f5', radius: 40, orbit: 320, size: 0.9 },
      { name: 'Ferrum', kind: 'metal', colour: '#8a8f9a', radius: 34, orbit: 540, size: 0.8 },
    ],
    anomaly: { name: 'Frozen Probe', kind: 'derelict', x: 5750, y: 700 },
    gasGiant: null,
  },
  {
    id: 'veyla', name: 'Veyla', colour: '#ff8a5c', starRadius: 96, x: 1850, y: 3450,
    blurb: 'Red giant. Lava world Ember and the ringed world Halo.',
    planets: [
      { name: 'Ember', kind: 'lava', colour: '#e05a2e', radius: 42, orbit: 360, size: 1.0 },
      { name: 'Halo', kind: 'ringed', colour: '#d8b06a', radius: 48, orbit: 600, size: 1.1 },
    ],
    anomaly: { name: 'Ancient Beacon', kind: 'signal', x: 1350, y: 3950 },
    gasGiant: null,
  },
  {
    id: 'nadir', name: 'Nadir Deep', colour: '#c99aff', starRadius: 52, x: 5150, y: 3650,
    blurb: 'A pulsing neutron star. Dark Umbra and the Vault of the First Ones.',
    planets: [
      { name: 'Umbra', kind: 'dark', colour: '#5a5470', radius: 38, orbit: 330, size: 0.9 },
      { name: 'The Vault', kind: 'relic', colour: '#b79aff', radius: 44, orbit: 560, size: 1.0 },
    ],
    anomaly: { name: 'Monolith', kind: 'signal', x: 5600, y: 4150 },
    gasGiant: null,
  },
];

/** Discovery log lines written when a planet or anomaly is surveyed. */
export const DISCOVERIES = {
  Verdant: 'Verdant: garden world, breathable air, colonies possible.',
  Cinder: 'Cinder: volcanic rock, rich in titanium veins.',
  Aqua: 'Aqua: endless ocean, bioluminescent life in the deep.',
  Dune: 'Dune: buried ruins under the sand, older than any record.',
  Zephyrus: 'Zephyrus: gas giant, scoopable helium-3 in its clouds.',
  Glaciem: 'Glaciem: ice plains hiding a liquid ocean below.',
  Ferrum: 'Ferrum: exposed metal cores, a miner\'s dream.',
  Ember: 'Ember: rivers of lava, heat-shielded survey only.',
  Halo: 'Halo: ringed world, the rings glitter with ice crystals.',
  Umbra: 'Umbra: tidally locked, one side eternal night.',
  'The Vault': 'The Vault: a structure not built by any known hand.',
  'Derelict Freighter': 'Derelict freighter: crew gone, cargo of relic shards intact.',
  'Signal Source': 'Signal source: a repeating prime-number pulse from deep space.',
  'Frozen Probe': 'Frozen probe: a surveyor from the first expedition, still warm.',
  'Ancient Beacon': 'Ancient beacon: it has been calling for ten thousand years.',
  Monolith: 'Monolith: it hums when the ship\'s scanner touches it.',
};
