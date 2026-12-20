// Mantra -> spell. `words` = kata yang dikenali dari ucapan (bahasa Indonesia).
export const SPELLS = {
  api:     { name: 'Bola Api', cost: 20, key: '1', words: ['api', 'apinya', 'fire'] },
  perisai: { name: 'Perisai',  cost: 15, key: '2', words: ['perisai', 'tameng', 'lindungi'] },
  petir:   { name: 'Petir',    cost: 35, key: '3', words: ['petir', 'kilat', 'halilintar'] },
  sembuh:  { name: 'Sembuh',   cost: 30, key: '4', words: ['sembuh', 'pulih', 'sembuhkan'] },
};

const lookup = new Map(Object.entries(SPELLS).flatMap(([id, s]) => s.words.map((w) => [w, id])));

// "Bola api lalu petir!" -> ['api', 'petir']
export const parseSpells = (text) =>
  text.toLowerCase().split(/[^a-z]+/).filter((w) => lookup.has(w)).map((w) => lookup.get(w));
