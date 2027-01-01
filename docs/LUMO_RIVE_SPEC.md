# Spesifikasi Rive Maskot Lumo (`public/rive/lumo-mascot.riv`)

Dokumen ini mengunci kontrak antara aplikasi **Lumo** (`src/components/lumo/LumoAvatar.tsx`) dan file animasi Rive masa depan di **`public/rive/lumo-mascot.riv`**.

Selama file `.riv` belum diletakkan di `public/rive/lumo-mascot.riv`, Lumo otomatis menggunakan **renderer HTML5 Canvas 2D HiDPI (`LumoCanvasMascot.tsx`)** tanpa error.

---

## 1. Artboard & Export
- **Lokasi File:** `public/rive/lumo-mascot.riv`
- **Ukuran Disarankan:** `256 × 256` (kanvas **transparan** agar menyatu di mode terang `#FFFBF4` dan mode gelap `#262B24`).
- **State Machine Name:** **`LumoStateMachine`**

## 2. Daftar Input Wajib

| Nama Input | Tipe | Rentang / Nilai | Fungsi |
| :--- | :--- | :--- | :--- |
| `moodIndex` | **Number** | `0`–`5` | `0=happy`, `1=calm`, `2=excited`, `3=sleepy`, `4=proud`, `5=focus` |
| `lookX` | **Number** | `-1` s.d. `1` | Arah pupil horizontal mengikuti kursor / sentuhan |
| `lookY` | **Number** | `-1` s.d. `1` | Arah pupil vertikal mengikuti kursor / sentuhan |
| `poke` | **Trigger** | — | Memicu animasi *squash & stretch* kenyal saat diketuk |
| `isRaining` | **Boolean** | `true` / `false` | Menampilkan aksesori payung mini terakota saat cuaca hujan/badai |
| `isFocusing` | **Boolean** | `true` / `false` | Menampilkan kacamata fokus saat berada di `Mode Fokus` |

## 3. Pengujian Lokal Sebelum Upload
Kamu bisa menguji file `.riv` hasil ekspor langsung lewat halaman **`/lab` → Studio Maskot Lumo → Pilih File `.riv` Lokal** (diproses 100% di browser tanpa upload ke server).
