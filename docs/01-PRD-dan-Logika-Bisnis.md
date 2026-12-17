# 01 — Product Requirements Document (PRD) & Logika Bisnis Lumo

---

## 1. RINGKASAN PRODUK & TUJUAN UTAMA

**Lumo** adalah sistem operasi produktivitas pribadi (_Personal Life OS_) berbasis Web App & PWA yang dirancang khusus untuk **Fauzan** (pelajar kelas 11 SMA). Aplikasi ini menyatukan manajemen tugas sekolah, jadwal mingguan, pencatatan nilai akademik untuk persiapan perguruan tinggi, pelacakan kebiasaan (_habit_) anti-rasa bersalah, pengelolaan uang saku mingguan berbasis rasio 80/20, serta rangkuman berita pagi terjadwal oleh AI.

### Masalah Inti yang Dipecahkan

1. **Gesekan Pindah Aplikasi (_Context Switching_):** Menggabungkan pencatat tugas, kebiasaan, keuangan, dan ringkasan berita AI dalam satu ruang kerja terpadu dengan pintu masuk cepat global (`+ Quick Capture`).
2. **Rasa Malas Mencatat & Lupa Rutin:** Menyediakan input kalimat bebas bertenaga AI (satu kalimat bisa langsung memecah pengeluaran, PR, dan habit sekaligus) serta pengingat proaktif terjadwal (Pagi, Sore, Malam, dan H-3 s.d. H-1 untuk tugas penting).
3. **Efek Putus Asa Saat Bolong (_Streak Guilt_):** Mengganti sistem hukuman _streak_ kaku dengan skor konsistensi bulanan (%), jatah libur otomatis (_Streak Shield_), dan karakter pendamping **Lumo** yang komunikatif, hangat, dan suportif.
4. **Ketergantungan Multi-Akun Gemini pada Tindakan Terjadwal:** Memindahkan penjadwalan rangkuman berita & evaluasi harian ke server mandiri menggunakan Gemini API sehingga selalu berjalan tepat waktu tanpa terpengaruh akun Google mana yang sedang aktif di perangkat.

---

## 2. MATRIKS OTORISASI & KEAMANAN AKSES

Aplikasi ini bersifat **Single-User Private Workspace**:

| Peran / Status                  | Akses Halaman                                                                                   | Hak Operasi Data                                                                                  | Mekanisme Verifikasi                                |
| :------------------------------ | :---------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ | :-------------------------------------------------- |
| **Unauthenticated / Guest**     | Hanya `/login`                                                                                  | Tidak ada akses ke data maupun API                                                                | Redirect paksa ke `/login`                          |
| **Unauthorized Google Account** | Ditolak saat proses OAuth                                                                       | Ditolak total (`AccessDenied`)                                                                    | Email tidak cocok dengan `ALLOWED_USER_EMAIL`       |
| **Owner (Fauzan)**              | Seluruh rute aplikasi (`/`, `/tugas`, `/kabar`, `/habit`, `/keuangan`, `/rapor`, `/pengaturan`) | Penuh (_Create, Read, Update, Delete_) atas seluruh entitas                                       | Sesi Auth.js aktif + validasi server di setiap aksi |
| **System Cron Dispatcher**      | Hanya `/api/cron/dispatch`                                                                      | Membaca jadwal aktif, mengeksekusi Gemini API, menyimpan briefing/rapor, mengirim push & Telegram | Header `Authorization: Bearer <CRON_SECRET>`        |

---

## 3. SPESIFIKASI FUNGSIONAL 5 MODUL UTAMA + FITUR PENDAMPING

### MODUL A: Global Quick Capture (`FAB + Quick Capture`)

Dapat diakses dari sudut kanan bawah di seluruh 5 halaman utama. Membuka laci (_drawer/sheet_) dengan dua tab berdampingan:

1. **Tab 1 — Tanya AI (Ketik Bebas):**
   - Pengguna mengetik kalimat sehari-hari dalam satu baris/kotak, misalnya: _"tadi beli es teh 5rb pakai tunai, besok ada PR kimia bab 4 hal 52, sama udah minum air 2 gelas"_.
   - Aplikasi mengirim teks tersebut ke Gemini API (beserta daftar mata pelajaran & habit aktif pengguna sebagai konteks).
   - AI mengembalikan struktur JSON berisi daftar draf item yang terdeteksi (Transaksi Keuangan, Tugas Baru, dan/atau Progres Habit).
   - UI menampilkan **Kartu Konfirmasi 1-Tap**: pengguna dapat mengedit detail tiap draf, menghapus item yang salah deteksi, atau langsung menekan **`Konfirmasi & Simpan Semua`** untuk mengeksekusi seluruh mutasi secara atomik.
2. **Tab 2 — Manual Kilat:**
   - Akses instan tanpa menunggu AI (tetap berjalan cepat meski sinyal lambat):
     - **Transaksi Cepat:** Switch `Pengeluaran` / `Pemasukan` / `Transfer`, pilihan kantong (`Tunai` / `E-Wallet` / `Tabungan`), **Numpad Kalkulator** bawaan (`0–9`, `000`), kategori singkat, dan keterangan.
     - **Tugas Cepat:** Input judul, pilih mapel (dengan saran tenggat otomatis berdasarkan jadwal mingguan), label jenis tugas, dan toggle pengingat H-3 s.d. H-1.

---

### MODUL B: Tab 1 — `Hari Ini` (Beranda Hub & Pendamping Lumo)

1. **Top Utility Bar:** Sapaan berbasis waktu (_Pagi / Siang / Sore / Malam, Fauzan!_), tanggal berjalan, tombol **Lonceng Notifikasi** (riwayat pengingat), tombol **Sakelar Tema** (Terang / Gelap), dan tombol **Pengaturan**.
2. **Kartu Lumo Companion:**
   - Menampilkan avatar SVG **Lumo** dengan 5 status ekspresi dinamis:
     - `IDLE`: Menyapa santai sesuai waktu dan kondisi harian.
     - `HAPPY`: Bersinar ceria saat tugas selesai, habit tercentang, atau target tabungan tercapai.
     - `SLEEPY`: Mengantuk santai (`zZ`) saat malam hari atau jika kemarin ada target yang terlewat (tidak pernah marah/menghakimi).
     - `THINKING`: Berpikir fokus saat memproses input AI atau menyusun briefing.
     - `BRIEFING`: Membawa lembaran kabar/catatan saat edisi pagi atau rapor mingguan terbit.
   - **Dialog Lumo Kontekstual & Anti-Monoton:** Kalimat sapaan dirangkai dinamis dari template variatif + konteks nyata hari itu (misal jumlah PR besok, sisa batas jajan aman, atau status habit) dengan gaya bahasa akrab selayaknya teman sebaya.
   - **Progres Level & XP:** Bar progres tipis (`Lv. X • YY% EXP`) + tombol cepat membuka **Mode Fokus Bareng Lumo**.
3. **Kartu Briefing Pagi Ringkas:** Menampilkan 2–3 sorotan utama dari edisi pagi (berita pilihan + tugas mendesak hari ini). Mengetuk kartu ini membuka halaman penuh **`Kabar`**.
4. **Kartu Bento "Fokus Hari Ini":**
   - **Kolom/Bagian Tugas Terdekat:** Maksimal 3 tugas dengan tenggat paling dekat yang belum selesai, lengkap dengan lencana jenis tugas.
   - **Kolom/Bagian Habit Hari Ini:** Daftar habit harian aktif yang bisa langsung dicentang **1-tap** (atau diklik stepper `+1`) langsung dari Beranda.
5. **Kartu Ringkasan Keuangan 80/20:** Bar progres persentase batas jajan terpakai (`XX% / 80%`), sisa nominal Rupiah aman, status target tabungan 20%, dan chip saldo 3 kantong (`Tunai`, `E-Wallet`, `Tabungan`).

---

### MODUL C: Tab 2 — `Tugas` (Tugas, Jadwal Mingguan & Nilai Akademik)

Halaman ini terbagi menjadi 3 sub-tab rapi: **`Tugas` | `Jadwal` | `Nilai`**.

#### Sub-Tab C1: Daftar Tugas (_Tactile Memo-Slip & Pin_)

- **Filter Status & Mata Pelajaran:** Tab `Belum Selesai (N)` vs `Selesai (N)` dan deretan _chip filter_ mata pelajaran beserta jumlah tugas aktif (`Semua (3)`, `Kimia (1)`, `Matematika (1)`, dll.).
- **Tata Letak Grid 2-Kolom (_Tactile Memo-Slip_):**
  - Kartu tugas berbentuk lembar memo hangat dengan sudut membulat lembut dan batas maksimal 2 baris judul (`line-clamp-2`) agar rapi di layar `375px`.
  - **Fitur Pin:** Tugas penting dapat disematkan (_Pinned_) sehingga tampil di urutan teratas dengan ilustrasi pin terakota kecil di sudut kartu.
  - **Label Jenis Tugas (Pengganti Prioritas Angka):** `PR Biasa`, `Tugas Sendiri`, `Tugas Kelompok`, dan `Ulangan/Ujian`.
  - **Aksi Selesai & Rollback:** Menekan **`✓ Selesai`** menampilkan efek stempel _"BERES"_ hangat, memindahkan kartu ke tab Selesai, menambah **+15 XP** ke Lumo, dan membatalkan jadwal pengingat tersisa. Tugas di tab Selesai dapat dikembalikan ke `Belum Selesai` kapan saja (XP otomatis ditarik kembali).
- **Logika Smart Escalating Reminder (H-3 s.d. H-1):**
  - Tugas berlabel **`Ulangan/Ujian`** dan **`Tugas Kelompok`** otomatis mengaktifkan pengingat bertingkat pada **H-3, H-2, dan H-1** sebelum tanggal tenggat.
  - Tugas berlabel **`PR Biasa`** dan **`Tugas Sendiri`** secara default mengaktifkan pengingat **H-1**, namun pengguna dapat menyalakan sakelar `Ingatkan sejak H-3` pada tugas tertentu.
  - Seluruh pengingat sisa otomatis berhenti apabila tugas sudah berstatus `Selesai`.
- **Smart Deadline Suggestion:** Saat pengguna memilih mata pelajaran (misal _Matematika_), sistem memeriksa jadwal mingguan dan menampilkan tombol saran 1-tap untuk tanggal pertemuan berikutnya (misal _"Senin depan, 21 Des"_).

#### Sub-Tab C2: Jadwal & Kalender Mingguan

- **Pita Kalender 7 Hari (_Weekly Strip_):** Menampilkan hari Senin hingga Minggu pada minggu aktif dengan indikator titik untuk hari yang memiliki tugas jatuh tempo.
- **Timeline Jadwal Rutin Harian:** Menampilkan daftar jadwal pelajaran sekolah (contoh: `07.15 - 08.45 • Matematika`) maupun kegiatan rutin lain di luar jam sekolah (contoh: `15.30 - 17.00 • Les / Ekstrakurikuler`), yang seluruhnya dapat dikelola pengguna di menu Pengaturan.

#### Sub-Tab C3: Nilai Akademik & Target Perguruan Tinggi

- **Tujuan:** Memberi gambaran objektif posisi capaian akademik per mata pelajaran sebagai motivasi persiapan masuk perguruan tinggi.
- **Entitas Pencatatan:** Pengguna dapat mencatat nilai (`0–100`) per mata pelajaran dengan kategori: `Latihan/Tugas`, `UH` (Ulangan Harian), `UTS`, dan `UAS`, lengkap dengan tanggal dan catatan materi.
- **Target Nilai Fleksibel (Opsional):**
  - Setiap mata pelajaran memiliki kolom **Target Nilai Pribadi** yang **bersifat opsional** (boleh dikosongkan terlebih dahulu saat pengguna belum menentukan jurusan kuliah tujuan, dan dapat diisi/diubah kapan saja).
  - Sistem juga menyediakan pembanding **KKM Umum** (default `75`, dapat diubah di Pengaturan).
  - Menampilkan rata-rata nilai terkini per mata pelajaran, selisih poin menuju target pribadi (jika sudah diisi), serta riwayat nilai yang bisa diedit atau dihapus.

---

### MODUL D: Tab 3 — `Kabar` (Briefing AI Terjadwal & Majalah Pribadi)

- **Mekanisme Kerja:** Berjalan otomatis di server sesuai jadwal pagi yang diatur pengguna (default `06:00 WIB`) menggunakan Gemini API dengan pencarian berita terkini berdasarkan daftar **Topik Pilihan** pengguna (default awal: _Teknologi & AI_, _Coding & Software_, _Berita Utama Indonesia_, _Tips Belajar_; dapat ditambah/hapus di Pengaturan).
- **Struktur Halaman:**
  - **Header Edisi & Sapaan Lumo:** Lumo tampil membawa lembaran kabar dengan ringkasan jumlah artikel & pengingat agenda hari itu.
  - **Kartu Briefing Utama & Daftar Kabar Terkurasi:** Setiap item menampilkan kategori, estimasi waktu baca, judul, ringkasan 2–3 kalimat yang padat, dan baris khusus **`✦ Lumo's Take`** (komentar singkat yang menghubungkan berita dengan konteks belajar/kehidupan pengguna).
  - **Filter Kategori & Arsip Edisi:** Chip filter topik dan pemilih tanggal edisi (menyimpan riwayat briefing 14 hari terakhir) serta tombol manual **`Perbarui Kabar Sekarang`** jika ingin menarik edisi segar di luar jam jadwal.

---

### MODUL E: Tab 4 — `Habit` (Kebiasaan Anti-Guilt & Mode Fokus)

1. **Header Konsistensi Bulanan:**
   - Menampilkan persentase konsistensi bulan berjalan: `(Total Habit Terpenuhi / Total Target Habit Aktif sampai Hari Ini) × 100%`.
   - **Perisai Streak (_Streak Shield_):** Setiap minggu pengguna mendapat jatah otomatis **2 Perisai Streak**. Jika suatu hari ada habit yang terlewat, 1 perisai otomatis terpakai untuk melindungi ritme mingguan tanpa menjatuhkan skor psikologis pengguna.
2. **Dua Tipe Pelacakan Habit:**
   - **Boolean (Checklist Ya/Tidak):** Contoh _"Tidur sebelum 23:00"_, _"Belajar 30 Menit"_.
   - **Kuantitatif (Stepper `[-]` `[Angka]` `[+]`):** Contoh _"Minum Air (6/6 gelas)"_ dengan target harian yang dapat disesuaikan.
3. **Visualisasi Progres:** Indikator 7 titik untuk riwayat Senin–Minggu berjalan + grafik batang tren konsistensi per minggu dalam bulan aktif.
4. **Mode Fokus Bareng Lumo (_Cozy Study Timer_):**
   - Dapat dibuka dari Beranda maupun halaman Habit/Tugas.
   - Pengguna memilih durasi fokus (`15`, `25`, `30`, atau `45` menit) dan opsional menautkannya ke 1 Tugas atau 1 Habit (misal _"Belajar 30 Menit"_).
   - Layar masuk ke tampilan tenang minimal dengan animasi Lumo menemani belajar. Saat waktu selesai, sistem otomatis menandai habit tertaut menjadi selesai (jika belum) dan memberikan bonus **+20 XP**.

---

### MODUL F: Tab 5 — `Keuangan` (Multi-Kantong & Aturan 80/20)

1. **3 Kantong Terpisah:**
   - **`Dompet Tunai` (_CASH_):** Uang fisik di dompet.
   - **`E-Wallet / QRIS` (_EWALLET_):** Saldo dompet digital.
   - **`Kantong Tabungan` (_SAVINGS_):** Kantong terpisah untuk uang yang disisihkan setiap minggu.
2. **4 Jenis Mutasi Keuangan (Dapat Diedit & Dihapus Kapan Saja):**
   - **`Pengeluaran` (_EXPENSE_):** Memotong saldo `Tunai` atau `E-Wallet`, menambah akumulasi pengeluaran bulan berjalan.
   - **`Pemasukan` (_INCOME_):** Menambah saldo `Tunai` atau `E-Wallet` (misal uang saku mingguan), menambah basis pemasukan bulan berjalan.
   - **`Transfer Antar-Kantong` (_TRANSFER_):** Memindahkan saldo dari satu kantong ke kantong lain (misal `E-Wallet -> Tunai` saat tarik tunai, atau `Tunai/E-Wallet -> Kantong Tabungan` saat menabung). **Tidak** dihitung sebagai pengeluaran maupun pemasukan baru.
3. **Rumus Matematis Aturan 80/20 (Anti-Error Awal Bulan):**
   - Pengguna menerima uang saku secara mingguan, sehingga batas pengeluaran dihitung secara proporsional dari pemasukan bulan berjalan:
     - $\text{Basis Dana Bulan Ini} = \text{Total Pemasukan Bulan Berjalan}$
     - _Fallback Awal Bulan:_ Jika $\text{Total Pemasukan Bulan Berjalan} = 0$ (misal tanggal 1 sebelum uang saku minggu pertama masuk), maka $\text{Basis Dana} = \text{Saldo Tunai} + \text{Saldo E-Wallet}$ saat ini agar tidak terjadi pembagian dengan nol.
   - **Batas Jajan Maksimal (80%):**
     - $\text{Batas Jajan Rupiah} = 0.80 \times \text{Basis Dana}$
     - $\text{Persentase Terpakai} = \left(\frac{\text{Total Pengeluaran Bulan Ini}}{\text{Basis Dana}}\right) \times 100\%$
     - $\text{Sisa Jajan Aman} = \max(0, \text{Batas Jajan Rupiah} - \text{Total Pengeluaran Bulan Ini})$
     - UI menampilkan bar persentase (misal `62% / 80%`) sekaligus konversi Rupiah riil (`Sisa aman: Rp42.000`).
   - **Target Tabungan Minimal (20%):**
     - $\text{Target Tabungan Rupiah} = 0.20 \times \text{Basis Dana}$
     - $\text{Tabungan Terkumpul Bulan Ini} = \text{Total Transfer Masuk ke Kantong Tabungan} - \text{Total Penarikan dari Kantong Tabungan}$ pada bulan berjalan.
4. **Analisis Visual:** Grafik batang pengeluaran harian minggu ini (`Sen–Min`), rincian persentase kategori (`Makanan/Jajan`, `Transport`, `Kebutuhan Sekolah`, `Hiburan/Lainnya`), dan daftar riwayat transaksi lengkap dengan tombol **Edit** & **Hapus**.

---

### MODUL G: Rapor Mingguan Lumo (_Sunday Weekly Wrap_) & Sistem Pengingat Fleksibel

1. **Jadwal Pengingat Fleksibel (Dapat Diatur di Pengaturan):**
   - **Slot Pagi (Default `06:00 WIB`):** Eksekusi Briefing Berita AI + ringkasan PR/jadwal hari itu.
   - **Slot Sore (Default `16:30 WIB`):** Pengingat proaktif menanyakan apakah ada PR baru dari sekolah hari ini atau jajan yang belum sempat dicatat.
   - **Slot Malam (Default `20:30 WIB`):** Pengingat santai untuk mencentang habit yang tersisa sebelum tidur.
   - **Slot Rapor Mingguan (Default `Minggu, 19:30 WIB`):** Penerbitan Rapor Mingguan Lumo.
   - Semua slot dapat diubah jamnya, dinyalakan/dimatikan, dan dikirim serentak melalui **Web Push Notification** serta **Bot Telegram**.
2. **Format Rapor Mingguan Lumo (Teman Jujur + Pembimbing):**
   - Server mengumpulkan metrik 7 hari terakhir (tugas selesai vs terlewat, persentase habit, rasio pengeluaran vs tabungan, dan catatan nilai baru).
   - Gemini API menyusun evaluasi narasi hangat maksimal 2 paragraf yang **membaurkan kelebihan dan kekurangan secara jujur apa adanya** (tidak memuji palsu jika banyak bolong, tetapi tidak menghakimi), ditutup dengan **1–2 nasihat praktis** untuk minggu berikutnya.

---

## 4. PENANGANAN EDGE CASES & INTEGRITAS DATA

| Skenario / Edge Case                             | Perilaku Sistem yang Diwajibkan                                                                                                                                                       |
| :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Edit Nominal / Kantong Transaksi Lama**        | Sistem membalikkan dampak saldo lama terlebih dahulu, lalu menerapkan nominal dan kantong baru dalam satu `$transaction` agar saldo tidak pernah meleset.                             |
| **Membatalkan Status Selesai Tugas / Habit**     | Status kembali ke aktif, dan poin XP yang sebelumnya diberikan saat mencentang item tersebut otomatis ditarik kembali (level ikut menyesuaikan jika turun melewati ambang XP).        |
| **Input AI Ambigu / Salah Baca Nominal**         | Tidak pernah disimpan diam-diam; wajib melewati **Kartu Konfirmasi 1-Tap** dengan tombol `Edit` di setiap item draf.                                                                  |
| **Koneksi Internet Lambat / Offline di Sekolah** | Shell aplikasi tetap terbuka dari cache PWA; pengguna tetap bisa memakai tab **Manual Kilat** atau melihat jadwal tersimpan.                                                          |
| **Pergantian Bulan (Tanggal 1)**                 | Rekap persentase keuangan 80/20 dan skor konsistensi habit otomatis memulai perhitungan bulan baru tanpa menghapus riwayat bulan sebelumnya (tetap dapat dilihat lewat filter bulan). |
| **Penerima Notifikasi Telegram Belum Terhubung** | Jika `TELEGRAM_CHAT_ID` belum diisi di Pengaturan, Cron tetap menyimpan Briefing/Rapor ke database dan mengirim Web Push tanpa gagal (_graceful skip_).                               |
