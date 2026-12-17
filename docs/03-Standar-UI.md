# Standar UI

## Ringkasan

Catatan ini menjelaskan standar tampilan frontend seperti yang sudah dibangun: komponen dasar shadcn, warna per divisi, komponen bersama, keadaan baris tabel, preferensi pengguna, pola form, dan aturan teks. Lokasi kode dan struktur domain ada di `02-Struktur-dan-Konvensi.md`.

## Cara Kerja

### Komponen dasar

- Komponen shadcn memakai gaya `base-nova` (lihat `components.json`) di atas Base UI. Berkasnya ada di `src/components/ui`: `alert-dialog`, `badge`, `button`, `calendar`, `dialog`, `dropdown-menu`, `input`, `label`, `popover`, `select`, `sheet`, `skeleton`, `sonner`, dan `table`.
- Komponen di `src/components/ui` dipakai apa adanya. Perilaku yang dipakai berulang dibungkus di `src/shared/components`.
- Tombol memakai `Button` dari `src/components/ui/button.tsx` dengan `variant` dan `size`. Tombol ekspor Excel dan cetak ada di `src/shared/components/Tombol.tsx`.

### Warna per divisi

- `--primary` dan `--primary-tint` didefinisikan di `src/app/globals.css`. Nilai bawaannya oranye (Gudang).
- Layout dashboard (`src/app/dashboard/layout.tsx`) mengisi `data-divisi` pada `<html>` dari segmen kedua path. `globals.css` menimpa warna untuk `gudang-barang-jadi`, `ppic`, `purchasing`, `superadmin`, `keuangan`, dan `produksi`.
- Atribut dipasang di `<html>`, bukan di wrapper halaman, supaya dialog yang di-portal ke `body` ikut berwarna sama.
- Gunakan `bg-primary`, `text-primary`, `border-primary`, `bg-primary-tint`, dan `bg-primary/5`. Jangan menulis warna divisi secara langsung.

### Komponen bersama

Semua berkas ada di `src/shared/components` kecuali disebut lain.

| Komponen | Fungsi |
|---|---|
| `Modal` | Dialog di atas shadcn `dialog`. Fokus terkunci, Esc menutup modal paling atas, klik di luar tidak menutup. Prop `title`, `size` (`sm`, `md`, `lg`, `xl`), dan `footer`. |
| `confirmAction` (`ConfirmHost.tsx`) | Pengganti `window.confirm`: `await confirmAction({ title, description, destructive })` mengembalikan `boolean`. `ConfirmHost` dipasang sekali di root layout. |
| toast | `toast` dari `sonner`. `Toaster` ada di `src/components/ui/sonner.tsx` dan dipasang di `src/app/layout.tsx`. Dipakai untuk hasil aksi, bukan untuk error validasi form. |
| `StatusBadge` | Badge status dengan `tone`: `green`, `amber`, `blue`, `red`, atau `gray`. |
| `DataTable` | Tabel daftar standar. Kolom punya `sortKey` untuk sortir di server. Prop `onRowClick` (bisa lewat keyboard), `loading` (skeleton), `empty`, `stickyHeader`, dan `rowClassName`. Pagination dan pencarian tetap di halaman. |
| `table-styles.ts` | Konstanta kelas untuk tabel manual: `TABLE`, `THEAD`, `TH`, `TD`, `TR`, `TD_COMPACT`, `TD_EMPTY`, `CELL_CLAMP`, `CELL_NUMBER`. Tinggi baris dan padding sel mengikuti `--row-h` dan `--cell-x`. |
| `form-styles.ts` | Konstanta kelas form: `LABEL`, `INPUT`, `TEXTAREA`, `FIELD_GRID`, `FIELD_ERROR`, `FORM_ERROR`, `FORM_FOOTER`, serta `LINE_*` untuk tabel baris dokumen. |
| `DatePicker` | Pemilih tanggal berbasis `calendar` dan `popover`. Nilainya string `yyyy-MM-dd`. |
| `SelectField` | Pilihan dari daftar tetap (shadcn `select`). Opsi `{ value, label }`. Opsi dengan `value` kosong berarti "semua". |
| `SearchableSelect` | Pilihan dengan kolom cari, untuk daftar panjang. |
| `ActionMenu`, `RowActions` | Menu aksi di atas shadcn `dropdown-menu`. Aksi per baris dan aksi massal tidak ditulis sebagai deretan tombol. |
| `Sheet` (`src/components/ui/sheet.tsx`) | Panel samping, mis. di `LaporanMasalah`. |
| `Notice` | Pemberitahuan dengan `tone` `info`, `warning`, atau `error`. Bentuknya `rounded-lg border`, ikon, judul `font-semibold`, isi `text-sm`. `dismissKey` membuatnya bisa ditutup dan ditutupnya diingat di `localStorage` (`notice:<key>`); `error` tidak bisa ditutup. `NoticeInfoButton` di samping judul halaman menampilkannya lagi. |

### Skala teks

- Teks isi memakai `text-sm`. Judul halaman `text-xl font-bold`, judul bagian `text-base font-semibold`, keterangan dan pesan galat kolom `text-xs`, dan angka ringkasan (`StatCard`) `text-2xl font-bold`.
- Header tabel `text-sm font-medium text-gray-500`, tanpa huruf kapital semua.
- Ukuran dalam `rem`, jadi semuanya ikut pilihan ukuran teks pengguna.

### Keadaan baris tabel

| Keadaan | Kelas |
|---|---|
| Hover | `hover:bg-primary/5` (sudah ada di `TR`) |
| Terpilih (checkbox) | `bg-primary-tint` |
| Terbuka (detail sedang dibuka) | `bg-primary-tint` ditambah garis kiri `shadow-[inset_3px_0_0_var(--primary)]` |
| Diubah (mode edit, belum disimpan) | `bg-amber-50` |

- Zebra hanya untuk baris yang dikelompokkan, seperti transaksi di Barang Keluar (`BarangKeluarTable.tsx`), supaya satu transaksi terbaca satu warna. Tabel biasa tidak memakai zebra.

### Preferensi pengguna

- Menu profil di layout dashboard memuat dua kontrol, `TextSizeControl` dan `DensityControl`. Pilihan disimpan per pengguna di `localStorage` dan diterapkan saat dashboard dimuat.
- Ukuran teks: kecil, normal, besar, yaitu teks isi 12, 14, dan 16 px. Disimpan di `textSize:<userId>` dan diterapkan sebagai `font-size` pada `<html>`.
- Kerapatan: Padat, Normal, Lega. Disimpan di `density:<userId>` dan diterapkan lewat `data-density` pada `<html>` (Normal tidak memasang atribut). `globals.css` mengubah `--row-h`, `--cell-x`, dan `--section-gap` untuk tiap tingkat.
- Saat logout, `resetTextSize` dan `resetDensity` mengembalikan tampilan ke bawaan.

### Pola form

- Label di atas input (`LABEL`), input setinggi `h-10` (`INPUT`). Tombol aksi di `FORM_FOOTER`; tombol utama di kanan.
- Seluruh isi form dibungkus `<fieldset disabled={saving}>` supaya kontrol terkunci selama menyimpan.
- Galat form tampil di `FORM_ERROR` dengan `role="alert"` tepat di atas footer. Galat per kolom memakai `FIELD_ERROR`.
- Form baris dokumen: pilih barang, isi qty, lalu Enter menambah baris baru.
- Dokumen dengan banyak baris (mis. permintaan pembelian) menampilkan modal pratinjau sebelum disimpan. Jika server menolak saat konfirmasi, modal tetap terbuka dan galatnya tampil di dalam modal.
- Blok tanda tangan hanya muncul saat cetak (`hidden print:grid`).

### Aturan teks

- Judul memakai huruf besar hanya di awal kalimat (sentence case), mis. "Data lokasi" dan "Ajukan permintaan pembelian".
- Semua label, tombol, dan pesan memakai bahasa Indonesia.
- Konfirmasi yang merusak data memakai `confirmAction` dengan `destructive: true`, bukan `window.confirm`.
