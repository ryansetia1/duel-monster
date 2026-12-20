# Duel Sihir 🪄

Duel sihir 1 lawan 1 di browser (three.js). Rapal mantra pakai **suara** dalam bahasa Indonesia.

## Main

```sh
npm start          # atau: python3 -m http.server 8000
```

Buka http://localhost:8000 di **Chrome atau Edge**, klik *Mulai Duel*, lalu izinkan mikrofon.
Pengenalan suara hanya jalan di `localhost` atau `https`.

| Ucapkan | Tombol | Mantra | Mana | Efek |
|---|---|---|---|---|
| api | 1 | Bola Api | 20 | 20 damage, bisa ditabrak bola api lawan |
| perisai / tameng | 2 | Perisai | 15 | Menahan 1 serangan, 3 detik |
| petir / kilat | 3 | Petir | 35 | 30 damage setelah 1,2 detik peringatan |
| sembuh / pulih | 4 | Sembuh | 30 | +25 HP |

## Tes

```sh
npm test
```
