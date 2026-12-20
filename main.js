import * as THREE from 'three';
import { SPELLS, parseSpells } from './spells.js';

const $ = (id) => document.getElementById(id);

// ---------- Scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0820);
scene.fog = new THREE.Fog(0x0b0820, 14, 45);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 120);
camera.position.set(2.8, 5, 12.5); // dari atas bahu kanan, biar lawan tidak tertutup
camera.lookAt(-0.6, 1.5, -4);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

scene.add(new THREE.HemisphereLight(0x9999ff, 0x221133, 1.5));
const moon = new THREE.DirectionalLight(0xffffff, 1.2);
moon.position.set(4, 10, 6);
scene.add(moon);

const std = (color) => new THREE.MeshStandardMaterial({ color });
const glow = (color, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

// Arena
scene.add(mesh(new THREE.CylinderGeometry(10, 10.5, 0.4, 48), std(0x2a2347), 0, -0.2, 0));
const ring = mesh(new THREE.TorusGeometry(9.4, 0.07, 8, 96), glow(0x7a5cff), 0, 0.02, 0);
ring.rotation.x = Math.PI / 2;
scene.add(ring);
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2, x = Math.cos(a) * 11.5, z = Math.sin(a) * 11.5;
  scene.add(mesh(new THREE.BoxGeometry(0.8, 4, 0.8), std(0x3b3360), x, 2, z));
  scene.add(mesh(new THREE.SphereGeometry(0.25), glow(0xb69cff), x, 4.3, z));
}
const stars = [];
for (let i = 0; i < 500; i++) {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(60);
  stars.push(v.setY(Math.abs(v.y)));
}
scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(stars), new THREE.PointsMaterial({ size: 0.3, color: 0xffffff })));

// ---------- Wizards ----------
function makeWizard(color, z) {
  const g = new THREE.Group();
  const robe = mesh(new THREE.ConeGeometry(0.8, 2, 16), std(color), 0, 1, 0);
  const orb = mesh(new THREE.SphereGeometry(0.16, 16, 12), glow(0xffffff), 0.75, 2.5, 0);
  const shield = mesh(new THREE.SphereGeometry(1.5, 32, 16), glow(0x66ccff, 0.25), 0, 1.3, 0);
  shield.visible = false;
  g.add(
    robe,
    mesh(new THREE.SphereGeometry(0.35, 16, 12), std(0xf0c8a0), 0, 2.25, 0),
    mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.06, 24), std(color), 0, 2.5, 0),
    mesh(new THREE.ConeGeometry(0.5, 1.1, 16), std(color), 0, 3.05, 0),
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4), std(0x6b4423), 0.75, 1.2, 0),
    orb,
    shield,
  );
  g.position.z = z;
  scene.add(g);
  return { g, robe, orb, shield, hp: 100, mana: 100, shieldUntil: 0, hurtUntil: 0 };
}

const player = makeWizard(0x2f5bff, 6);
const enemy = makeWizard(0xb0203a, -6);
enemy.g.rotation.y = Math.PI;
player.foe = enemy; player.regen = 12; player.label = 'Kamu';
enemy.foe = player; enemy.regen = 9; enemy.label = 'Penyihir Gelap';

// ---------- Game state ----------
let now = 0, running = false, aiNext = 0;
const fireballs = [], strikes = [], bursts = [], bolts = [], plans = [];
const kill = (list, item) => { list.splice(list.indexOf(item), 1); if (item.m) scene.remove(item.m); };
const center = (c) => c.g.position.clone().setY(1.3);

function log(text) {
  $('log').textContent = text;
}

function cast(c, id) {
  const s = SPELLS[id];
  if (!running) return;
  if (c.mana < s.cost) {
    if (c === player) log(`Mana kurang untuk ${s.name}!`);
    return;
  }
  c.mana -= s.cost;
  log(`${c === player ? '✨' : '💀'} ${c.label}: ${s.name}!`);

  if (id === 'api') {
    const m = mesh(new THREE.SphereGeometry(0.3, 16, 12), glow(0xff7a1a));
    m.add(mesh(new THREE.SphereGeometry(0.5, 16, 12), glow(0xffc040, 0.35)));
    c.orb.getWorldPosition(m.position);
    scene.add(m);
    fireballs.push({ m, from: c, target: c.foe });
    enemyMaybeShields(c.foe, 0.6);
  } else if (id === 'perisai') {
    c.shieldUntil = now + 3;
  } else if (id === 'petir') {
    // Lingkaran peringatan dulu, petir jatuh 1.2 detik kemudian (sempat dibalas perisai).
    const m = mesh(new THREE.RingGeometry(1, 1.3, 32), glow(0xfff066, 0.7), c.foe.g.position.x, 0.05, c.foe.g.position.z);
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    strikes.push({ m, target: c.foe, at: now + 1.2 });
    enemyMaybeShields(c.foe, 0.5);
  } else if (id === 'sembuh') {
    c.hp = Math.min(100, c.hp + 25);
    burst(center(c), 0x6bff8a, 20);
  }
}

function enemyMaybeShields(target, delay) {
  if (target === enemy && Math.random() < 0.4) plans.push({ at: now + delay, id: 'perisai' });
}

function hit(t, dmg, color) {
  if (!running) return;
  if (t.shieldUntil > now) {
    t.shieldUntil = 0;
    burst(center(t), 0x66ccff, 24);
    log(`🛡️ Perisai ${t.label} menahan serangan!`);
    return;
  }
  t.hp = Math.max(0, t.hp - dmg);
  t.hurtUntil = now + 0.2;
  burst(center(t), color, 16);
  if (t.hp <= 0) endGame(t === enemy);
}

const sparkGeo = new THREE.SphereGeometry(0.08, 6, 4);
function burst(pos, color, n) {
  const mat = glow(color, 0.99);
  for (let i = 0; i < n; i++) {
    const m = mesh(sparkGeo, mat, pos.x, pos.y, pos.z);
    scene.add(m);
    bursts.push({ m, v: new THREE.Vector3().randomDirection().multiplyScalar(3 + Math.random() * 3), until: now + 0.6 });
  }
}

function bolt(pos) {
  const pts = [];
  for (let y = 12; y > 1.3; y -= 1.2) pts.push(new THREE.Vector3(pos.x + (Math.random() - 0.5), y, pos.z + (Math.random() - 0.5)));
  pts.push(pos);
  const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xfff6a0 }));
  scene.add(m);
  bolts.push({ m, until: now + 0.25 });
}

function updateAI() {
  for (const p of [...plans]) {
    if (now < p.at) continue;
    kill(plans, p);
    if (enemy.shieldUntil < now) cast(enemy, p.id);
  }
  if (now < aiNext) return;
  aiNext = now + 1.6 + Math.random() * 1.6;
  const r = Math.random();
  cast(enemy, enemy.hp < 45 && r < 0.3 ? 'sembuh' : r < 0.7 ? 'api' : 'petir');
}

function update(dt) {
  for (const f of [...fireballs]) {
    const dir = center(f.target).sub(f.m.position);
    const d = dir.length();
    f.m.position.addScaledVector(dir.normalize(), Math.min(d, 9 * dt));
    if (d < 1.6) { kill(fireballs, f); hit(f.target, 20, 0xff7a1a); }
  }
  // Bola api yang berlawanan saling meledak.
  for (const a of [...fireballs]) for (const b of [...fireballs]) {
    if (a.from === b.from || !fireballs.includes(a) || !fireballs.includes(b)) continue;
    if (a.m.position.distanceTo(b.m.position) < 0.8) {
      burst(a.m.position, 0xffc040, 30);
      kill(fireballs, a); kill(fireballs, b);
    }
  }
  for (const s of [...strikes]) {
    if (now < s.at) continue;
    kill(strikes, s);
    bolt(center(s.target));
    hit(s.target, 30, 0xfff066);
  }
  for (const b of [...bursts]) {
    b.m.position.addScaledVector(b.v, dt);
    b.m.material.opacity = Math.max(0, (b.until - now) / 0.6);
    if (now > b.until) kill(bursts, b);
  }
  for (const b of [...bolts]) if (now > b.until) kill(bolts, b);

  for (const c of [player, enemy]) {
    if (running) c.mana = Math.min(100, c.mana + c.regen * dt);
    c.shield.visible = c.shieldUntil > now;
    c.shield.scale.setScalar(1 + Math.sin(now * 8) * 0.03);
    c.robe.material.emissive.setHex(c.hurtUntil > now ? 0xff0000 : 0x000000);
    c.g.position.y = Math.sin(now * 2 + (c === enemy ? 1 : 0)) * 0.08;
  }
  if (running) updateAI();
}

// ---------- HUD ----------
const spellList = $('spells');
for (const [id, s] of Object.entries(SPELLS)) {
  const li = document.createElement('li');
  li.dataset.id = id;
  li.innerHTML = `<b>"${s.words[0]}"</b>${s.key} · ${s.name} · ${s.cost}`;
  li.onclick = () => cast(player, id);
  spellList.append(li);
}
addEventListener('keydown', (e) => {
  const id = Object.keys(SPELLS).find((k) => SPELLS[k].key === e.key);
  if (id) cast(player, id);
});

function updateHud() {
  $('player-hp').style.width = player.hp + '%';
  $('enemy-hp').style.width = enemy.hp + '%';
  $('player-mana').style.width = player.mana + '%';
  for (const li of spellList.children) li.classList.toggle('low', player.mana < SPELLS[li.dataset.id].cost);
}

// ---------- Suara (Web Speech API, bahasa Indonesia) ----------
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;

function startVoice() {
  if (rec) return;
  if (!Recognition) {
    $('heard').textContent = '🎤 Browser ini tidak mendukung suara. Pakai Chrome/Edge, atau tombol 1–4.';
    return;
  }
  rec = new Recognition();
  rec.lang = 'id-ID';
  rec.continuous = true;
  rec.interimResults = true; // tangkap mantra sebelum kalimat selesai, biar responsif
  let consumed = []; // berapa mantra per hasil yang sudah dirapal
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const text = e.results[i][0].transcript;
      const found = parseSpells(text);
      const done = consumed[i] || 0;
      found.slice(done).forEach((id) => cast(player, id));
      consumed[i] = Math.max(done, found.length);
      $('heard').textContent = '🎤 ' + text;
    }
  };
  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      $('heard').textContent = '🎤 Mikrofon ditolak. Pakai tombol 1–4.';
      rec = null;
    }
  };
  // Chrome menghentikan pengenalan setelah hening; nyalakan lagi.
  rec.onend = () => {
    consumed = [];
    if (rec) rec.start();
  };
  rec.start();
}

// ---------- Alur game ----------
function startGame() {
  for (const list of [fireballs, strikes, bursts, bolts, plans]) for (const item of [...list]) kill(list, item);
  for (const c of [player, enemy]) Object.assign(c, { hp: 100, mana: 100, shieldUntil: 0 });
  aiNext = now + 2.5;
  running = true;
  log('');
  $('overlay').hidden = true;
  startVoice();
}

function endGame(won) {
  running = false;
  $('title').textContent = won ? 'Kamu Menang! 🏆' : 'Kamu Kalah…';
  $('subtitle').textContent = won ? 'Penyihir Gelap tumbang.' : 'Coba lagi, rapal mantra lebih cepat!';
  $('start').textContent = 'Main Lagi';
  $('overlay').hidden = false;
}

$('start').onclick = startGame;
if (!Recognition) $('mic-note').textContent = 'Browser ini tidak mendukung pengenalan suara. Pakai Chrome atau Edge.';

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  now += dt;
  update(dt);
  updateHud();
  renderer.render(scene, camera);
});
