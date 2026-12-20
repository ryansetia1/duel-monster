// Perintah trainer -> skill monster. Selalu 2 kata, biar obrolan biasa tidak memicu skill.
export const SKILLS = {
  api:     { name: 'Bola Api',        cost: 20, keys: ['1', 'j'], phrases: ['bola api', 'jurus api', 'serangan api', 'sembur api'] },
  petir:   { name: 'Serangan Petir',  cost: 30, keys: ['2', 'k'], phrases: ['serangan petir', 'jurus petir', 'sambar petir', 'panggil petir'] },
  perisai: { name: 'Pasang Perisai',  cost: 15, keys: ['3', 'l'], phrases: ['pasang perisai', 'jurus perisai', 'angkat perisai', 'pasang tameng'] },
  gempa:   { name: 'Hentak Bumi',     cost: 30, keys: ['4', 'i'], phrases: ['hentak bumi', 'jurus gempa', 'serangan gempa', 'guncang bumi'] },
};

const lookup = new Map(Object.entries(SKILLS).flatMap(([id, s]) => s.phrases.map((p) => [p, id])));

// "Kilau, bola api lalu jurus petir!" -> ['api', 'petir']
export function parseSkills(text) {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const found = [];
  for (let i = 0; i < words.length - 1; i++) {
    const id = lookup.get(words[i] + ' ' + words[i + 1]);
    if (id) { found.push(id); i++; }
  }
  return found;
}
