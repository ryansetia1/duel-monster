import { SKILLS } from './skills.js';
import { Segmenter, normalize, spread, dtw, buildModel, outlier } from './voice.js';

const $ = (id) => document.getElementById(id);
const TAKES = 3;
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

// Layar "Latih Suara": tiap jurus diucapkan 3x dengan kata-kata bebas.
// listen(handler) menyambungkan frame mic ke handler (null = lepas). Hasil: model, atau null kalau batal.
export function runTraining(listen) {
  return new Promise((resolve) => {
    const ids = Object.keys(SKILLS), templates = {};
    let k = 0, takes = [];
    const msg = (t) => { $('train-msg').textContent = t; };
    const dots = () => [...$('train-dots').children].forEach((d, i) => d.classList.toggle('done', i < takes.length));

    function setup() {
      const s = SKILLS[ids[k]];
      $('train-step').textContent = `Jurus ${k + 1} dari ${ids.length}`;
      $('train-name').textContent = s.name;
      $('train-hint').textContent = `Teriakkan nama jurus ini dengan gayamu sendiri, ${TAKES} kali. Contoh: "${s.say}!"`;
      takes = [];
      dots();
    }

    const seg = new Segmenter((frames) => {
      takes.push(normalize(frames));
      dots();
      msg(`Bagus! ${takes.length}/${TAKES}`);
      if (takes.length < TAKES) return;
      // Satu rekaman beda sendiri dari dua lainnya? Buang, minta ulang sekali.
      const odd = outlier(takes);
      if (odd >= 0) {
        takes.splice(odd, 1);
        dots();
        msg('Satu rekaman beda sendiri. Teriakkan sekali lagi, ya!');
        return;
      }
      // Terlalu mirip jurus lain = nanti sering tertukar. Minta kata lain.
      const own = spread(takes);
      const clash = Object.keys(templates).find((o) => mean(takes.flatMap((a) => templates[o].map((b) => dtw(a, b)))) < own * 1.2);
      if (clash) {
        msg(`Terlalu mirip dengan "${SKILLS[clash].name}". Pakai kata lain, ya!`);
        takes = [];
        dots();
        return;
      }
      templates[ids[k]] = takes;
      if (++k < ids.length) {
        setup();
        msg('Sip! Lanjut jurus berikutnya.');
      } else done(buildModel(templates));
    }, () => msg('Itu bukan suara jurus 😄 Teriakkan nama jurusnya, ya!'));

    function done(model) {
      listen(null);
      $('train').hidden = true;
      resolve(model);
    }

    listen((rms, f, v) => {
      seg.push(rms, f, v);
      $('train-level').firstElementChild.style.width = Math.min(100, rms * 500) + '%';
    });
    $('train-redo').onclick = () => { takes = []; dots(); msg(''); };
    $('train-cancel').onclick = () => done(null);
    $('train').hidden = false;
    msg('');
    setup();
  });
}
