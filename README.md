# Duel Monster 🐾

Battle monster di browser (three.js), fokus mobile tapi bisa juga di desktop.
Kamu jadi trainer: **gerakkan** monster dengan joystick atau keyboard, lalu **teriakkan perintah** skill dalam bahasa Indonesia.

## Main

```sh
npm start          # atau: python3 -m http.server 8000
```

Buka http://localhost:8000, klik *Mulai*, lalu izinkan mikrofon.
Perintah suara hanya jalan di `localhost` atau `https`. Di HP, buka lewat https (misalnya GitHub Pages).
Browser: Chrome (Android/desktop), Edge, Safari (iPhone). Firefox tidak mendukung suara, jadi pakai tombol.

**Gerak:** sentuh dan geser di mana saja (joystick muncul di titik sentuh), atau WASD / panah.

### Latih Suara (mesin utama)

Klik **Latih Suara**, lalu teriakkan tiap jurus 3 kali dengan kata-katamu sendiri, misalnya "semburan naga!".
Panjang frasa dan bahasanya bebas. Game lalu mencocokkan ucapanmu dengan rekaman itu (MFCC + DTW, `voice.js`).
Semuanya jalan di HP, tanpa server, dan hasil latihan disimpan di browser.

- Rentetan cepat oke: tiap jeda pendek (~0,2 detik) = jurus baru. Tanpa jeda pun dicoba dipecah.
- Jurus yang terdengar terlalu mirip ditolak saat latihan, supaya nanti tidak tertukar.
- Batuk, tepuk tangan, dan desis ditolak: hanya suara bernada (pita suara bergetar) yang dihitung.
- Saat latihan, rekaman yang beda sendiri dari dua lainnya dibuang dan diminta ulang.
- Terlalu sering tidak dikenali, atau malah kepicu sendiri? Atur `SENSITIVITY` dan `MIN_VOICED` di `voice.js`.

### Cadangan: pengenal suara browser (kalau belum latihan)

Perintah = **kata pembuka + elemen**. Pembuka: bola, jurus, serangan, tembak, pasang, hentak, sambar, ayo, dll.

| Elemen | Contoh | Tombol | Skill | Energi | Efek |
|---|---|---|---|---|---|
| api | bola api, jurus api | 1 / J | Bola Api | 15 | Tembakan lurus, 18 damage, bisa dihindari |
| petir / kilat | serangan petir, sambar kilat | 2 / K | Serangan Petir | 25 | Menyambar titik lawan 1 detik kemudian, 28 damage |
| perisai / tameng | pasang perisai, pasang tameng | 3 / L | Pasang Perisai | 10 | Menahan 1 serangan, 2,5 detik |
| bumi / gempa | hentak bumi, jurus gempa | 4 / I | Hentak Bumi | 25 | 22 damage ke lawan dalam jarak dekat |

Dibuat untuk anak-anak yang merapal cepat dan beruntun:
- **Rentetan:** setelah satu perintah, elemen berikutnya cukup disebut. "Bola api, api, api, petir!" = 4 skill, dengan penghitung combo.
- Rentetan tetap nyambung walau mic sempat restart, asal jedanya kurang dari 3 detik.
- Kata nempel tetap dikenali ("bolapi", "serangpetir"). Salah dengar 1 huruf masih diterima ("peter" = petir).
- Browser memecah atau merevisi kalimat? Skill tidak keluar dobel dan tidak hilang.
- Energi kurang? Maksimal 2 perintah diantri 2 detik, lalu keluar otomatis begitu energi cukup.
- Elemen tanpa kata pembuka (di luar rentetan) sengaja tidak memicu skill, biar obrolan biasa tidak salah deteksi.

Daftar kata ada di `skills.js`.

## Tes

```sh
npm test
```
