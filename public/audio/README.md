# Musik Latar Lumo (BGM 3 Slot)

Taruh file audio kamu langsung di folder `public/audio/` dengan **nama file persis** berikut (format `.mp3` atau `.ogg`):

1. `idle-1.mp3` (atau `idle-1.ogg`) — **Idle 1**: suasana santai utama
2. `idle-2.mp3` (atau `idle-2.ogg`) — **Idle 2**: suasana santai alternatif
3. `focus-1.mp3` (atau `focus-1.ogg`) — **Fokus**: khusus menemani sesi belajar

## Saran Kompresi (Ringan untuk PWA)
- Bitrate: **96–128 kbps** (CBR/VBR) agar cepat dimuat di jaringan HP dan hemat memori.
- Pastikan awal–akhir file mulus saat diputar berulang (`loop`).
- Kamu tidak wajib mengisi ketiga slot sekaligus. Slot yang filenya belum ada otomatis tampil sebagai **Belum diisi** tanpa error `404`.
- Service Worker tidak mem-precache file audio saat instalasi awal; file akan di-cache otomatis (lazy) begitu pernah diputar utuh (HTTP `200`).
