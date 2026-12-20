import assert from 'node:assert/strict';
import { frames, Segmenter, normalize, buildModel, decode, saveModel, loadModel, outlier } from './voice.js';

// "Frasa" sintetis: rangkaian nada berbeda per jurus, diucapkan dengan kecepatan berbeda-beda.
const RATE = 16000;
const rnd = () => Math.random() * 2 - 1;
function tones(parts, stretch = 1) {
  const out = [];
  let ph = 0;
  for (const [hz, sec] of parts) {
    for (let i = 0; i < sec * stretch * RATE; i++) {
      ph += (2 * Math.PI * hz) / RATE;
      out.push(0.2 * Math.sin(ph) + 0.1 * Math.sin(2 * ph) + 0.003 * rnd());
    }
  }
  return out;
}
const silence = (sec) => Array.from({ length: sec * RATE }, () => 0.001 * rnd());
let rejected = 0;
function segments(samples) {
  const segs = [];
  const s = new Segmenter((x) => segs.push(x), () => rejected++);
  for (const [rms, f, v] of frames(Float32Array.from(samples), RATE)) s.push(rms, f, v);
  return segs;
}
const PHRASES = {
  api: [[300, 0.2], [900, 0.2]],
  petir: [[900, 0.2], [300, 0.2]],
  perisai: [[500, 0.15], [1500, 0.15], [500, 0.15]],
  gempa: [[2000, 0.3], [700, 0.15]],
};
const utter = (id, st = 1) => segments([...silence(0.4), ...tones(PHRASES[id], st), ...silence(0.4)]);
const ids = (segs, model) => segs.flatMap((s) => decode(s, model).map((h) => h.id));

// Latihan: 3 rekaman per jurus
const templates = Object.fromEntries(Object.keys(PHRASES).map((id) => [id, [0.9, 1, 1.1].map((st) => normalize(utter(id, st)[0]))]));
const model = loadModel(saveModel(buildModel(templates))); // sekalian tes simpan/muat

for (const id of Object.keys(PHRASES)) assert.deepEqual(ids(utter(id, 1.25), model), [id], `lebih lambat: ${id}`);
for (const id of Object.keys(PHRASES)) assert.deepEqual(ids(utter(id, 0.8), model), [id], `lebih cepat: ${id}`);

// Bunyi tanpa nada (desis, batuk) sudah ditolak sebelum dicocokkan
const hiss = segments([...silence(0.4), ...Array.from({ length: 0.5 * RATE }, () => 0.2 * rnd()), ...silence(0.4)]);
assert.deepEqual(hiss, [], 'desis harus ditolak');
const cough = (n) => Array.from({ length: n }, (_, i) => 0.4 * rnd() * Math.exp(-i / (0.08 * RATE)));
const before = rejected;
assert.deepEqual(segments([...silence(0.4), ...cough(0.35 * RATE), ...silence(0.4)]), [], 'batuk harus ditolak');
assert.deepEqual(segments([...silence(0.4), ...cough(0.2 * RATE), ...silence(0.15), ...cough(0.25 * RATE), ...silence(0.4)]), [], 'batuk 2x harus ditolak');
assert.ok(rejected > before, 'penolakan dilaporkan (buat pesan di layar latihan)');

// Nada yang bukan jurus mana pun tetap tidak memicu apa-apa
assert.deepEqual(ids(segments([...silence(0.4), ...tones([[440, 0.15], [3000, 0.1], [200, 0.2], [1200, 0.1]]), ...silence(0.4)]), model), []);

// Latihan: satu rekaman yang beda sendiri ketahuan
assert.equal(outlier([templates.api[0], templates.api[1], templates.petir[0]]), 2);
assert.equal(outlier([templates.gempa[0], templates.api[1], templates.api[2]]), 0);
assert.equal(outlier(templates.perisai), -1);

// Dua ucapan dengan jeda pendek = dua jurus
assert.deepEqual(ids(segments([...silence(0.4), ...tones(PHRASES.api), ...silence(0.3), ...tones(PHRASES.petir), ...silence(0.4)]), model), ['api', 'petir']);

// Rentetan tanpa jeda tetap dipecah
assert.deepEqual(ids(segments([...silence(0.4), ...tones(PHRASES.api), ...tones(PHRASES.api), ...silence(0.4)]), model), ['api', 'api'], 'nempel 2x');
assert.deepEqual(ids(segments([...silence(0.4), ...tones(PHRASES.gempa), ...tones(PHRASES.petir), ...silence(0.4)]), model), ['gempa', 'petir'], 'nempel beda jurus');

console.log('ok voice');
