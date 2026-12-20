import assert from 'node:assert/strict';
import { parseSpells } from './spells.js';

assert.deepEqual(parseSpells('Bola API!'), ['api']);
assert.deepEqual(parseSpells('perisai lalu petir'), ['perisai', 'petir']);
assert.deepEqual(parseSpells('apik sekali'), []);
assert.deepEqual(parseSpells('Kilat, sembuh'), ['petir', 'sembuh']);
console.log('ok');
