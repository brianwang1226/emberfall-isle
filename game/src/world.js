// Emberfall Isle: the world and its rules. A seeded island grows trees,
// rocks, berry bushes and fibre tufts; the player gathers them, builds a
// campfire, a shelter and spike traps, eats to stay alive, and fights off
// the wolves that come out after dark. Survive 5 nights to win.

import { BUILD, DAY_LENGTH, DAYS_TO_WIN, GATHER, PLAYER, SCORE, VIEW, WOLF, WORLD } from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_TUFT = 'tuft';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_GATHER = 8;
export const EVENT_BUILD = 16;
export const EVENT_SLAIN = 32;
export const EVENT_NIGHT = 64;

const PHASES = [
  { name: 'dawn', until: 15, label: 'Dawn' },
  { name: 'day', until: 95, label: 'Day' },
  { name: 'dusk', until: 115, label: 'Dusk' },
  { name: 'night', until: DAY_LENGTH, label: 'Night' },
];

/** Daylight from 0 (deep night) to 1 (midday), for the renderer. */
export function daylightAt(time) {
  const t = time % DAY_LENGTH;
  if (t < 15) return 0.35 + (t / 15) * 0.65;
  if (t < 95) return 1;
  if (t < 115) return 1 - ((t - 95) / 20) * 0.85;
  return 0.15;
}

export function phaseAt(time) {
  const t = time % DAY_LENGTH;
  for (const phase of PHASES) if (t < phase.until) return phase;
  return PHASES[PHASES.length - 1];
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      time: 0,
      day: 1,
      player: {
        x: WORLD.width / 2,
        y: WORLD.height / 2,
        health: PLAYER.maxHealth,
        hunger: PLAYER.maxHunger,
        faceX: 1,
        faceY: 0,
        swing: 0,
        swingX: 1,
        swingY: 0,
        invulnerable: 0,
        moving: false,
      },
      inv: { wood: 0, stone: 0, berry: 0, fiber: 0, pelt: 0 },
      resources: [],
      builds: [],
      wolves: [],
      particles: [],
      toasts: [],
      selected: null,
      score: 0,
      gathered: 0,
      built: 0,
      wolvesSlain: 0,
      nightsSurvived: 0,
      over: false,
      won: false,
      nightSpawned: false,
      message: '',
    };
  }

  function scatter(kind, count, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = random.range(140, WORLD.width - 140);
      const y = random.range(140, WORLD.height - 140);
      if (Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 180) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < minGap)) continue;
      placed.push({ kind, x, y });
    }
    return placed;
  }

  function growIsland() {
    state.resources = [];
    for (const spot of scatter(KIND_TREE, 42, 110)) {
      state.resources.push({ ...spot, hits: GATHER.treeHits, maxHits: GATHER.treeHits, regrow: 0, sway: random.range(0, Math.PI * 2) });
    }
    for (const spot of scatter(KIND_ROCK, 20, 130)) {
      state.resources.push({ ...spot, hits: GATHER.rockHits, maxHits: GATHER.rockHits, regrow: 0, sway: 0 });
    }
    for (const spot of scatter(KIND_BUSH, 16, 140)) {
      state.resources.push({ ...spot, hits: 1, maxHits: 1, regrow: 0, sway: random.range(0, Math.PI * 2) });
    }
    for (const spot of scatter(KIND_TUFT, 30, 90)) {
      state.resources.push({ ...spot, hits: 1, maxHits: 1, regrow: 0, sway: random.range(0, Math.PI * 2) });
    }
    // A pond in the north-west, drawn by the renderer from these numbers.
    state.pond = { x: 420, y: 330, rx: 220, ry: 130 };
  }

  function reset() {
    Object.assign(state, freshState());
    growIsland();
  }

  function toast(text, x, y) {
    state.toasts.push({ text, x, y, life: 1.4 });
  }

  function burst(x, y, colour, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const speed = random.range(40, 160);
      state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: random.range(0.3, 0.7), colour, size: random.range(2, 5) });
    }
  }

  function addScore(points) {
    state.score += points;
  }

  /** Give the player resources (staging and rewards use this; play earns them). */
  function grant(wood, stone, berry, fiber) {
    state.inv.wood += wood;
    state.inv.stone += stone;
    state.inv.berry += berry;
    state.inv.fiber += fiber;
  }

  function canAfford(kind) {
    const cost = BUILD[kind];
    return state.inv.wood >= cost.wood && state.inv.stone >= cost.stone && state.inv.fiber >= cost.fiber;
  }

  /** Build at (x, y) when the player can afford it; returns true on success. */
  function build(kind, x, y) {
    if (!BUILD[kind] || !canAfford(kind)) return false;
    const cost = BUILD[kind];
    state.inv.wood -= cost.wood;
    state.inv.stone -= cost.stone;
    state.inv.fiber -= cost.fiber;
    state.builds.push({ kind, x, y, lit: kind === 'campfire', health: kind === 'spikes' ? 40 : Infinity });
    state.built += 1;
    addScore(SCORE.perBuild);
    burst(x, y, '#ffd94d', 14);
    toast(`${BUILD[kind].label} built!`, x, y - 30);
    return true;
  }

  function eatBerry() {
    if (state.inv.berry <= 0) return false;
    if (state.player.hunger >= PLAYER.maxHunger && state.player.health >= PLAYER.maxHealth) return false;
    state.inv.berry -= 1;
    state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + 30);
    state.player.health = Math.min(PLAYER.maxHealth, state.player.health + 6);
    toast('+30 hunger', state.player.x, state.player.y - 34);
    return true;
  }

  function nearestResource(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const resource of state.resources) {
      if (resource.hits <= 0) continue;
      const distance = Math.hypot(resource.x - x, resource.y - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = resource;
      }
    }
    return best;
  }

  function gather(resource) {
    resource.hits -= 1;
    const p = state.player;
    if (resource.kind === KIND_TREE) {
      state.inv.wood += 1;
      state.gathered += 1;
      addScore(SCORE.perGather);
      toast('+1 Wood', resource.x, resource.y - 40);
      burst(resource.x, resource.y - 10, '#8a6238', 8);
      if (resource.hits <= 0) burst(resource.x, resource.y - 20, '#2f6b33', 16);
      return 'chop';
    }
    if (resource.kind === KIND_ROCK) {
      state.inv.stone += 1;
      state.gathered += 1;
      addScore(SCORE.perGather);
      toast('+1 Stone', resource.x, resource.y - 30);
      burst(resource.x, resource.y - 8, '#8d9299', 8);
      return 'chop';
    }
    if (resource.kind === KIND_BUSH) {
      state.inv.berry += GATHER.bushBerries;
      state.gathered += 1;
      addScore(SCORE.perGather);
      toast(`+${GATHER.bushBerries} Berries`, resource.x, resource.y - 30);
      burst(resource.x, resource.y - 10, '#c94f6d', 10);
      resource.regrow = GATHER.bushRegrow;
      return 'gather';
    }
    state.inv.fiber += GATHER.tuftFiber;
    state.gathered += 1;
    addScore(SCORE.perGather);
    toast('+1 Fibre', resource.x, resource.y - 24);
    burst(resource.x, resource.y - 8, '#b7c25e', 8);
    return 'gather';
  }

  function spawnWolfPack(count) {
    const p = state.player;
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const distance = random.range(520, 700);
      const x = Math.min(WORLD.width - 60, Math.max(60, p.x + Math.cos(angle) * distance));
      const y = Math.min(WORLD.height - 60, Math.max(60, p.y + Math.sin(angle) * distance));
      state.wolves.push({ x, y, health: WOLF.health, biteCooldown: 0, howl: random.range(0, 1) });
    }
  }

  function campfireNear(x, y) {
    return state.builds.some((b) => b.kind === 'campfire' && b.lit && Math.hypot(b.x - x, b.y - y) < BUILD.campfire.repel);
  }

  function shelterNear(x, y) {
    return state.builds.some((b) => b.kind === 'shelter' && Math.hypot(b.x - x, b.y - y) < 130);
  }

  function swingAxe() {
    const p = state.player;
    if (p.swing > 0) return EVENT_NONE;
    p.swing = PLAYER.swingSeconds;
    p.swingX = p.faceX;
    p.swingY = p.faceY;
    const reach = PLAYER.axeRange;
    const tipX = p.x + p.faceX * reach * 0.7;
    const tipY = p.y + p.faceY * reach * 0.7;
    let events = EVENT_NONE;
    // Wolves first: defence beats gathering.
    let wolf = null;
    let wolfDistance = reach + WOLF.radius;
    for (const w of state.wolves) {
      const distance = Math.hypot(w.x - tipX, w.y - tipY);
      if (distance < wolfDistance) {
        wolfDistance = distance;
        wolf = w;
      }
    }
    if (wolf) {
      wolf.health -= PLAYER.axeDamage;
      burst(wolf.x, wolf.y, '#e5534b', 8);
      if (wolf.health <= 0) {
        state.wolves = state.wolves.filter((w) => w !== wolf);
        state.wolvesSlain += 1;
        state.inv.pelt += 1;
        addScore(SCORE.perWolf);
        toast('+1 Wolf pelt  +25', wolf.x, wolf.y - 24);
        burst(wolf.x, wolf.y, '#5a5f6b', 18);
        return EVENT_SLAIN;
      }
      return EVENT_HIT;
    }
    const resource = nearestResource(tipX, tipY, reach);
    if (resource) {
      const sound = gather(resource);
      return sound === 'chop' ? EVENT_GATHER : EVENT_GATHER;
    }
    return events;
  }

  function stepWolves(dt) {
    const p = state.player;
    let events = EVENT_NONE;
    for (const wolf of state.wolves) {
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const distance = Math.hypot(dx, dy) || 1;
      const nearFire = campfireNear(wolf.x, wolf.y);
      // A wolf that reaches a lit campfire circles it instead of stepping in.
      if (nearFire && distance > BUILD.campfire.repel * 0.7) {
        const tangent = Math.atan2(dy, dx) + Math.PI / 2;
        wolf.x += Math.cos(tangent) * WOLF.speed * 0.6 * dt;
        wolf.y += Math.sin(tangent) * WOLF.speed * 0.6 * dt;
      } else if (distance > PLAYER.radius + WOLF.radius + 2) {
        wolf.x += (dx / distance) * WOLF.speed * dt;
        wolf.y += (dy / distance) * WOLF.speed * dt;
      } else if (wolf.biteCooldown <= 0 && p.invulnerable <= 0) {
        wolf.biteCooldown = WOLF.biteCooldown;
        p.health -= WOLF.biteDamage;
        p.invulnerable = PLAYER.invulnerable;
        burst(p.x, p.y, '#e5534b', 10);
        toast(`-${WOLF.biteDamage} HP!`, p.x, p.y - 34);
        events |= EVENT_HIT;
      }
      wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
      // Spike traps bite back.
      for (const build of state.builds) {
        if (build.kind !== 'spikes' || build.health <= 0) continue;
        if (Math.hypot(wolf.x - build.x, wolf.y - build.y) < 46) {
          wolf.health -= WOLF.spikeDamage * dt * 2;
          build.health -= 14 * dt;
          burst(wolf.x, wolf.y, '#d8d3c3', 3);
        }
      }
    }
    state.wolves = state.wolves.filter((w) => w.health > 0);
    state.builds = state.builds.filter((b) => b.kind !== 'spikes' || b.health > 0);
    return events;
  }

  /**
   * Advance the world one fixed step.
   * @param {number} dt seconds (STEP)
   * @param {{x:number,y:number}} move movement direction
   * @param {{x:number,y:number}|null} aim where the player faces (world coords)
   * @param {boolean} swing true on the frame the axe is swung
   * @param {{x:number,y:number}|null} placeAt where to place the selected building
   */
  function step(dt, move, aim, swing, placeAt) {
    if (state.over || state.won) return EVENT_NONE;
    let events = EVENT_NONE;
    const p = state.player;
    const previousPhase = phaseAt(state.time).name;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.nightSpawned = false;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        addScore(SCORE.perDay);
        return EVENT_WIN;
      }
      state.nightsSurvived += 1;
      addScore(SCORE.perDay);
    }
    const phase = phaseAt(state.time);
    if (phase.name === 'night' && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolfPack(WOLF.nightSpawn + state.day - 1);
      state.message = `Night ${state.day}: the wolves are out!`;
      events |= EVENT_NIGHT;
    }
    if (phase.name !== previousPhase && phase.name === 'dawn') {
      state.message = `Day ${state.day} — you survived the night.`;
    }

    // Movement and facing.
    p.moving = move.x !== 0 || move.y !== 0;
    p.x = Math.min(WORLD.width - 30, Math.max(30, p.x + move.x * PLAYER.speed * dt));
    p.y = Math.min(WORLD.height - 30, Math.max(30, p.y + move.y * PLAYER.speed * dt));
    if (aim) {
      const dx = aim.x - p.x;
      const dy = aim.y - p.y;
      const length = Math.hypot(dx, dy);
      if (length > 8) {
        p.faceX = dx / length;
        p.faceY = dy / length;
      }
    }
    p.swing = Math.max(0, p.swing - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);

    if (swing) events |= swingAxe();
    if (placeAt && state.selected) {
      if (build(state.selected, placeAt.x, placeAt.y)) events |= EVENT_BUILD;
    }

    events |= stepWolves(dt);

    // Hunger, health and rest.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) p.health -= PLAYER.starveDrain * dt;
    else if (campfireNear(p.x, p.y) || shelterNear(p.x, p.y)) {
      p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.restHeal * dt);
    }
    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      return events | EVENT_OVER;
    }

    // Bushes regrow their berries.
    for (const resource of state.resources) {
      if (resource.kind === KIND_BUSH && resource.hits <= 0) {
        resource.regrow -= dt;
        if (resource.regrow <= 0) resource.hits = 1;
      }
    }

    // Particles and toasts fade.
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const toastItem of state.toasts) {
      toastItem.y -= 22 * dt;
      toastItem.life -= dt;
    }
    state.toasts = state.toasts.filter((t) => t.life > 0);
    return events;
  }

  growIsland();

  return {
    state,
    reset,
    step,
    build,
    grant,
    eatBerry,
    canAfford,
    nearestResource,
    campfireNear,
    shelterNear,
    daylightAt: () => daylightAt(state.time),
    phase: () => phaseAt(state.time),
    score: () => state.score,
    // Staging helpers for the screenshot scenes (the game's own API).
    spawnWolfPack,
    toast,
  };
}
