// Perintah trainer = kata pembuka + kata elemen, misalnya "bola api", "jurus petir", "ayo bumi".
// Dibuat untuk anak-anak yang merapal cepat & beruntun:
// - setelah satu perintah, elemen berikutnya cukup disebut saja: "bola api, api, petir!" = 3 skill
// - kata nempel tetap dikenali: "bolapi", "serangpetir"
// - salah dengar 1 huruf masih diterima (kata >= 5 huruf), boleh ada 1 kata sisipan
export const TRIGGERS = [
  'bola', 'pola', 'jurus', 'serangan', 'serang', 'sembur', 'tembak', 'pasang', 'angkat',
  'hentak', 'guncang', 'sambar', 'panggil', 'pakai', 'keluarkan', 'ayo',
];

export const SKILLS = {
  api:     { name: 'Bola Api',       icon: '🔥', say: 'bola api',       cost: 15, keys: ['1', 'j'], words: ['api', 'apik', 'apih', 'apy', 'happy', 'fire'] },
  petir:   { name: 'Serangan Petir', icon: '⚡', say: 'serangan petir', cost: 25, keys: ['2', 'k'], words: ['petir', 'peter', 'betir', 'kilat', 'listrik'] },
  perisai: { name: 'Pasang Perisai', icon: '🛡️', say: 'pasang perisai', cost: 10, keys: ['3', 'l'], words: ['perisai', 'tameng', 'pelindung', 'shield'] },
  gempa:   { name: 'Hentak Bumi',    icon: '🪨', say: 'hentak bumi',    cost: 25, keys: ['4', 'i'], words: ['gempa', 'bumi', 'tanah'] },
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

// "bolapi" -> ["bola", "api"]; huruf sambungan boleh dipakai bersama (bola + api).
function tokens(text) {
  return text.toLowerCase().split(/[^a-z]+/).filter(Boolean).flatMap((w) => {
    if (isTrigger(w) || skillOf(w)) return [w];
    for (const t of TRIGGERS) {
      if (!w.startsWith(t)) continue;
      for (const cut of [t.length, t.length - 1]) if (skillOf(w.slice(cut))) return [t, w.slice(cut)];
    }
    return [w];
  });
}

// chained = lanjutan rentetan sebelumnya, jadi elemen di awal teks langsung dihitung.
export function parseSkills(text, chained = false) {
  const skills = [];
  let armed = chained ? -1 : -9; // posisi kata pembuka / perintah terakhir
  tokens(text).forEach((w, i) => {
    if (isTrigger(w)) { armed = i; return; }
    const id = skillOf(w);
    if (id && i - armed <= 2) { skills.push(id); armed = i; }
  });
  return skills;
}
