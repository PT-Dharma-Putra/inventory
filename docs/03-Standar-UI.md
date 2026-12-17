# Standar UI

## Ringkasan

Catatan ini menjelaskan standar tampilan frontend seperti yang sudah dibangun: komponen dasar shadcn, warna per divisi, kerangka halaman dan header, halaman daftar, kolom beku, baris yang bisa dibuka, komponen bersama, keadaan baris tabel, preferensi pengguna, pola form, dan aturan teks. Lokasi kode dan struktur domain ada di `02-Struktur-dan-Konvensi.md`.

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

### Kerangka halaman

- Top bar dashboard setinggi 48 px (`h-12`, sama dengan baris logo sidebar). Kiri: breadcrumb saja, `Divisi › Grup menu › Nama halaman`; kanan: notifikasi dan menu profil. Di bawah `sm` hanya crumb terakhir yang tampil.
- Breadcrumb dihitung oleh `breadcrumbFor` (`src/domains/auth/breadcrumb.ts`) dari `NAV_DIVISIONS` dan path saat ini, tanpa konfigurasi per halaman. Semua crumb `text-sm text-gray-500` dan menjadi tautan bila menu punya tujuan; crumb terakhir `text-gray-700` dan bukan `<h1>`. Halaman turunan (mis. detail) menampilkan menu induknya sebagai tautan.
- Header halaman (content-header) digambar layout di luar area gulir, tepat di bawah top bar (layar `h-dvh`, hanya area isi yang menggulir, jadi gulir otomatis Next.js tidak bisa menyorong header ke bawah bar) dari `<PageTitle title description notice actions />` (`px-6 pt-4 pb-2`, tanpa border; toolbar langsung di bawahnya dengan jarak 8 px). Judul adalah satu-satunya `<h1>` (`text-xl font-semibold text-gray-900`); deskripsi di bawahnya `text-sm text-gray-500`, tampil langsung (tanpa popover). Bila halaman memberi `notice` dan pemberitahuannya sudah ditutup, tombol teks "Tampilkan panduan" muncul di samping deskripsi. Slot `actions` di kanan memuat aksi tingkat halaman. Semua tombol bertulisan dan bergaya `outline`: Impor, Ekspor (tidak ada tombol hanya-ikon); aksi utama (Tambah/Buat) paling kanan dengan varian `default`. Tanpa `PageTitle`, judulnya nama menu di sidebar. `document.title` menjadi `<judul> · DPSA Sys`.
- Deskripsi halaman tidak ditulis sebagai paragraf. Ia tampil di tombol ⓘ di samping judul (popover). `notice` (`dismissKey` dan `title` dari `Notice` halaman) menambah tombol ⓘ kedua yang menampilkan kembali pemberitahuan yang sudah ditutup.
- Tombol buka-tutup sidebar ada di baris logo sidebar (ikon « atau »), setinggi header supaya garisnya sejajar. Ctrl+B atau Cmd+B juga membukanya, kecuali saat mengetik. Pilihan disimpan di `localStorage` (`sidebarOpen`). Di desktop, sidebar yang ditutup menjadi rail ikon selebar `w-14` dengan tooltip (`title`); di layar kecil sidebar berupa drawer.
- Area isi berlatar putih. Halaman daftar memakai `-m-4 md:-m-6` untuk melebar penuh; halaman form dan dashboard tetap berpadding dan boleh memakai kartu.

### Sidebar

- `SidebarNav` (`src/domains/auth/components/SidebarNav.tsx`) membaca menu dari `NAV_DIVISIONS` lewat `visibleNav`. Hanya dua tingkat: grup (baris lipat berikon) dan item setinggi `h-9` (sidebar selebar `w-60`; area menu berpadding atas 8 px, item pertama tepat di bawah baris logo), satu baris dengan `truncate` dan tooltip `title`.
- Item aktif `bg-primary-tint text-primary font-medium`; hover `bg-primary/5`. Item boleh punya `badge?: number` (pil kecil di kanan); belum ada item yang mengisinya.
- Label menu memakai huruf kecil kecuali awal kalimat dan tidak mengulang nama grup (di bawah Laporan: "Barang masuk", bukan "Rekap Data Barang Masuk"). Judul halaman (`PageTitle`) tidak ikut berubah.
- Dua blok. Blok global di atas: Dashboard, Notifikasi, Daftar proyek, lalu (superadmin) grup "Master data" dan "Persetujuan" dan "Sistem" (ikon Settings; Users, Roles, Log aktivitas, Laporan masalah, Profil perusahaan, masing-masing berikon dan menjorok). Blok "DIVISI" di bawah (`mt-3 rounded-lg bg-gray-50 p-2`, label kecil kapital): superadmin memakai pemilih "Lihat sebagai" (ikon divisi) lalu grup divisi terpilih; pengguna biasa melihat divisinya sendiri.
- Grup (Master, Transaksi, Laporan, Persetujuan, ...) adalah baris lipat setinggi `h-9` dengan ikon (Database, ArrowLeftRight, BarChart3, CheckCircle2, cadangan Folder) dan chevron di kanan; terbuka bila memuat item aktif, grup pertama terbuka bila tak ada yang aktif. Item di dalamnya menjorok (`pl-9`) tanpa ikon. Item aktif hanya satu: href terpanjang yang cocok. Bawaan divisi superadmin: divisi dari path, lalu pilihan terakhir (`localStorage` `navDivision:<userId>`), lalu divisi pertama.

### Dashboard dan halaman awal

- `/dashboard` tidak punya isi: meneruskan ke `landingPath(user)` (`src/domains/auth/nav.ts`), yang juga dipakai setelah login (`dashboardPathFor`). Tanpa akses ke divisi mana pun, `/dashboard` menampilkan pesan "Akun Anda belum punya akses...".
- Aturan: superadmin (pemilik sistem) selalu ke dashboard-nya sendiri, `/dashboard/superadmin`, apa pun divisi terakhirnya; pengguna lain ke divisi terakhir yang dibuka bila masih boleh, bila belum ada ke divisi pertama yang terlihat. Divisi terakhir disimpan layout di `localStorage` `navDivision:<userId>` (kunci yang sama dengan pemilih divisi sidebar) setiap kali path berada di bawah sebuah divisi. Menu "Dashboard" superadmin menuju `/dashboard/superadmin`; memilih divisi di pemilih "Lihat sebagai" membuka dashboard divisi itu (Manajemen ke `/dashboard/manajemen`).
- Setiap divisi punya dashboard kerja di `/dashboard/<divisi>`: kartu angka datar (`StatCard`, tautan ke daftar terkait) dan satu tabel antrean (`QueueCard` + `DataTable`, "Lihat semua" ke daftar penuh). Kartu yang angkanya tidak punya endpoint tidak ditampilkan. Manajemen adalah divisi pengguna (bukan pemilik sistem): `/dashboard/manajemen` satu ringkasan seluruh perusahaan, dari atas: baris "Perlu perhatian" (total dan chip tautan per sumber: pengajuan edit barang keluar, permintaan material, permintaan pembelian menunggu purchasing / perlu revisi, disetujui belum PO, laporan masalah terbuka, barang di bawah stok minimum dan stok kosong); baris KPI (barang masuk dan keluar hari ini, PO bulan ini beserta grand total, nilai stok, realisasi SPK); kartu ringkasan per divisi (ikon sesuai warna divisi, 2-3 angka, tautan "Buka" ke dashboard divisi); tabel "Stok kritis" (10 barang di bawah minimum atau kosong, baris membuka Data barang `?detail=`) dan "Aktivitas terbaru" berdampingan; lalu tabel pengajuan edit yang menunggu. Tiap blok dimuat sendiri dengan status muat/gagal sendiri; realisasi SPK (berat) baru dimuat setelah daftar barang selesai dan memakai ulang daftar itu. Pemuat data dibagi dengan dashboard divisi lewat `src/shared/lib/dashboard-loaders.ts`. Keuangan: realisasi SPK, nilai stok, permintaan menunggu. Produksi: total barang dan PO barang per status; Permintaan barang ikut setelah fitur itu dihidupkan.
- Dashboard superadmin (`/dashboard/superadmin`, `SuperadminDashboard`) untuk pemilik sistem, bukan ringkasan bisnis. Dari atas: "Perlu diurus" (chip: pengajuan edit barang keluar menunggu, laporan masalah terbuka atau diproses, pengguna dengan identitas belum lengkap, pengguna nonaktif); kartu pengguna aktif, jumlah peran, aktivitas hari ini, jumlah divisi; "Pemakaian per divisi (7 hari)" dan "Pengguna paling aktif (7 hari)" (batang `div`, dari log aktivitas; pengguna dipetakan ke divisi lewat peran; dibaca paling banyak 500 aktivitas terbaru dan diberi catatan bila terpotong); "Kualitas data master" (barang tanpa kode, lokasi, stok minimum, foto; tiap baris menuju Data barang) dan "Aktivitas terbaru". Tiap blok dimuat sendiri. Blok kualitas supplier belum ada karena daftar supplier tidak punya kontak yang bisa disaring.

### Menu tersembunyi

Entri `hidden: true` di `nav.ts` tidak tampil di menu, tetapi routenya tetap ada dan tetap dijaga `canAccess`. Alasannya dicatat di komentar pada entri itu.

| Href | Menu | Alasan |
|---|---|---|
| `/dashboard/gudang-barang-jadi/*` (seluruh divisi) | Gudang Barang Jadi | Duplikat Gudang: memakai ulang layar Gudang |
| `/dashboard/gudang/transaksi/ceklist-dokubah` | Checklist dokubah | Halaman jalan, belum dipakai pengguna |
| `/dashboard/ppic/master/penawaran-harga` | Penawaran harga | Halaman jalan, belum dipakai pengguna |
| `/dashboard/ppic/transaksi/dokubah` | Dokubah | Halaman jalan, belum dipakai pengguna |
| `/dashboard/ppic/transaksi/spk-mutasi-internal` | SPK internal & mutasi stok | Halaman jalan, belum dipakai pengguna |
| `/dashboard/ppic/laporan/rekap-dokubah` | Dokubah | Halaman jalan, belum dipakai pengguna |
| `/dashboard/ppic/laporan/rekap-mutasi` | Mutasi barang | Halaman jalan, belum dipakai pengguna |
| `/dashboard/ppic/laporan/rekap-stock` | Stock opname & mutasi stok | Halaman jalan, belum dipakai pengguna |
| `/dashboard/purchasing/transaksi/penawaran-harga` | Penawaran harga / SPH | Halaman jalan, belum dipakai pengguna |
| `/dashboard/keuangan/laporan/rekap-permintaan` | Permintaan | Halaman jalan, belum dipakai pengguna |
| `/dashboard/produksi/transaksi/permintaan-barang` | Permintaan barang | Flag `PERMINTAAN_BARANG_ENABLED` mati |

### Halaman daftar

- Tanpa kartu: tidak ada kotak putih berborder di atas latar abu-abu. Toolbar di atas tabel (`px-6 py-3`, `border-b`), tabel melebar penuh, baris total di bawah tabel.
- Baris toolbar memakai `ListToolbar` (`src/shared/components/ListToolbar.tsx`): `flex flex-wrap items-center gap-2 px-6 py-2 border-b`. Kiri: kolom cari `h-9` berikon (`searchValue`, `onSearchChange`, `placeholder`, `searchLabel`), lalu filter sebagai `children`. Kanan (`actions`): hanya "Mode edit" (kalimat biasa) dan menu lain bila ada. Aksi tingkat halaman (Impor, Ekspor, Tambah) ada di `actions` pada `PageTitle`. Semua tombol dan kolom toolbar setinggi `h-9`. `DataBarangToolbar` membungkusnya untuk daftar barang.
- Filter berupa tombol dropdown yang selalu tampil (`SelectField` dengan `prefix`), tanpa tombol ikon corong. Filter aktif menampilkan nilainya di label ("Kategori: Lembaran") dengan ✕ untuk menghapusnya; filter ya/tidak (Stok kosong) berupa tombol toggle `aria-pressed`. "Reset filter" muncul bila ada yang aktif. Daftar barang memakai `BarangFilterPanel` untuk ini.
- Aksi massal lewat prop `selection` pada `ListToolbar`: `{ count, onClear, actions }`. Selama `count` 0 tidak ada tombol aksi massal. Begitu ada baris terpilih, toolbar diganti bar pilihan: "N dipilih", tombol ✕ "Hapus pilihan", lalu `actions` sebagai tombol `outline` bertulisan (Cetak label QR, Atur lokasi, Edit supplier, Atur stok minimum, Pasang foto massal). Bila lebih dari empat, aksi yang jarang dipakai masuk menu ⋯ (`ActionMenu`).
- Tabel mengisi sisa tinggi layar (`ScrollableTable`, prop `reserve` untuk ruang baris total) dengan header sticky.
- Centang baris tersembunyi sampai baris di-hover atau difokus; selalu tampil di layar sentuh, dan semua tampil begitu ada yang terpilih. Centang header selalu tampil.

### Kolom beku

- Kolom beku wajib berlebar tetap. `pin()` di `table-styles.ts` menghitung offset; kiri tidak dibekukan di bawah `sm`.
- Daftar di layar tidak punya kolom No (nomor urut). Cetakan/PDF/Excel dan tabel baris isi di dalam form serta pratinjau tetap memakai No.
- Yang dibekukan hanya kolom pengenal: centang dan nama (atau nomor transaksi). Kolom Aksi di kanan hanya dipakai bila ada aksi per baris yang tidak ada di panel detail.
- Bayangan tepi beku muncul hanya bila tabel benar-benar bisa digeser (lebih lebar dari areanya) dan belum mentok di tepi itu (`syncScrollEdges`).

### Baris yang bisa dibuka dan DetailSheet

- Daftar transaksi dengan banyak baris isi (mis. Barang Keluar): klik baris membuka atau menutup rincian barangnya; panel `DetailSheet` dibuka dari nomor transaksi. Transaksi satu baris tidak punya yang dibuka, jadi klik barisnya langsung membuka `DetailSheet`.
- `DataTable` mendukung pola ini lewat prop `expand` ({ canExpand, render }): kolom chevron sempit (32 px) ditambahkan paling kiri dan ikut beku, klik atau Enter membuka/menutup (panah kanan/kiri juga), baris yang tidak bisa dibuka tetap memanggil `onRowClick`, dan baris diberi zebra. Isi rincian memakai `LineTable` (sub tabel ringkas). Bila daftar tidak membawa baris isi, `LazyLineTable` memuatnya saat dibuka lewat fungsi detail yang sudah ada dan menyimpannya per id (cache 5 menit). Tabel manual memakai pola yang sama (chevron di kolom ke-2, baris rincian `colSpan`).
- Pola per daftar:

| Daftar | Pola |
|---|---|
| Barang Keluar | Baris dibuka (barang dari daftar); nomor transaksi membuka `DetailSheet`; transaksi satu barang membuka sheet langsung |
| PO Barang (Purchasing) | Baris dibuka (barang dimuat dari detail PO, tampil juga Diterima); nomor PO membuka sheet |
| Dokubah (PPIC) | Baris dibuka (bahan dimuat dari detail Dokubah); No. SPK menautkan ke halaman detail (belum ada sheet) |
| Stock Opname, Pemutihan Stok | Baris dibuka (baris barang dimuat dari detail); periode menautkan ke halaman detail |
| Permintaan Barang (Produksi) | Baris dibuka (barang dimuat dari detail); SPK membuka sheet |
| Rekap Pembelian (PPIC) | Baris dibuka (barang dari daftar); aksi Lihat Permintaan ke halaman detail. Tampilan Purchasing memuat daftar barang di kolomnya, jadi tetap datar |
| Daftar Permintaan Pembelian | Antrean persetujuan: klik baris membuka sheet berisi aksi setujui/tolak; ringkasan barang sudah ada di kolom |
| Barang Masuk | Satu baris satu barang: klik baris membuka sheet |
| PO Barang (Produksi), Rekap Permintaan, Laporan Barang Masuk/Keluar | Laporan datar: klik baris membuka sheet; kolom pengenal beku di kiri, status di kanan bila ada |
| SPK Internal | Satu barang per SPK: datar, tombol Detail ke halaman alokasi |

- Data master (mis. Data Barang): klik baris membuka `DetailSheet`. Semua aksi per baris ada di footer sheet, jadi tabel tidak memakai menu ⋯. Foto barang tampil di sheet, bukan sebagai kolom.
- `DetailSheet` memuat prev/next antar baris (juga lewat panah atas/bawah), tombol tutup, dan footer aksi.
- Record yang terbuka disimpan di URL (`?detail=<id>`) lewat `useDetailParam` (`src/shared/hooks/useDetailParam.ts`), bukan state lokal: membuka baris menambah riwayat (tombol Back menutup panel), pindah prev/next mengganti (`setDetail`/`show`), dan tautan bisa dibagikan. `detailNav` menghitung baris terbuka dan tetangganya dari halaman yang tampil. Dua daftar dalam satu halaman memakai kunci berbeda: `useDetailParam('detail2')`. Test yang membuka panel memakai mock bersama `navMock` dari `src/test/next-navigation.ts`.

### Komponen bersama

Semua berkas ada di `src/shared/components` kecuali disebut lain.

| Komponen | Fungsi |
|---|---|
| `Modal` | Dialog di atas shadcn `dialog`. Fokus terkunci, Esc menutup modal paling atas, klik di luar tidak menutup. Prop `title`, `size` (`sm`, `md`, `lg`, `xl`), dan `footer`. |
| `confirmAction` (`ConfirmHost.tsx`) | Pengganti `window.confirm`: `await confirmAction({ title, description, destructive })` mengembalikan `boolean`. `ConfirmHost` dipasang sekali di root layout. |
| toast | `toast` dari `sonner`. `Toaster` ada di `src/components/ui/sonner.tsx` dan dipasang di `src/app/layout.tsx`. Dipakai untuk hasil aksi, bukan untuk error validasi form. |
| `StatusBadge` | Badge status dengan `tone`: `green`, `amber`, `blue`, `red`, atau `gray`. |
| `DataTable` | Tabel daftar standar. Kolom punya `sortKey` untuk sortir di server. Prop `onRowClick(row)`: baris `cursor-pointer` dan `tabIndex` 0, Enter atau Spasi membuka, klik pada kontrol di dalam baris (`ROW_IGNORE`: tautan, tombol, input, centang) diabaikan. Juga `loading` (skeleton), `empty`, `stickyHeader`, dan `rowClassName`. Pagination dan pencarian tetap di halaman. |
| `table-styles.ts` | Konstanta kelas untuk tabel manual: `TABLE`, `THEAD`, `TH`, `TD`, `TR`, `TD_COMPACT`, `TD_EMPTY`, `CELL_CLAMP`, `CELL_NUMBER`. Tinggi baris dan padding sel mengikuti `--row-h` dan `--cell-x`. |
| `form-styles.ts` | Konstanta kelas form: `LABEL`, `INPUT`, `TEXTAREA`, `FIELD_GRID`, `FIELD_ERROR`, `FORM_ERROR`, `FORM_FOOTER`, serta `LINE_*` untuk tabel baris dokumen. |
| `DatePicker` | Pemilih tanggal berbasis `calendar` dan `popover`. Nilainya string `yyyy-MM-dd`. |
| `SelectField` | Pilihan dari daftar tetap (shadcn `select`). Opsi `{ value, label }`. Opsi dengan `value` kosong berarti "semua". |
| `SearchableSelect` | Pilihan dengan kolom cari, untuk daftar panjang. |
| `ActionMenu`, `RowActions` | Menu aksi di atas shadcn `dropdown-menu`. Aksi per baris dan aksi massal tidak ditulis sebagai deretan tombol. |
| `Sheet` (`src/components/ui/sheet.tsx`) | Panel samping, mis. di `LaporanMasalah`. |
| `PageTitle` (`PageTitle.tsx`) | Mendaftarkan judul, deskripsi, `notice`, dan `actions` halaman; layout menggambarnya sebagai header halaman (`PageHeader`). Di luar layout (mis. di test) ia menggambar header yang sama sendiri. |
| `DetailSheet` | Panel detail di kanan untuk satu record, dengan prev/next dan footer aksi. Dibuka lewat `useDetailParam` (`?detail=`). |
| `ListToolbar` | Baris toolbar halaman daftar: cari, filter inline, aksi di kanan, dan bar pilihan (`selection`) yang menggantikan toolbar saat ada baris terpilih. |
| `PrintPdfButton`, `ExportExcellButton` (`Tombol.tsx`) | Tombol `outline` bertulisan: Cetak dan "Ekspor" (`aria-label` "Ekspor Excel"). Prop `iconOnly` tidak lagi menyembunyikan teks. |
| `Notice` | Pemberitahuan dengan `tone` `info`, `warning`, atau `error`. Bentuknya `rounded-lg border`, ikon, judul `font-semibold`, isi `text-sm`. `dismissKey` membuatnya bisa ditutup dan ditutupnya diingat di `localStorage` (`notice:<key>`); `error` tidak bisa ditutup. `NoticeInfoButton` (lewat `notice` pada `PageTitle`) menampilkannya lagi. |

### Pencarian cepat dan scan di mana saja

- Ctrl+K (Cmd+K) atau tombol "Cari…" di top bar membuka `CommandPalette` dari halaman mana pun di `/dashboard`. Hasilnya: "Halaman" (menu yang terlihat oleh pengguna) dan "Barang" (cari kode atau nama, jeda 250 ms, 8 teratas, hanya bila punya `item.view`). Panah naik/turun memilih, Enter membuka, Esc menutup. Saat kosong, palet menampilkan 5 halaman terakhir (localStorage per pengguna).
- Barang dibuka di Data barang dengan `?detail=<id>`: superadmin ke Data barang superadmin, pengguna lain ke Data barang pertama yang terlihat (`itemTargetPath`).
- `GlobalScan` mendengar pemindai barcode/QR di seluruh `/dashboard`: minimal 4 karakter, jeda antar tombol kurang dari 40 ms, diakhiri Enter, dan fokus tidak di kolom isian. Isi QR berupa kode barang, atau URL yang memuat kode. Barang ditemukan membuka detailnya dengan toast; jika tidak, toast galat.
- Halaman yang menangani scan sendiri (Barang masuk, Barang keluar, Stock opname) memanggil `useDisableGlobalScan()` agar pendengar global diam.

### Skala teks

- Teks isi memakai `text-sm`. Judul halaman di header `text-base font-semibold`, judul bagian `text-base font-semibold`, keterangan dan pesan galat kolom `text-xs`, dan angka ringkasan (`StatCard`) `text-2xl font-bold`.
- Header tabel semua `font-medium text-gray-500`, tanpa huruf kapital semua dan tanpa kelas tebal per kolom. Hanya kolom yang sedang diurutkan memakai `text-gray-900 font-semibold` dengan panah. Badge kategori netral (`bg-gray-100 text-gray-700`), teks apa adanya.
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
