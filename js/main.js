import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MaximoAudio } from './audio.js';
import { runLoadingSequence } from './loading.js';
import { buildWorld, RIVER_Z, AZADI_X, AZADI_Z, MILAD_X, MILAD_Z } from './world.js';
import { createPeugeotCar } from './car.js';

const audio = new MaximoAudio();

function isForceLandscape() { return document.body.classList.contains('force-landscape'); }
function getStageXY(cx, cy) { return isForceLandscape() ? { x: cy, y: window.innerWidth - cx } : { x: cx, y: cy }; }
function getStageDims() { return isForceLandscape() ? { w: window.innerHeight, h: window.innerWidth } : { w: window.innerWidth, h: window.innerHeight }; }

function showToast(txt) {
  const el = document.getElementById('toast-msg');
  el.textContent = txt; el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 2300);
}

// راه‌اندازی صحنه و رندرر باکیفیت
const worldContainer = document.getElementById('world-canvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x69b8f5);
scene.fog = new THREE.FogExp2(0xaad5f5, 0.0018);

const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.08, 950);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
worldContainer.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.05);
scene.add(hemiLight);
const sunLight = new THREE.DirectionalLight(0xfff5dc, 2.35);
sunLight.position.set(170, 250, 140);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -220; sunLight.shadow.camera.right = 220;
sunLight.shadow.camera.top = 220; sunLight.shadow.camera.bottom = -220;
sunLight.shadow.camera.far = 750;
scene.add(sunLight);

const world = buildWorld(scene, renderer);
const car = createPeugeotCar(scene);

// کاراکتر بازیکن
const playerRoot = new THREE.Group();
playerRoot.position.set(0, 0, 18);
scene.add(playerRoot);
const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 8, 12), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 }));
pBody.position.y = 0.95; pBody.castShadow = true; playerRoot.add(pBody);

function resizeRenderer() {
  const { w, h } = getStageDims();
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
}
function checkOrientationFallback() {
  document.body.classList.toggle('force-landscape', window.innerHeight > window.innerWidth);
  resizeRenderer();
}
async function lockLandscapeAndFullscreen() {
  try { if (!document.fullscreenElement) await (document.documentElement.requestFullscreen?.() || document.documentElement.webkitRequestFullscreen?.()); } catch (e) {}
  try { if (screen.orientation?.lock) await screen.orientation.lock('landscape'); } catch (e) {}
  setTimeout(checkOrientationFallback, 150);
}
window.addEventListener('resize', checkOrientationFallback);
window.addEventListener('orientationchange', () => setTimeout(checkOrientationFallback, 150));
checkOrientationFallback();

// تنظیمات گرافیک واقعی ۳ سطحی
const qDescriptions = {
  low: 'گوشی ضعیف (بدون سایه، دید کوتاه، بسیار روان)',
  med: 'کیفیت متعادل (سایه و بازتاب استاندارد)',
  high: 'حداکثر گرافیک (سایه ۲K، بازتاب بدنه، آب موج‌دار)'
};
let selectedQuality = localStorage.getItem('maximo_quality') || 'med';

function applyRealQuality(q) {
  selectedQuality = q;
  localStorage.setItem('maximo_quality', q);
  const d = document.getElementById('q-desc'); if (d) d.textContent = qDescriptions[q];
  document.querySelectorAll('.q-btn').forEach((b) => b.classList.toggle('active', b.dataset.q === q));
  const dpr = window.devicePixelRatio || 1;
  if (q === 'low') {
    renderer.setPixelRatio(0.75); renderer.shadowMap.enabled = false; sunLight.castShadow = false;
    scene.environmentIntensity = 0; camera.far = 280; scene.fog.density = 0.0044;
    world.waterMat.roughness = 0.45; world.waterMat.metalness = 0.1;
    world.highDetailProps.forEach((p, idx) => p.visible = (idx % 3 === 0));
  } else if (q === 'med') {
    renderer.setPixelRatio(Math.min(dpr, 1.25)); renderer.shadowMap.enabled = true; sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024); sunLight.shadow.map?.dispose(); sunLight.shadow.map = null;
    scene.environmentIntensity = 0.65; camera.far = 560; scene.fog.density = 0.0021;
    world.waterMat.roughness = 0.14; world.waterMat.metalness = 0.65;
    world.highDetailProps.forEach((p) => p.visible = true);
  } else {
    renderer.setPixelRatio(Math.min(dpr, 2.0)); renderer.shadowMap.enabled = true; sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048); sunLight.shadow.map?.dispose(); sunLight.shadow.map = null;
    scene.environmentIntensity = 1.45; camera.far = 960; scene.fog.density = 0.0011;
    world.waterMat.roughness = 0.05; world.waterMat.metalness = 0.88;
    world.highDetailProps.forEach((p) => p.visible = true);
  }
  const aniso = q === 'low' ? 1 : (q === 'med' ? 4 : renderer.capabilities.getMaxAnisotropy());
  world.managedTextures.forEach((t) => { t.anisotropy = aniso; t.needsUpdate = true; });
  camera.updateProjectionMatrix();
}
document.querySelectorAll('.q-btn').forEach((b) => b.addEventListener('click', () => applyRealQuality(b.dataset.q)));
applyRealQuality(selectedQuality);

// تغییر روز / غروب / شب
let timeIdx = 0;
const times = [
  { label: '☀️ روز', sky: ['#1d4ed8', '#60a5fa', '#e0f2fe'], fog: 0xaad5f5, sun: 2.35, hemi: 1.05, lamp: 0, head: 0 },
  { label: '🌅 غروب', sky: ['#1e1b4b', '#ea580c', '#fde047'], fog: 0xfdba74, sun: 1.75, hemi: 0.68, lamp: 1.8, head: 5 },
  { label: '🌙 شب', sky: ['#020617', '#0f172a', '#1e293b'], fog: 0x090d16, sun: 0.35, hemi: 0.28, lamp: 3.6, head: 14 }
];
document.getElementById('btn-time').addEventListener('click', () => {
  timeIdx = (timeIdx + 1) % times.length;
  const t = times[timeIdx];
  world.paintSky(t.sky[0], t.sky[1], t.sky[2]);
  scene.fog.color.setHex(t.fog); sunLight.intensity = t.sun; hemiLight.intensity = t.hemi;
  world.bulbMat.emissiveIntensity = t.lamp;
  car.headLightL.intensity = t.head; car.headLightR.intensity = t.head;
  document.getElementById('btn-time').textContent = t.label;
});

// کنترل‌های لمسی و وضعیت بازی
let gameActive = false, isPaused = false, mode = 'walk', driveCamMode = 'third', animTimer = 0;
let isGrounded = true, isCrouching = false, isSprinting = false, camYaw = 0, camPitch = 0.22;
let carSpeed = 0, steerInput = 0;
const pVel = new THREE.Vector3(), keys = {}, touch = { joyX: 0, joyY: 0, left: false, right: false, gas: false, rev: false };

const joyBase = document.getElementById('joy-base'), joyKnob = document.getElementById('joy-knob');
let joyId = null, joyCenter = { x: 0, y: 0 }, lookId = null, lastLook = { x: 0, y: 0 };

joyBase.addEventListener('touchstart', (e) => {
  e.preventDefault(); if (joyId !== null) return;
  const t = e.changedTouches[0]; joyId = t.identifier;
  const r = joyBase.getBoundingClientRect();
  joyCenter = getStageXY(r.left + r.width / 2, r.top + r.height / 2);
  updateJoy(t);
}, { passive: false });

document.getElementById('look-zone').addEventListener('touchstart', (e) => {
  if (!gameActive || isPaused || lookId !== null) return;
  const t = e.changedTouches[0]; lookId = t.identifier;
  lastLook = getStageXY(t.clientX, t.clientY);
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) { e.preventDefault(); updateJoy(t); }
    else if (t.identifier === lookId) {
      const pt = getStageXY(t.clientX, t.clientY);
      camYaw -= (pt.x - lastLook.x) * 0.0062;
      camPitch = Math.max(-0.5, Math.min(0.85, camPitch + (pt.y - lastLook.y) * 0.005));
      lastLook = pt;
    }
  }
}, { passive: false });

window.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) { joyId = null; touch.joyX = 0; touch.joyY = 0; joyKnob.style.transform = 'translate(0,0)'; }
    if (t.identifier === lookId) lookId = null;
  }
});

function updateJoy(t) {
  const pt = getStageXY(t.clientX, t.clientY);
  let dx = pt.x - joyCenter.x, dy = pt.y - joyCenter.y;
  const maxR = 44, dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  touch.joyX = dx / maxR; touch.joyY = dy / maxR;
}

function bindHold(id, k) {
  const el = document.getElementById(id);
  const dn = (e) => { e.preventDefault(); touch[k] = true; el.classList.add('pressed'); };
  const up = (e) => { e.preventDefault(); touch[k] = false; el.classList.remove('pressed'); };
  el.addEventListener('touchstart', dn, { passive: false }); el.addEventListener('touchend', up, { passive: false });
  el.addEventListener('mousedown', dn); el.addEventListener('mouseup', up); el.addEventListener('mouseleave', up);
}
bindHold('btn-steer-left', 'left'); bindHold('btn-steer-right', 'right');
bindHold('btn-gas', 'gas'); bindHold('btn-reverse', 'rev');

document.getElementById('btn-jump').addEventListener('click', () => { if (mode === 'walk' && isGrounded) { pVel.y = 6.8; isGrounded = false; } });
document.getElementById('btn-crouch').addEventListener('click', (e) => { isCrouching = !isCrouching; e.currentTarget.classList.toggle('toggled', isCrouching); });
document.getElementById('btn-sprint').addEventListener('click', (e) => { isSprinting = !isSprinting; e.currentTarget.classList.toggle('toggled', isSprinting); });
document.getElementById('btn-horn').addEventListener('click', () => audio.playHorn());
document.getElementById('btn-cockpit').addEventListener('click', () => { driveCamMode = driveCamMode === 'cockpit' ? 'third' : 'cockpit'; });
document.getElementById('btn-cam-mode').addEventListener('click', () => { if (mode === 'drive') driveCamMode = driveCamMode === 'cockpit' ? 'third' : 'cockpit'; });

function syncControlsUI() {
  const drv = (mode === 'drive' || mode === 'entering');
  document.getElementById('walk-controls-left').style.display = drv ? 'none' : 'block';
  document.getElementById('walk-controls-right').style.display = drv ? 'none' : 'flex';
  document.getElementById('drive-controls-left').style.display = drv ? 'flex' : 'none';
  document.getElementById('drive-controls-right').style.display = drv ? 'flex' : 'none';
  document.getElementById('drive-extra-btns').style.display = drv ? 'flex' : 'none';
  document.getElementById('speedometer').style.display = drv ? 'block' : 'none';
  if (mode === 'drive') {
    const b = document.getElementById('btn-enter-exit'); b.style.display = 'block'; b.textContent = '🚶 پیاده شدن';
  }
}

document.getElementById('btn-enter-exit').addEventListener('click', () => {
  if (mode === 'walk' && playerRoot.position.distanceTo(car.carPivot.position) < 6.8) {
    mode = 'entering'; animTimer = 0; audio.playDoorThud(true);
    document.getElementById('btn-enter-exit').style.display = 'none';
  } else if (mode === 'drive') {
    if (Math.abs(carSpeed) > 6) { showToast('اول سرعت ماشین رو کم کن!'); return; }
    mode = 'exiting'; animTimer = 0; carSpeed = 0; audio.stopEngine(); audio.playDoorThud(true);
    car.driverHandsGroup.visible = false;
    document.getElementById('btn-enter-exit').style.display = 'none';
  }
});

// رویدادهای ورود و منو
document.getElementById('entry-gate').addEventListener('click', async () => {
  document.getElementById('entry-gate').classList.add('hidden');
  await lockLandscapeAndFullscreen();
  audio.startMusic();
  runLoadingSequence(() => { world.loadAllUserModels(); car.loadUserCar(); });
});
document.getElementById('btn-play').addEventListener('click', async () => {
  await lockLandscapeAndFullscreen();
  document.getElementById('menu-shell').classList.add('hidden');
  worldContainer.style.display = 'block';
  document.getElementById('game-hud').style.display = 'block';
  gameActive = true; audio.gameActive = true;
  audio.fadeMusicTo(0.11, 1.2);
  resizeRenderer(); syncControlsUI();
});
document.getElementById('btn-sound').addEventListener('click', (e) => { audio.setMute(!audio.isMuted); e.target.textContent = audio.isMuted ? '🔇 بی‌صدا' : '🔊 صدا'; });
document.getElementById('btn-fullscreen').addEventListener('click', lockLandscapeAndFullscreen);

const pauseModal = document.getElementById('pause-modal');
document.getElementById('btn-pause').addEventListener('click', () => { isPaused = true; pauseModal.classList.add('open'); });
document.getElementById('btn-resume').addEventListener('click', () => { isPaused = false; pauseModal.classList.remove('open'); });
document.getElementById('btn-toggle-music-pause').addEventListener('click', () => audio.setMute(!audio.isMuted));
document.getElementById('btn-reset-pos').addEventListener('click', () => {
  car.carPivot.position.set(5.2, 0, 12); car.carPivot.rotation.y = 0; carSpeed = 0;
  playerRoot.position.set(2.2, 0, 12); isPaused = false; pauseModal.classList.remove('open');
});
document.getElementById('btn-back-menu').addEventListener('click', () => {
  isPaused = false; gameActive = false; audio.gameActive = false; audio.stopEngine();
  pauseModal.classList.remove('open'); document.getElementById('game-hud').style.display = 'none';
  document.getElementById('menu-shell').classList.remove('hidden'); audio.fadeMusicTo(0.58, 0.8);
});
window.addEventListener('keydown', (e) => keys[e.code] = true);
window.addEventListener('keyup', (e) => keys[e.code] = false);

// مینی‌مپ
const miniCtx = document.getElementById('minimap').getContext('2d');
function drawMinimap(pos, heading) {
  miniCtx.fillStyle = '#0f172a'; miniCtx.fillRect(0, 0, 160, 160);
  const sc = 0.42, mx = (x) => 80 + (x - pos.x) * sc, mz = (z) => 80 + (z - pos.z) * sc;
  miniCtx.fillStyle = '#0284c7'; miniCtx.fillRect(0, mz(RIVER_Z - 39), 160, 78 * sc);
  miniCtx.fillStyle = '#334155'; miniCtx.fillRect(mx(-12), 0, 24 * sc, 160); miniCtx.fillRect(0, mz(28), 160, 24 * sc);
  miniCtx.fillStyle = '#facc15'; miniCtx.beginPath(); miniCtx.arc(mx(AZADI_X), mz(AZADI_Z), 5, 0, Math.PI * 2); miniCtx.fill();
  miniCtx.fillStyle = '#38bdf8'; miniCtx.beginPath(); miniCtx.arc(mx(MILAD_X), mz(MILAD_Z), 4.5, 0, Math.PI * 2); miniCtx.fill();
  miniCtx.fillStyle = '#4ade80'; miniCtx.fillRect(mx(car.carPivot.position.x) - 3.5, mz(car.carPivot.position.z) - 3.5, 7, 7);
  miniCtx.save(); miniCtx.translate(80, 80); miniCtx.rotate(-heading);
  miniCtx.fillStyle = '#ef4444'; miniCtx.beginPath(); miniCtx.moveTo(0, -8); miniCtx.lineTo(5.5, 6); miniCtx.lineTo(-5.5, 6); miniCtx.closePath(); miniCtx.fill();
  miniCtx.restore();
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05), elapsed = clock.getElapsedTime();
  if (!gameActive || isPaused) return;
  world.updateWater(elapsed, selectedQuality);

  if (mode === 'entering') {
    animTimer += dt; const p = Math.min(animTimer / 1.0, 1);
    car.doorHinge.rotation.y = -(p < 0.45 ? (p / 0.45) * 1.05 : (1 - (p - 0.45) / 0.55) * 1.05);
    if (p > 0.45) pBody.visible = false;
    camera.lookAt(car.carPivot.position.x, car.carPivot.position.y + 1.2, car.carPivot.position.z);
    if (p >= 1) { car.doorHinge.rotation.y = 0; mode = 'drive'; car.driverHandsGroup.visible = true; audio.playDoorThud(false); audio.startEngine(); syncControlsUI(); }
  } else if (mode === 'exiting') {
    animTimer += dt; const p = Math.min(animTimer / 0.85, 1);
    car.doorHinge.rotation.y = -(p < 0.5 ? (p / 0.5) * 1.05 : (1 - (p - 0.5) / 0.5) * 1.05);
    const ex = new THREE.Vector3(-2.1, 0, 0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.carPivot.rotation.y).add(car.carPivot.position);
    if (p > 0.25) { pBody.visible = true; playerRoot.position.lerp(ex, 0.2); }
    if (p >= 1) { car.doorHinge.rotation.y = 0; playerRoot.position.copy(ex); mode = 'walk'; audio.playDoorThud(false); syncControlsUI(); }
  } else if (mode === 'drive') {
    const gas = touch.gas || keys['KeyW'], rev = touch.rev || keys['KeyS'], lft = touch.left || keys['KeyA'], rgt = touch.right || keys['KeyD'];
    if (gas) carSpeed += (carSpeed < 0 ? 38 : 19) * dt;
    else if (rev) carSpeed -= (carSpeed > 0.8 ? 42 : 12) * dt;
    else carSpeed -= Math.sign(carSpeed) * Math.min(Math.abs(carSpeed), 8.5 * dt);
    carSpeed = Math.max(-12, Math.min(34, carSpeed));

    steerInput += (((lft ? 1 : 0) - (rgt ? 1 : 0)) - steerInput) * Math.min(dt * 9.5, 1);
    if (Math.abs(carSpeed) > 0.2) {
      car.carPivot.rotation.y += steerInput * 2.1 * Math.min(1, Math.abs(carSpeed) / 7.5) * Math.sign(carSpeed) * dt;
    }
    const nx = car.carPivot.position.x - Math.sin(car.carPivot.rotation.y) * carSpeed * dt;
    const nz = car.carPivot.position.z - Math.cos(car.carPivot.rotation.y) * carSpeed * dt;
    if (!world.isBlocked(nx, car.carPivot.position.z, 1.3)) car.carPivot.position.x = nx; else carSpeed *= -0.2;
    if (!world.isBlocked(car.carPivot.position.x, nz, 1.3)) car.carPivot.position.z = nz; else carSpeed *= -0.2;

    const onBr = (car.carPivot.position.z < RIVER_Z + 43 && car.carPivot.position.z > RIVER_Z - 43 && Math.abs(car.carPivot.position.x) <= 12);
    car.carPivot.position.y += ((onBr ? 0.65 : 0) - car.carPivot.position.y) * Math.min(dt * 12, 1);
    car.steerWheel.rotation.z = steerInput * 1.45;
    audio.updateEngine(Math.abs(carSpeed));
    document.getElementById('speed-val').textContent = Math.round(Math.abs(carSpeed) * 3.6);

    if (driveCamMode === 'cockpit') {
      camera.position.copy(new THREE.Vector3(-0.38, 1.24, 0.22).applyMatrix4(car.carBodyTilt.matrixWorld));
      camera.lookAt(new THREE.Vector3(-0.38, 1.06, -4.5).applyMatrix4(car.carBodyTilt.matrixWorld));
    } else {
      const off = new THREE.Vector3(0, 2.95, 7.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.carPivot.rotation.y);
      camera.position.lerp(car.carPivot.position.clone().add(off), Math.min(dt * 8, 1));
      camera.lookAt(car.carPivot.position.x, car.carPivot.position.y + 1.35, car.carPivot.position.z);
    }
    drawMinimap(car.carPivot.position, car.carPivot.rotation.y);
  } else {
    let mf = -touch.joyY + (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0);
    let mr = touch.joyX + (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0);
    const sp = isCrouching ? 2.9 : (isSprinting ? 9.8 : 5.4);
    let tx = -Math.sin(camYaw) * mf + Math.cos(camYaw) * mr, tz = -Math.cos(camYaw) * mf - Math.sin(camYaw) * mr;
    const mag = Math.hypot(tx, tz);
    if (mag > 0.08) { tx = (tx / mag) * sp; tz = (tz / mag) * sp; } else { tx = 0; tz = 0; }
    pVel.x += (tx - pVel.x) * Math.min(dt * 11, 1); pVel.z += (tz - pVel.z) * Math.min(dt * 11, 1);
    const nx = playerRoot.position.x + pVel.x * dt, nz = playerRoot.position.z + pVel.z * dt;
    if (!world.isBlocked(nx, playerRoot.position.z, 0.45)) playerRoot.position.x = nx;
    if (!world.isBlocked(playerRoot.position.x, nz, 0.45)) playerRoot.position.z = nz;
    pVel.y -= 17.5 * dt; playerRoot.position.y += pVel.y * dt;
    const onBr = (playerRoot.position.z < RIVER_Z + 43 && playerRoot.position.z > RIVER_Z - 43 && Math.abs(playerRoot.position.x) <= 12);
    const gy = onBr ? 0.65 : 0;
    if (playerRoot.position.y <= gy) { playerRoot.position.y = gy; pVel.y = 0; isGrounded = true; }

    const cx = playerRoot.position.x + Math.sin(camYaw) * Math.cos(camPitch) * 4.6;
    const cy = playerRoot.position.y + 1.85 + Math.sin(camPitch) * 4.6;
    const cz = playerRoot.position.z + Math.cos(camYaw) * Math.cos(camPitch) * 4.6;
    camera.position.lerp(new THREE.Vector3(cx, Math.max(gy + 0.6, cy), cz), 0.22);
    camera.lookAt(playerRoot.position.x, playerRoot.position.y + 1.35, playerRoot.position.z);

    const near = playerRoot.position.distanceTo(car.carPivot.position) < 6.8;
    const b = document.getElementById('btn-enter-exit'); b.style.display = near ? 'block' : 'none';
    if (near) b.textContent = '🚗 سوار شدن به ۴۰۵';
    drawMinimap(playerRoot.position, camYaw);
  }
  renderer.render(scene, camera);
}
animate();
