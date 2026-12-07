// The screenshot scenes behind ?shot=title|explore|map|victory. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (fly toward the nearest unsurveyed planet, scan it when close,
// shoot the asteroids in the way), so each frame is what a real game looks like and
// the same seed always gives the same frame.
import { SHIP, STEP } from './config.js';
import { planetPosition, STATION } from './galaxy.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const TITLE_SECONDS = 6;
const EXPLORE_SECONDS = 40;
const VICTORY_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** A fake input snapshot that drives the ship like a player would. */
function autopilotInput(world, target, fire) {
  const ship = world.state.ship;
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const direction = diff > 0.1 ? 1 : diff < -0.1 ? -1 : 0;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  return {
    direction: () => direction,
    thrust: () => Math.abs(diff) < 0.7 && dist > 60 && ship.fuel > 0,
    brake: () => dist < 140,
    fireHeld: () => fire,
    takeInteract: () => false,
    takeMap: () => false,
    takePause: () => false,
    takeConfirm: () => false,
    takeEscape: () => false,
    takeDockKey: () => 0,
    takeClick: () => null,
  };
}

const idleInput = {
  direction: () => 0,
  thrust: () => false,
  brake: () => false,
  fireHeld: () => false,
  takeInteract: () => false,
  takeMap: () => false,
  takePause: () => false,
  takeConfirm: () => false,
  takeEscape: () => false,
  takeDockKey: () => 0,
  takeClick: () => null,
};

/** The nearest unsurveyed planet in the home system, as a flight target. */
function homeTarget(world) {
  const system = world.galaxy.systems[0];
  const planet = system.planets[0];
  const p = planetPosition(system, planet);
  return { x: p.x, y: p.y, planet, system };
}

/**
 * Set `world` to the named scene and return the screen to draw over it, whether the
 * galaxy map is open, and the best score to show. Names: title, explore, map, victory.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, idleInput);
    return { screen: SCREEN_TITLE, mapOpen: false, best: 0 };
  }
  if (name === 'map') {
    const target = homeTarget(world);
    for (let i = 0; i < 14 / STEP; i += 1) {
      const events = world.step(STEP, autopilotInput(world, target, false));
      if (events & EVENT_OVER) break;
    }
    world.state.ship.fuel = 62;
    world.state.credits = 145;
    return { screen: SCREEN_PLAY, mapOpen: true, best: 0 };
  }
  if (name === 'victory') {
    // Play a full expedition with the autopilot: survey every site, then fly home
    // and dock. The staging tops the fuel and hull up each step (a staging aid, so
    // the run is about the route, not the fuel budget); the flying, scanning and
    // docking all run through the real rules, and the win comes from the real path.
    for (let i = 0; i < VICTORY_LIMIT_SECONDS / STEP; i += 1) {
      const state = world.state;
      if (state.gameOver || state.objective === 'return') break;
      state.ship.fuel = world.maxFuel();
      state.ship.hull = world.maxHull();
      const target = nextSurveyTarget(world);
      if (!target) break;
      const events = world.step(STEP, scriptedInput(world, target, true));
      if (events & EVENT_OVER) break;
    }
    // Fly home and dock.
    for (let i = 0; i < 180 / STEP; i += 1) {
      const state = world.state;
      if (state.gameOver || state.docked) break;
      state.ship.fuel = world.maxFuel();
      const events = world.step(STEP, dockHomeInput(world));
      if (events & EVENT_OVER) break;
    }
    // Undock: with the expedition complete, leaving the station wins the game.
    if (world.state.docked && !world.state.gameOver) {
      world.step(STEP, undockInput());
    }
    const won = world.state.gameOver === 'victory';
    return { screen: won ? SCREEN_WIN : SCREEN_PLAY, mapOpen: false, best: world.state.score };
  }
  // explore: fly to Verdant, scan it, mine an asteroid on the way.
  const target = homeTarget(world);
  let scanned = false;
  for (let i = 0; i < EXPLORE_SECONDS / STEP; i += 1) {
    const state = world.state;
    if (state.gameOver) break;
    const input = scriptedInput(world, target, true);
    const events = world.step(STEP, input);
    if (events & EVENT_OVER) break;
    if (state.scan && state.scan.progress > 0.5) scanned = true;
    if (scanned && state.surveyed >= 1) break;
  }
  world.state.ship.fuel = 74;
  return { screen: SCREEN_PLAY, mapOpen: false, best: 0 };
}

/** An input that flies to Meridian Station and docks once in range. */
function dockHomeInput(world) {
  const base = autopilotInput(world, { x: STATION.x, y: STATION.y }, false);
  const ship = world.state.ship;
  let interact = Math.hypot(ship.x - STATION.x, ship.y - STATION.y) < 240;
  return {
    direction: base.direction,
    thrust: base.thrust,
    brake: base.brake,
    fireHeld: () => false,
    takeInteract: () => {
      const taken = interact;
      interact = false;
      return taken;
    },
    takeMap: () => false,
    takePause: () => false,
    takeConfirm: () => false,
    takeEscape: () => false,
    takeDockKey: () => 0,
    takeClick: () => null,
  };
}

/** An input that presses E once, to undock. */
function undockInput() {
  let interact = true;
  return {
    direction: () => 0,
    thrust: () => false,
    brake: () => false,
    fireHeld: () => false,
    takeInteract: () => {
      const taken = interact;
      interact = false;
      return taken;
    },
    takeMap: () => false,
    takePause: () => false,
    takeConfirm: () => false,
    takeEscape: () => false,
    takeDockKey: () => 0,
    takeClick: () => null,
  };
}

/** The next site to survey: the nearest unsurveyed planet or anomaly. */
function nextSurveyTarget(world) {
  const ship = world.state.ship;
  let best = null;
  let bestD = Infinity;
  for (const system of world.galaxy.systems) {
    for (const planet of system.planets) {
      if (planet.surveyed) continue;
      const p = planetPosition(system, planet);
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestD) {
        bestD = d;
        best = { x: p.x, y: p.y, kind: 'planet', planet, system };
      }
    }
    if (!system.anomaly.surveyed) {
      const d = Math.hypot(system.anomaly.x - ship.x, system.anomaly.y - ship.y);
      if (d < bestD) {
        bestD = d;
        best = { x: system.anomaly.x, y: system.anomaly.y, kind: 'anomaly', anomaly: system.anomaly, system };
      }
    }
  }
  return best;
}

/**
 * An input that flies at `target`, presses E to scan once in range, and fires at
 * asteroids blocking the way. Used by the explore and victory scenes.
 */
function scriptedInput(world, target, fireAsteroids) {
  const state = world.state;
  const ship = state.ship;
  const base = autopilotInput(world, target, false);
  let interact = false;
  if (!state.scan) {
    // Press E when the nearest interactable is a scannable site (the world picks
    // the nearest action, so E near the station docks instead of scanning).
    const target = world.nearestInteractable();
    if (target && target.kind !== 'dock') interact = true;
  }
  // Fire when an asteroid is dead ahead and close.
  let fire = false;
  if (fireAsteroids) {
    for (const system of world.galaxy.systems) {
      for (const rock of system.belt) {
        const dx = rock.x - ship.x;
        const dy = rock.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d < 420 && d > 60) {
          const ang = Math.atan2(dy, dx) - ship.angle;
          if (Math.abs(ang) < 0.25) fire = true;
        }
      }
    }
  }
  return {
    direction: base.direction,
    thrust: base.thrust,
    brake: base.brake,
    fireHeld: () => fire,
    takeInteract: () => {
      const taken = interact;
      interact = false;
      return taken;
    },
    takeMap: () => false,
    takePause: () => false,
    takeConfirm: () => false,
    takeEscape: () => false,
    takeDockKey: () => 0,
    takeClick: () => null,
  };
}
