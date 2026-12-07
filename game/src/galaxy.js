// The galaxy itself: five star systems, their planets on slow orbits, asteroid belts,
// survey anomalies, the home station and the background nebulae. Everything is built
// from one seed, so the same seed always builds the same galaxy.
import { ASTEROID, GALAXY, SYSTEMS } from './config.js';
import { range } from './random.js';

export const STATION = { x: 0, y: 0, radius: 34 };

/** Build the galaxy for `seed`. Planets keep an orbit angle and speed; their positions are derived. */
export function createGalaxy(random) {
  const systems = SYSTEMS.map((def, index) => {
    const planets = def.planets.map((p, pi) => ({
      ...p,
      system: def.id,
      systemIndex: index,
      angle: random() * Math.PI * 2,
      orbitSpeed: (0.02 + random() * 0.02) * (pi % 2 === 0 ? 1 : -1),
      surveyed: false,
    }));
    const belt = [];
    const beltRadius = def.starRadius + 780 + random() * 160;
    for (let i = 0; i < ASTEROID.countPerBelt; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = beltRadius + (random() - 0.5) * 220;
      belt.push({
        x: def.x + Math.cos(angle) * radius,
        y: def.y + Math.sin(angle) * radius,
        radius: range(random, ASTEROID.minRadius, ASTEROID.maxRadius),
        angle: random() * Math.PI * 2,
        spin: (random() - 0.5) * 0.6,
        vx: (random() - 0.5) * 6,
        vy: (random() - 0.5) * 6,
        vertices: asteroidShape(random),
        hue: pickHue(random),
      });
    }
    return {
      ...def,
      index,
      planets,
      belt,
      anomaly: { ...def.anomaly, surveyed: false, pulse: random() * Math.PI * 2 },
      discovered: index === 0,
    };
  });

  // The home station sits just off Solara's star, clear of the planets' orbits.
  STATION.x = systems[0].x + 210;
  STATION.y = systems[0].y - 190;

  // Background nebula blobs, fixed in world space.
  const nebulae = [];
  const nebulaColours = ['#2a1b4d', '#0d2f45', '#4d1b2e', '#1b3a2a', '#3a2a10'];
  for (let i = 0; i < 26; i += 1) {
    nebulae.push({
      x: random() * GALAXY.width,
      y: random() * GALAXY.height,
      radius: range(random, 420, 900),
      colour: nebulaColours[i % nebulaColours.length],
    });
  }

  // Three parallax star layers, fixed in world space.
  const stars = [[], [], []];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [420, 260, 130][layer];
    for (let i = 0; i < count; i += 1) {
      stars[layer].push({
        x: random() * GALAXY.width,
        y: random() * GALAXY.height,
        radius: range(random, 0.6, 1.1 + layer * 0.5),
        twinkle: random() * Math.PI * 2,
      });
    }
  }

  return { systems, nebulae, stars };
}

function asteroidShape(random) {
  const points = [];
  const n = 7 + Math.floor(random() * 4);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.72 + random() * 0.5;
    points.push({ a, r });
  }
  return points;
}

function pickHue(random) {
  const hues = ['#7a6a58', '#6a6a72', '#8a7a5a', '#5f6a72', '#7d5a4a'];
  return hues[Math.floor(random() * hues.length)];
}

/** Where a planet is right now, from its orbit angle. */
export function planetPosition(system, planet) {
  return {
    x: system.x + Math.cos(planet.angle) * planet.orbit,
    y: system.y + Math.sin(planet.angle) * planet.orbit,
  };
}

/** Advance every orbit by dt seconds. */
export function stepGalaxy(galaxy, dt) {
  for (const system of galaxy.systems) {
    for (const planet of system.planets) planet.angle += planet.orbitSpeed * dt;
    for (const rock of system.belt) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
    }
    system.anomaly.pulse += dt;
  }
}

/** The system whose star is nearest to (x, y). */
export function nearestSystem(galaxy, x, y) {
  let best = galaxy.systems[0];
  let bestD = Infinity;
  for (const system of galaxy.systems) {
    const d = (system.x - x) ** 2 + (system.y - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = system;
    }
  }
  return best;
}

/** All planets and anomalies, flattened, for objectives and the map. */
export function allSites(galaxy) {
  const sites = [];
  for (const system of galaxy.systems) {
    for (const planet of system.planets) sites.push({ kind: 'planet', system, planet });
    sites.push({ kind: 'anomaly', system, anomaly: system.anomaly });
  }
  return sites;
}
