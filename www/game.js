import { create as createScene } from './game-scene.js';

const world = window.NausicaaWorld;
const {
  Form,
  createZoneMap,
  getZoneAt,
  formLabel,
  resolveTransform,
  hintFor,
  spawnPoint,
  landmarksFromMap,
  integrateMove,
  tickCooldown,
  TRANSFORM_COOLDOWN
} = world;

const canvas = document.getElementById('game-canvas');
const messageElement = document.getElementById('message');
const formElement = document.getElementById('form');
const areaElement = document.getElementById('area');
const hintElement = document.getElementById('hint');
const wrap = document.querySelector('.canvas-wrap');
const stickEl = document.getElementById('stick');
const knobEl = document.getElementById('stick-knob');
const btnForm = document.getElementById('btn-form');
const btnReset = document.getElementById('btn-reset');

const zoneMap = createZoneMap();
const landmarks = landmarksFromMap(zoneMap);
const spawn = spawnPoint(zoneMap);

const player = {
  x: spawn.x,
  y: spawn.y,
  vx: 0,
  vy: 0,
  radius: 16,
  form: Form.WIND,
  canTransform: true,
  transformCooldown: 0
};

const input = {
  left: false,
  right: false,
  up: false,
  down: false,
  ax: 0,
  ay: 0,
  transformQueued: false
};

let viewW = 960;
let viewH = 540;
let lastTime = performance.now();
let clock = 0;
let messageTimeout = null;
let lastZone = getZoneAt(zoneMap, player.x, player.y);
let stickPointer = null;
let sceneView = null;

function setMessage(text, duration = 1800) {
  messageElement.textContent = text;
  clearTimeout(messageTimeout);
  messageTimeout = setTimeout(() => {
    messageElement.textContent = '';
  }, duration);
}

function resizeView() {
  viewW = Math.max(320, wrap.clientWidth || window.innerWidth);
  viewH = Math.max(240, wrap.clientHeight || Math.floor(window.innerHeight * 0.6));
  if (sceneView) sceneView.resize(viewW, viewH);
}

function updateHud() {
  const zone = getZoneAt(zoneMap, player.x, player.y);
  formElement.textContent = `形态: ${formLabel(player.form)}`;
  areaElement.textContent = `区域: ${world.ZONE_NAMES[zone] || '未知境地'}`;
  hintElement.textContent = hintFor(player.form, zone);
}

function attemptTransform() {
  const zone = getZoneAt(zoneMap, player.x, player.y);
  const result = resolveTransform(player.form, zone);
  if (result.ok) player.form = result.nextForm;
  setMessage(result.message);
  player.canTransform = false;
  player.transformCooldown = TRANSFORM_COOLDOWN;
}

function resetPlayer() {
  player.x = spawn.x;
  player.y = spawn.y;
  player.vx = 0;
  player.vy = 0;
  player.form = Form.WIND;
  player.canTransform = true;
  player.transformCooldown = 0;
  lastZone = getZoneAt(zoneMap, player.x, player.y);
  setMessage('回到谷口的风里。');
  updateHud();
}

function step(dt) {
  clock += dt;
  const cooled = tickCooldown(player.canTransform, player.transformCooldown, dt);
  player.canTransform = cooled.canTransform;
  player.transformCooldown = cooled.cooldown;

  if (input.transformQueued) {
    input.transformQueued = false;
    if (player.canTransform) attemptTransform();
  }

  const moved = integrateMove(player, input, dt, zoneMap);
  player.x = moved.x;
  player.y = moved.y;
  player.vx = moved.vx;
  player.vy = moved.vy;

  if (moved.zone !== lastZone) {
    lastZone = moved.zone;
    setMessage(world.ZONE_NAMES[moved.zone] || '未知境地', 1200);
  }

  updateHud();
}

function loop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;
  step(dt);
  if (sceneView) {
    sceneView.render({ dt, clock, player });
  }
  requestAnimationFrame(loop);
}

function queueTransform(event) {
  if (event && event.repeat) return;
  input.transformQueued = true;
}

function keyFlags(event) {
  const code = event.code || '';
  const key = (event.key || '').toLowerCase();
  return {
    left: code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'arrowleft',
    right: code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'arrowright',
    up: code === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'arrowup',
    down: code === 'ArrowDown' || code === 'KeyS' || key === 's' || key === 'arrowdown',
    transform: code === 'Space' || code === 'KeyE' || key === ' ' || key === 'e',
    reset: code === 'KeyR' || key === 'r'
  };
}

window.addEventListener('keydown', (event) => {
  const flags = keyFlags(event);
  if (flags.left || flags.right || flags.up || flags.down || flags.transform) {
    event.preventDefault();
  }
  if (flags.left) input.left = true;
  if (flags.right) input.right = true;
  if (flags.up) input.up = true;
  if (flags.down) input.down = true;
  if (flags.transform) queueTransform(event);
  if (flags.reset && !event.repeat) resetPlayer();
});

window.addEventListener('keyup', (event) => {
  const flags = keyFlags(event);
  if (flags.left) input.left = false;
  if (flags.right) input.right = false;
  if (flags.up) input.up = false;
  if (flags.down) input.down = false;
});

function setStickFromEvent(event) {
  const rect = stickEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const max = rect.width / 2 - 8;
  let dx = event.clientX - cx;
  let dy = event.clientY - cy;
  const mag = Math.hypot(dx, dy);
  if (mag > max) {
    dx = (dx / mag) * max;
    dy = (dy / mag) * max;
  }
  input.ax = dx / max;
  input.ay = dy / max;
  knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
}

function resetStick() {
  stickPointer = null;
  input.ax = 0;
  input.ay = 0;
  knobEl.style.transform = 'translate(0px, 0px)';
}

stickEl.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  try {
    stickEl.setPointerCapture(event.pointerId);
  } catch (_err) {
    /* synthetic / non-capturable pointers still drive the stick */
  }
  stickPointer = event.pointerId;
  setStickFromEvent(event);
});

stickEl.addEventListener('pointermove', (event) => {
  if (stickPointer !== event.pointerId) return;
  event.preventDefault();
  setStickFromEvent(event);
});

stickEl.addEventListener('pointerup', (event) => {
  if (stickPointer !== event.pointerId) return;
  resetStick();
});

stickEl.addEventListener('pointercancel', resetStick);

btnForm.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  queueTransform();
});

btnReset.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  resetPlayer();
});

window.addEventListener('resize', resizeView);

try {
  sceneView = createScene(canvas, zoneMap, landmarks);
} catch (err) {
  console.error(err);
  setMessage('三维场景未能启动。', 4000);
}

resizeView();
setMessage('风之谷没有尽头，随地气改换形态即可。', 2600);
updateHud();
requestAnimationFrame(loop);
