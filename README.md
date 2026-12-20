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

| Ucapkan (2 kata) | Tombol | Skill | Energi | Efek |
|---|---|---|---|---|
| bola api · jurus api · serangan api · sembur api | 1 / J | Bola Api | 20 | Tembakan lurus, 18 damage, bisa dihindari |
| serangan petir · jurus petir · sambar petir · panggil petir | 2 / K | Serangan Petir | 30 | Menyambar titik lawan 1 detik kemudian, 28 damage |
| pasang perisai · jurus perisai · angkat perisai · pasang tameng | 3 / L | Pasang Perisai | 15 | Menahan 1 serangan, 2,5 detik |
| hentak bumi · jurus gempa · serangan gempa · guncang bumi | 4 / I | Hentak Bumi | 30 | 22 damage ke lawan dalam jarak dekat |

Satu kata saja (misalnya "api") sengaja tidak memicu skill, biar obrolan biasa tidak salah deteksi.
Daftar frasa ada di `skills.js`.

## Tes

```sh
npm test
```
