# Standar UI

## Ringkasan

Catatan ini menjelaskan standar tampilan frontend seperti yang sudah dibangun: komponen dasar shadcn, warna per divisi, kerangka halaman dan header, halaman daftar, kolom beku, baris yang bisa dibuka, komponen bersama, keadaan baris tabel, preferensi pengguna, pola form, dan aturan teks. Lokasi kode dan struktur domain ada di `02-Struktur-dan-Konvensi.md`.

Contoh visualnya ada di `standar-ui.html`, yang dibuka langsung di browser. Gambar di bawah adalah tangkapan layarnya. Semua data di dalamnya contoh.

![Contoh visual standar UI](standar-ui.png)

## Cara Kerja

### Komponen dasar

- Komponen shadcn memakai gaya `base-nova` (lihat `components.json`) di atas Base UI. Berkasnya ada di `src/components/ui`: `alert-dialog`, `badge`, `button`, `calendar`, `dialog`, `dropdown-menu`, `input`, `label`, `popover`, `select`, `sheet`, `skeleton`, `sonner`, dan `table`.
- Komponen di `src/components/ui` dipakai apa adanya. Perilaku yang dipakai berulang dibungkus di `src/shared/components`.
- Tombol memakai `Button` dari `src/components/ui/button.tsx` dengan `variant` dan `size`. Tombol ekspor Excel dan cetak ada di `src/shared/components/Tombol.tsx`.

### Warna per divisi

- `--primary` dan `--primary-tint` didefinisikan di `src/app/globals.css`. Nilai bawaannya oranye (Gudang).
- Layout dashboard (`src/app/dashboard/layout.tsx`) mengisi `data-divisi` pada `<html>` dari segmen kedua path; halaman bersama (Notifikasi, Daftar proyek) memakai divisi pengguna (`landingPath`). `globals.css` menimpa warna untuk `gudang-barang-jadi`, `ppic`, `purchasing`, `superadmin`, `keuangan`, dan `produksi`.
- Atribut dipasang di `<html>`, bukan di wrapper halaman, supaya dialog yang di-portal ke `body` ikut berwarna sama.
- Gunakan `bg-primary`, `text-primary`, `border-primary`, `bg-primary-tint`, dan `bg-primary/5`. Jangan menulis warna divisi secara langsung.

### Kerangka halaman

- Top bar dashboard setinggi 48 px (`h-12`, sama dengan baris logo sidebar). Kiri: breadcrumb saja, `Divisi › Grup menu › Nama halaman`; kanan: notifikasi dan menu profil. Di bawah `sm` hanya crumb terakhir yang tampil.
- Breadcrumb dihitung oleh `breadcrumbFor` (`src/domains/auth/breadcrumb.ts`) dari `NAV_DIVISIONS` dan path saat ini, tanpa konfigurasi per halaman. Semua crumb `text-sm text-gray-500` dan menjadi tautan bila menu punya tujuan; crumb terakhir `text-gray-700` dan bukan `<h1>`. Halaman turunan (mis. detail) menampilkan menu induknya sebagai tautan.
- Header halaman (content-header) digambar layout di luar area gulir, tepat di bawah top bar (layar `h-dvh`, hanya area isi yang menggulir, jadi gulir otomatis Next.js tidak bisa menyorong header ke bawah bar) dari `<PageTitle title back badge description notice actions />` (`px-6 pt-4 pb-2`, tanpa border; toolbar langsung di bawahnya dengan jarak 8 px). Judul adalah satu-satunya `<h1>` (`text-xl font-semibold text-gray-900`); deskripsi di bawahnya `text-sm text-gray-500` hanya dipakai bila perlu (lihat Aturan teks). Bila halaman memberi `notice` dan pemberitahuannya sudah ditutup, tombol teks "Tampilkan panduan" muncul di samping deskripsi. Halaman detail dan form satu halaman penuh memberi `back` (`href` atau `onClick`, `label` untuk pembaca layar) sehingga panah kembali ada di kiri judul, juga saat memuat dan saat gagal; `badge` menaruh status di samping judul. Jangan membuat tautan atau panah kembali sendiri di isi halaman. Slot `actions` di kanan memuat aksi tingkat halaman. Semua tombol bertulisan dan bergaya `outline`: Impor, Ekspor (tidak ada tombol hanya-ikon); aksi utama (Tambah/Buat) paling kanan dengan varian `default`. Tanpa `PageTitle`, judulnya nama menu di sidebar. `document.title` menjadi `<judul> · DPSA Sys`.
- Deskripsi halaman tidak ditulis sebagai paragraf. Ia tampil di tombol ⓘ di samping judul (popover). `notice` (`dismissKey` dan `title` dari `Notice` halaman) menambah tombol ⓘ kedua yang menampilkan kembali pemberitahuan yang sudah ditutup.
- Tombol buka-tutup sidebar ada di baris logo sidebar (ikon « atau »), setinggi header supaya garisnya sejajar. Ctrl+B atau Cmd+B juga membukanya, kecuali saat mengetik. Pilihan disimpan di `localStorage` (`sidebarOpen`). Di desktop, sidebar yang ditutup menjadi rail ikon selebar `w-14` dengan tooltip (`title`); di layar kecil sidebar berupa drawer.
- Putih di aplikasi adalah putih lembut `#fafafa`, bukan putih murni, diatur sekali lewat `--color-white` di `globals.css` bersama abu-abu muda pasangannya. Pakai `bg-white` dan `bg-gray-50`, jangan `#fff`.
- Area isi berlatar abu-abu (`bg-gray-50`) dengan padding `p-4 md:p-6`; header halaman ada di atas latar yang sama, dan bila header digambar padding atas area isi menjadi `pt-2` (8 px, jadi jarak judul ke kotak sekitar 16 px). Halaman daftar menaruh isinya dalam satu kotak `list-card` (lihat Halaman daftar); halaman form dan dashboard memakai kartu putih sendiri.

### Sidebar

- `SidebarNav` (`src/domains/auth/components/SidebarNav.tsx`) membaca menu dari `NAV_DIVISIONS` lewat `visibleNav`. Hanya dua tingkat: grup (baris lipat berikon) dan item setinggi `h-9` (sidebar selebar `w-60`; area menu berpadding atas 8 px, item pertama tepat di bawah baris logo), satu baris dengan `truncate` dan tooltip `title`.
- Ketebalan menandai tingkat: menu tingkat atas dan judul grup `font-medium`, submenu biasa, item aktif `bg-primary-tint text-primary font-semibold`. Hover hanya mengubah latar (`bg-gray-200/60`), warna teks tetap. Item boleh punya `badge?: number` (pil kecil di kanan); belum ada item yang mengisinya.
- Label menu memakai huruf kecil kecuali awal kalimat dan tidak mengulang nama grup (di bawah Laporan: "Barang masuk", bukan "Rekap Data Barang Masuk"). Judul halaman (`PageTitle`) sama dengan label menu ini (lihat Aturan teks).
- Dua blok. Blok global di atas: Dashboard, Notifikasi, Daftar proyek, lalu (superadmin) grup "Master data" dan "Persetujuan" dan "Sistem" (ikon Settings; Users, Roles, Log aktivitas, Laporan masalah, Profil perusahaan, masing-masing berikon dan menjorok). Blok "DIVISI" di bawah (`mt-3 rounded-lg bg-gray-50 p-2`, label kecil kapital): superadmin memakai pemilih "Lihat sebagai" (ikon divisi) lalu grup divisi terpilih; pengguna biasa melihat divisinya sendiri.
- Grup (Master, Transaksi, Laporan, Persetujuan, ...) adalah baris lipat setinggi `h-9` dengan ikon (Database, ArrowLeftRight, BarChart3, CheckCircle2, cadangan Folder) dan chevron di kanan; terbuka bila memuat item aktif, grup pertama terbuka bila tak ada yang aktif. Item di dalamnya menjorok (`pl-9`) tanpa ikon. Item aktif hanya satu: href terpanjang yang cocok. Bawaan divisi superadmin: divisi dari path, lalu pilihan terakhir (`localStorage` `navDivision:<userId>`), lalu divisi pertama.

### Dashboard dan halaman awal

- `/dashboard` tidak punya isi: meneruskan ke `landingPath(user)` (`src/domains/auth/nav.ts`), yang juga dipakai setelah login (`dashboardPathFor`). Tanpa akses ke divisi mana pun, `/dashboard` menampilkan pesan "Akun Anda belum punya akses...".
- Aturan: superadmin (pemilik sistem) selalu ke dashboard-nya sendiri, `/dashboard/superadmin`, apa pun divisi terakhirnya; pengguna lain ke divisi terakhir yang dibuka bila masih boleh, bila belum ada ke divisi pertama yang terlihat. Divisi terakhir disimpan layout di `localStorage` `navDivision:<userId>` (kunci yang sama dengan pemilih divisi sidebar) setiap kali path berada di bawah sebuah divisi. Menu "Dashboard" superadmin menuju `/dashboard/superadmin`; memilih divisi di pemilih "Lihat sebagai" membuka dashboard divisi itu (Manajemen ke `/dashboard/manajemen`).
- Setiap divisi punya dashboard kerja di `/dashboard/<divisi>`: kartu angka datar (`StatCard`, tautan ke daftar terkait; nilai rupiah besar dipadatkan dengan `formatRupiahRingkas`, mis. "Rp 143,5 jt", nilai penuh di `title`, tabel tetap format penuh) dan tabel antrean (`QueueCard` + `DataTable`, "Lihat semua" ke daftar penuh; dua tabel berdampingan sama tinggi). Judul seksi `text-sm font-semibold text-gray-900` dengan jarak yang sama. Kartu yang angkanya tidak punya endpoint tidak ditampilkan. Fitur yang disembunyikan dari sidebar (`hidden` di `nav.ts`, divisi tersembunyi, flag fitur, izin kurang) tidak pernah muncul di dashboard mana pun, baik kartu, chip, baris, maupun tautan, dan datanya tidak dimuat; semua tautan dashboard disaring dengan `isNavVisible(href, user)`. Manajemen adalah divisi pengguna (bukan pemilik sistem): `/dashboard/manajemen` satu ringkasan seluruh perusahaan, dari atas: "Perlu perhatian" (hanya chip tautan yang angkanya bukan nol, urut terbesar dulu; semua nol menjadi satu baris "Semua normal" berbintik hijau; chip yang gagal dimuat tampil kecil dan redup); baris KPI (barang masuk dan keluar hari ini, PO bulan ini beserta grand total, nilai stok, realisasi SPK); kartu ringkasan per divisi (sama tinggi, ikon sesuai warna divisi, paling banyak 3 angka `text-xl` dengan label `text-xs text-gray-500` dalam 3 kolom tetap, tautan kecil "Buka" berpanah di kanan atas); tabel "Stok kritis" (10 barang di bawah minimum atau kosong) dan "Aktivitas terbaru" berdampingan; lalu tabel pengajuan edit yang menunggu. Tiap blok dimuat sendiri dengan status muat/gagal sendiri; realisasi SPK (berat) baru dimuat setelah daftar barang selesai dan memakai ulang daftar itu. Pemuat data dibagi dengan dashboard divisi lewat `src/shared/lib/dashboard-loaders.ts`. PPIC: permintaan pembelian saja (Dokubah, SPK internal, Penawaran harga tersembunyi). Keuangan: realisasi SPK dan nilai stok. Produksi: total barang dan PO barang per status; Permintaan barang ikut setelah fitur itu dihidupkan.
- Dashboard superadmin (`/dashboard/superadmin`, `SuperadminDashboard`) untuk pemilik sistem, bukan ringkasan bisnis, disusun menurut hierarki informasi; bobot huruf dan warna mengikuti tingkat. Paling atas satu kartu status: keadaan umum ("Semua normal" hijau, "Perlu perhatian" amber, "Ada gangguan" merah), fakta ringkas (API, latensi database, uptime "sejak <tanggal>"), dan di bawahnya daftar yang perlu ditindak bila ada (server tidak terjangkau, database mati atau lambat > 500 ms, pengajuan edit barang keluar menunggu, laporan masalah terbuka atau diproses), tiap baris bertaut. Lalu kartu pengguna aktif, aktivitas hari ini, tidak aktif > 30 hari, dan akun nonaktif; "Pemakaian per divisi (7 hari)" dan "Pengguna paling aktif (7 hari)" (dari log aktivitas, paling banyak 500 aktivitas terbaru); "Kualitas data master" (barang tanpa kode, lokasi, stok minimum, foto, pengguna dengan identitas belum lengkap) dan "Aktivitas terbaru" (5 baris). Paling bawah kartu biasa "Informasi sistem" bergaya sama dengan kartu lain, berisi pasangan label dan nilai dalam tiga kolom: versi FE dan BE beserta commit pendek, waktu build, Node, waktu server dan zona, uptime, migrasi terakhir, penyimpanan foto, jumlah peran dan divisi. Hanya keanehan yang diberi warna amber: BE baru restart (< 10 menit), zona waktu server bukan Asia/Jakarta, commit FE dan BE berbeda. Kondisi sistem (`GET /superadmin/system`, `useSystemStatus`) disegarkan tiap 60 detik dan saat jendela difokus; bila BE menjawab 404 bagian kesehatan dan informasi sistem disembunyikan. Versi FE datang dari `NEXT_PUBLIC_APP_VERSION`, `NEXT_PUBLIC_GIT_COMMIT`, `NEXT_PUBLIC_BUILD_TIME` (diisi `next.config.ts`). Tiap blok dimuat sendiri. Blok kualitas supplier belum ada karena daftar supplier tidak punya kontak yang bisa disaring.

### Route

Satu fungsi satu route kanonik; path lama tetap hidup dengan `redirect()` di `page.tsx` supaya bookmark dan tautan lama jalan. Semua tautan internal, entri `nav.ts`, breadcrumb dan CommandPalette memakai path kanonik. Layar yang sama dipakai beberapa divisi tetap punya route per divisi (sidebar, guard `canAccess`, dan komponen yang membaca `usePathname` untuk tautan kembali berbeda per divisi), karena itu bukan duplikat.

| Fungsi | Route kanonik | Route lama (redirect) |
|---|---|---|
| Notifikasi, Daftar proyek, Laporan masalah saya | `/dashboard/notifications`, `/dashboard/daftar-proyek`, `/dashboard/laporan-masalah` | - |
| Detail supplier (Super Admin) | `/dashboard/superadmin/master/data-supplier/[id]/detail?from=superadmin` | `/dashboard/superadmin/master/data-supplier/[id]` |
| Realisasi SPK (Gudang) | `/dashboard/gudang/laporan/realisasi-dokubah` | `/dashboard/gudang/laporan/realisasi-spk` |

Per divisi, bukan duplikat: Data barang (kolom dan aksi beda), Data lokasi, Barang masuk/keluar, Stock opname, Pemutihan stok (tautan kembali dan aksi mengikuti divisi), Laporan barang masuk (filter sumber hanya di luar Gudang), Rekap permintaan (Gudang dan Keuangan: guard dan menu beda), Realisasi SPK (PPIC, Purchasing, Keuangan).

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
| `/dashboard/purchasing/transaksi/penawaran-harga/baru` | Buat penawaran harga baru | Halaman masih kosong (belum diimplementasikan); tombol masuknya disembunyikan |
| `/dashboard/keuangan/laporan/rekap-permintaan` | Permintaan | Halaman jalan, belum dipakai pengguna |
| `/dashboard/produksi/transaksi/permintaan-barang` | Permintaan barang | Flag `PERMINTAAN_BARANG_ENABLED` mati |

### Halaman daftar

- Kotak: tiap daftar di layar adalah satu wadah `list-card` (utilitas di `globals.css`: `rounded-lg border border-gray-200 bg-white`, `overflow-clip` supaya header sticky tetap jalan). Di dalamnya, dari atas: toolbar (`border-b`), tabel, lalu footer paginasi (`border-t`). Pemberitahuan, ringkasan, dan galat halaman ada di luar kotak (di atas latar abu-abu) bila halaman punya wadah dalam; halaman tanpa wadah dalam menjadikan akarnya `list-card`. Padding halaman datang dari area isi, jadi tidak ada margin negatif. Kolom `grow` (atau kolom teks pertama yang tidak dibekukan) diberi `w-full` supaya tabel selalu mengisi lebar kotak.
- Baris toolbar memakai `ListToolbar` (`src/shared/components/ListToolbar.tsx`): `flex flex-wrap items-center gap-2 px-4 py-2 border-b`. Kolom cari menampilkan tombol ✕ (`aria-label` "Hapus pencarian") bila berisi. Kiri: kolom cari `h-9` berikon (`searchValue`, `onSearchChange`, `placeholder`, `searchLabel`), lalu filter sebagai `children`. Kanan (`actions`): hanya "Mode edit" (kalimat biasa) dan menu lain bila ada. Aksi tingkat halaman (Impor, Ekspor, Tambah) ada di `actions` pada `PageTitle`. Semua tombol dan kolom toolbar setinggi `h-9`. `DataBarangToolbar` membungkusnya untuk daftar barang.
- Filter ya/tidak dengan label singkat ("Identitas belum lengkap", "Terhapus") memakai `YesNoFilter` (`src/shared/components/YesNoFilter.tsx`, tombol `aria-pressed`) di area filter toolbar, bukan kotak centang.
- Filter berupa tombol dropdown yang selalu tampil (`SelectField` dengan `prefix`), tanpa tombol ikon corong. Filter aktif menampilkan nilainya di label ("Kategori: Lembaran") dengan ✕ untuk menghapusnya; filter ya/tidak (Stok kosong) berupa tombol toggle `aria-pressed`. "Reset filter" muncul bila ada yang aktif. Daftar barang memakai `BarangFilterPanel` untuk ini.
- Aksi massal lewat prop `selection` pada `ListToolbar`: `{ count, onClear, actions }`. Selama `count` 0 tidak ada tombol aksi massal. Begitu ada baris terpilih, toolbar diganti bar pilihan: "N dipilih", tombol ✕ "Hapus pilihan", lalu `actions` sebagai tombol `outline` bertulisan (Cetak label QR, Atur lokasi, Edit supplier, Atur stok minimum, Pasang foto massal). Bila lebih dari empat, aksi yang jarang dipakai masuk menu ⋯ (`ActionMenu`).
- Tabel mengisi sisa tinggi layar (`ScrollableTable`, prop `reserve` untuk ruang baris total) dengan header sticky.
- Centang baris tersembunyi sampai baris di-hover atau difokus; selalu tampil di layar sentuh, dan semua tampil begitu ada yang terpilih. Centang header selalu tampil.

### Pemuatan data dan paginasi

- Daftar transaksi dan laporan (Barang masuk, Barang keluar, Laporan barang masuk/keluar, Stock opname, Pemutihan, PO, Permintaan, Dokubah, SPK, Rekap, Log aktivitas, Notifikasi) berpaginasi di server: hanya halaman yang tampil dimuat (`page`, `pageSize`, `search`, tanggal, sortir), kembali ke halaman 1 saat cari, filter, atau sortir berubah. Filter tanggal daftar transaksi dan laporan bawaannya bulan berjalan; "Semua tanggal" mengosongkannya. Daftar antrean persetujuan (Daftar permintaan pembelian, Dokubah) tidak diberi bawaan bulan supaya yang masih menunggu tidak tersembunyi.
- Daftar master (Data barang semua divisi, Proyek, Detail supplier) dimuat utuh dan dipaginasi di klien (`useClientPage`); prev/next di `DetailSheet` berjalan di seluruh hasil. Master yang sudah berpaginasi di server (Users, Supplier, Data lokasi, Kategori/Satuan) tetap begitu.
- Cetak, ekspor, dan "Pilih semua hasil" mengambil semua baris terfilter saat tombolnya diklik (`fetchAllPagesResult`) dengan toast "Menyiapkan N baris…", jadi keluarannya tetap lengkap. Ringkasan di kartu laporan datang dari server untuk seluruh hasil terfilter; total yang hanya menjumlah halaman yang tampil tidak ditampilkan. Bila satuan hitung total berbeda dari baris tabel (Laporan barang keluar: transaksi, tabel: baris barang), `Pagination` diberi `unit="transaksi"` supaya teksnya menyebut satuannya.
- Pilihan baris (`useSelection`) memakai id dan bertahan lintas halaman. Centang header memilih satu halaman; bar pilihan lalu menawarkan "Pilih semua N hasil" (toolbar: `selection.selectAll`; `SelectionBanner`: prop `selectAll`).
- `?detail=<id>` di Data barang yang id-nya tidak ada di baris termuat (terfilter, Ctrl+K, scan) diambil lewat `GET /items/:id` (`useItemDetail`) dan sheet tetap terbuka.

### Filter dari URL

Tautan dashboard memakai query ini; daftar membacanya saat dibuka (`useUrlFilter`), menampilkan `FilterChip` (Daftar permintaan pembelian PPIC menampilkannya di dropdown Status), dan memperbarui URL saat filter diubah.

| Daftar | Query |
|---|---|
| Daftar permintaan pembelian (PPIC) | `?status=pending`, `revision_requested`, `approved`, `rejected`, `cancelled` |
| Rekap pembelian | `?status=` seperti di atas |
| PO barang (Purchasing) | `?status=DRAFT`, `ISSUED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`, `CLOSED` (Ditutup) |
| Pengajuan edit barang keluar | `?status=PENDING`, `APPROVED`, `REJECTED`, `USED` (bawaan `PENDING`; `?status=` kosong = semua) |
| Laporan masalah | `?status=OPEN`, `DIPROSES`, `SELESAI` (bawaan `OPEN`) |
| Data barang (semua divisi, dipakai Superadmin) | `?filter=tanpa-kode`, `tanpa-lokasi`, `tanpa-minimum`, `tanpa-foto`, `stok-kosong`, `di-bawah-minimum` |

### Kolom beku

- Kolom beku wajib berlebar tetap, dan `pin()` memotong isi yang melebihi lebarnya (`overflow: hidden`, `text-overflow: ellipsis`) supaya tidak menimpa kolom di sebelahnya. Kolom pengenal (SPK, PO, nomor dokumen) diberi lebar yang cukup (sekitar 230 px). `pin()` di `table-styles.ts` menghitung offset; kiri tidak dibekukan di bawah `sm`.
- Daftar di layar tidak punya kolom No (nomor urut). Cetakan/PDF/Excel dan tabel baris isi di dalam form serta pratinjau tetap memakai No.
- Yang dibekukan hanya kolom pengenal: centang dan nama (atau nomor transaksi). Kolom Aksi di kanan hanya dipakai bila ada aksi per baris yang tidak ada di panel detail.
- Bayangan tepi beku muncul hanya bila tabel benar-benar bisa digeser (lebih lebar dari areanya) dan belum mentok di tepi itu (`syncScrollEdges`).

### Urutan dan nama kolom

- Urutan dari kiri: (centang), 1. pengenal rekaman (nomor dokumen, nama barang), 2. konteks (tanggal, klien, supplier, SPK, proyek), 3. angka, 4. status, 5. catatan atau dibuat oleh, 6. aksi. Pengecualian: daftar riwayat (Log aktivitas, Kartu stok, Rekap mutasi, aktivitas di dashboard, riwayat penerimaan) memulai dengan tanggal; Laporan masalah boleh menaruh status di tempatnya; form dengan sel isian mengikuti urutan mengetik.
- Nama kolom, label form, kartu mobile, pemilih kolom, teks kosong, dan toast memakai nama yang sama, huruf kecil kecuali kata pertama dan nama diri. Nama baku: No. SPK, Klien, Proyek, Nama barang, Kode barang, Jumlah (gabungan: Jumlah PO, Realisasi), Harga, Tanggal (Tanggal masuk untuk penerimaan), Kuota, Stok bisa dipakai, No. order. "Sumber" hanya bila nilainya bisa bukan supplier; bila selalu supplier tulis "Supplier". Dua kolom dalam satu tabel tidak boleh berlabel sama.
- Judul ekspor Excel/CSV, cetakan, dan templat impor tidak mengikuti nama di layar.

### Kolom: pilih dan lebar

- Opt-in per tabel lewat `tableId` (mis. `inventory.data-barang`) pada toolbar (`ListToolbar`, `DataBarangToolbar`, `BarangKeluarToolbar`) dan tabelnya (`DataTable`, `DataBarangTable`, `ScrollableTable`). Tombol "Kolom" (ikon Columns3) membuka popover berisi centang per kolom dan "Tampilkan semua".
- Tidak bisa disembunyikan: kolom tanpa label (centang, chevron), kolom beku, kolom "Aksi", dan kolom berlabel pertama (pengenal).
- Tarik tepi kanan header untuk mengubah lebar (minimum 64px); klik ganda mengembalikannya. Kolom beku ikut bisa ditarik, offsetnya mengikuti lebar terkini.
- Tersimpan per pengguna dan tabel di `localStorage`: `cols:<userId>:<tableId>` (label kolom yang disembunyikan) dan `colw:<userId>:<tableId>` (lebar). Logika di `shared/lib/table-prefs.ts` dan `shared/components/ColumnPrefs.tsx` (CSS per indeks kolom pada tabel utama).
- Ekspor dan cetak tidak terpengaruh: selalu memuat semua kolom.
- Sudah aktif di Data barang (semua divisi), Barang Masuk, Barang Keluar, Laporan Barang Masuk/Keluar, Rekap Permintaan, PO Barang, Users, dan Supplier.

### Baris yang bisa dibuka dan DetailSheet

- Daftar transaksi dengan banyak baris isi (mis. Barang Keluar): klik baris membuka atau menutup rincian barangnya; panel `DetailSheet` dibuka dari nomor transaksi. Transaksi satu baris tidak punya yang dibuka, jadi klik barisnya langsung membuka `DetailSheet`.
- `DataTable` mendukung pola ini lewat prop `expand` ({ canExpand, render }): kolom chevron sempit (32 px) ditambahkan paling kiri dan ikut beku, klik atau Enter membuka/menutup (panah kanan/kiri juga), baris yang tidak bisa dibuka tetap memanggil `onRowClick`, dan baris diberi zebra. Isi rincian memakai `LineTable` (sub tabel ringkas). Bila daftar tidak membawa baris isi, `LazyLineTable` memuatnya saat dibuka lewat fungsi detail yang sudah ada dan menyimpannya per id (cache 5 menit). Tabel manual memakai pola yang sama (chevron di kolom ke-2, baris rincian `colSpan`).
- Pola per daftar:

| Daftar | Pola |
|---|---|
| Barang Keluar | Baris dibuka (barang dari daftar); nomor transaksi membuka `DetailSheet`; transaksi satu barang membuka sheet langsung |
| PO Barang (Purchasing) | Baris dibuka (barang dimuat dari detail PO, tampil juga Diterima); nomor PO membuka sheet |
| Dokubah (PPIC) | Baris dibuka (bahan dimuat dari detail Dokubah); No. SPK menautkan ke halaman detail (belum ada sheet) |
| Stock Opname, Pemutihan Stok | Kartu di bawah sm; klik baris membuka layar hitung (opname berjalan, Gudang) atau halaman detail. Barang dimuat per halaman dari `/stock-opname/:id/lines`, tidak dibuka di daftar |
| Permintaan Barang (Produksi) | Baris dibuka (barang dimuat dari detail); SPK membuka sheet |
| Rekap Pembelian (PPIC) | Baris dibuka (barang dari daftar); aksi Lihat Permintaan ke halaman detail. Tampilan Purchasing memuat daftar barang di kolomnya, jadi tetap datar |
| Daftar Permintaan Pembelian | Antrean persetujuan: klik baris membuka sheet berisi aksi setujui/tolak; ringkasan barang sudah ada di kolom |
| Barang Masuk | Satu baris satu barang: klik baris membuka sheet |
| PO Barang (Produksi), Rekap Permintaan, Laporan Barang Masuk/Keluar | Laporan datar: klik baris membuka sheet; kolom pengenal beku di kiri, status di kanan bila ada |
| SPK Internal | Satu barang per SPK: datar, tombol Detail ke halaman alokasi |

- Data master (mis. Data Barang): klik baris membuka `DetailSheet`. Semua aksi per baris ada di footer sheet, jadi tabel tidak memakai menu ⋯. Foto barang tampil di sheet, bukan sebagai kolom.
- `DetailSheet` memuat prev/next antar baris (juga lewat panah atas/bawah), tombol tutup, dan footer aksi.
- Record yang terbuka disimpan di URL (`?detail=<id>`) lewat `useDetailParam` (`src/shared/hooks/useDetailParam.ts`), bukan state lokal: membuka baris menambah riwayat (tombol Back menutup panel), pindah prev/next mengganti (`setDetail`/`show`), dan tautan bisa dibagikan. `detailNav` menghitung baris terbuka dan tetangganya dari halaman yang tampil. Dua daftar dalam satu halaman memakai kunci berbeda: `useDetailParam('detail2')`. Test yang membuka panel memakai mock bersama `navMock` dari `src/test/next-navigation.ts`.
- Angka ringkasan di atas daftar (jumlah, total rupiah, anggaran) memakai `StatCard` di luar dan di atas kotak daftar, dalam grid dashboard (`mb-(--section-gap) grid grid-cols-1 gap-(--section-gap) sm:grid-cols-2 lg:grid-cols-3`). Label singkat tanpa kata "Total", nilai hanya angka dengan satuan, penjelasan di `hint` bila perlu, `negative` untuk nilai merah (overbudget, rugi). Memuat dan galat lewat `value` kosong dan `error`, bukan angka 0.

### Halaman galat

`src/app/dashboard/error.tsx` menangkap galat halaman di dalam layout dashboard, jadi sidebar dan header tetap bisa dipakai. Isinya "Coba lagi" (`unstable_retry`, Next 16), "Laporkan masalah" (membuka `LaporMasalahModal`), dan `error.digest` sebagai "Kode: ...". Pesan dan stack asli tidak pernah ditampilkan. Next mengatur ulang batas galat saat rute berubah. `src/app/global-error.tsx` menangani galat root layout: `<html lang="id">` sendiri, tanpa provider, hanya "Coba lagi". `not-found.tsx` dan `AccessDenied` memakai tampilan yang sama dengan `Button` bersama.

### Komponen bersama

Semua berkas ada di `src/shared/components` kecuali disebut lain.

| Komponen | Fungsi |
|---|---|
| `Modal` | Dialog di atas shadcn `dialog`. Fokus terkunci, Esc menutup modal paling atas, klik di luar tidak menutup. Prop `title`, `size` (`sm`, `md`, `lg`, `xl`), dan `footer`. |
| `confirmAction` (`ConfirmHost.tsx`) | Pengganti `window.confirm`: `await confirmAction({ title, description, destructive, confirmLabel, cancelLabel, typeToConfirm })` mengembalikan `boolean`. `typeToConfirm` (mis. `'HAPUS'`) mewajibkan pengguna mengetik teks itu sebelum tombol lanjut aktif, dipakai untuk aksi massal yang tidak bisa dibatalkan. `ConfirmHost` dipasang sekali di root layout. |
| `FormModal` | `Modal` untuk form: menutupnya (X, Esc, atau tombol Batal lewat `requestClose`) meminta konfirmasi bila isian berubah. Prop `dirtyValue` = nilai form yang dipantau; simpan sukses menutup lewat `onClose` tanpa konfirmasi. |
| `useUnsavedChanges(dirty)` (`src/shared/hooks/useUnsavedChanges.ts`) | Penjaga perubahan belum disimpan untuk halaman form: prompt browser saat reload/tutup tab, dan dialog "Perubahan belum disimpan. Tinggalkan halaman?" (Tinggalkan / Tetap di sini) saat klik tautan internal (sidebar, breadcrumb) atau Back. Hook pendamping: `useDirty(nilaiForm, ready)` (dirty = beda dari nilai awal; `markSaved()` setelah simpan berhasil) dan `useGuardedClose`. |
| toast | `toast` dari `sonner`. `Toaster` ada di `src/components/ui/sonner.tsx` dan dipasang di `src/app/layout.tsx`. Dipakai untuk hasil aksi, bukan untuk error validasi form. |
| `StatusBadge` | Badge status dengan `tone`: `green`, `amber`, `blue`, `red`, atau `gray`. |
| `DataTable` | Tabel daftar standar. Kolom punya `sortKey` untuk sortir di server. Prop `onRowClick(row)`: baris `cursor-pointer` dan `tabIndex` 0, Enter atau Spasi membuka, klik pada kontrol di dalam baris (`ROW_IGNORE`: tautan, tombol, input, centang) diabaikan. Juga `loading` (skeleton), `empty`, `stickyHeader`, dan `rowClassName`. Paginasi dan pencarian tetap di halaman. |
| `Pagination` | Footer seragam di dalam kotak: "Menampilkan 1–20 dari 56", pilihan baris per halaman 20/50/100, dan tombol halaman. Ukuran diingat per pengguna di `localStorage` (`pageSize:<userId>`) lewat `usePageSize()` (`src/shared/lib/use-page-size.ts`); mengubahnya kembali ke halaman 1 dan `useApiData` memuat ulang karena ukuran ikut kuncinya. Pemanggil memakai `pageSize` dari hook itu untuk API atau `useClientPage`. |
| `FilterChip` | Penanda filter aktif yang datang dari URL, dengan ✕ untuk menghapusnya. |
| `table-styles.ts` | Konstanta kelas untuk tabel manual: `TABLE`, `THEAD`, `TH`, `TD`, `TR`, `TD_COMPACT`, `TD_EMPTY`, `CELL_CLAMP`, `CELL_NUMBER`. Tinggi baris dan padding sel mengikuti `--row-h` dan `--cell-x`. |
| `form-styles.ts` | Konstanta kelas form: `LABEL`, `INPUT`, `TEXTAREA`, `FIELD_GRID`, `FIELD_ERROR`, `FORM_ERROR`, `FORM_FOOTER`, serta `LINE_*` untuk tabel baris dokumen. |
| `DatePicker` | Pemilih tanggal berbasis `calendar` dan `popover`. Nilainya string `yyyy-MM-dd`. |
| `SelectField` | Pilihan dari daftar tetap (shadcn `select`). Opsi `{ value, label }`. Opsi dengan `value` kosong berarti "semua". |
| `SearchableSelect` | Pilihan dengan kolom cari, untuk daftar panjang. |
| `ActionMenu`, `RowActions` | Menu aksi di atas shadcn `dropdown-menu`. Aksi per baris dan aksi massal tidak ditulis sebagai deretan tombol. |
| `Sheet` (`src/components/ui/sheet.tsx`) | Panel samping, mis. di `LaporanMasalah`. |
| `PageTitle` (`PageTitle.tsx`) | Mendaftarkan judul, deskripsi, `notice`, dan `actions` halaman; layout menggambarnya sebagai header halaman (`PageHeader`). Di luar layout (mis. di test) ia menggambar header yang sama sendiri. |
| `DetailSheet` | Panel detail di kanan untuk satu record, dengan prev/next dan footer aksi. Dibuka lewat `useDetailParam` (`?detail=`). |
| `DetailFields` | Pasangan label/nilai dua kolom untuk isi `DetailSheet`; nilai kosong tampil "-". |
| `DetailCard` (`DetailFields.tsx`) | Kotak informasi di halaman detail, sejajar dengan kotak tabel di bawahnya. Data yang hanya dibaca memakai ini, bukan kotak isian `readOnly`. |
| `ListToolbar` | Baris toolbar halaman daftar: cari, filter inline, aksi di kanan, dan bar pilihan (`selection`) yang menggantikan toolbar saat ada baris terpilih. |
| `PrintPdfButton`, `ExportExcellButton` (`Tombol.tsx`) | Tombol `outline` bertulisan: Cetak dan "Ekspor" (`aria-label` "Ekspor Excel"). Prop `iconOnly` tidak lagi menyembunyikan teks. |
| `Notice` | Pemberitahuan dengan `tone` `info`, `warning`, atau `error`. Bentuknya `rounded-lg border`, ikon, judul `font-semibold`, isi `text-sm`. `dismissKey` membuatnya bisa ditutup dan ditutupnya diingat di `localStorage` (`notice:<key>`); `error` tidak bisa ditutup. `NoticeInfoButton` (lewat `notice` pada `PageTitle`) menampilkannya lagi. |

### Fitur per daftar

Tiap daftar punya fitur sesuai tipenya. Semua daftar: cari (`ListToolbar`), urut di kolom utama, paginasi, buka detail (`DetailSheet` lewat `useDetailParam`, atau halaman detail yang sudah ada), kolom pengenal beku bila tabel lebar, kerapatan (`DensityControl`), dan keyboard (panah memilih baris, Enter membuka detail). Daftar transaksi menambah filter tanggal (bawaan bulan berjalan, kecuali daftar yang memuat item menunggu), filter status bila ada statusnya, baris lipat bila dokumen punya baris isi, dan cetak dokumen bila cetakannya ada. Laporan dan rekap menambah filter tanggal, ekspor Excel, dan cetak PDF. Data master menambah impor/ekspor dan mode edit bila ada. Antrean persetujuan (Pengajuan edit barang keluar): baris yang masih menunggu dan boleh ditinjau punya ikon Setujui (✓) dan Tolak (✗) di ujung baris (aria-label "Setujui <no>" / "Tolak <no>", klik tidak membuka sheet; Tolak meminta konfirmasi). Gaya tombol: `border border-green-200 bg-white text-green-700 hover:border-green-600 hover:bg-green-600 hover:text-white` untuk Setujui, sama dengan red untuk Tolak. Di `DetailSheet` (`size="sm"`, ~480px, footer menempel di bawah isi pendek) Setujui/Tolak otomatis pindah ke pengajuan menunggu berikutnya, atau menutup sheet dengan toast "Semua pengajuan sudah diproses"; Ctrl/Cmd+Enter = Setujui (petunjuk di title tombol). Alasan pengajuan tampil di kolom "Alasan" dan di sheet; antrean permintaan pembelian masih menyetujui di dalam `DetailSheet` saja. Centang dan bar aksi massal hanya ada bila ada aksi massal (termasuk ekspor/cetak baris terpilih).

Arti sel: ✓ ada; – tidak ada atau tidak berlaku; "BE" = belum ada karena API-nya belum menerima parameter itu (cari/urut di server hanya dikirim bila API menerimanya). Kolom Detail: S = `DetailSheet`, H = halaman detail, M = modal.

| Halaman | Tipe | Cari | Urut | Paginasi | Detail | Tanggal | Status | Ekspor | Cetak | Lipat | Beku | Massal |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Barang masuk | Transaksi | ✓ | ✓ | ✓ | S | ✓ | – | ✓ | ✓ | – | ✓ | ✓ |
| Barang keluar | Transaksi | ✓ | ✓ | ✓ | S | ✓ | – | – | ✓ | ✓ | ✓ | – |
| Stock opname | Transaksi | ✓ | ✓ | ✓ | H | ✓ | ✓ | ✓ | – | ✓ | ✓ | ✓ |
| Pemutihan stok | Transaksi | ✓ | ✓ | ✓ | H | ✓ | ✓ (PPIC) | – | – | ✓ | ✓ | – |
| Daftar permintaan pembelian | Antrean persetujuan | ✓ | ✓ | ✓ | S | ✓ | ✓ | ✓ | ✓ (per baris) | – | ✓ | – |
| Dokubah | Transaksi | ✓ | ✓ | ✓ | H | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| SPK internal | Transaksi | ✓ | ✓ | ✓ | H | – | ✓ | ✓ | – | – | ✓ | – |
| Penawaran harga (PPIC) | Transaksi | ✓ | ✓ | ✓ | H | – | ✓ | – | – | – | ✓ | – |
| Penawaran harga (Purchasing) | Transaksi | ✓ | ✓ | ✓ | H | – | ✓ | ✓ (CSV) | – | – | ✓ | – |
| PO barang (Purchasing) | Transaksi | ✓ | ✓ | ✓ | S | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Permintaan barang (Produksi) | Transaksi | ✓ | ✓ | ✓ | S | – | – | – | ✓ | ✓ | ✓ | ✓ |
| Checklist dokubah | Transaksi | ✓ | ✓ | ✓ | H | – | – | – | – | – | ✓ | – |
| Pengajuan edit barang keluar | Antrean persetujuan | ✓ | ✓ | ✓ | S (setuju/tolak) | – | ✓ | – | – | – | – | – |
| Daftar proyek | Master | ✓ | ✓ (klien) | ✓ (klien) | S | – | – | – | – | – | – | – |
| Data barang (semua divisi) | Master | ✓ | ✓ | ✓ | S | – | – | ✓ | – | – | ✓ | ✓ (kecuali Produksi) |
| Data lokasi | Master | ✓ | ✓ | ✓ | S | – | – | – | – | – | ✓ | – |
| Data supplier | Master | ✓ | ✓ | ✓ | S | – | – | – | – | – | ✓ | – |
| Kategori, Satuan | Master | ✓ | ✓ | ✓ | S | – | – | – | – | – | ✓ | – |
| Users | Master | ✓ | ✓ | ✓ | S | – | ✓ | – | – | – | ✓ | – |
| Laporan barang masuk | Laporan | ✓ | ✓ | ✓ | S | ✓ | – | ✓ | ✓ | – | ✓ | – |
| Laporan barang keluar | Laporan | ✓ | ✓ | ✓ | S | ✓ | – | ✓ | ✓ | – | ✓ | – |
| Rekap permintaan | Laporan | ✓ | ✓ | ✓ | S | ✓ | ✓ | ✓ | ✓ | – | ✓ | – |
| Realisasi SPK | Laporan | ✓ | ✓ | ✓ | H | ✓ | – | ✓ | ✓ | – | ✓ | ✓ (ekspor/cetak) |
| Kartu stok | Laporan | ✓ | ✓ | ✓ | H | – (di halaman detail) | – | ✓ | ✓ | – | ✓ | ✓ (ekspor/cetak) |
| Rekap stock opname (Gudang) | Laporan | ✓ | ✓ | ✓ | H | ✓ | – | – | – | – | ✓ | – |
| Rekap mutasi barang (PPIC) | Laporan | ✓ | ✓ | ✓ | S | ✓ | ✓ (tipe) | ✓ | ✓ | – | ✓ | ✓ (ekspor/cetak) |
| Rekap stock opname dan mutasi stok (PPIC) | Laporan | ✓ | BE | ✓ | S | ✓ (periode) | – | ✓ | ✓ | – | ✓ | ✓ (ekspor/cetak) |
| Rekap dokubah | Laporan | ✓ | ✓ | ✓ | H | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✓ (ekspor/cetak) |
| Rekap pembelian | Laporan | ✓ | ✓ | ✓ | H | ✓ | ✓ | ✓ | – | ✓ (PPIC) | ✓ | – |
| PO barang (Produksi, PPIC) | Laporan | ✓ | ✓ | ✓ | S | ✓ | ✓ | ✓ | – | – | ✓ | – |
| Riwayat edit barang keluar | Laporan | ✓ | ✓ | ✓ | M | – | – | – | – | – | – | – |
| Log aktivitas | Laporan | ✓ | ✓ | ✓ | S | ✓ | ✓ (aksi) | – | – | – | – | – |
| Laporan masalah | Antrean | ✓ | ✓ | ✓ | S | – | ✓ | – | – | – | – | – |
| Notifikasi | Umpan (bukan tabel) | – | – | ✓ | – | – | ✓ (belum dibaca) | – | – | – | – | – |

Catatan:

- "BE": Rekap stock opname dan mutasi stok (PPIC) belum punya parameter urut di API. Kolom ini tidak diurut di klien karena daftarnya berpaginasi di server dan urut satu halaman menyesatkan.
- Daftar yang dimuat utuh dan dipaginasi di klien (Daftar proyek, Data barang) diurut di klien untuk seluruh daftar.
- Daftar tanpa filter tanggal karena API-nya tidak menerimanya: SPK internal, Penawaran harga, Checklist dokubah, Permintaan barang (aktif hanya bila fitur dihidupkan).
- Roles bukan daftar (matriks izin per peran), jadi tidak ada di tabel. Dashboard memakai `QueueCard` dengan tautan ke daftar penuh.
- Tabel manual yang membuka detail memakai `rowOpen(open)` (`table-styles.ts`): klik atau Enter pada baris, dengan kontrol di dalam baris diabaikan. Isi `DetailSheet` yang hanya berupa pasangan label/nilai memakai `DetailFields` (`src/shared/components/DetailFields.tsx`).

### Pencarian cepat dan scan di mana saja

- Ctrl+K (Cmd+K) atau tombol "Cari…" di top bar membuka `CommandPalette` dari halaman mana pun di `/dashboard`. Hasilnya: "Halaman" (menu yang terlihat oleh pengguna) dan "Barang" (cari kode atau nama, jeda 250 ms, 8 teratas, hanya bila punya `item.view`). Panah naik/turun memilih, Enter membuka, Esc menutup. Saat kosong, palet menampilkan 5 halaman terakhir (localStorage per pengguna).
- Barang dibuka di Data barang dengan `?detail=<id>`: superadmin ke Data barang superadmin, pengguna lain ke Data barang pertama yang terlihat (`itemTargetPath`).
- `GlobalScan` mendengar pemindai barcode/QR di seluruh `/dashboard`: minimal 4 karakter, jeda antar tombol kurang dari 40 ms, diakhiri Enter, dan fokus tidak di kolom isian. Isi QR berupa kode barang, atau URL yang memuat kode. Barang ditemukan membuka detailnya dengan toast; jika tidak, toast galat.
- Halaman yang menangani scan sendiri (Barang masuk, Barang keluar, Stock opname) memanggil `useDisableGlobalScan()` agar pendengar global diam.

### Animasi

CSS saja, tanpa dependensi, dan tidak ada yang bergerak saat halaman dibuka. Kelasnya di `globals.css`; dengan `prefers-reduced-motion` semuanya berhenti dan jadi keadaan statis.

- `useSavedRow` (`src/shared/hooks`): setelah simpan berhasil panggil `flash(id)` dan pasang `rowClass(id)` di baris. Latar `primary-tint` memudar sekali dalam sekitar 2 detik. Dipakai di Barang keluar (tambah dan edit); dilewati bila id tidak tersedia atau baris pindah halaman.
- `check-pop`: tanda centang "Tersimpan" pada hitungan Stock opname.
- `flash-ok` dan `flash-fail`: hasil scan hijau atau merah. Warna bukan satu-satunya penanda: nama barang dengan centang, atau teks galat, tetap tampil.
- `SkeletonRows` (tabel manual) dan `DataTable` menampilkan baris abu-abu pada pemuatan pertama, dengan teks `role="status"` `sr-only` berisi kalimat "Memuat ...". Halaman detail dan form tetap memakai teks.

### Skala teks

- Teks isi memakai `text-sm`. Judul halaman di header `text-xl font-semibold`, judul bagian `text-base font-semibold`, keterangan dan pesan galat kolom `text-xs`, dan angka ringkasan (`StatCard`) `text-2xl font-bold`.
- Header tabel semua `font-medium text-gray-500`, tanpa huruf kapital semua dan tanpa kelas tebal per kolom. Hanya kolom yang sedang diurutkan memakai `text-gray-900 font-semibold` dengan panah. Badge kategori netral (`bg-gray-100 text-gray-700`), teks apa adanya.
- Ukuran dalam `rem`, jadi semuanya ikut pilihan ukuran teks pengguna.

### Ubah cepat di sel tabel

Kolom yang sering diubah satu per satu (misalnya Lokasi di Data barang Gudang) bisa diubah langsung dari selnya, tanpa membuka DetailSheet:

- Sel berupa tombol. Ikon pensil abu-abu kecil (`Pencil`, `h-3.5`) selalu tampil di samping nilai, supaya pengguna tahu sel itu bisa diubah.
- Saat kursor di atas sel: garis putus-putus, latar `primary-tint`, pensil oranye, dan tooltip "Klik untuk mengubah ...".
- Nilai kosong tampil sebagai ajakan oranye "+ Atur ...", bukan tanda strip.
- Klik memanggil `stopPropagation`, jadi tidak ikut membuka DetailSheet baris.
- Tanpa izin, sel berupa teks biasa tanpa pensil.
- Aksi yang sama tetap ada di footer DetailSheet dan, untuk banyak baris, di bar pilihan.

### Keadaan baris tabel

| Keadaan | Kelas |
|---|---|
| Hover | `hover:bg-primary/5` (sudah ada di `TR`) |
| Terpilih (checkbox) | `bg-primary-tint` |
| Terbuka (detail sedang dibuka) | `bg-primary-tint` ditambah garis kiri `shadow-[inset_3px_0_0_var(--primary)]` |
| Diubah (mode edit, belum disimpan) | `bg-amber-50` |

- Zebra hanya untuk baris yang dikelompokkan, seperti transaksi di Barang Keluar (`BarangKeluarTable.tsx`), supaya satu transaksi terbaca satu warna. Tabel biasa tidak memakai zebra.

### Preferensi pengguna

- Menu profil di layout dashboard memuat dua kontrol, `TextSizeControl` dan `DensityControl`. Keduanya memakai `SegmentedControl`: label di atas, segmen sama lebar memenuhi menu, pilihan aktif berlatar putih dengan teks warna utama. Pilihan disimpan per pengguna di `localStorage` dan diterapkan saat dashboard dimuat.
- Ukuran teks: kecil, normal, besar, yaitu teks isi 12, 14, dan 16 px. Disimpan di `textSize:<userId>` dan diterapkan sebagai `font-size` pada `<html>`.
- Kerapatan: Padat, Normal, Lega. Disimpan di `density:<userId>` dan diterapkan lewat `data-density` pada `<html>` (Normal tidak memasang atribut). `globals.css` mengubah `--row-h`, `--cell-x`, dan `--section-gap` untuk tiap tingkat.
- Saat logout, `resetTextSize` dan `resetDensity` mengembalikan tampilan ke bawaan.
- Halaman tidak memakai animasi masuk; animasi hanya untuk overlay dan umpan balik singkat; pengaturan "kurangi gerakan" di perangkat dihormati (aturan `prefers-reduced-motion` di `globals.css`).

### Pola form

- Label di atas input (`LABEL`), input setinggi `h-10` (`INPUT`). Tombol aksi di `FORM_FOOTER`; tombol utama di kanan.
- Seluruh isi form dibungkus `<fieldset disabled={saving}>` supaya kontrol terkunci selama menyimpan.
- Galat form tampil di `FORM_ERROR` dengan `role="alert"` tepat di atas footer. Galat per kolom memakai `FIELD_ERROR`.
- Form baris dokumen: pilih barang, isi qty, lalu Enter menambah baris baru.
- Dokumen dengan banyak baris (mis. permintaan pembelian) menampilkan modal pratinjau sebelum disimpan. Jika server menolak saat konfirmasi, modal tetap terbuka dan galatnya tampil di dalam modal.
- Halaman form dengan banyak isian memanggil `useUnsavedChanges`, dan modal berisi form memakai `FormModal`, supaya isian yang belum disimpan tidak hilang tanpa konfirmasi. Setelah simpan berhasil, panggil `markSaved()` sebelum berpindah halaman.
- Pembuatan dokumen lewat POST (barang keluar, permintaan pembelian, PO) mengirim `Idempotency-Key`: satu kunci per draf, dipakai ulang bila draf yang sama dikirim lagi setelah jaringan gagal, dan diganti saat isian berubah atau setelah berhasil. Tombol kirim nonaktif selama mengirim.
- Detail PO (`DetailPOBarang`) menaruh aksi di `actions` `PageTitle`: Submit (DRAFT), Batalkan (DRAFT, atau ISSUED yang belum menerima barang), dan Tutup sisa PO (PARTIALLY_RECEIVED). Batalkan dan Tutup sisa meminta alasan wajib lewat `AlasanPoDialog`; galat server (mis. 409) tampil di dalam dialog.
- Label dan chip info ditulis tanpa titik dua di belakangnya ("No. Transaksi", bukan "No. Transaksi :").
- Menu ⋯ per baris yang hanya punya satu aksi tampil sebagai tombol ikon kecil dengan tooltip dan `aria-label` sama dengan nama aksi.
- Blok tanda tangan hanya muncul saat cetak (`hidden print:grid`).

### Tombol dan tautan

- Tombol mengubah data, menghasilkan berkas (Cetak, Ekspor, Impor), atau membuka form (Buat, Edit). Pindah ke rekaman atau halaman lain memakai tautan `text-primary` dengan garis bawah saat hover; teksnya nama atau nomor rekaman (PO-055, nomor SPK), bukan "Lihat ..." atau "Klik di sini".
- Satu tombol solid utama per halaman; tombol lain `outline`. Batal, hapus, dan tutup memakai outline merah; merah solid hanya untuk tombol konfirmasi di dialog. Label tombol utama hanya kata kerja (Simpan, Buat, Ekspor).
- Di tabel, kolom pengenal pertama menaut atau membuka detail. Satu aksi baris berupa tombol kecil, lebih dari satu masuk menu ⋯ (`RowActions`); menu tidak mengulang "Lihat detail" bila pengenal sudah membukanya.
- Aksi halaman di kanan atas (`actions` `PageTitle`), aksi form di kanan bawah (`FORM_FOOTER`), batal atau kembali di kiri tombol utama.
- Tetap boleh: "Lihat semua" (kartu antrean dashboard, lonceng notifikasi, `PreviewSummary`), "Lihat" atau "Buka" di kartu ringkasan dan divisi, "Lihat foto", satu tombol panel detail yang membuka halaman penuh, tombol buka-tutup, dan `aria-label` seperti "Lihat rincian X".

### Aturan teks

- Judul memakai huruf besar hanya di awal kalimat (sentence case), mis. "Data lokasi" dan "Ajukan permintaan pembelian".
- Semua label, tombol, dan pesan memakai bahasa Indonesia.
- Konfirmasi yang merusak data memakai `confirmAction` dengan `destructive: true`, bukan `window.confirm`.
- Judul halaman sama dengan label menu di sidebar (sentence case, bahasa Indonesia), tanpa awalan "Kelola", "Data", "Daftar", atau "Manajemen" kecuali label menunya memang memakainya; crumb terakhir selalu sama dengan judul. Dashboard divisi berjudul "Dashboard".
- Deskripsi di bawah judul dihapus bila hanya mengulang judul. Aturan kerja ("Hanya barang lolos QC yang menambah stok") masuk ke `Notice` halaman (tampil lewat "Tampilkan panduan"), atau satu `Notice` singkat bila halaman belum punya panduan.
- Tombol utama berupa kata kerja saja ("Tambah", "Buat", "Impor", "Ekspor", "Cetak") bila halaman hanya menambah satu jenis objek; objek disebut bila ada dua jenis atau lebih.
- Toolbar tidak memuat total ("Total user 5"); jumlah ada di footer paginasi.
- Filter ya/tidak (mis. "Identitas belum lengkap", "Terhapus") ditulis sebagai `YesNoFilter` dengan label singkat di area filter.
- Placeholder pencarian pendek tetapi menyebut yang bisa dicari ("Cari nama atau email"), tanpa titik-titik di akhir, dan kolom cari cukup lebar (`w-72`) supaya tidak terpotong.
- Toast dan pesan sukses: "Tersimpan" untuk simpan biasa; hapus, setujui, dan aksi massal menyebut objek dan jumlah ("3 barang dihapus").
- Label kolom tetap lengkap ("Nama barang"), dan pesan galat tetap lengkap.

## Stock opname dan pemutihan

- Opname bersifat ad hoc: tombol Mulai (izin `stock-opname.open`) memilih cakupan (barang bergerak hari ini, per rak atau kategori, atau semua barang). Beberapa opname boleh berjalan bersamaan.
- Layar hitung (`stock-opname/isi/[id]`) satu halaman: tabel dari md, kartu di bawahnya, dengan Pindai dan Selesai di bar bawah. Hitung buta: stok sistem, selisih, dan nilainya tidak pernah ditampilkan ke Gudang.
- Simpan otomatis per barang saat Enter atau blur. Tiap hitungan membawa `countId` yang dipakai ulang saat mengulang. Isian yang belum tersimpan juga disimpan di `localStorage` (kunci pengguna dan opname) dan dicoba lagi saat jaringan kembali. Hitungan orang lain tidak ditimpa tanpa pilihan (`replace`).
- PPIC memeriksa opname yang dikirim: ringkasan, hanya selisih secara bawaan, Hitung ulang, Buka lagi, dan Setujui. Setujui membuat sekaligus mem-posting pemutihan dengan satu `Idempotency-Key` per percobaan. Daftar pemutihan hanya untuk dilihat; dokumen DRAFT lama masih bisa disetujui.
