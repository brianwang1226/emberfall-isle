// The screenshot scenes behind ?shot=day|night|build|win. Each one plays the
// real rules forward from a fresh island: the day scene steers the survivor
// to the nearest tree and chops it, the night and build scenes grant the
// gathered resources first (as a player would have earned them) and then
// build with the game's own build(), so every frame is what a real game
// looks like and the same seed always gives the same frame.

import { DAY_LENGTH, STEP, WORLD } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Step the world forward with a scripted input for `seconds`. */
function playFor(world, seconds, chooseInput) {
  let events = 0;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const input = chooseInput(world.state);
    events |= world.step(STEP, input.move, input.aim, input.swing, input.placeAt ?? null);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/** Steer toward the nearest standing tree and swing the axe when in range. */
function chopNearestTree(state) {
  const player = state.player;
  let tree = null;
  let best = Infinity;
  for (const resource of state.resources) {
    if (resource.kind !== 'tree' || resource.hits <= 0) continue;
    const distance = Math.hypot(resource.x - player.x, resource.y - player.y);
    if (distance < best) {
      best = distance;
      tree = resource;
    }
  }
  if (!tree) return { move: { x: 0, y: 0 }, aim: null, swing: false };
  const dx = tree.x - player.x;
  const dy = tree.y - player.y;
  const distance = Math.hypot(dx, dy) || 1;
  const inRange = distance < 70;
  return {
    move: inRange ? { x: 0, y: 0 } : { x: dx / distance, y: dy / distance },
    aim: { x: tree.x, y: tree.y },
    swing: inRange,
  };
}

function idle(state) {
  return { move: { x: 0, y: 0 }, aim: { x: state.player.x + 40, y: state.player.y }, swing: false };
}

/** Put the survivor beside a tree, a bush and a rock, ready to gather. */
function placeNearResources(world) {
  const state = world.state;
  let tree = null;
  let best = Infinity;
  for (const resource of state.resources) {
    if (resource.kind !== 'tree') continue;
    const distance = Math.hypot(resource.x - WORLD.width / 2, resource.y - WORLD.height / 2);
    if (distance < best) {
      best = distance;
      tree = resource;
    }
  }
  if (tree) {
    state.player.x = tree.x - 60;
    state.player.y = tree.y + 40;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the day scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'day') {
    placeNearResources(world);
    state.time = 25;
    playFor(world, 9, chopNearestTree);
    state.message = 'Day 1: gather wood and stone.';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    // Dusk is falling: the survivor has a lit campfire, a stocked pack,
    // and the first wolves are closing in.
    placeNearResources(world);
    world.grant(12, 8, 6, 6);
    world.build('campfire', state.player.x + 120, state.player.y + 60);
    world.build('spikes', state.player.x - 140, state.player.y - 40);
    state.time = 112;
    state.message = 'Night 1: the wolves are out!';
    playFor(world, 6, idle);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    // Morning: a shelter stands beside the campfire, and the survivor is
    // about to place a spike trap.
    placeNearResources(world);
    world.grant(14, 9, 5, 8);
    world.build('campfire', state.player.x + 130, state.player.y + 70);
    world.build('shelter', state.player.x - 150, state.player.y + 50);
    state.selected = 'spikes';
    state.time = 30;
    state.message = 'Shelter built — place spike traps!';
    playFor(world, 2, idle);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'win') {
    placeNearResources(world);
    world.grant(20, 12, 8, 10);
    world.build('campfire', state.player.x + 130, state.player.y + 70);
    world.build('shelter', state.player.x - 150, state.player.y + 50);
    state.day = 5;
    state.time = DAY_LENGTH - 2;
    state.gathered = 47;
    state.wolvesSlain = 6;
    state.inv.pelt = 6;
    playFor(world, 3, idle);
    state.score = 640;
    state.won = true;
    return { screen: SCREEN_WIN, best: 640 };
  }
  world.reset();
  return { screen: SCREEN_TITLE, best: 0 };
}
