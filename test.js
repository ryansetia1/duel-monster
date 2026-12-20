import assert from 'node:assert/strict';
import { parseSkills } from './skills.js';

assert.deepEqual(parseSkills('Kilau, BOLA API!'), ['api']);
assert.deepEqual(parseSkills('jurus petir lalu hentak bumi'), ['petir', 'gempa']);
assert.deepEqual(parseSkills('api petir perisai gempa'), []); // 1 kata tidak memicu
assert.deepEqual(parseSkills('bola'), []); // hasil sementara belum lengkap
assert.deepEqual(parseSkills('bola api bola api'), ['api', 'api']);
assert.deepEqual(parseSkills('pasang tameng, serangan petir'), ['perisai', 'petir']);
console.log('ok');
