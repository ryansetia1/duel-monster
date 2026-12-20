// Pengenal "template suara" (MFCC + DTW).
// Anak merekam tiap jurus 3x dengan kata-katanya sendiri; di game tiap ucapan dicocokkan ke rekaman itu.
// Jalan di HP, tanpa server, bahasa & panjang frasa bebas.

export const WIN = 512, HOP = 256; // ~32 ms jendela, ~16 ms geser (pada ~16 kHz)
const N_MEL = 26, N_CEP = 12;

// Kenop kalibrasi: makin besar makin gampang diterima (tapi juga makin gampang salah picu).
export const SENSITIVITY = 1.5;
// Minimal bagian ucapan yang bernada (pita suara bergetar). Batuk, tepuk, desis = derau = ditolak.
export const MIN_VOICED = 0.3;

// ---------- MFCC ----------
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, half = len / 2;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const b = i + half;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[i] - tr; im[b] = im[i] - ti;
        re[i] += tr; im[i] += ti;
      }
    }
  }
}

const hamming = Float32Array.from({ length: WIN }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (WIN - 1)));
const banks = new Map();
function filterbank(rate) {
  if (!banks.has(rate)) {
    const mel = (f) => 2595 * Math.log10(1 + f / 700), imel = (m) => 700 * (10 ** (m / 2595) - 1);
    const lo = mel(80), hi = mel(Math.min(7600, rate / 2 - 100));
    banks.set(rate, Array.from({ length: N_MEL + 2 }, (_, i) => Math.floor(((WIN + 1) * imel(lo + ((hi - lo) * i) / (N_MEL + 1))) / rate)));
  }
  return banks.get(rate);
}

export function mfcc(frame, rate) {
  const re = new Float32Array(WIN), im = new Float32Array(WIN);
  for (let i = 0; i < WIN; i++) re[i] = frame[i] * hamming[i];
  fft(re, im);
  const bins = filterbank(rate), logMel = new Float32Array(N_MEL);
  for (let m = 0; m < N_MEL; m++) {
    const a = bins[m], b = bins[m + 1], c = bins[m + 2];
    let s = 0;
    for (let k = a; k < c; k++) s += (k < b ? (k - a) / (b - a || 1) : (c - k) / (c - b || 1)) * (re[k] ** 2 + im[k] ** 2);
    logMel[m] = Math.log(s + 1e-10);
  }
  const out = new Float32Array(N_CEP); // c0 (volume) dibuang: keras/pelan tidak boleh mengubah hasil
  for (let c = 1; c <= N_CEP; c++) {
    let s = 0;
    for (let m = 0; m < N_MEL; m++) s += logMel[m] * Math.cos((Math.PI * c * (m + 0.5)) / N_MEL);
    out[c - 1] = s;
  }
  return out;
}

// Seberapa "bernada" satu jendela (0..1): autokorelasi terkuat di rentang nada suara 70–600 Hz.
// Suara anak berteriak tinggi, jadi batas atas 600 Hz.
export function voicing(x, rate) {
  const lo = Math.floor(rate / 600), hi = Math.min(Math.floor(rate / 70), WIN >> 1);
  let best = 0;
  for (let lag = lo; lag <= hi; lag++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = 0; i + lag < WIN; i++) {
      const a = x[i], b = x[i + lag];
      xy += a * b; xx += a * a; yy += b * b;
    }
    best = Math.max(best, xy / Math.sqrt(xx * yy + 1e-12));
  }
  return best;
}
const VOICED = 0.5;

// Rekaman utuh -> [[rms, mfcc, bernada?], ...] per HOP. Dipakai tes; mic memakai jalur streaming yang sama.
export function frames(samples, rate) {
  const out = [];
  for (let i = 0; i + WIN <= samples.length; i += HOP) {
    const f = samples.subarray(i, i + WIN);
    let s = 0;
    for (let k = WIN - HOP; k < WIN; k++) s += f[k] ** 2;
    out.push([Math.sqrt(s / HOP), mfcc(f, rate), voicing(f, rate) > VOICED]);
  }
  return out;
}

// ---------- Deteksi awal/akhir ucapan ----------
// Ambang ikut menyesuaikan bisingnya ruangan. Jeda ~0,18 detik = ucapan selesai.
// Potongan yang kurang bernada (batuk, tepuk, benturan) tidak diteruskan, tapi dilaporkan ke onReject.
export class Segmenter {
  constructor(onSegment, onReject = () => {}) {
    Object.assign(this, { onSegment, onReject, floor: 0.003, speaking: false, loud: 0, quiet: 0, buf: [], vs: [] });
  }
  push(rms, feat, voiced = true) {
    const on = Math.max(this.floor * 4, 0.01), off = Math.max(this.floor * 2.5, 0.006);
    this.buf.push(feat);
    this.vs.push(voiced);
    if (!this.speaking) {
      if (this.buf.length > 6) { this.buf.shift(); this.vs.shift(); } // simpan sedikit audio sebelum suara terdeteksi
      this.loud = rms > on ? this.loud + 1 : 0;
      if (!this.loud) this.floor = Math.max(0.0005, this.floor * 0.97 + rms * 0.03);
      if (this.loud >= 2) Object.assign(this, { speaking: true, quiet: 0 });
      return;
    }
    this.quiet = rms < off ? this.quiet + 1 : 0;
    if (this.quiet >= 11 || this.buf.length > 190) {
      const end = this.buf.length - this.quiet + 2;
      const seg = this.buf.slice(0, end), voicedRatio = this.vs.slice(0, end).filter(Boolean).length / end;
      Object.assign(this, { speaking: false, buf: [], vs: [], loud: 0 });
      if (seg.length < 14) return;
      if (voicedRatio >= MIN_VOICED) this.onSegment(seg);
      else this.onReject(seg);
    }
  }
}

// ---------- Pencocokan ----------
// Kurangi rata-rata tiap koefisien: beda mic / jarak mulut tidak mengubah hasil.
export function normalize(seq) {
  const mean = new Float32Array(N_CEP);
  for (const f of seq) for (let k = 0; k < N_CEP; k++) mean[k] += f[k] / seq.length;
  return seq.map((f) => f.map((v, k) => v - mean[k]));
}

function dist(x, y) {
  let s = 0;
  for (let k = 0; k < x.length; k++) s += (x[k] - y[k]) ** 2;
  return Math.sqrt(s);
}

// Jarak dua ucapan, toleran terhadap cepat/lambatnya bicara.
export function dtw(a, b) {
  const m = b.length;
  let prev = new Float64Array(m + 1).fill(Infinity), cur = new Float64Array(m + 1);
  prev[0] = 0;
  for (let i = 1; i <= a.length; i++) {
    cur.fill(Infinity);
    for (let j = 1; j <= m; j++) cur[j] = dist(a[i - 1], b[j - 1]) + Math.min(prev[j], cur[j - 1], prev[j - 1]);
    [prev, cur] = [cur, prev];
  }
  return prev[m] / (a.length + m);
}

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

// Jurus terdekat: rata-rata 2 rekaman paling mirip.
export function classify(seg, templates) {
  let best = null;
  for (const [id, seqs] of Object.entries(templates)) {
    const ds = seqs.map((t) => dtw(seg, t)).sort((x, y) => x - y);
    const d = (ds[0] + (ds[1] ?? ds[0])) / 2;
    if (!best || d < best.d) best = { id, d };
  }
  return best;
}

// Rata-rata jarak antar-rekaman dalam satu jurus = "seberapa beda kamu mengucapkannya tiap kali".
export const spread = (seqs) => mean(seqs.flatMap((a, i) => seqs.slice(i + 1).map((b) => dtw(a, b))));

// Dari 3 rekaman satu jurus: indeks rekaman yang beda sendiri (misal batuk yang lolos), atau -1.
export function outlier(takes) {
  const ds = [dtw(takes[0], takes[1]), dtw(takes[0], takes[2]), dtw(takes[1], takes[2])]; // tanpa #2, tanpa #1, tanpa #0
  const min = Math.min(...ds), mi = ds.indexOf(min);
  return Math.min(...ds.filter((_, i) => i !== mi)) > min * 1.8 ? 2 - mi : -1;
}

export function buildModel(templates) {
  const within = mean(Object.values(templates).map(spread));
  const ids = Object.keys(templates);
  const between = Math.min(...ids.flatMap((a, i) => ids.slice(i + 1).map((b) =>
    mean(templates[a].flatMap((x) => templates[b].map((y) => dtw(x, y)))))));
  const lens = Object.values(templates).flat().map((s) => s.length);
  return {
    templates,
    threshold: Math.max(within * SENSITIVITY, (within + between) / 2),
    avgLen: mean(lens),
    minLen: Math.min(...lens),
  };
}

// Satu ucapan mentah (belum dinormalisasi) -> daftar jurus. Ucapan kepanjangan dicoba dipotong jadi
// beberapa jurus, supaya rentetan tanpa jeda ("bolaapibolaapi") tetap keluar semua.
export function decode(seg, model) {
  const out = [];
  while (seg.length >= model.minLen * 0.6) {
    if (seg.length < model.avgLen * 1.6) {
      const r = classify(normalize(seg), model.templates);
      if (r.d < model.threshold) out.push(r);
      break;
    }
    let best = null;
    for (const [id, seqs] of Object.entries(model.templates)) {
      for (const t of seqs) {
        for (const r of [0.75, 0.9, 1, 1.1, 1.25]) {
          const cut = Math.round(t.length * r);
          if (cut > seg.length) continue;
          const d = dtw(normalize(seg.slice(0, cut)), t);
          if (!best || d < best.d) best = { id, d, cut };
        }
      }
    }
    if (!best || best.d >= model.threshold) break;
    out.push(best);
    seg = seg.slice(best.cut);
  }
  return out;
}

export const saveModel = (m) =>
  JSON.stringify({ ...m, templates: Object.fromEntries(Object.entries(m.templates).map(([id, seqs]) => [id, seqs.map((s) => s.map((f) => Array.from(f, (v) => +v.toFixed(2))))])) });

export function loadModel(json) {
  const m = JSON.parse(json);
  for (const id in m.templates) m.templates[id] = m.templates[id].map((s) => s.map((f) => Float32Array.from(f)));
  return m;
}

// ---------- Mikrofon ----------
// Audio diturunkan ke ~16 kHz, lalu tiap ~16 ms memanggil onFrame(rms, mfcc, bernada?).
export async function openMic(onFrame) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const ctx = new AudioContext();
  const f = Math.max(1, Math.round(ctx.sampleRate / 16000)), rate = ctx.sampleRate / f;
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(1024, 1, 1); // didukung semua browser HP, termasuk iOS
  const win = new Float32Array(WIN), hop = new Float32Array(HOP);
  let acc = 0, cnt = 0, n = 0;
  proc.onaudioprocess = (e) => {
    for (const v of e.inputBuffer.getChannelData(0)) {
      acc += v;
      if (++cnt < f) continue;
      hop[n++] = acc / f;
      acc = cnt = 0;
      if (n < HOP) continue;
      n = 0;
      win.copyWithin(0, HOP);
      win.set(hop, WIN - HOP);
      let s = 0;
      for (const x of hop) s += x * x;
      onFrame(Math.sqrt(s / HOP), mfcc(win, rate), voicing(win, rate) > VOICED);
    }
  };
  src.connect(proc);
  proc.connect(ctx.destination); // harus tersambung supaya jalan; outputnya senyap
  await ctx.resume();
  return {
    close() {
      proc.disconnect();
      src.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}
