# Sistem Gudang (Frontend)

Aplikasi web untuk sistem manajemen gudang. Dibangun dengan Next.js 16, React 19, Tailwind CSS 4, dan shadcn/ui.

## Kebutuhan

- [Bun](https://bun.sh) untuk instalasi dan script
- Node.js 20.9+
- Backend [sistem-gudang-be](https://github.com/Sistem-Gudang-DPSA/sistem-gudang-be) yang sudah berjalan (atau `bun run mock` di repo backend)

## Instalasi

```bash
bun install
bun run dev
```

Buka [http://localhost:3000](http://localhost:3000).

Untuk menjalankan hasil build:

```bash
bun run build
bun run start
```

Versi FE dan BE harus berpasangan, misalnya FE `1.0.x` dengan BE `1.0.x`. Versi yang sedang berjalan terlihat di dashboard superadmin, bagian Informasi sistem.

## Environment

Buat `.env.local` bila perlu:

| Variabel | Keterangan |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | URL backend. Kosongkan agar request lewat proxy `/api` Next.js |
| `BACKEND_URL` | Tujuan proxy `/api` dan `/uploads` (default `http://localhost:3001`). Dibaca saat build |

## Scripts

| Perintah | Keterangan |
| --- | --- |
| `bun run dev` | Jalankan server development |
| `bun run dev:https` | Server development lewat HTTPS, untuk mencoba kamera scan dari HP |
| `bun run build` | Build production |
| `bun run start` | Jalankan hasil build |
| `bun run lint` | Cek lint (ESLint) |
| `bun run test` | Jalankan test (Vitest). Jangan pakai `bun test` |
| `bun run sync:openapi` | Perbarui `docs/openapi.json` dari backend yang sedang berjalan |

## Struktur

```text
src/
├── app/          # routing Next.js (App Router)
├── domains/      # fitur per domain: auth, inventory, ppic, purchasing, dll.
├── components/   # komponen dasar shadcn
├── shared/       # komponen, hook, dan utilitas bersama
└── test/         # test integrasi dan alat bantu test
docs/             # koneksi ke BE, konvensi kode, standar UI
```

Setiap `page.tsx` di bawah `src/app/dashboard` hanya berisi satu baris re-export ke komponen di `src/domains`.

## Standar UI

Ringkasan aturan yang berlaku di semua halaman. Versi lengkapnya ada di [`docs/03-Standar-UI.md`](docs/03-Standar-UI.md), dan wajib dibaca sebelum membuat atau mengubah halaman.

Contoh tampilannya ada di [gambar ini](docs/standar-ui.png). Untuk versi interaktif, buka `docs/standar-ui.html` di browser setelah repo di-clone. Di sana warna tiap divisi bisa dicoba.

### Warna

Warna aksi mengikuti divisi dan diatur di `src/app/globals.css`. Pakai `bg-primary`, `text-primary`, dan `bg-primary-tint`, jangan menulis warna divisi secara langsung.

| Divisi | Warna aksi |
| --- | --- |
| Gudang (bawaan) | Oranye `#c2410c` |
| Gudang barang jadi | Merah muda `#be123c` |
| PPIC | Ungu `#7e22ce` |
| Purchasing | Hijau toska `#0f766e` |
| Keuangan | Hijau `#047857` |
| Produksi | Biru `#1d4ed8` |
| Superadmin | Indigo `#4338ca` |

Kartu, tabel, dan sidebar memakai putih lembut `#fafafa` (`bg-white`) di atas latar abu-abu muda (`bg-gray-50`).

### Tombol dan tautan

- Tombol untuk mengubah data, menghasilkan berkas, atau membuka form. Tautan untuk pindah ke rekaman atau halaman lain.
- Satu tombol solid per halaman, yang lain `outline`. Batal dan hapus memakai outline merah.
- Aksi halaman di kanan atas, aksi form di kanan bawah.
- Aksi yang merusak data wajib lewat `confirmAction`, bukan `window.confirm`.

### Halaman daftar

- Toolbar, tabel, dan paginasi berada dalam satu kotak `list-card`.
- Urutan kolom: pengenal, konteks (tanggal, klien, supplier), angka, status, catatan, aksi.
- Tidak ada kolom No di layar. Cetakan dan Excel tetap memakainya.
- Klik baris membuka panel detail.

### Form

- Label di atas isian, tombol utama di kanan bawah, dan pesan galat tepat di atas tombol.
- Form dengan banyak isian memakai `useUnsavedChanges` atau `FormModal` supaya isian tidak hilang tanpa konfirmasi.

### Teks

- Bahasa Indonesia, huruf besar hanya di awal kalimat dan nama diri: "Data lokasi", bukan "Data Lokasi".
- Judul halaman sama dengan label menu di sidebar.

### Komponen bersama

Pakai komponen yang sudah ada di `src/shared/components` sebelum membuat yang baru.

| Kebutuhan | Komponen |
| --- | --- |
| Judul dan aksi halaman | `PageTitle` |
| Toolbar, tabel, paginasi | `ListToolbar`, `DataTable`, `Pagination` |
| Panel detail | `DetailSheet`, `DetailFields` |
| Dialog dan form dialog | `Modal`, `FormModal` |
| Pilihan dan tanggal | `SelectField`, `SearchableSelect`, `DatePicker` |
| Status dan pemberitahuan | `StatusBadge`, `Notice`, `toast` |

## Dokumentasi

Daftar lengkap ada di [`docs/`](docs/README.md). Aturan bisnis dan referensi API ada di repo backend.
