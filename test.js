import assert from 'node:assert/strict';
import { parseSkills, close } from './skills.js';

assert.deepEqual(parseSkills('Kilau, BOLA API!'), ['api']);
assert.deepEqual(parseSkills('jurus petir lalu hentak bumi'), ['petir', 'gempa']);
assert.deepEqual(parseSkills('api petir perisai gempa'), []); // tanpa kata pembuka tidak memicu
assert.deepEqual(parseSkills('serangan peter'), ['petir']); // salah dengar 1 huruf
assert.deepEqual(parseSkills('serangan si petir'), ['petir']); // 1 kata sisipan
assert.deepEqual(parseSkills('jurus nanti dulu ya petir'), []); // terlalu jauh
assert.deepEqual(parseSkills('jurusan api'), []);

// Rentetan cepat ala anak-anak
assert.deepEqual(parseSkills('bola api api api petir petir'), ['api', 'api', 'api', 'petir', 'petir']);
assert.deepEqual(parseSkills('bola api bola api bola api'), ['api', 'api', 'api']);
assert.deepEqual(parseSkills('bolapi bolaapi serangpetir'), ['api', 'api', 'petir']); // kata nempel
assert.deepEqual(parseSkills('api api tameng', true), ['api', 'api', 'perisai']); // lanjut dari sesi sebelumnya
assert.deepEqual(parseSkills('bola api terus nanti kita api'), ['api']); // jeda kepanjangan = rentetan putus

assert.ok(close('petir', 'peter') && close('perisai', 'perisay') && !close('api', 'apa'));
console.log('ok');
