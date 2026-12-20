// Perintah trainer = kata pembuka + kata elemen, misalnya "bola api", "jurus petir", "ayo bumi".
// Sengaja longgar: salah dengar 1 huruf masih diterima, dan boleh ada 1 kata sisipan.
export const TRIGGERS = [
  'bola', 'pola', 'jurus', 'serangan', 'serang', 'sembur', 'tembak', 'pasang', 'angkat',
  'hentak', 'guncang', 'sambar', 'panggil', 'pakai', 'keluarkan', 'ayo',
];

export const SKILLS = {
  api:     { name: 'Bola Api',       say: 'bola api',       cost: 20, keys: ['1', 'j'], words: ['api', 'apik', 'apih', 'apy', 'happy', 'fire'] },
  petir:   { name: 'Serangan Petir', say: 'serangan petir', cost: 30, keys: ['2', 'k'], words: ['petir', 'peter', 'betir', 'kilat', 'listrik'] },
  perisai: { name: 'Pasang Perisai', say: 'pasang perisai', cost: 15, keys: ['3', 'l'], words: ['perisai', 'tameng', 'pelindung', 'shield'] },
  gempa:   { name: 'Hentak Bumi',    say: 'hentak bumi',    cost: 30, keys: ['4', 'i'], words: ['gempa', 'bumi', 'tanah'] },
};

// Sama, atau beda 1 huruf (hanya untuk kata >= 5 huruf, kata pendek terlalu gampang tertukar).
export function close(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

const isTrigger = (w) => TRIGGERS.some((t) => close(w, t));
const skillOf = (w) => Object.keys(SKILLS).find((id) => SKILLS[id].words.some((x) => close(w, x)));

// "bola api lalu jurus petir" -> { skills: ['api', 'petir'], pending: false }
// "oke bola"                  -> { skills: [], pending: true }  (kata pembuka sudah, elemen belum)
export function parseSkills(text) {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const skills = [];
  let armed = -9; // posisi kata pembuka terakhir
  words.forEach((w, i) => {
    if (isTrigger(w)) { armed = i; return; }
    const id = skillOf(w);
    if (id && i - armed <= 2) { skills.push(id); armed = -9; }
  });
  return { skills, pending: armed >= 0 && words.length - 1 - armed < 2 };
}
