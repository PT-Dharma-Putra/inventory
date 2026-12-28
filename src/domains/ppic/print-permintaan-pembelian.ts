import { todayIso } from '@/domains/inventory/date';
import { COMPANY_LOGO } from '@/shared/lib/company';
import { cetakLaporan } from '@/shared/lib/print-laporan';
import { escapeHtml } from '@/shared/lib/escape-html';

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const BARIS_PER_FORM = 11;

// Tanggal terbit formulir mengikuti tanggal surat (tanggal pengajuan), format MM/YY.
const tanggalTerbit = (iso: string) => {
  const [tahun, bulan] = iso.split('-');
  return tahun && bulan ? `${bulan}/${tahun.slice(-2)}` : '-';
};

const formatTanggalIndonesia = (iso: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return iso || '-';
  const bulan = NAMA_BULAN[Number(match[2]) - 1];
  return bulan ? `${Number(match[3])} ${bulan} ${match[1]}` : iso;
};

const formatQty = (qty: string) => {
  const trimmed = qty.trim();
  if (!trimmed) return '';
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return trimmed;
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(num);
};

const CSS_FORM_PPBB = `
  @page { size: A4 portrait; margin: 6mm; }
  body { margin: 0; padding: 0; background: #fff; color: #111; font-family: "Times New Roman", Times, serif; }
  .ppbb-page { break-after: page; page-break-after: always; }
  .ppbb-page:last-child { break-after: auto; page-break-after: auto; }
  .ppbb-frame { border: 1px solid #111; padding: 3.5mm 4.5mm 4mm; height: 138mm; display: flex; flex-direction: column; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
  .ppbb-kop { display: flex; align-items: flex-start; justify-content: space-between; gap: 3mm; margin-bottom: 2.5mm; }
  .ppbb-logo { width: 13mm; height: 13mm; object-fit: contain; flex: none; margin-left: 3mm; }
  .ppbb-judul { flex: 1; margin: 0.5mm 0 0; text-align: center; font-size: 12.5pt; font-weight: 700; line-height: 1.25; text-transform: uppercase; letter-spacing: 0.2px; }
  table.ppbb-identitas { width: auto; margin: 0; border-collapse: collapse; font-size: 7.5pt; flex: none; }
  table.ppbb-identitas td { border: 1px solid #111; padding: 0.8mm 2mm; text-align: left; vertical-align: middle; white-space: nowrap; }
  table.ppbb-identitas .ppbb-kode { text-align: center; font-weight: 700; line-height: 1.25; padding: 0.8mm 2.5mm; }
  .ppbb-info-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 4mm; margin-bottom: 2.5mm; }
  table.ppbb-info { width: 58%; margin: 0; border-collapse: collapse; font-size: 8pt; border: 1px solid #111; }
  table.ppbb-info td { border: 0; border-bottom: 1px solid #111; padding: 0.6mm 1.5mm; vertical-align: middle; }
  table.ppbb-info tr:last-child td { border-bottom: 0; }
  table.ppbb-info .ppbb-label { width: 34%; font-weight: 700; white-space: nowrap; }
  table.ppbb-periode { width: 30%; margin: 0; border-collapse: collapse; font-size: 8pt; border: 1px solid #111; }
  table.ppbb-periode td { border: 0; padding: 0.6mm 1.5mm; vertical-align: middle; }
  table.ppbb-periode .ppbb-label { width: 36%; font-weight: 700; font-style: italic; white-space: nowrap; }
  table.ppbb-items { width: 100%; margin: 0; border-collapse: collapse; table-layout: fixed; font-size: 7.5pt; }
  table.ppbb-items th, table.ppbb-items td { border: 1px solid #111; padding: 0.7mm 1.2mm; vertical-align: middle; overflow-wrap: anywhere; }
  table.ppbb-items th { background: #e8e8e8; text-align: center; font-weight: 700; }
  table.ppbb-items tbody tr { height: 4.5mm; }
  table.ppbb-items .ppbb-qty { text-align: right; font-weight: 700; white-space: nowrap; }
  table.ppbb-items .ppbb-proyek { font-weight: 700; }
  table.ppbb-ttd { width: 66%; margin: auto 0 0; padding-top: 3mm; border: 0; border-collapse: collapse; font-size: 8.5pt; page-break-inside: avoid; }
  table.ppbb-ttd td { border: 0; text-align: center; vertical-align: top; width: 50%; padding: 0; }
  .ppbb-ttd-space { height: 11mm; }
`;

type PrintHeader = { bagian: string; namaPemohon: string; jabatan: string; tanggalPengajuan: string; periode: string };
type PrintRow = { tanggal?: string; supplier?: string; namaBarang: string; qty: string; satuan: string; proyek: string; keterangan?: string; dikirimTanggal?: string };

export const penyetujuPermintaanPembelian = (bagian: string) => /^gudang(?:\s|$)/i.test(bagian.trim()) ? 'PPIC' : 'Bag. Purchasing';

// Penyetuju yang tercatat di riwayat approval (snapshot saat aksi). Null = belum disetujui.
export type PenyetujuCetak = { nama: string | null; jabatan: string | null } | null;

export function cetakFormPermintaanPembelian(header: PrintHeader, rows: PrintRow[], penyetuju: PenyetujuCetak = null) {
    // Kepala Gudang hanya dipakai bila pemohon tidak diisi sama sekali.
    const jabatanPembuat = header.jabatan || (header.namaPemohon ? '' : 'Kepala Gudang');
    // Tanpa snapshot penyetuju (belum disetujui), tanda tangan kosong dengan label peran.
    const jabatanPenyetuju = penyetuju?.nama ? penyetuju.jabatan || penyetujuPermintaanPembelian(header.bagian) : penyetujuPermintaanPembelian(header.bagian);
    const terbit = tanggalTerbit(header.tanggalPengajuan || todayIso());
    const identitas = { kode: 'PPIC', nomor: '002', revisi: '00', terbit };
    const logoUrl = new URL(COMPANY_LOGO, window.location.origin).href;

    const buatForm = (potongan: PrintRow[], offset: number) => {
      const barisTerisi = potongan.map((row, i) => `<tr>
          <td class="c">${offset + i + 1}</td>
          <td>${row.tanggal ? escapeHtml(formatTanggalIndonesia(row.tanggal)) : ''}</td>
          <td>${row.supplier ? escapeHtml(row.supplier) : ''}</td>
          <td>${row.namaBarang ? escapeHtml(row.namaBarang) : ''}</td>
          <td class="ppbb-qty">${row.qty ? escapeHtml(formatQty(row.qty)) : ''}</td>
          <td class="c">${row.satuan ? escapeHtml(row.satuan) : ''}</td>
          <td class="ppbb-proyek">${row.proyek ? escapeHtml(row.proyek) : ''}</td>
          <td>${row.keterangan ? escapeHtml(row.keterangan) : ''}</td>
          <td>${row.dikirimTanggal ? escapeHtml(formatTanggalIndonesia(row.dikirimTanggal)) : ''}</td>
        </tr>`);
      const jumlahKosong = Math.max(0, BARIS_PER_FORM - barisTerisi.length);
      const barisKosong = Array.from({ length: jumlahKosong }, () => '<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>');

      return `<section class="ppbb-frame">
          <header class="ppbb-kop">
            <img class="ppbb-logo" src="${escapeHtml(logoUrl)}" alt="Logo perusahaan" />
            <h1 class="ppbb-judul">FORM PERMINTAAN PEMBELIAN BAHAN<br />BAKU</h1>
            <table class="ppbb-identitas">
              <tbody>
                <tr><td rowspan="2" class="ppbb-kode">${escapeHtml(identitas.kode)}<br />${escapeHtml(identitas.nomor)}</td><td>Rev : ${escapeHtml(identitas.revisi)}</td></tr>
                <tr><td>Terbit : ${escapeHtml(identitas.terbit)}</td></tr>
              </tbody>
            </table>
          </header>
          <div class="ppbb-info-row">
            <table class="ppbb-info">
              <tbody>
                <tr><td class="ppbb-label">Bagian / Sub Bagian</td><td>: ${escapeHtml(header.bagian || '-')}</td></tr>
                <tr><td class="ppbb-label">Nama</td><td>: ${escapeHtml(header.namaPemohon || '-')}</td></tr>
                <tr><td class="ppbb-label">Jabatan</td><td>: ${escapeHtml(header.jabatan || '-')}</td></tr>
                <tr><td class="ppbb-label">Tanggal Pengajuan</td><td>: ${escapeHtml(formatTanggalIndonesia(header.tanggalPengajuan || ''))}</td></tr>
              </tbody>
            </table>
            <table class="ppbb-periode">
              <tbody>
                <tr><td class="ppbb-label">Periode</td><td>: ${escapeHtml(header.periode.trim())}</td></tr>
              </tbody>
            </table>
          </div>
          <table class="ppbb-items">
            <colgroup><col style="width:4%" /><col style="width:10%" /><col style="width:11%" /><col style="width:28%" /><col style="width:7%" /><col style="width:5%" /><col style="width:12%" /><col style="width:12%" /><col style="width:11%" /></colgroup>
            <thead><tr>
              <th>No</th><th>Tanggal</th><th>Supplier</th><th>Nama Barang</th><th>QTY</th><th>SAT</th><th>Proyek</th><th>Keterangan</th><th>Dikirim Tanggal</th>
            </tr></thead>
            <tbody>${barisTerisi.concat(barisKosong).join('')}</tbody>
          </table>
          <table class="ppbb-ttd">
            <tbody><tr>
              <td>Dibuat<div class="ppbb-ttd-space"></div><div>Kepala Gudang</div></td>
              <td>Disetujui Oleh<div class="ppbb-ttd-space"></div><div>PPIC</div></td>
            </tr></tbody>
          </table>
        </section>`;
    };

    const jumlahLembar = Math.max(1, Math.ceil(rows.length / BARIS_PER_FORM));
    const halaman = Array.from(
      { length: jumlahLembar },
      (_, idx) => `<main class="ppbb-page">${buatForm(rows.slice(idx * BARIS_PER_FORM, (idx + 1) * BARIS_PER_FORM), idx * BARIS_PER_FORM)}</main>`,
    );

    const isi = `<style>${CSS_FORM_PPBB}</style>${halaman.join('')}`;
    return cetakLaporan('Form Permintaan Pembelian Bahan Baku', isi, {
        meta: [
          `Bagian/Sub bagian: ${header.bagian || '-'}`,
          `Nama: ${header.namaPemohon || '-'}  |  Jabatan: ${header.jabatan || '-'}`,
          `Tanggal Pengajuan: ${header.tanggalPengajuan || '-'}`,
          ...(header.periode.trim() ? [`Periode: ${header.periode.trim()}`] : []),
        ],
        label: 'permintaan pembelian',
        landscape: false,
        tampilkanKop: false,
        // Identitas formulir PPIC di kanan atas; tanggal terbit mengikuti tanggal surat.
        identitas,
      });
}
