// The game's rules and state, with no drawing and no browser in it: the ship, its fuel
// and cargo, scanning, mining, pirates, the station's upgrades, the expedition's
// objective and the win/lose conditions. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about
// screens or sound.
import { ASTEROID, ECONOMY, GALAXY, PIRATE, SHIP, UPGRADES } from './config.js';
import { allSites, createGalaxy, nearestSystem, planetPosition, STATION, stepGalaxy } from './galaxy.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_SCAN = 4;
export const EVENT_FIRE = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;
export const EVENT_DOCK = 64;
export const EVENT_ALARM = 128;

const FRAGMENT_FUEL = 0;
const FRAGMENT_TITANIUM = 1;
const FRAGMENT_RELIC = 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createWorld(random) {
  const galaxy = createGalaxy(random);
  const state = {
    ship: null,
    score: 0,
    credits: ECONOMY.startCredits,
    elapsed: 0,
    discoveries: 0,
    surveyed: 0,
    totalSites: 0,
    objective: 'survey',
    docked: false,
    dockChoice: 0,
    scan: null,
    navTarget: null,
    pirates: [],
    bolts: [],
    fragments: [],
    particles: [],
    pirateTimer: 18,
    invulnerable: 0,
    strandedTimer: 0,
    gameOver: null,
    log: [],
    upgrades: { engine: 0, tank: 0, cargo: 0, shield: 0, scanner: 0 },
    stats: { mined: 0, piratesDown: 0, scanned: 0 },
  };

  function maxFuel() {
    return SHIP.fuel + state.upgrades.tank * 60;
  }
  function maxHull() {
    return SHIP.hull + state.upgrades.shield * 40;
  }
  function cargoCap() {
    return SHIP.cargo + state.upgrades.cargo * 10;
  }
  function scanRange() {
    return SHIP.scanRange + state.upgrades.scanner * 140;
  }
  function thrustPower() {
    return SHIP.thrust * (1 + state.upgrades.engine * 0.35);
  }
  function maxSpeed() {
    return SHIP.maxSpeed * (1 + state.upgrades.engine * 0.15);
  }
  function cargoUsed() {
    return state.ship.cargo.titanium + state.ship.cargo.relics;
  }

  function pushLog(text) {
    state.log.push(text);
    if (state.log.length > 40) state.log.shift();
  }

  function addScore(points) {
    state.score += points;
  }

  function spawnParticles(x, y, count, colour, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.5 + random() * 0.5,
        maxLife: 1,
        colour,
        size: 1.5 + random() * 2.5,
      });
    }
    if (state.particles.length > 400) state.particles.splice(0, state.particles.length - 400);
  }

  function reset() {
    state.ship = {
      x: STATION.x + 120, y: STATION.y + 60,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuel, hull: SHIP.hull,
      cargo: { titanium: 0, relics: 0 },
      laserTimer: 0,
    };
    state.score = 0;
    state.credits = ECONOMY.startCredits;
    state.elapsed = 0;
    state.discoveries = 0;
    state.surveyed = 0;
    state.totalSites = allSites(galaxy).length;
    state.objective = 'survey';
    state.docked = false;
    state.dockChoice = 0;
    state.scan = null;
    state.navTarget = null;
    state.pirates = [];
    state.bolts = [];
    state.fragments = [];
    state.particles = [];
    state.pirateTimer = 18;
    state.invulnerable = 0;
    state.strandedTimer = 0;
    state.gameOver = null;
    state.log = [];
    state.upgrades = { engine: 0, tank: 0, cargo: 0, shield: 0, scanner: 0 };
    state.stats = { mined: 0, piratesDown: 0, scanned: 0 };
    for (const system of galaxy.systems) {
      system.discovered = system.index === 0;
      for (const planet of system.planets) planet.surveyed = false;
      system.anomaly.surveyed = false;
    }
    pushLog('Expedition launched from Meridian Station.');
    pushLog('Survey every world and anomaly, then come home.');
  }

  function nearestPlanet(x, y, rangeLimit) {
    let best = null;
    let bestD = rangeLimit;
    for (const system of galaxy.systems) {
      for (const planet of system.planets) {
        const p = planetPosition(system, planet);
        const d = distance(x, y, p.x, p.y) - planet.radius;
        if (d < bestD) {
          bestD = d;
          best = { system, planet, x: p.x, y: p.y, d };
        }
      }
    }
    return best;
  }

  function nearestAnomaly(x, y, rangeLimit) {
    let best = null;
    let bestD = rangeLimit;
    for (const system of galaxy.systems) {
      const d = distance(x, y, system.anomaly.x, system.anomaly.y);
      if (d < bestD) {
        bestD = d;
        best = { system, anomaly: system.anomaly, d };
      }
    }
    return best;
  }

  function gasGiant() {
    for (const system of galaxy.systems) {
      for (const planet of system.planets) {
        if (planet.kind === 'gas') return { system, planet };
      }
    }
    return null;
  }

  /**
   * What E does here, by what is nearest: dock at the station, or scan the nearest
   * unscanned planet or anomaly in range. The station never steals a scan when a
   * world is closer, and a world never steals a docking when the station is closer.
   */
  function nearestInteractable() {
    const ship = state.ship;
    const stationD = distance(ship.x, ship.y, STATION.x, STATION.y);
    let best = stationD < SHIP.dockRange
      ? { kind: 'dock', d: stationD }
      : null;
    const planet = nearestPlanet(ship.x, ship.y, scanRange());
    if (planet && !planet.planet.surveyed) {
      const d = distance(ship.x, ship.y, planet.x, planet.y);
      if (!best || d < best.d) best = { kind: 'planet', system: planet.system, planet: planet.planet, x: planet.x, y: planet.y, d };
    }
    const anomaly = nearestAnomaly(ship.x, ship.y, scanRange());
    if (anomaly && !anomaly.anomaly.surveyed) {
      const d = distance(ship.x, ship.y, anomaly.system.anomaly.x, anomaly.system.anomaly.y);
      if (!best || d < best.d) best = { kind: 'anomaly', system: anomaly.system, anomaly: anomaly.anomaly, x: anomaly.system.anomaly.x, y: anomaly.system.anomaly.y, d };
    }
    return best;
  }

  function breakAsteroid(rock) {
    const drops = 2 + Math.floor(random() * 2);
    for (let i = 0; i < drops; i += 1) {
      const roll = random();
      let kind = FRAGMENT_TITANIUM;
      if (roll < 0.3) kind = FRAGMENT_FUEL;
      else if (roll > 0.94) kind = FRAGMENT_RELIC;
      const a = random() * Math.PI * 2;
      state.fragments.push({
        x: rock.x, y: rock.y,
        vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
        kind,
        life: 25,
      });
    }
    spawnParticles(rock.x, rock.y, 14, rock.hue, 120);
  }

  function fireBolt(fromX, fromY, angle, speed, friendly, damage) {
    state.bolts.push({
      x: fromX + Math.cos(angle) * 22,
      y: fromY + Math.sin(angle) * 22,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.1,
      friendly,
      damage,
    });
  }

  function spawnPirate() {
    const ship = state.ship;
    const a = random() * Math.PI * 2;
    const d = 700 + random() * 300;
    state.pirates.push({
      x: clamp(ship.x + Math.cos(a) * d, 60, GALAXY.width - 60),
      y: clamp(ship.y + Math.sin(a) * d, 60, GALAXY.height - 60),
      vx: 0, vy: 0, angle: 0,
      hull: PIRATE.hull,
      fireTimer: 1 + random(),
      wobble: random() * Math.PI * 2,
    });
    pushLog('Warning: pirate drone on approach vector.');
  }

  function dockAction(key) {
    const ship = state.ship;
    if (key === 1) {
      const need = Math.ceil(maxFuel() - ship.fuel);
      if (need <= 0) { pushLog('Fuel tanks already full.'); return; }
      const cost = need * ECONOMY.fuelPrice;
      if (state.credits < cost) { pushLog('Not enough credits to refuel.'); return; }
      state.credits -= cost;
      ship.fuel = maxFuel();
      pushLog(`Refuelled ${need} units for ${cost} credits.`);
    } else if (key === 2) {
      const need = Math.ceil(maxHull() - ship.hull);
      if (need <= 0) { pushLog('Hull already at full integrity.'); return; }
      const cost = need * ECONOMY.repairPrice;
      if (state.credits < cost) { pushLog('Not enough credits for repairs.'); return; }
      state.credits -= cost;
      ship.hull = maxHull();
      pushLog(`Hull repaired for ${cost} credits.`);
    } else if (key === 3) {
      const value = ship.cargo.titanium * ECONOMY.titaniumPrice;
      if (value <= 0) { pushLog('No titanium to sell.'); return; }
      state.credits += value;
      addScore(ship.cargo.titanium * 5);
      pushLog(`Sold ${ship.cargo.titanium} titanium for ${value} credits.`);
      ship.cargo.titanium = 0;
    } else if (key >= 4 && key <= 8) {
      const up = UPGRADES[key - 4];
      const level = state.upgrades[up.id];
      if (level >= up.max) { pushLog(`${up.name} is already maxed out.`); return; }
      const cost = up.cost * (level + 1);
      if (state.credits < cost) { pushLog(`Need ${cost} credits for ${up.name}.`); return; }
      state.credits -= cost;
      state.upgrades[up.id] = level + 1;
      pushLog(`Installed ${up.name} (level ${level + 1}).`);
      if (up.id === 'tank') ship.fuel = maxFuel();
      if (up.id === 'shield') ship.hull = maxHull();
    }
  }

  function completeScan() {
    const scan = state.scan;
    if (!scan) return 0;
    state.scan = null;
    let events = EVENT_SCAN;
    if (scan.kind === 'planet') {
      scan.planet.surveyed = true;
      state.surveyed += 1;
      state.discoveries += 1;
      state.stats.scanned += 1;
      addScore(100);
      state.credits += ECONOMY.surveyGrant;
      pushLog(`Surveyed ${scan.planet.name}. +100 pts, +${ECONOMY.surveyGrant} cr grant.`);
    } else {
      scan.anomaly.surveyed = true;
      state.surveyed += 1;
      state.discoveries += 1;
      state.stats.scanned += 1;
      addScore(150);
      state.credits += ECONOMY.anomalyGrant;
      pushLog(`Surveyed ${scan.anomaly.name}. +150 pts, +${ECONOMY.anomalyGrant} cr grant.`);
    }
    if (state.surveyed >= state.totalSites && state.objective === 'survey') {
      state.objective = 'return';
      pushLog('All sites surveyed! Return to Meridian Station.');
      events |= EVENT_ALARM;
    }
    return events;
  }

  /** One fixed step. `input` is the frame's input snapshot. Returns event flags. */
  function step(dt, input) {
    let events = 0;
    const ship = state.ship;
    if (!ship || state.gameOver) return events;
    state.elapsed += dt;
    stepGalaxy(galaxy, dt);

    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (ship.laserTimer > 0) ship.laserTimer -= dt;

    // --- docked: the station menu ---
    if (state.docked) {
      const key = input.takeDockKey();
      if (key > 0) dockAction(key);
      if (input.takeInteract() || input.takeEscape()) {
        state.docked = false;
        pushLog('Undocked from Meridian Station.');
        if (state.objective === 'return') {
          state.gameOver = 'victory';
          state.score += Math.max(0, Math.round(2400 - state.elapsed));
          events |= EVENT_WIN;
        }
      }
      return events;
    }

    // --- navigation target from a mouse click ---
    const click = input.takeClick();
    if (click) state.navTarget = { x: click.x, y: click.y };
    if (input.direction() !== 0 || input.thrust() || input.brake()) state.navTarget = null;

    // --- steering and thrust ---
    let turning = input.direction();
    let thrusting = input.thrust();
    if (state.navTarget) {
      const d = distance(ship.x, ship.y, state.navTarget.x, state.navTarget.y);
      if (d < 70) state.navTarget = null;
      else {
        const want = angleTo(ship.x, ship.y, state.navTarget.x, state.navTarget.y);
        const diff = angleDiff(want, ship.angle);
        turning = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
        thrusting = Math.abs(diff) < 0.6 && ship.fuel > 0;
      }
    }
    ship.angle += turning * SHIP.turnSpeed * dt;
    if (thrusting && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * thrustPower() * dt;
      ship.vy += Math.sin(ship.angle) * thrustPower() * dt;
      ship.fuel = Math.max(0, ship.fuel - 2.2 * dt);
      spawnParticles(
        ship.x - Math.cos(ship.angle) * 18,
        ship.y - Math.sin(ship.angle) * 18,
        1, '#ffb35c', 90,
      );
    }
    if (input.brake()) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 0) {
        const dec = Math.min(speed, SHIP.brake * dt);
        ship.vx -= (ship.vx / speed) * dec;
        ship.vy -= (ship.vy / speed) * dec;
      }
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > maxSpeed()) {
      ship.vx = (ship.vx / speed) * maxSpeed();
      ship.vy = (ship.vy / speed) * maxSpeed();
    }
    ship.x = clamp(ship.x + ship.vx * dt, 40, GALAXY.width - 40);
    ship.y = clamp(ship.y + ship.vy * dt, 40, GALAXY.height - 40);
    if (ship.x <= 41 || ship.x >= GALAXY.width - 41) ship.vx *= -0.4;
    if (ship.y <= 41 || ship.y >= GALAXY.height - 41) ship.vy *= -0.4;

    // --- shield plating slowly repairs the hull ---
    if (state.upgrades.shield > 0 && ship.hull < maxHull()) {
      ship.hull = Math.min(maxHull(), ship.hull + 0.6 * state.upgrades.shield * dt);
    }

    // --- firing ---
    if (input.fireHeld() && ship.laserTimer <= 0 && ship.fuel > 0) {
      ship.laserTimer = SHIP.laserCooldown;
      fireBolt(ship.x, ship.y, ship.angle, SHIP.laserSpeed, true, 34);
      events |= EVENT_FIRE;
    }

    // --- star radiation: flying too close to a star burns the hull ---
    const near = nearestSystem(galaxy, ship.x, ship.y);
    const starD = distance(ship.x, ship.y, near.x, near.y);
    const danger = near.starRadius + (near.id === 'nadir' ? 170 : 95);
    if (starD < danger && state.invulnerable <= 0) {
      ship.hull -= 5 * dt;
      events |= EVENT_ALARM;
      if (ship.hull <= 0) {
        ship.hull = 0;
        state.gameOver = 'destroyed';
        spawnParticles(ship.x, ship.y, 40, '#ff6b5e', 220);
        return EVENT_OVER;
      }
    }

    // --- gas giant scooping ---
    const giant = gasGiant();
    if (giant) {
      const gp = planetPosition(giant.system, giant.planet);
      const gd = distance(ship.x, ship.y, gp.x, gp.y);
      if (gd < SHIP.scoopRange + giant.planet.radius && speed < 150 && ship.fuel < maxFuel()) {
        ship.fuel = Math.min(maxFuel(), ship.fuel + 9 * dt);
        if (Math.random() < 0.1) spawnParticles(ship.x, ship.y, 1, '#5fd4ff', 60);
      }
    }

    // --- stranded: out of fuel, adrift, nowhere to refuel ---
    const nearStation = distance(ship.x, ship.y, STATION.x, STATION.y) < 500;
    if (ship.fuel <= 0 && speed < 25 && !nearStation) {
      state.strandedTimer += dt;
      if (state.strandedTimer > 5) {
        state.gameOver = 'stranded';
        return EVENT_OVER;
      }
    } else {
      state.strandedTimer = 0;
    }

    // --- interact: dock, or start a scan, whichever is nearest ---
    if (input.takeInteract()) {
      const target = nearestInteractable();
      if (target && target.kind === 'dock') {
        state.docked = true;
        state.navTarget = null;
        events |= EVENT_DOCK;
        pushLog('Docked at Meridian Station.');
      } else if (target && !state.scan) {
        if (target.kind === 'planet') {
          state.scan = { kind: 'planet', planet: target.planet, system: target.system, progress: 0, x: target.x, y: target.y };
          pushLog(`Scanning ${target.planet.name}... hold position.`);
        } else {
          state.scan = { kind: 'anomaly', anomaly: target.anomaly, system: target.system, progress: 0, x: target.x, y: target.y };
          pushLog(`Scanning ${target.anomaly.name}... hold position.`);
        }
      }
    }

    // --- scanning progress ---
    if (state.scan) {
      const scanTime = SHIP.scanTime * (state.upgrades.scanner > 0 ? 0.65 : 1);
      const d = distance(ship.x, ship.y, state.scan.x, state.scan.y);
      if (d > scanRange() + 60) {
        state.scan = null;
        pushLog('Scan interrupted: out of range.');
      } else {
        state.scan.progress += dt / scanTime;
        if (state.scan.progress >= 1) events |= completeScan();
      }
    }

    // --- system discovery ---
    if (!near.discovered && starD < 1100) {
      near.discovered = true;
      pushLog(`Entered the ${near.name} system. ${near.blurb}`);
    }

    // --- pirate spawns in the outer systems ---
    if (near.index >= 1) {
      state.pirateTimer -= dt;
      if (state.pirateTimer <= 0) {
        state.pirateTimer = PIRATE.spawnInterval * (0.8 + random() * 0.5);
        if (state.pirates.length < PIRATE.maxActive) spawnPirate();
      }
    }

    // --- pirates: chase and shoot ---
    for (let i = state.pirates.length - 1; i >= 0; i -= 1) {
      const pirate = state.pirates[i];
      const d = distance(pirate.x, pirate.y, ship.x, ship.y);
      const want = angleTo(pirate.x, pirate.y, ship.x, ship.y);
      pirate.angle += clamp(angleDiff(want, pirate.angle), -2.4 * dt, 2.4 * dt);
      pirate.wobble += dt;
      const approach = d > 300 ? 1 : 0.2;
      pirate.vx += Math.cos(pirate.angle) * PIRATE.speed * approach * dt;
      pirate.vy += Math.sin(pirate.angle) * PIRATE.speed * approach * dt;
      pirate.vx *= Math.max(0, 1 - 0.5 * dt);
      pirate.vy *= Math.max(0, 1 - 0.5 * dt);
      pirate.x += pirate.vx * dt;
      pirate.y += pirate.vy * dt;
      pirate.fireTimer -= dt;
      if (d < PIRATE.fireRange && pirate.fireTimer <= 0) {
        pirate.fireTimer = PIRATE.fireInterval;
        fireBolt(pirate.x, pirate.y, want + (random() - 0.5) * 0.12, PIRATE.boltSpeed, false, PIRATE.boltDamage);
      }
      if (d > 1600) state.pirates.splice(i, 1);
    }

    // --- bolts: move and collide ---
    for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
      const bolt = state.bolts[i];
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      let dead = bolt.life <= 0;
      if (!dead && bolt.friendly) {
        for (let j = state.pirates.length - 1; j >= 0; j -= 1) {
          const pirate = state.pirates[j];
          if (distance(bolt.x, bolt.y, pirate.x, pirate.y) < PIRATE.radius + 6) {
            pirate.hull -= bolt.damage;
            spawnParticles(bolt.x, bolt.y, 6, '#ffd27a', 140);
            dead = true;
            if (pirate.hull <= 0) {
              state.pirates.splice(j, 1);
              state.stats.piratesDown += 1;
              state.credits += ECONOMY.salvage;
              addScore(50);
              pushLog(`Pirate drone destroyed. +50 pts, +${ECONOMY.salvage} cr salvage.`);
              spawnParticles(pirate.x, pirate.y, 26, '#ff9f43', 200);
            }
            break;
          }
        }
        if (!dead) {
          for (const system of galaxy.systems) {
            for (const rock of system.belt) {
              if (distance(bolt.x, bolt.y, rock.x, rock.y) < rock.radius) {
                breakAsteroid(rock);
                rock.x = -99999;
                rock.y = -99999;
                state.stats.mined += 1;
                dead = true;
                break;
              }
            }
            if (dead) break;
          }
        }
      } else if (!dead && !bolt.friendly) {
        if (distance(bolt.x, bolt.y, ship.x, ship.y) < SHIP.radius + 5 && state.invulnerable <= 0) {
          ship.hull -= bolt.damage;
          state.invulnerable = 0.4;
          spawnParticles(ship.x, ship.y, 8, '#ff6b5e', 160);
          events |= EVENT_HIT;
          dead = true;
          if (ship.hull <= 0) {
            ship.hull = 0;
            state.gameOver = 'destroyed';
            spawnParticles(ship.x, ship.y, 40, '#ff6b5e', 220);
            return EVENT_OVER;
          }
        }
      }
      if (dead) state.bolts.splice(i, 1);
    }

    // --- asteroids: drift, collide, and are cleaned up when mined away ---
    for (const system of galaxy.systems) {
      for (let i = system.belt.length - 1; i >= 0; i -= 1) {
        const rock = system.belt[i];
        if (rock.x < -99990) {
          system.belt.splice(i, 1);
          continue;
        }
        if (distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius - 4) {
          if (state.invulnerable <= 0) {
            ship.hull -= ASTEROID.hitDamage;
            state.invulnerable = 0.8;
            events |= EVENT_HIT;
            const push = angleTo(rock.x, rock.y, ship.x, ship.y);
            ship.vx += Math.cos(push) * 180;
            ship.vy += Math.sin(push) * 180;
            spawnParticles(ship.x, ship.y, 10, '#c9b18a', 150);
            if (ship.hull <= 0) {
              ship.hull = 0;
              state.gameOver = 'destroyed';
              spawnParticles(ship.x, ship.y, 40, '#ff6b5e', 220);
              return EVENT_OVER;
            }
          }
        }
      }
    }

    // --- fragments: drift and get collected ---
    for (let i = state.fragments.length - 1; i >= 0; i -= 1) {
      const frag = state.fragments[i];
      frag.x += frag.vx * dt;
      frag.y += frag.vy * dt;
      frag.life -= dt;
      let taken = frag.life <= 0;
      if (!taken && distance(ship.x, ship.y, frag.x, frag.y) < 46) {
        if (frag.kind === FRAGMENT_FUEL) {
          ship.fuel = Math.min(maxFuel(), ship.fuel + 12);
          pushLog('Collected a fuel crystal. +12 fuel.');
        } else if (frag.kind === FRAGMENT_TITANIUM) {
          if (cargoUsed() < cargoCap()) {
            ship.cargo.titanium += 1;
            addScore(10);
            pushLog('Collected titanium ore. (+10 pts)');
          } else {
            pushLog('Cargo full: titanium left floating.');
            continue;
          }
        } else if (frag.kind === FRAGMENT_RELIC) {
          if (cargoUsed() < cargoCap()) {
            ship.cargo.relics += 1;
            addScore(250);
            pushLog('Relic shard recovered! +250 pts.');
          } else {
            pushLog('Cargo full: relic shard left floating.');
            continue;
          }
        }
        spawnParticles(frag.x, frag.y, 8, '#6fe3a5', 120);
        events |= EVENT_PICKUP;
        taken = true;
      }
      if (taken) state.fragments.splice(i, 1);
    }

    // --- particles fade ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    return events;
  }

  reset();
  return {
    state, galaxy, reset, step,
    maxFuel, maxHull, cargoCap, scanRange, cargoUsed,
    nearestPlanet, nearestAnomaly, nearestInteractable,
  };
}
