import assert from 'node:assert/strict';
import { frames, Segmenter, normalize, buildModel, decode, saveModel, loadModel } from './voice.js';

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
function segments(samples) {
  const segs = [];
  const s = new Segmenter((x) => segs.push(x));
  for (const [rms, f] of frames(Float32Array.from(samples), RATE)) s.push(rms, f);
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

// Bunyi acak ditolak
const junk = segments([...silence(0.4), ...Array.from({ length: 0.5 * RATE }, () => 0.2 * rnd()), ...silence(0.4)]);
assert.equal(junk.length, 1);
assert.deepEqual(ids(junk, model), [], 'bunyi acak harus ditolak');

// Dua ucapan dengan jeda pendek = dua jurus
assert.deepEqual(ids(segments([...silence(0.4), ...tones(PHRASES.api), ...silence(0.3), ...tones(PHRASES.petir), ...silence(0.4)]), model), ['api', 'petir']);

// Rentetan tanpa jeda tetap dipecah
assert.deepEqual(ids(segments([...silence(0.4), ...tones(PHRASES.api), ...tones(PHRASES.api), ...silence(0.4)]), model), ['api', 'api'], 'nempel 2x');
assert.deepEqual(ids(segments([...silence(0.4), ...tones(PHRASES.gempa), ...tones(PHRASES.petir), ...silence(0.4)]), model), ['gempa', 'petir'], 'nempel beda jurus');

console.log('ok voice');
