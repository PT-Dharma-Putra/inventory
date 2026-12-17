import { Minus, Plus, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import SearchableSelect from '@/shared/components/SearchableSelect';
import JumlahInput from '../JumlahInput';
import { LINE_TABLE, LINE_TD, LINE_TH, LINE_THEAD, LINE_WRAP, LINE_INPUT } from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { MAX_QTY, peringatanJumlahMasuk, sisaSetelahKedatangan, type useFormBarangMasuk } from './useFormBarangMasuk';

type TableForm = Pick<ReturnType<typeof useFormBarangMasuk>,
  'baris' | 'preview' | 'pilihanMaterial' | 'pilihMaterial' | 'patchBaris' | 'hapusBaris' | 'tambahManual'>;

export default function BarisBarangMasukTable({ f }: { f: TableForm }) {
  const adaBaris = f.baris.length > 0;
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  // Pilih material dengan Enter: fokus pindah ke Kedatangan baris itu.
  const fokusKedatangan = (i: number) =>
    tbodyRef.current?.querySelectorAll('tr')[i]?.querySelector<HTMLInputElement>("input[aria-label^='Jumlah Sesuai Kedatangan']")?.focus();
  return (
    <div className={LINE_WRAP}>
      <table className={LINE_TABLE}>
        <thead className={LINE_THEAD}>
          <tr>
            <th scope="col" className={cn(LINE_TH, 'text-center w-10')}>No</th>
            <th scope="col" className={cn(LINE_TH, 'min-w-48 text-left')}>Nama Material</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-24')}>Satuan/Vol</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-24')}>Kode</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-28')}>Rekap Pembelian</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-36')}>Kedatangan</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-28')}>Kekurangan</th>
            {!f.preview && adaBaris && <th scope="col" className={cn(LINE_TH, 'text-center w-10')}><span className="sr-only">Hapus</span></th>}
          </tr>
        </thead>
        <tbody ref={tbodyRef}>
          {f.baris.length === 0 && (
            <tr><td colSpan={7} className={`${LINE_TD} px-4 py-8 text-center text-gray-400`}>
              Belum ada barang. Tekan Scan Barang lalu scan QR barang, atau Input Manual untuk memilih baris PO.
            </td></tr>
          )}
          {f.baris.map((row, index) => {
            const name = row.name || `baris ${index + 1}`;
            const batas = Math.min(row.sisa || MAX_QTY, MAX_QTY);
            const overSisa = Number(row.qtyArrived) > row.sisa;
            const sisaKurang = sisaSetelahKedatangan(row);
            const sudahBertahap = row.purchaseOrderLineId > 0 && row.sisa < Number(row.qtyPurchased || 0);
            return (
              <tr key={row.key} className={overSisa ? 'bg-red-50' : ''}>
                <td className={`${LINE_TD} text-center text-gray-700`}>{index + 1}</td>
                <td className={`${LINE_TD} font-medium text-gray-900`}>
                  {row.manual && !f.preview ? (
                    <SearchableSelect value={row.purchaseOrderLineId ? String(row.purchaseOrderLineId) : ''} onChange={(id) => f.pilihMaterial(row.key, id)}
                      options={f.pilihanMaterial(row)} aria-label={`Nama material ${name}`} placeholder="Pilih material"
                      emptyText="Baris PO tidak ditemukan"
                      autoFocus={!row.purchaseOrderLineId} onPicked={() => fokusKedatangan(index)}
                      className={LINE_INPUT} />
                  ) : row.name}
                  <p className="mt-1 text-xs font-normal text-gray-500">{row.poNumber}{row.noSpk ? ` · ${row.noSpk}` : ''}</p>
                  {overSisa && <p className="mt-1 text-xs font-normal text-red-600">Jumlah melebihi sisa PO ({row.sisa}).</p>}
                </td>
                <td className={`${LINE_TD} text-center text-gray-700`}>{row.unit || '-'}</td>
                <td className={`${LINE_TD} text-center font-mono text-xs text-gray-600`}>{row.code || '-'}</td>
                <td className={`${LINE_TD} text-center`}>
                  <span>{Number(row.qtyPurchased || 0).toLocaleString('id-ID')}</span>
                  {sudahBertahap && (
                    <span className="block text-xs text-gray-500 mt-0.5">Sisa PO: {row.sisa.toLocaleString('id-ID')}</span>
                  )}
                </td>
                <td className={`${LINE_TD} text-center`}>
                  {f.preview ? <span className="font-semibold">{Number(row.qtyArrived).toLocaleString('id-ID')}</span> : (
                    <div className="flex items-center justify-center"
                      onKeyDown={(e) => {
                        if (row.manual && index === f.baris.length - 1 && e.key === 'Enter' && e.target instanceof HTMLInputElement) {
                          e.preventDefault();
                          f.tambahManual();
                        }
                      }}>
                      <button type="button" aria-label={`Kurangi ${name}`} disabled={!!peringatanJumlahMasuk(row.qtyArrived, 'kedatangan') || Number(row.qtyArrived) <= 1}
                        onClick={() => f.patchBaris(row.key, { qtyArrived: String(Number(Math.max((Number(row.qtyArrived) || 0) - 1, 1).toFixed(3))) })}
                        className="p-1 text-gray-500 hover:text-gray-900 disabled:opacity-30"><Minus className="w-4 h-4" /></button>
                      <JumlahInput validate={(value) => peringatanJumlahMasuk(value, 'kedatangan')} placeholder="0" value={row.qtyArrived}
                        aria-label={`Jumlah Sesuai Kedatangan ${name}`}
                        onValueChange={(qtyArrived) => f.patchBaris(row.key, { qtyArrived })}
                        className="w-16 border border-gray-300 rounded-md py-1.5 px-2 text-center text-sm" />
                      <button type="button" aria-label={`Tambah ${name}`} disabled={!!peringatanJumlahMasuk(row.qtyArrived, 'kedatangan') || Number(row.qtyArrived) >= batas}
                        onClick={() => f.patchBaris(row.key, { qtyArrived: String(Number(Math.min((Number(row.qtyArrived) || 0) + 1, batas).toFixed(3))) })}
                        className="p-1 text-gray-500 hover:text-gray-900 disabled:opacity-30"><Plus className="w-4 h-4" /></button>
                    </div>
                  )}
                </td>
                <td className={`${LINE_TD} text-center font-semibold ${sisaKurang === null ? 'text-gray-400' : sisaKurang === 0 ? 'text-emerald-600' : 'text-orange-600'}`}>
                  {sisaKurang === null ? '-' : sisaKurang.toLocaleString('id-ID')}
                </td>
                {!f.preview && <td className={`${LINE_TD} text-center`}>
                  <button type="button" aria-label={`Hapus ${name}`} onClick={() => f.hapusBaris(row.key)} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>}
              </tr>
            );
          })}
        </tbody>
        {f.preview && <tfoot className="bg-gray-50 font-semibold text-gray-900"><tr>
          <td colSpan={4} className={`${LINE_TD} px-2`}>Total</td>
          <td className={`${LINE_TD} text-center`}>{f.baris.reduce((sum, row) => sum + Number(row.qtyPurchased || 0), 0).toLocaleString('id-ID')}</td>
          <td className={`${LINE_TD} text-center`}>{f.baris.reduce((sum, row) => sum + Number(row.qtyArrived), 0).toLocaleString('id-ID')}</td>
          <td className={`${LINE_TD} text-center`}>{f.baris.reduce((sum, row) => sum + (sisaSetelahKedatangan(row) ?? 0), 0).toLocaleString('id-ID')}</td>
        </tr></tfoot>}
      </table>
    </div>
  );
}
