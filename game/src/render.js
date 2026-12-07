// All drawing: the starfield, the systems, the ship, the HUD (fuel, hull, credits,
// cargo, score, the discovery log and the minimap), the galaxy map, the station menu
// and the title, pause, game-over and victory screens. The view is a fixed 1280x720
// logical area; the canvas backing store is the same size, so screenshots are exact.
import { ECONOMY, FONT, GALAXY, PALETTE, SHIP, UPGRADES, VIEW } from './config.js';
import { planetPosition, STATION } from './galaxy.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

const MAP_RECT = { x: 140, y: 80, w: 1000, h: 560 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function bar(ctx, x, y, w, h, frac, colour, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(frac, 0, 1)), h - 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const camera = { x: 0, y: 0 };

  function updateCamera(ship) {
    camera.x = clamp(ship.x - VIEW.width / 2, 0, GALAXY.width - VIEW.width);
    camera.y = clamp(ship.y - VIEW.height / 2, 0, GALAXY.height - VIEW.height);
  }

  function screenToWorld(sx, sy, mapOpen) {
    if (mapOpen) {
      const scale = Math.min(MAP_RECT.w / GALAXY.width, MAP_RECT.h / GALAXY.height);
      const ox = MAP_RECT.x + (MAP_RECT.w - GALAXY.width * scale) / 2;
      const oy = MAP_RECT.y + (MAP_RECT.h - GALAXY.height * scale) / 2;
      return { x: (sx - ox) / scale, y: (sy - oy) / scale };
    }
    return { x: sx + camera.x, y: sy + camera.y };
  }

  function drawBackground(galaxy, time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.space1);
    g.addColorStop(1, PALETTE.space0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebulae, fixed in world space.
    for (const neb of galaxy.nebulae) {
      const x = neb.x - camera.x;
      const y = neb.y - camera.y;
      if (x < -neb.radius || x > VIEW.width + neb.radius || y < -neb.radius || y > VIEW.height + neb.radius) continue;
      const rg = ctx.createRadialGradient(x, y, 0, x, y, neb.radius);
      rg.addColorStop(0, neb.colour + '55');
      rg.addColorStop(1, neb.colour + '00');
      ctx.fillStyle = rg;
      ctx.fillRect(x - neb.radius, y - neb.radius, neb.radius * 2, neb.radius * 2);
    }
    // Parallax stars: the deeper the layer, the less it moves with the camera.
    for (let layer = 0; layer < 3; layer += 1) {
      const parallax = 0.25 + layer * 0.25;
      for (const star of galaxy.stars[layer]) {
        const x = (((star.x - camera.x * parallax) % GALAXY.width) + GALAXY.width) % GALAXY.width;
        const y = (((star.y - camera.y * parallax) % GALAXY.height) + GALAXY.height) % GALAXY.height;
        const tw = 0.6 + 0.4 * Math.sin(time * 2 + star.twinkle);
        ctx.globalAlpha = tw;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawStar(system, time) {
    const x = system.x - camera.x;
    const y = system.y - camera.y;
    if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
    const pulse = system.id === 'nadir' ? 1 + 0.12 * Math.sin(time * 5) : 1;
    const r = system.starRadius * pulse;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    glow.addColorStop(0, system.colour + 'cc');
    glow.addColorStop(0.35, system.colour + '44');
    glow.addColorStop(1, system.colour + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    core.addColorStop(0, '#fffbe8');
    core.addColorStop(0.55, system.colour);
    core.addColorStop(1, system.colour + '88');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(system.name, x, y + r + 18);
    ctx.textAlign = 'left';
  }

  function drawPlanet(system, planet, time) {
    const p = planetPosition(system, planet);
    const x = p.x - camera.x;
    const y = p.y - camera.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    // Orbit ring.
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(system.x - camera.x, system.y - camera.y, planet.orbit, planet.orbit, 0, 0, Math.PI * 2);
    ctx.stroke();
    const r = planet.radius;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, lighten(planet.colour));
    g.addColorStop(0.6, planet.colour);
    g.addColorStop(1, darken(planet.colour));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Kind-specific surface detail.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (planet.kind === 'gas') {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = -2; i <= 2; i += 1) ctx.fillRect(x - r, y + i * r * 0.36, r * 2, r * 0.14);
      ctx.fillStyle = 'rgba(120,60,20,0.25)';
      ctx.fillRect(x - r, y + r * 0.55, r * 2, r * 0.2);
    } else if (planet.kind === 'ringed') {
      ctx.strokeStyle = 'rgba(230,200,140,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.9, r * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,200,140,0.4)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.15, r * 0.62, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    } else if (planet.kind === 'rocky' || planet.kind === 'metal') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 5; i += 1) {
        const a = i * 1.7;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.45, y + Math.sin(a * 1.3) * r * 0.4, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (planet.kind === 'lava') {
      ctx.strokeStyle = '#ffb35c';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const yy = y - r * 0.6 + i * r * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.7, yy);
        ctx.lineTo(x - r * 0.1, yy + 5);
        ctx.lineTo(x + r * 0.5, yy - 4);
        ctx.lineTo(x + r * 0.85, yy + 3);
        ctx.stroke();
      }
    } else if (planet.kind === 'terran' || planet.kind === 'ocean') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y - r * 0.5, r * 0.5, r * 0.16, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + r * 0.3, y + r * 0.35, r * 0.42, r * 0.13, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.kind === 'relic') {
      ctx.fillStyle = '#efe6ff';
      const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
      ctx.globalAlpha = pulse;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + time * 0.1;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // Surveyed marker.
    if (planet.surveyed) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓', x + r + 12, y - r - 4);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(planet.name, x, y + r + 18);
    ctx.textAlign = 'left';
  }

  function drawAsteroid(rock) {
    const x = rock.x - camera.x;
    const y = rock.y - camera.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.hue;
    ctx.beginPath();
    rock.vertices.forEach((v, i) => {
      const px = Math.cos(v.a) * rock.radius * v.r;
      const py = Math.sin(v.a) * rock.radius * v.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawStation(time) {
    const x = STATION.x - camera.x;
    const y = STATION.y - camera.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    ctx.strokeStyle = '#8fa8c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1c2a44';
    ctx.beginPath();
    ctx.arc(x, y, STATION.radius - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d5a86';
    ctx.fillRect(x - STATION.radius - 16, y - 4, 14, 8);
    ctx.fillRect(x + STATION.radius + 2, y - 4, 14, 8);
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(111, 227, 165, ${0.4 + blink * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Meridian Station', x, y + STATION.radius + 18);
    ctx.textAlign = 'left';
  }

  function drawAnomaly(system, time) {
    const a = system.anomaly;
    const x = a.x - camera.x;
    const y = a.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2 + a.pulse);
    ctx.strokeStyle = a.surveyed ? PALETTE.green : `rgba(242, 201, 76, ${0.5 + pulse * 0.5})`;
    ctx.lineWidth = 2;
    const r = 16 + pulse * 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - 8, y);
    ctx.lineTo(x - r + 4, y);
    ctx.moveTo(x + r - 4, y);
    ctx.lineTo(x + r + 8, y);
    ctx.moveTo(x, y - r - 8);
    ctx.lineTo(x, y - r + 4);
    ctx.moveTo(x, y + r - 4);
    ctx.lineTo(x, y + r + 8);
    ctx.stroke();
    ctx.fillStyle = a.surveyed ? PALETTE.green : PALETTE.gold;
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y + 5);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(a.name, x, y + r + 18);
    ctx.textAlign = 'left';
  }

  function drawShip(ship, thrusting, time, invulnerable) {
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    if (thrusting) {
      const flame = 16 + Math.sin(time * 40) * 5 + Math.random() * 4;
      const g = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
      g.addColorStop(0, '#ffd27a');
      g.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-13, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept dart silhouette.
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, -4);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#123';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (invulnerable > 0 && Math.floor(time * 10) % 2 === 0) {
      ctx.strokeStyle = 'rgba(95, 212, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPirate(pirate) {
    const x = pirate.x - camera.x;
    const y = pirate.y - camera.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pirate.angle);
    ctx.fillStyle = '#e5534b';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a0d0b';
    ctx.beginPath();
    ctx.arc(2, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e5534b';
    ctx.fillRect(x - 14, y - 24, 28, 3);
    ctx.fillStyle = '#ff8a80';
    ctx.fillRect(x - 14, y - 24, 28 * Math.max(0, pirate.hull / 40), 3);
  }

  function drawHud(state, world, time, screen) {
    const ship = state.ship;
    const near = world.galaxy.systems.reduce((best, s) => {
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      const bd = Math.hypot(best.x - ship.x, best.y - ship.y);
      return d < bd ? s : best;
    }, world.galaxy.systems[0]);
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 46);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, 46.5);
    ctx.lineTo(VIEW.width, 46.5);
    ctx.stroke();
    bar(ctx, 14, 12, 190, 22, ship.fuel / world.maxFuel(), '#3fb7e8', 'FUEL', `${Math.ceil(ship.fuel)} / ${world.maxFuel()}`);
    bar(ctx, 214, 12, 190, 22, ship.hull / world.maxHull(), '#58c98a', 'HULL', `${Math.ceil(ship.hull)} / ${world.maxHull()}`);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${near.name} system`, VIEW.width / 2, 24);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(near.blurb, VIEW.width / 2, 40);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(`${state.credits} cr`, VIEW.width - 14, 20);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`Cargo ${world.cargoUsed()}/${world.cargoCap()}  ·  Ti ${ship.cargo.titanium}  ·  Relics ${ship.cargo.relics}`, VIEW.width - 14, 38);
    ctx.textAlign = 'left';
    // Objective tracker, top-left under the bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(14, 56, 300, 52);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(14.5, 56.5, 300, 52);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 13px ${FONT}`;
    const goal = state.objective === 'survey'
      ? `SURVEY  ${state.surveyed}/${state.totalSites} sites`
      : 'RETURN TO MERIDIAN STATION';
    ctx.fillText(goal, 26, 76);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`SCORE  ${state.score}`, 26, 96);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    const mins = Math.floor(state.elapsed / 60);
    const secs = Math.floor(state.elapsed % 60);
    ctx.fillText(`TIME  ${mins}:${String(secs).padStart(2, '0')}`, 210, 96);
    // Discovery log, right side.
    const entries = state.log.slice(-5);
    ctx.fillStyle = PALETTE.panel;
    const logH = 30 + entries.length * 18;
    ctx.fillRect(VIEW.width - 330, 56, 316, logH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(VIEW.width - 329.5, 56.5, 316, logH);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('SHIP LOG', VIEW.width - 316, 76);
    ctx.font = `12px ${FONT}`;
    entries.forEach((line, i) => {
      ctx.fillStyle = i === entries.length - 1 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(truncate(line, 52), VIEW.width - 316, 94 + i * 18);
    });
    // Minimap, bottom-right.
    const mw = 200;
    const mh = 134;
    const mx = VIEW.width - mw - 14;
    const my = VIEW.height - mh - 14;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
    const sx = mw / GALAXY.width;
    const sy = mh / GALAXY.height;
    for (const system of world.galaxy.systems) {
      ctx.fillStyle = system.colour;
      ctx.beginPath();
      ctx.arc(mx + system.x * sx, my + system.y * sy, system.discovered ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.navTarget) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(mx + state.navTarget.x * sx, my + state.navTarget.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + ship.x * sx, my + ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('GALAXY  [M] map', mx + 4, my + mh - 6);
    // Controls hint, bottom-left.
    ctx.fillStyle = 'rgba(10,16,32,0.7)';
    ctx.fillRect(14, VIEW.height - 30, 560, 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('WASD / arrows fly  ·  SPACE fire  ·  E scan / dock  ·  M galaxy map  ·  click to set course  ·  P pause', 20, VIEW.height - 17);
    // Contextual prompt, bottom-centre.
    const prompt = contextualPrompt(state, world);
    if (prompt && screen === SCREEN_PLAY) {
      ctx.font = `700 15px ${FONT}`;
      const w = ctx.measureText(prompt).width + 28;
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect((VIEW.width - w) / 2, VIEW.height - 66, w, 30);
      ctx.strokeStyle = PALETTE.accent;
      ctx.strokeRect((VIEW.width - w) / 2 + 0.5, VIEW.height - 65.5, w, 30);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(prompt, VIEW.width / 2, VIEW.height - 46);
      ctx.textAlign = 'left';
    }
    // Scan progress.
    if (state.scan) {
      const w = 260;
      const x = (VIEW.width - w) / 2;
      const y = VIEW.height - 110;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - 10, y - 24, w + 20, 52);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      const name = state.scan.kind === 'planet' ? state.scan.planet.name : state.scan.anomaly.name;
      ctx.fillText(`SCANNING ${name.toUpperCase()}`, VIEW.width / 2, y - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = PALETTE.accent;
      ctx.fillRect(x, y, w * clamp(state.scan.progress, 0, 1), 10);
      ctx.textAlign = 'left';
    }
    // Low-fuel / stranded warning.
    if (ship.fuel <= 0) {
      ctx.fillStyle = PALETTE.red;
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.strandedTimer > 0 ? `OUT OF FUEL — STRANDED IN ${Math.ceil(5 - state.strandedTimer)}s` : 'OUT OF FUEL', VIEW.width / 2, 84);
      ctx.textAlign = 'left';
    } else if (ship.fuel < 20) {
      ctx.fillStyle = PALETTE.orange;
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('LOW FUEL — mine fuel crystals or return to Meridian Station', VIEW.width / 2, 84);
      ctx.textAlign = 'left';
    }
  }

  function contextualPrompt(state, world) {
    if (state.docked) return null;
    const target = world.nearestInteractable();
    if (!target) return null;
    if (target.kind === 'dock') {
      return state.objective === 'return' ? 'E — Dock: expedition complete!' : 'E — Dock at Meridian Station';
    }
    if (target.kind === 'planet') return `E — Scan ${target.planet.name}`;
    return `E — Scan ${target.anomaly.name}`;
  }

  function drawMapOverlay(state, world) {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.96)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('GALAXY MAP', VIEW.width / 2, 52);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Click a system to set course  ·  M or click outside to close', VIEW.width / 2, 74);
    ctx.textAlign = 'left';
    const scale = Math.min(MAP_RECT.w / GALAXY.width, MAP_RECT.h / GALAXY.height);
    const ox = MAP_RECT.x + (MAP_RECT.w - GALAXY.width * scale) / 2;
    const oy = MAP_RECT.y + (MAP_RECT.h - GALAXY.height * scale) / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.strokeRect(ox, oy, GALAXY.width * scale, GALAXY.height * scale);
    for (const system of world.galaxy.systems) {
      const x = ox + system.x * scale;
      const y = oy + system.y * scale;
      const surveyed = system.planets.filter((p) => p.surveyed).length + (system.anomaly.surveyed ? 1 : 0);
      const total = system.planets.length + 1;
      ctx.fillStyle = system.colour;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 14px ${FONT}`;
      ctx.fillText(system.name, x + 14, y - 2);
      ctx.fillStyle = surveyed === total ? PALETTE.green : PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(`${surveyed}/${total} surveyed`, x + 14, y + 15);
      for (const planet of system.planets) {
        const p = planetPosition(system, planet);
        ctx.fillStyle = planet.surveyed ? PALETTE.green : planet.colour;
        ctx.beginPath();
        ctx.arc(ox + p.x * scale, oy + p.y * scale, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = system.anomaly.surveyed ? PALETTE.green : PALETTE.gold;
      ctx.font = '700 12px ' + FONT;
      ctx.fillText('?', ox + system.anomaly.x * scale - 3, oy + system.anomaly.y * scale + 4);
    }
    // The station.
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(ox + STATION.x * scale, oy + STATION.y * scale, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('Meridian Station', ox + STATION.x * scale - 8, oy + STATION.y * scale + 4);
    ctx.textAlign = 'left';
    // The ship.
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox + ship.x * scale, oy + ship.y * scale, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox + ship.x * scale, oy + ship.y * scale, 9, 0, Math.PI * 2);
    ctx.stroke();
    if (state.navTarget) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(ox + ship.x * scale, oy + ship.y * scale);
      ctx.lineTo(ox + state.navTarget.x * scale, oy + state.navTarget.y * scale);
      ctx.stroke();
    }
  }

  function drawDockMenu(state, world) {
    const ship = state.ship;
    ctx.fillStyle = 'rgba(4, 7, 15, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 560;
    const x = (VIEW.width - w) / 2;
    let y = 96;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, 500);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, 500);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN STATION', VIEW.width / 2, y + 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Credits ${state.credits} cr   ·   Cargo ${world.cargoUsed()}/${world.cargoCap()}   ·   Hull ${Math.ceil(ship.hull)}/${world.maxHull()}   ·   Fuel ${Math.ceil(ship.fuel)}/${world.maxFuel()}`, VIEW.width / 2, y + 64);
    ctx.textAlign = 'left';
    if (state.objective === 'return') {
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('★ EXPEDITION COMPLETE — press E to finish and claim your score ★', VIEW.width / 2, y + 92);
      ctx.textAlign = 'left';
    }
    const rows = [
      { key: '1', name: 'Refuel', desc: 'Fill the tanks', cost: `${Math.ceil(world.maxFuel() - ship.fuel)} cr` },
      { key: '2', name: 'Repair hull', desc: 'Restore full integrity', cost: `${Math.ceil(world.maxHull() - ship.hull) * ECONOMY.repairPrice} cr` },
      { key: '3', name: 'Sell titanium', desc: `${ship.cargo.titanium} units in hold`, cost: `+${ship.cargo.titanium * ECONOMY.titaniumPrice} cr` },
    ];
    UPGRADES.forEach((up, i) => {
      const level = state.upgrades[up.id];
      rows.push({
        key: String(4 + i),
        name: `${up.name}  ${'●'.repeat(level)}${'○'.repeat(up.max - level)}`,
        desc: up.desc,
        cost: level >= up.max ? 'MAXED' : `${up.cost * (level + 1)} cr`,
      });
    });
    let ry = y + (state.objective === 'return' ? 112 : 92);
    for (const row of rows) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x + 20, ry, w - 40, 40);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`[${row.key}]`, x + 34, ry + 25);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 15px ${FONT}`;
      ctx.fillText(row.name, x + 74, ry + 20);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(row.desc, x + 74, ry + 35);
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `600 14px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(row.cost, x + w - 34, ry + 25);
      ctx.textAlign = 'left';
      ry += 46;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press 1–8 to buy  ·  E or Esc to undock', VIEW.width / 2, y + 478);
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = accent || PALETTE.text;
    ctx.font = `700 52px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.textAlign = 'left';
    let y = 300;
    for (const line of lines) {
      ctx.fillStyle = line.colour || PALETTE.text;
      ctx.font = line.big ? `600 20px ${FONT}` : `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(line.text, VIEW.width / 2, y);
      ctx.textAlign = 'left';
      y += line.big ? 36 : 26;
    }
  }

  function draw(state, world, screen, opts) {
    const time = opts.time;
    const ship = state.ship;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_PAUSED) updateCamera(ship);
    drawBackground(world.galaxy, time);
    // World, in camera space.
    for (const system of world.galaxy.systems) {
      drawStar(system, time);
      for (const planet of system.planets) drawPlanet(system, planet, time);
      for (const rock of system.belt) drawAsteroid(rock);
      drawAnomaly(system, time);
    }
    drawStation(time);
    for (const frag of state.fragments) {
      const x = frag.x - camera.x;
      const y = frag.y - camera.y;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      ctx.fillStyle = frag.kind === 0 ? '#5fd4ff' : frag.kind === 1 ? '#d8b06a' : '#b79aff';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 2 + frag.x);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }
    for (const pirate of state.pirates) drawPirate(pirate);
    for (const bolt of state.bolts) {
      const x = bolt.x - camera.x;
      const y = bolt.y - camera.y;
      ctx.strokeStyle = bolt.friendly ? '#7df3ff' : '#ff8a7a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - bolt.vx * 0.02, y - bolt.vy * 0.02);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Navigation target marker.
    if (state.navTarget && screen === SCREEN_PLAY) {
      const x = state.navTarget.x - camera.x;
      const y = state.navTarget.y - camera.y;
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 12 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 18, y);
      ctx.lineTo(x - 6, y);
      ctx.moveTo(x + 6, y);
      ctx.lineTo(x + 18, y);
      ctx.moveTo(x, y - 18);
      ctx.lineTo(x, y - 6);
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x, y + 18);
      ctx.stroke();
    }
    drawShip(ship, opts.thrusting, time, state.invulnerable);

    if (screen === SCREEN_TITLE) {
      overlay('STARFALL EXPEDITION', [
        { text: 'Five star systems. Eleven worlds. One ship. Chart them all — and come home.', big: true },
        { text: '' },
        { text: 'WASD / arrows — fly      SPACE — fire lasers      E — scan & dock' },
        { text: 'M — galaxy map      click — set course      mine asteroids for fuel & titanium' },
        { text: 'Survey every planet and anomaly, then return to Meridian Station.' },
        { text: '' },
        { text: `Best expedition: ${opts.best} pts`, colour: PALETTE.gold },
        { text: '' },
        { text: 'PRESS ENTER TO LAUNCH', big: true, colour: PALETTE.accent },
      ]);
      return;
    }
    drawHud(state, world, time, screen);
    if (state.docked) drawDockMenu(state, world);
    if (opts.mapOpen) drawMapOverlay(state, world);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', [
        { text: 'The expedition waits. Fuel is not burning while you rest.', big: true },
        { text: '' },
        { text: 'P or Esc — resume      M — galaxy map' },
      ]);
    } else if (screen === SCREEN_OVER) {
      const reason = state.gameOver === 'stranded'
        ? 'Out of fuel, adrift in the dark between the stars.'
        : 'Your ship broke apart among the asteroids.';
      overlay('EXPEDITION LOST', [
        { text: reason, big: true },
        { text: '' },
        { text: `Score ${state.score}   ·   Surveyed ${state.surveyed}/${state.totalSites} sites   ·   Pirates down ${state.stats.piratesDown}` },
        { text: `Best expedition: ${opts.best} pts`, colour: PALETTE.gold },
        { text: '' },
        { text: 'PRESS ENTER TO FLY AGAIN', big: true, colour: PALETTE.accent },
      ]);
    } else if (screen === SCREEN_WIN) {
      const bonus = Math.max(0, Math.round(2400 - state.elapsed));
      overlay('EXPEDITION COMPLETE', [
        { text: 'Every world surveyed. Every anomaly logged. You came home.', big: true },
        { text: '' },
        { text: `Surveys ${state.surveyed}/${state.totalSites}   ·   Pirates down ${state.stats.piratesDown}   ·   Asteroids mined ${state.stats.mined}` },
        { text: `Time bonus +${bonus}   ·   Final score ${state.score}`, colour: PALETTE.gold },
        { text: `Best expedition: ${opts.best} pts`, colour: PALETTE.gold },
        { text: '' },
        { text: 'PRESS ENTER TO FLY AGAIN', big: true, colour: PALETTE.accent },
      ]);
    }
  }

  return { draw, screenToWorld };
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 60);
  const g = Math.min(255, ((n >> 8) & 255) + 60);
  const b = Math.min(255, (n & 255) + 60);
  return `rgb(${r},${g},${b})`;
}

function darken(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 70);
  const g = Math.max(0, ((n >> 8) & 255) - 70);
  const b = Math.max(0, (n & 255) - 70);
  return `rgb(${r},${g},${b})`;
}

function truncate(text, max) {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}
