# Lumo — Personal Life OS & AI Companion

Aplikasi Web & PWA *mobile-first* untuk manajemen tugas sekolah, jadwal mingguan, pencatatan nilai akademik, kebiasaan harian anti-guilt (*habit*), keuangan uang saku 80/20, serta rangkuman kabar pagi & rapor mingguan berbasis Gemini AI.

## Dokumentasi SSOT

Seluruh spesifikasi proyek tersimpan di direktori `docs/`:
- [01-PRD-dan-Logika-Bisnis.md](docs/01-PRD-dan-Logika-Bisnis.md)
- [02-Arsitektur-dan-SDD.md](docs/02-Arsitektur-dan-SDD.md)
- [03-Skema-Data-dan-ACID.md](docs/03-Skema-Data-dan-ACID.md)
- [04-UI-UX-Design-Manifesto.md](docs/04-UI-UX-Design-Manifesto.md)
- [05-API-Keamanan-dan-Kontrak.md](docs/05-API-Keamanan-dan-Kontrak.md)
- [06-Actionable-Task-Breakdown.md](docs/06-Actionable-Task-Breakdown.md)

## Menjalankan Proyek Secara Lokal

```bash
# 1. Instalasi dependensi
npm install

# 2. Salin environment variables dan lengkapi kredensialnya
cp .env.example .env

# 3. Jalankan server pengembangan
npm run dev

# 4. Verifikasi tipe TypeScript & produksi build
npx tsc --noEmit
npm run build
```
# Lumo
