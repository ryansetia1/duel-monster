import assert from 'node:assert/strict';
import { parseSkills, close } from './skills.js';

const skills = (t) => parseSkills(t).skills;

assert.deepEqual(skills('Kilau, BOLA API!'), ['api']);
assert.deepEqual(skills('jurus petir lalu hentak bumi'), ['petir', 'gempa']);
assert.deepEqual(skills('api petir perisai gempa'), []); // tanpa kata pembuka tidak memicu
assert.deepEqual(skills('bola api bola api'), ['api', 'api']);
assert.deepEqual(skills('serangan peter'), ['petir']); // salah dengar 1 huruf
assert.deepEqual(skills('pasang tameng'), ['perisai']);
assert.deepEqual(skills('serangan si petir'), ['petir']); // 1 kata sisipan
assert.deepEqual(skills('jurus nanti dulu ya petir'), []); // terlalu jauh
assert.deepEqual(skills('ayo api'), ['api']);
assert.deepEqual(skills('jurusan api'), []); // kata pembuka yang mirip tapi beda jauh

assert.equal(parseSkills('oke bola').pending, true);
assert.equal(parseSkills('bola api').pending, false);
assert.equal(parseSkills('halo semua').pending, false);

assert.ok(close('petir', 'peter') && close('perisai', 'perisay') && !close('api', 'apa'));
console.log('ok');
