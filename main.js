import * as THREE from 'three';
import { SKILLS, parseSkills } from './skills.js';
import { openMic, Segmenter, decode, saveModel, loadModel } from './voice.js';
import { runTraining } from './train.js';

const $ = (id) => document.getElementById(id);
const ARENA = 7.5; // radius gerak monster
const tmp = new THREE.Vector3();

// ---------- Scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd3ff);
scene.fog = new THREE.Fog(0x8fd3ff, 40, 90);
scene.add(new THREE.HemisphereLight(0xffffff, 0x4a7a3a, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(5, 12, 8);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
const camBase = new THREE.Vector3();
// Arena dimuatkan ke area yang tidak tertutup HUD: atas = kartu HP, bawah (tegak) / kanan (miring) = tombol.
// Angka ini harus sejalan dengan ukuran #top dan #controls di style.css.
// Ukuran dibaca dari layar (bukan innerWidth) dan kanvas tidak diberi lebar tetap: di Chrome Android innerWidth bisa
// sempat lebih lebar dari layar saat halaman dimuat, lalu kanvas selebar itu membuat seluruh halaman ikut melebar.
function resize() {
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight, portrait = H > W;
  const top = 64, bottom = portrait ? 96 : 12, right = portrait ? 0 : 168;
  const w = W - right, h = H - top - bottom;
  renderer.setSize(W, H, false); // false = ukuran tampilan diatur CSS (100% layar)
  camera.aspect = W / H;
  camera.fov = portrait ? 60 : 45;
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (Math.min(w, h) / H);
  const d = 9.5 / half; // seluruh arena muat di area kosong
  camBase.set(0, d * 0.8, d * 0.6);
  camera.position.copy(camBase);
  camera.lookAt(0, 0, 0.8);
  // Geser gambar supaya pusat arena ada di tengah area kosong, bukan di tengah layar.
  camera.setViewOffset(W, H, W / 2 - w / 2, H / 2 - (top + h / 2), W, H);
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);

const std = (color) => new THREE.MeshStandardMaterial({ color });
const glow = (color, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
function flatRing(inner, outer, color, opacity, pos) {
  const m = mesh(new THREE.RingGeometry(inner, outer, 48), glow(color, opacity));
  m.rotation.x = -Math.PI / 2;
  m.position.copy(pos).setY(0.05);
  scene.add(m);
  return m;
}

// Arena
scene.add(mesh(new THREE.CylinderGeometry(40, 40, 0.2, 32), std(0x6cbf4f), 0, -0.3, 0));
scene.add(mesh(new THREE.CylinderGeometry(9, 9.3, 0.3, 48), std(0xd9c48f), 0, -0.15, 0));
for (const r of [8.6, 1.5]) {
  const line = mesh(new THREE.TorusGeometry(r, 0.07, 6, 96), glow(0xffffff), 0, 0.02, 0);
  line.rotation.x = Math.PI / 2;
  scene.add(line);
}
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2 + Math.random() * 0.2, r = 13 + Math.random() * 6;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  scene.add(mesh(new THREE.CylinderGeometry(0.3, 0.35, 1.6), std(0x7a5230), x, 0.6, z));
  scene.add(mesh(new THREE.ConeGeometry(1.5, 3.2, 10), std(0x3f8f3a), x, 2.9, z));
}

// ---------- Monster ----------
function makeMonster(kind, z) {
  const g = new THREE.Group();
  const model = new THREE.Group();
  const add = (geo, color, x, y, zz) => { const m = mesh(geo, std(color), x, y, zz); model.add(m); return m; };
  let body;
  if (kind === 'kilau') {
    body = add(new THREE.SphereGeometry(0.9, 24, 16), 0x3fc1c9, 0, 0.95, 0);
    add(new THREE.SphereGeometry(0.55, 16, 12), 0xfff1c1, 0, 0.85, 0.5).scale.z = 0.5;
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.25, 0.75, 12), 0x3fc1c9, s * 0.45, 1.85, 0).rotation.z = -s * 0.35;
      add(new THREE.SphereGeometry(0.17, 12, 8), 0xffffff, s * 0.32, 1.15, 0.75);
      add(new THREE.SphereGeometry(0.09, 8, 6), 0x111111, s * 0.32, 1.15, 0.9);
      add(new THREE.SphereGeometry(0.25, 12, 8), 0x2a9aa1, s * 0.4, 0.18, 0.25);
    }
    add(new THREE.ConeGeometry(0.2, 0.9, 10), 0xffd23f, 0, 0.75, -0.95).rotation.x = -1.2;
  } else {
    body = add(new THREE.DodecahedronGeometry(1), 0x8a3ab9, 0, 1.05, 0);
    add(new THREE.SphereGeometry(0.32, 16, 12), 0xffffff, 0, 1.3, 0.75);
    add(new THREE.SphereGeometry(0.15, 12, 8), 0x111111, 0, 1.3, 1.03);
    for (const s of [-1, 1]) {
      add(new THREE.ConeGeometry(0.18, 0.6, 10), 0xf2e6c9, s * 0.45, 1.95, 0.1);
      add(new THREE.SphereGeometry(0.28, 12, 8), 0x5e2480, s * 0.45, 0.2, 0.2);
    }
    for (let i = 0; i < 3; i++) {
      add(new THREE.ConeGeometry(0.18, 0.5, 8), 0xf2e6c9, 0, 1.7 - i * 0.45, -0.75 - i * 0.1).rotation.x = -0.9;
    }
  }
  const shadow = mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.01, 0);
  shadow.rotation.x = -Math.PI / 2;
  const shield = mesh(new THREE.SphereGeometry(1.6, 32, 16), glow(0x66ccff, 0.3), 0, 1, 0);
  shield.visible = false;
  g.add(model, shadow, shield);
  g.scale.setScalar(1.2);
  g.position.z = z;
  scene.add(g);
  return { g, model, body, shield, hp: 100, en: 100, move: new THREE.Vector2(), kb: new THREE.Vector3(), shieldUntil: 0, hurtUntil: 0 };
}

const player = Object.assign(makeMonster('kilau', 4), { name: 'Kilau', speed: 6, regen: 16 });
const enemy = Object.assign(makeMonster('gorok', -4), { name: 'Gorok', speed: 5, regen: 10 });
player.foe = enemy;
enemy.foe = player;

// ---------- State ----------
let now = 0, running = false, shake = 0, combo = 0, lastCastAt = -9;
const shots = [], plans = [], rings = [], sparks = [];
const kill = (list, item) => { list.splice(list.indexOf(item), 1); if (item.m) scene.remove(item.m); };
const dirTo = (a, b) => b.g.position.clone().sub(a.g.position).setY(0).normalize();
const dist = (a, b) => a.g.position.distanceTo(b.g.position);
const log = (text) => { $('log').textContent = text; };

function cast(c, id) {
  if (!running) return false;
  const s = SKILLS[id];
  if (c.en < s.cost) return false;
  c.en -= s.cost;
  if (c === player) {
    combo = now - lastCastAt < 2.5 ? combo + 1 : 1;
    lastCastAt = now;
    flashButton(id);
  }
  log(`${c.name}: ${s.name}!${c === player && combo > 1 ? ` x${combo} 🔥` : ''}`);
  const foe = c.foe;

  if (id === 'api') {
    const dir = dirTo(c, foe);
    const m = mesh(new THREE.SphereGeometry(0.35, 16, 12), glow(0xff7a1a));
    m.add(mesh(new THREE.SphereGeometry(0.6, 16, 12), glow(0xffc040, 0.35)));
    m.position.copy(c.g.position).addScaledVector(dir, 1.3).setY(1.2);
    scene.add(m);
    shots.push({ m, from: c, vel: dir.multiplyScalar(13) });
    react(foe, 'shot');
  } else if (id === 'petir') {
    // Menyambar titik lawan sekarang, 1 detik kemudian. Lari = selamat.
    const spot = foe.g.position.clone();
    plans.push({
      at: now + 1,
      m: flatRing(1.2, 1.6, 0xfff066, 0.8, spot),
      run: () => {
        bolt(spot);
        if (foe.g.position.distanceTo(spot) < 1.6) hit(foe, 28, dirTo(c, foe), 0xfff066);
      },
    });
    react(foe, 'zone');
  } else if (id === 'perisai') {
    c.shieldUntil = now + 2.5;
  } else if (id === 'gempa') {
    rings.push({ m: flatRing(0.8, 1.2, 0xa8743c, 0.8, c.g.position), start: now });
    plans.push({ at: now + 0.25, run: () => dist(c, foe) < 4.5 && hit(foe, 22, dirTo(c, foe), 0xa8743c) });
    shake = 0.3;
    react(foe, 'zone');
  }
  return true;
}

// Perintah trainer. Energi kurang? Maks 2 perintah diantri 2 detik, keluar otomatis begitu energi cukup.
const queue = [];
let lastCommandAt = -1e9; // waktu nyata, untuk rentetan antar-sesi mic
function command(id) {
  lastCommandAt = performance.now();
  if (!queue.length && cast(player, id)) return;
  if (running && queue.length < 2) queue.push({ id, until: now + 2 });
}

function hit(t, dmg, dir, color) {
  if (!running) return;
  const at = t.g.position.clone().setY(1.2);
  if (t.shieldUntil > now) {
    t.shieldUntil = 0;
    burst(at, 0x66ccff, 24);
    log(`Perisai ${t.name} menahan serangan!`);
    return;
  }
  t.hp = Math.max(0, t.hp - dmg);
  t.hurtUntil = now + 0.2;
  t.kb.copy(dir).multiplyScalar(9);
  burst(at, color, 18);
  shake = Math.max(shake, 0.25);
  if (t === player) navigator.vibrate?.(60);
  if (t.hp <= 0) endGame(t === enemy);
}

const sparkGeo = new THREE.SphereGeometry(0.09, 6, 4);
function burst(pos, color, n) {
  const mat = glow(color, 0.99);
  for (let i = 0; i < n; i++) {
    const m = mesh(sparkGeo, mat, pos.x, pos.y, pos.z);
    scene.add(m);
    sparks.push({ m, v: new THREE.Vector3().randomDirection().multiplyScalar(3 + Math.random() * 3), until: now + 0.6 });
  }
}

function bolt(spot) {
  const pts = [];
  for (let y = 14; y > 0.5; y -= 1.2) pts.push(new THREE.Vector3(spot.x + Math.random() - 0.5, y, spot.z + Math.random() - 0.5));
  pts.push(spot.clone());
  const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xfff6a0 }));
  scene.add(m);
  sparks.push({ m, v: new THREE.Vector3(), until: now + 0.25 });
  shake = Math.max(shake, 0.2);
}

// ---------- AI lawan ----------
const ai = { next: 0, strafe: 1, swapAt: 0, dodgeUntil: 0, dodgeDir: 1 };

function react(target, kind) {
  if (target !== enemy) return;
  const r = Math.random();
  const dodgeChance = kind === 'zone' ? 0.6 : 0.4;
  if (r < 0.25) plans.push({ at: now + 0.3, run: () => enemy.shieldUntil < now && cast(enemy, 'perisai') });
  else if (r < 0.25 + dodgeChance) Object.assign(ai, { dodgeUntil: now + 0.6, dodgeDir: Math.random() < 0.5 ? -1 : 1 });
}

function updateAI() {
  const to = player.g.position.clone().sub(enemy.g.position).setY(0);
  const d = to.length();
  to.normalize();
  const perp = new THREE.Vector3(-to.z, 0, to.x);
  if (now > ai.swapAt) { ai.strafe *= -1; ai.swapAt = now + 1.5 + Math.random() * 2; }
  const m = now < ai.dodgeUntil
    ? perp.multiplyScalar(ai.dodgeDir * 2)
    : to.multiplyScalar(THREE.MathUtils.clamp(d - 5.5, -1, 1)).addScaledVector(perp, ai.strafe * 0.7);
  enemy.move.set(m.x, m.z);
  if (enemy.move.length() > 1) enemy.move.normalize();

  if (now < ai.next) return;
  ai.next = now + 1.3 + Math.random() * 1.4;
  const r = Math.random();
  cast(enemy, d < 3.5 && r < 0.5 ? 'gempa' : r < 0.35 ? 'petir' : 'api');
}

// ---------- Input: joystick dinamis + keyboard ----------
const keys = new Set();
const joyEl = $('joy'), knob = joyEl.firstElementChild;
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const JOY_R = 60;

canvas.addEventListener('pointerdown', (e) => {
  if (joy.id !== null || !running) return;
  Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
  joyEl.style.left = e.clientX + 'px';
  joyEl.style.top = e.clientY + 'px';
  knob.style.transform = '';
  joyEl.hidden = false;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
  const len = Math.hypot(dx, dy);
  if (len > JOY_R) { dx *= JOY_R / len; dy *= JOY_R / len; }
  joy.x = dx / JOY_R;
  joy.y = dy / JOY_R;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
});
const release = (e) => {
  if (e.pointerId !== joy.id) return;
  Object.assign(joy, { id: null, x: 0, y: 0 });
  joyEl.hidden = true;
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

addEventListener('keydown', (e) => {
  keys.add(e.code);
  const id = Object.keys(SKILLS).find((k) => SKILLS[k].keys.includes(e.key.toLowerCase()));
  if (id && !e.repeat) command(id);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function readInput() {
  let x = joy.x, z = joy.y;
  if (Math.hypot(x, z) < 0.15) x = z = 0; // deadzone
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) z -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) z += 1;
  player.move.set(x, z);
  if (player.move.length() > 1) player.move.normalize();
}

// ---------- Update ----------
function updateMonster(c, dt) {
  const p = c.g.position;
  p.x += c.move.x * c.speed * dt;
  p.z += c.move.y * c.speed * dt;
  p.addScaledVector(c.kb, dt);
  c.kb.multiplyScalar(Math.exp(-8 * dt));
  if (p.length() > ARENA) p.setLength(ARENA);
  if (running) c.en = Math.min(100, c.en + c.regen * dt);

  c.g.rotation.y = Math.atan2(c.foe.g.position.x - p.x, c.foe.g.position.z - p.z);
  c.model.position.y = c.move.lengthSq() > 0.01 ? Math.abs(Math.sin(now * 12)) * 0.2 : 0;
  c.model.scale.y = 1 + Math.sin(now * 3) * 0.03;
  c.shield.visible = c.shieldUntil > now;
  c.body.material.emissive.setHex(c.hurtUntil > now ? 0xff2222 : 0);
}

function update(dt) {
  while (queue.length && now > queue[0].until) queue.shift();
  if (queue.length && cast(player, queue[0].id)) queue.shift();
  if (running) { readInput(); updateAI(); }
  else { player.move.set(0, 0); enemy.move.set(0, 0); }
  updateMonster(player, dt);
  updateMonster(enemy, dt);

  // Monster tidak boleh saling tembus.
  const sep = enemy.g.position.clone().sub(player.g.position);
  const sd = sep.length();
  if (sd < 2 && sd > 0.001) {
    sep.multiplyScalar((2 - sd) / sd / 2);
    enemy.g.position.add(sep);
    player.g.position.sub(sep);
  }

  for (const s of [...shots]) {
    s.m.position.addScaledVector(s.vel, dt);
    const t = s.from.foe;
    if (s.m.position.distanceTo(tmp.copy(t.g.position).setY(1.2)) < 1.4) {
      kill(shots, s);
      hit(t, 18, s.vel.clone().normalize(), 0xff7a1a);
    } else if (s.m.position.length() > 14) kill(shots, s);
  }
  // Bola api yang berlawanan saling meledak.
  for (const a of [...shots]) for (const b of [...shots]) {
    if (a.from === b.from || !shots.includes(a) || !shots.includes(b)) continue;
    if (a.m.position.distanceTo(b.m.position) < 1) {
      burst(a.m.position, 0xffc040, 30);
      kill(shots, a);
      kill(shots, b);
    }
  }
  for (const p of [...plans]) {
    if (now < p.at) continue;
    kill(plans, p);
    p.run();
  }
  for (const r of [...rings]) {
    const t = (now - r.start) / 0.5;
    r.m.scale.setScalar(1 + t * 2.8);
    r.m.material.opacity = 0.8 * (1 - t);
    if (t >= 1) kill(rings, r);
  }
  for (const s of [...sparks]) {
    s.m.position.addScaledVector(s.v, dt);
    if (s.m.material.transparent) s.m.material.opacity = Math.max(0, (s.until - now) / 0.6);
    if (now > s.until) kill(sparks, s);
  }
}

// ---------- HUD ----------
const skillsEl = $('skills');
for (const [id, s] of Object.entries(SKILLS)) {
  const b = document.createElement('button');
  b.dataset.id = id;
  b.innerHTML = `<span>${s.icon}</span><b>${s.name.split(' ').at(-1)}</b><small>${s.cost}</small>`;
  b.title = s.name;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); command(id); });
  skillsEl.append(b);
}

function flashButton(id) {
  const b = skillsEl.querySelector(`[data-id="${id}"]`);
  b.classList.add('fire');
  setTimeout(() => b.classList.remove('fire'), 250);
}

// iOS mengabaikan user-scalable=no: gerak + tap tombol = 2 jari = pinch zoom. Blokir semua gestur bawaan
// selama main (overlay dikecualikan supaya tombol Mulai tetap klik biasa).
const noZoom = (e) => { if (!e.target.closest?.('#overlay, #train')) e.preventDefault(); };
for (const type of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'dblclick']) {
  document.addEventListener(type, noZoom, { passive: false });
}

function updateHud() {
  $('player-hp').style.width = player.hp + '%';
  $('player-en').style.width = player.en + '%';
  $('enemy-hp').style.width = enemy.hp + '%';
  for (const b of skillsEl.children) b.classList.toggle('low', player.en < SKILLS[b.dataset.id].cost);
}

// ---------- Suara trainer ----------
// Mesin utama: template suara dari layar "Latih Suara" (voice.js). Belum latihan? Pakai pengenal
// suara bawaan browser (Web Speech API, bahasa Indonesia) sebagai cadangan.
const MODEL_KEY = 'duel-monster-suara';
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const micBtn = $('mic');
let model = null, voiceOn = false, rec = null, mic = null, onMicFrame = null;
try {
  const saved = localStorage.getItem(MODEL_KEY);
  if (saved) model = loadModel(saved);
} catch {}

function setMic(on, text) {
  micBtn.className = on ? 'on' : 'off';
  $('heard').textContent = text;
}

async function openTemplateMic() {
  mic ??= await openMic((rms, f, v) => onMicFrame?.(rms, f, v));
}
function closeMic() {
  mic?.close();
  mic = null;
  onMicFrame = null;
}

async function startVoice() {
  if (voiceOn) return;
  voiceOn = true;
  try {
    if (model) {
      await openTemplateMic();
      const seg = new Segmenter((frames) => {
        const hits = decode(frames, model);
        hits.forEach((h) => command(h.id));
        $('heard').textContent = hits.length ? '🎤 ' + hits.map((h) => SKILLS[h.id].name).join(' + ') : '🎤 …tidak dikenali';
      });
      onMicFrame = (rms, f, v) => seg.push(rms, f, v);
      setMic(true, '🎤 Mendengarkan jurusmu…');
    } else if (Recognition) startWebSpeech();
    else voiceOn = false;
  } catch {
    voiceOn = false;
    setMic(false, '🎤 Mikrofon ditolak. Pakai tombol skill.');
  }
}

function startWebSpeech() {
  const r = (rec = new Recognition());
  r.lang = 'id-ID';
  r.continuous = true;
  r.interimResults = true; // tangkap perintah sebelum kalimat selesai, biar responsif
  r.maxAlternatives = 3; // cek beberapa tebakan browser, bukan cuma yang pertama
  // Seluruh teks sesi di-parse ulang tiap ada hasil baru, lalu hanya perintah yang belum dijalankan yang
  // keluar. Jadi saat browser memecah/merevisi kalimat, skill tidak keluar dobel atau hilang.
  let consumed = 0, chained = false;
  r.onresult = (e) => {
    const best = Array.from(e.results, (res) =>
      Array.from(res, (a) => a.transcript).reduce((a, b) => (parseSkills(b, true).length > parseSkills(a, true).length ? b : a)),
    );
    const skills = parseSkills(best.join(' '), chained);
    skills.slice(consumed).forEach(command);
    consumed = Math.max(consumed, skills.length);
    $('heard').textContent = '🎤 ' + best.at(-1);
  };
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      rec = null;
      voiceOn = false;
      setMic(false, '🎤 Mikrofon ditolak. Pakai tombol skill.');
    }
  };
  // Browser menghentikan pengenalan setelah hening; nyalakan lagi selama masih aktif.
  // Sesi baru yang mulai < 3 detik setelah perintah terakhir = lanjutan rentetan ("api, api!").
  const begin = () => {
    consumed = 0;
    chained = performance.now() - lastCommandAt < 3000;
    r.start();
  };
  r.onend = () => {
    if (rec === r) try { begin(); } catch {}
  };
  begin();
  setMic(true, '🎤 Mendengarkan… coba "bola api"');
}

function stopVoice() {
  voiceOn = false;
  closeMic();
  const r = rec;
  rec = null;
  r?.stop();
  setMic(false, '🎤 Mic mati');
}

micBtn.addEventListener('pointerup', () => (voiceOn ? stopVoice() : startVoice()));

function updateVoiceStatus() {
  $('voice-status').textContent = model ? '✅ Suaramu sudah dilatih' : 'Belum latihan: pakai pengenal suara bawaan browser';
  $('train-btn').textContent = model ? 'Latih Ulang Suara' : 'Latih Suara';
}
updateVoiceStatus();

$('train-btn').onclick = async () => {
  stopVoice();
  try {
    await openTemplateMic();
  } catch {
    $('mic-note').textContent = 'Mikrofon ditolak. Izinkan mikrofon di pengaturan browser untuk latihan suara.';
    return;
  }
  const trained = await runTraining((handler) => { onMicFrame = handler; });
  closeMic();
  if (trained) {
    model = trained;
    localStorage.setItem(MODEL_KEY, saveModel(trained));
  }
  voiceTried = false; // mic dinyalakan lagi saat Mulai
  updateVoiceStatus();
};

if (!Recognition && !navigator.mediaDevices) {
  micBtn.disabled = true;
  $('heard').textContent = '🎤 Browser ini tidak mendukung suara';
}

// ---------- Alur game ----------
let voiceTried = false;
function startGame() {
  for (const list of [shots, plans, rings, sparks]) for (const item of [...list]) kill(list, item);
  for (const [c, z] of [[player, 4], [enemy, -4]]) {
    c.g.position.set(0, 0, z);
    c.kb.set(0, 0, 0);
    Object.assign(c, { hp: 100, en: 100, shieldUntil: 0, hurtUntil: 0 });
  }
  ai.next = now + 2;
  queue.length = 0;
  running = true;
  log('');
  $('overlay').hidden = true;
  if (!voiceTried) { voiceTried = true; startVoice(); }
}

function endGame(won) {
  running = false;
  $('title').textContent = won ? 'Kamu Menang! 🏆' : 'Kilau Pingsan…';
  $('subtitle').textContent = won ? 'Gorok kabur ke hutan.' : 'Coba lagi! Lari dari lingkaran petir, dan pasang perisai tepat waktu.';
  $('start').textContent = 'Main Lagi';
  $('overlay').hidden = false;
}

$('start').onclick = startGame;

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  now += dt;
  update(dt);
  updateHud();
  shake = Math.max(0, shake - dt);
  camera.position.copy(camBase).add(tmp.set(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(shake * 1.5));
  renderer.render(scene, camera);
});
