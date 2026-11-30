// Emberfall Isle: everything the player sees. The camera follows the
// survivor across the island; the renderer paints terrain, resources,
// buildings, wolves, the survivor, the day/night light, the HUD and the
// title, pause, game-over and victory screens.

import { BUILD, DAY_LENGTH, DAYS_TO_WIN, FONT, PALETTE, VIEW, WOLF, WORLD } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE, KIND_TUFT, daylightAt, phaseAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const BUILD_ORDER = ['campfire', 'shelter', 'spikes'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }

  /** Convert a screen point (CSS pixels) to world coordinates. */
  function toWorld(screenX, screenY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = screenX * ratio;
    const py = screenY * ratio;
    return {
      x: camera.x + (px - offsetX) / scale - VIEW.width / 2,
      y: camera.y + (py - offsetY) / scale - VIEW.height / 2,
    };
  }

  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };

  function updateCamera(state) {
    const targetX = Math.min(WORLD.width - VIEW.width / 2, Math.max(VIEW.width / 2, state.player.x));
    const targetY = Math.min(WORLD.height - VIEW.height / 2, Math.max(VIEW.height / 2, state.player.y));
    camera.x += (targetX - camera.x) * 0.12;
    camera.y += (targetY - camera.y) * 0.12;
  }

  function snapCamera(state) {
    camera.x = Math.min(WORLD.width - VIEW.width / 2, Math.max(VIEW.width / 2, state.player.x));
    camera.y = Math.min(WORLD.height - VIEW.height / 2, Math.max(VIEW.height / 2, state.player.y));
  }

  function drawTerrain(state, time) {
    // Grass with a slow breathing of light and dark patches.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(camera.x - VIEW.width / 2, camera.y - VIEW.height / 2, VIEW.width, VIEW.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(camera.x - VIEW.width / 2, camera.y - VIEW.height / 2, VIEW.width, VIEW.height);
    ctx.clip();
    for (let gx = 0; gx < 26; gx += 1) {
      for (let gy = 0; gy < 16; gy += 1) {
        const patchX = gx * 100 + ((gy * 37) % 60);
        const patchY = gy * 100 + ((gx * 53) % 60);
        if (patchX < camera.x - VIEW.width / 2 - 100 || patchX > camera.x + VIEW.width / 2 + 100) continue;
        if (patchY < camera.y - VIEW.height / 2 - 100 || patchY > camera.y + VIEW.height / 2 + 100) continue;
        ctx.fillStyle = (gx + gy) % 3 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse(patchX, patchY, 70, 46, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Sandy rim where the island meets the sea.
    ctx.strokeStyle = PALETTE.sand;
    ctx.lineWidth = 34;
    ctx.strokeRect(17, 17, WORLD.width - 34, WORLD.height - 34);
    ctx.strokeStyle = PALETTE.water;
    ctx.lineWidth = 10;
    ctx.strokeRect(-6, -6, WORLD.width + 12, WORLD.height + 12);
    // The pond.
    const pond = state.pond;
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x - 30, pond.y - 10, 60, 18, -0.3, 0.2, 2.4);
    ctx.stroke();
    ctx.restore();
  }

  function drawTree(resource, time) {
    const sway = Math.sin(time * 1.4 + resource.sway) * 3;
    ctx.fillStyle = PALETTE.trunk;
    ctx.fillRect(resource.x - 4, resource.y - 6, 8, 26);
    ctx.fillStyle = resource.hits < resource.maxHits ? PALETTE.treeDark : PALETTE.tree;
    ctx.beginPath();
    ctx.moveTo(resource.x + sway - 26, resource.y - 4);
    ctx.lineTo(resource.x + sway, resource.y - 62);
    ctx.lineTo(resource.x + sway + 26, resource.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.treeDark;
    ctx.beginPath();
    ctx.moveTo(resource.x + sway - 18, resource.y - 26);
    ctx.lineTo(resource.x + sway, resource.y - 74);
    ctx.lineTo(resource.x + sway + 18, resource.y - 26);
    ctx.closePath();
    ctx.fill();
    if (resource.hits < resource.maxHits) {
      ctx.fillStyle = '#f2f0e6';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${resource.hits}/${resource.maxHits}`, resource.x, resource.y - 80);
    }
  }

  function drawRock(resource) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(resource.x, resource.y, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.ellipse(resource.x - 3, resource.y - 5, 20, 13, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2f0e6';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('⛏', resource.x, resource.y + 4);
    if (resource.hits < resource.maxHits) {
      ctx.fillText(`${resource.hits}/${resource.maxHits}`, resource.x, resource.y - 26);
    }
  }

  function drawBush(resource, time) {
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(resource.x - 12, resource.y, 14, 0, Math.PI * 2);
    ctx.arc(resource.x + 12, resource.y, 14, 0, Math.PI * 2);
    ctx.arc(resource.x, resource.y - 10, 16, 0, Math.PI * 2);
    ctx.fill();
    if (resource.hits > 0) {
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2 + time * 0.2;
        ctx.beginPath();
        ctx.arc(resource.x + Math.cos(angle) * 12, resource.y - 4 + Math.sin(angle) * 8, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTuft(resource, time) {
    const sway = Math.sin(time * 2 + resource.sway) * 2;
    ctx.strokeStyle = PALETTE.fiber;
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(resource.x + i * 6, resource.y);
      ctx.quadraticCurveTo(resource.x + i * 6 + sway, resource.y - 12, resource.x + i * 6 + sway * 2, resource.y - 18);
      ctx.stroke();
    }
  }

  function drawResources(state, time) {
    const sorted = [...state.resources].sort((a, b) => a.y - b.y);
    for (const resource of sorted) {
      if (resource.hits <= 0 && resource.kind !== KIND_BUSH) continue;
      if (resource.kind === KIND_TREE) drawTree(resource, time);
      else if (resource.kind === KIND_ROCK) drawRock(resource);
      else if (resource.kind === KIND_BUSH) drawBush(resource, time);
      else if (resource.kind === KIND_TUFT) drawTuft(resource, time);
    }
  }

  function drawCampfire(build, time) {
    const flicker = Math.sin(time * 9) * 2 + Math.sin(time * 23) * 1.5;
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.ellipse(build.x, build.y + 8, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(build.x - 16, build.y + 4);
    ctx.lineTo(build.x + 16, build.y + 12);
    ctx.moveTo(build.x + 16, build.y + 4);
    ctx.lineTo(build.x - 16, build.y + 12);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(build.x - 10, build.y + 6);
    ctx.quadraticCurveTo(build.x - 12 + flicker, build.y - 22, build.x + flicker, build.y - 34);
    ctx.quadraticCurveTo(build.x + 12 + flicker, build.y - 22, build.x + 10, build.y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(build.x - 5, build.y + 6);
    ctx.quadraticCurveTo(build.x - 6, build.y - 12, build.x, build.y - 20);
    ctx.quadraticCurveTo(build.x + 6, build.y - 12, build.x + 5, build.y + 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawShelter(build) {
    ctx.fillStyle = PALETTE.shelterWood;
    ctx.fillRect(build.x - 34, build.y - 6, 68, 26);
    ctx.fillStyle = PALETTE.shelterRoof;
    ctx.beginPath();
    ctx.moveTo(build.x - 42, build.y - 4);
    ctx.lineTo(build.x, build.y - 44);
    ctx.lineTo(build.x + 42, build.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1f14';
    ctx.fillRect(build.x - 12, build.y - 6, 24, 26);
  }

  function drawSpikes(build) {
    ctx.fillStyle = '#6b5a44';
    ctx.fillRect(build.x - 26, build.y - 8, 52, 16);
    ctx.fillStyle = PALETTE.spike;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(build.x + i * 11 - 5, build.y + 6);
      ctx.lineTo(build.x + i * 11, build.y - 22);
      ctx.lineTo(build.x + i * 11 + 5, build.y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBuilds(state, time) {
    for (const build of state.builds) {
      if (build.kind === 'campfire') drawCampfire(build, time);
      else if (build.kind === 'shelter') drawShelter(build);
      else drawSpikes(build);
    }
  }

  function drawWolf(wolf, time) {
    const bob = Math.sin(time * 8 + wolf.howl * 6) * 2;
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 8, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout and tail.
    const facing = wolf.x < camera.x ? -1 : 1;
    ctx.beginPath();
    ctx.arc(wolf.x + facing * 20, wolf.y - 4 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x + facing * 14, wolf.y - 12 + bob);
    ctx.lineTo(wolf.x + facing * 18, wolf.y - 22 + bob);
    ctx.lineTo(wolf.x + facing * 22, wolf.y - 11 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.ellipse(wolf.x + facing * 28, wolf.y - 2 + bob, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.wolf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wolf.x - facing * 20, wolf.y + bob);
    ctx.quadraticCurveTo(wolf.x - facing * 32, wolf.y - 8 + bob, wolf.x - facing * 30, wolf.y - 18 + bob);
    ctx.stroke();
    // Eyes glow at night.
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(wolf.x + facing * 23, wolf.y - 6 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    // Health bar.
    if (wolf.health < WOLF.health) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(wolf.x - 16, wolf.y - 30, 32, 5);
      ctx.fillStyle = PALETTE.health;
      ctx.fillRect(wolf.x - 16, wolf.y - 30, 32 * (wolf.health / WOLF.health), 5);
    }
  }

  function drawPlayer(state, time) {
    const p = state.player;
    const blink = p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: a hooded survivor with a satchel.
    ctx.fillStyle = PALETTE.playerDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 14, 0, Math.PI * 2);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#f7e8c8';
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 5, p.y - 4 + p.faceY * 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c1f14';
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 7, p.y - 5 + p.faceY * 4, 1.8, 0, Math.PI * 2);
    ctx.arc(p.x + p.faceX * 4 + p.faceY * 3, p.y - 5 + p.faceY * 4 - p.faceX * 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Axe, mid-swing when swinging.
    const swingAngle = p.swing > 0 ? (1 - p.swing / 0.32) * Math.PI * 0.9 - 0.45 : -0.3;
    const axeAngle = Math.atan2(p.faceY, p.faceX) + swingAngle;
    const axeX = p.x + Math.cos(axeAngle) * 26;
    const axeY = p.y + Math.sin(axeAngle) * 26;
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + p.faceX * 10, p.y + p.faceY * 10);
    ctx.lineTo(axeX, axeY);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.arc(axeX, axeY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Name tag.
    ctx.fillStyle = '#f2f0e6';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('YOU', p.x, p.y - 26);
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      ctx.globalAlpha = Math.max(0, particle.life * 1.6);
      ctx.fillStyle = particle.colour;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawToasts(state) {
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    for (const toast of state.toasts) {
      ctx.globalAlpha = Math.min(1, toast.life);
      ctx.fillStyle = '#fff';
      ctx.fillText(toast.text, toast.x, toast.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBuildGhost(state, aimWorld) {
    if (!state.selected) return;
    const cost = BUILD[state.selected];
    const afford = state.inv.wood >= cost.wood && state.inv.stone >= cost.stone && state.inv.fiber >= cost.fiber;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = afford ? '#7dff8a' : '#ff6b5e';
    ctx.beginPath();
    ctx.arc(aimWorld.x, aimWorld.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2f0e6';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${BUILD[state.selected].label} — ${cost.wood}🪵 ${cost.stone}🪨 ${cost.fiber}🌾`, aimWorld.x, aimWorld.y - 34);
  }

  // The night darkness is painted on an offscreen canvas first, so the
  // light holes punched in it never erase the game underneath.
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');

  function drawLighting(state) {
    const daylight = daylightAt(state.time);
    if (daylight >= 0.98) return;
    const darkness = 1 - daylight;
    const viewLeft = camera.x - VIEW.width / 2;
    const viewTop = camera.y - VIEW.height / 2;
    lightCanvas.width = canvas.width;
    lightCanvas.height = canvas.height;
    lightCtx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    lightCtx.translate(VIEW.width / 2 - camera.x, VIEW.height / 2 - camera.y);
    lightCtx.fillStyle = `rgba(6, 8, 22, ${0.72 * darkness})`;
    lightCtx.fillRect(viewLeft, viewTop, VIEW.width, VIEW.height);
    // Warm light around the player and every lit campfire.
    const lights = [{ x: state.player.x, y: state.player.y, radius: 150 }];
    for (const build of state.builds) {
      if (build.kind === 'campfire' && build.lit) lights.push({ x: build.x, y: build.y, radius: BUILD.campfire.light });
    }
    lightCtx.globalCompositeOperation = 'destination-out';
    for (const light of lights) {
      const gradient = lightCtx.createRadialGradient(light.x, light.y, 10, light.x, light.y, light.radius);
      gradient.addColorStop(0, 'rgba(0,0,0,0.95)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = gradient;
      lightCtx.beginPath();
      lightCtx.arc(light.x, light.y, light.radius, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(lightCanvas, 0, 0);
    ctx.restore();
    // Warm tint over the lit ground (world coordinates again).
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.translate(VIEW.width / 2 - camera.x, VIEW.height / 2 - camera.y);
    ctx.globalCompositeOperation = 'lighter';
    for (const build of state.builds) {
      if (build.kind !== 'campfire' || !build.lit) continue;
      const gradient = ctx.createRadialGradient(build.x, build.y, 10, build.x, build.y, BUILD.campfire.light * 0.8);
      gradient.addColorStop(0, 'rgba(255, 150, 40, 0.20)');
      gradient.addColorStop(1, 'rgba(255, 150, 40, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(build.x, build.y, BUILD.campfire.light * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function bar(x, y, width, height, fraction, colour, label, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = colour;
    ctx.fillRect(x + 2, y + 2, (width - 4) * Math.max(0, Math.min(1, fraction)), height - 4);
    ctx.strokeStyle = '#f2f0e6';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = '#f2f0e6';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + height / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + width - 6, y + height / 2 + 4);
  }

  function drawHud(state, best) {
    const p = state.player;
    const phase = phaseAt(state.time);
    const dayProgress = (state.time % DAY_LENGTH) / DAY_LENGTH;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    // Top-left panel: health, hunger, day and time.
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(14, 12, 300, 108, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${state.day}  •  ${phase.label.toUpperCase()}`, 26, 36);
    // Sun/moon dial.
    const dialX = 288;
    const dialY = 30;
    ctx.strokeStyle = '#8b93a3';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 13, Math.PI, 0);
    ctx.stroke();
    const sunAngle = Math.PI + dayProgress * Math.PI;
    const sunX = dialX + Math.cos(sunAngle) * 13;
    const sunY = dialY + Math.sin(sunAngle) * 13;
    ctx.fillStyle = phase.name === 'night' ? '#dfe6ff' : PALETTE.day;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 6, 0, Math.PI * 2);
    ctx.fill();
    bar(26, 48, 276, 20, p.health / 100, PALETTE.health, '❤ HEALTH', `${Math.ceil(p.health)}`);
    bar(26, 74, 276, 20, p.hunger / 100, PALETTE.hunger, '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(state.message || `Survive ${DAYS_TO_WIN} nights to win.`, 26, 112);
    // Top-right panel: score and best.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 214, 12, 200, 64, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE  ${state.score}`, VIEW.width - 28, 38);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Best  ${best}    🐺 slain ${state.wolvesSlain}`, VIEW.width - 28, 60);
    // Bottom inventory bar.
    const inv = state.inv;
    const slots = [
      { icon: '🪵', label: 'Wood', value: inv.wood },
      { icon: '🪨', label: 'Stone', value: inv.stone },
      { icon: '🫐', label: 'Berries', value: inv.berry },
      { icon: '🌾', label: 'Fibre', value: inv.fiber },
      { icon: '🐺', label: 'Pelts', value: inv.pelt },
    ];
    const barWidth = 620;
    const barX = (VIEW.width - barWidth) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(barX, VIEW.height - 62, barWidth, 50, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    slots.forEach((slot, i) => {
      const x = barX + 62 + i * 124;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(`${slot.icon} ${slot.value}`, x, VIEW.height - 34);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(slot.label, x, VIEW.height - 18);
    });
    // Build menu, bottom-left.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(14, VIEW.height - 108, 250, 96, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('BUILD  (click ground to place)', 26, VIEW.height - 86);
    ctx.font = `13px ${FONT}`;
    BUILD_ORDER.forEach((kind, i) => {
      const cost = BUILD[kind];
      const afford = inv.wood >= cost.wood && inv.stone >= cost.stone && inv.fiber >= cost.fiber;
      const selected = state.selected === kind;
      ctx.fillStyle = selected ? '#ffd94d' : afford ? PALETTE.text : PALETTE.muted;
      ctx.fillText(`${i + 1} ${BUILD[kind].label}: ${cost.wood}🪵 ${cost.stone}🪨 ${cost.fiber}🌾${selected ? '  ◀' : ''}`, 26, VIEW.height - 62 + i * 18);
    });
    // Controls hint, bottom-right.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('WASD move  •  Click chop / attack  •  E eat berry  •  P pause', VIEW.width - 16, VIEW.height - 14);
    ctx.restore();
  }

  function dimScreen() {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.fillStyle = 'rgba(8, 10, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
  }

  function centrePanel(title, lines, accent) {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 330, VIEW.height / 2 - 190, 660, 380, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 120);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, VIEW.height / 2 - 62 + i * 34);
    });
    ctx.restore();
  }

  function draw(state, screen, best, aimWorld) {
    resize();
    updateCamera(state);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.translate(VIEW.width / 2 - camera.x, VIEW.height / 2 - camera.y);
    drawTerrain(state, state.time);
    drawResources(state, state.time);
    drawBuilds(state, state.time);
    const wolves = [...state.wolves].sort((a, b) => a.y - b.y);
    for (const wolf of wolves) drawWolf(wolf, state.time);
    drawPlayer(state, state.time);
    drawParticles(state);
    drawToasts(state);
    if (screen === SCREEN_PLAY && aimWorld) drawBuildGhost(state, aimWorld);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawLighting(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) {
      dimScreen();
      centrePanel('EMBERFALL ISLE', [
        'Shipwrecked. Alone. Five nights to survive.',
        'Chop wood, mine stone, pick berries —',
        'build a campfire before the wolves come out.',
        '',
        'Press SPACE or click to begin',
      ], '#ffb347');
    } else if (screen === SCREEN_PAUSED) {
      dimScreen();
      centrePanel('PAUSED', ['Take a breath. The wolves wait for no one.', '', 'Press P to keep surviving'], '#b9c0cc');
    } else if (screen === SCREEN_OVER) {
      dimScreen();
      centrePanel('YOU DID NOT SURVIVE', [
        `You lasted ${state.day} day${state.day === 1 ? '' : 's'} on Emberfall Isle.`,
        `Score ${state.score}  •  ${state.gathered} gathered  •  ${state.wolvesSlain} wolves slain`,
        '',
        'Press SPACE to try again',
      ], '#e5534b');
    } else if (screen === SCREEN_WIN) {
      dimScreen();
      centrePanel('YOU SURVIVED!', [
        `Five nights on Emberfall Isle — and dawn breaks on day ${state.day}.`,
        `Score ${state.score}  •  ${state.gathered} gathered  •  ${state.wolvesSlain} wolves slain`,
        `Best score: ${best}`,
        '',
        'Press SPACE to play again',
      ], '#ffd94d');
    }
  }

  return { draw, resize, toWorld, snapCamera, updateCamera };
}
