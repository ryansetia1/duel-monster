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

Perintah = **kata pembuka + elemen**. Pembuka: bola, jurus, serangan, tembak, pasang, hentak, sambar, ayo, dll.

| Elemen | Contoh | Tombol | Skill | Energi | Efek |
|---|---|---|---|---|---|
| api | bola api, jurus api | 1 / J | Bola Api | 20 | Tembakan lurus, 18 damage, bisa dihindari |
| petir / kilat | serangan petir, sambar kilat | 2 / K | Serangan Petir | 30 | Menyambar titik lawan 1 detik kemudian, 28 damage |
| perisai / tameng | pasang perisai, pasang tameng | 3 / L | Pasang Perisai | 15 | Menahan 1 serangan, 2,5 detik |
| bumi / gempa | hentak bumi, jurus gempa | 4 / I | Hentak Bumi | 30 | 22 damage ke lawan dalam jarak dekat |

Supaya tidak harus akurat:
- Salah dengar 1 huruf masih diterima (petir terdengar "peter" tetap jalan), boleh ada 1 kata sisipan.
- Begitu kata pembuka terdengar, game masuk **slow-motion** sampai elemennya terdengar (maks 1,5 detik).
- Energi kurang? Perintah ditahan 2 detik dan keluar otomatis begitu energi cukup.
- Elemen tanpa kata pembuka sengaja tidak memicu skill, biar obrolan biasa tidak salah deteksi.

Daftar kata ada di `skills.js`.

## Tes

```sh
npm test
```
