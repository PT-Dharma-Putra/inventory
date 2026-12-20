import { Minus, Plus, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import SearchableSelect from '@/shared/components/SearchableSelect';
import JumlahInput from '../JumlahInput';
import {
  LINE_TABLE, LINE_TD, LINE_TH, LINE_THEAD, LINE_WRAP, LINE_INPUT,
  LINE_CARD_BLOCK, LINE_CARD_CELL, LINE_CARD_HEAD, LINE_CARD_ROW, LINE_CARD_WRAP, TOUCH_BTN, TOUCH_INPUT,
} from '@/shared/components/form-styles';
import { cn } from '@/lib/utils';
import { MAX_ALASAN, MAX_QTY, peringatanJumlahMasuk, peringatanQc, qtyLolos, sisaPoSetelah, type useFormBarangMasuk } from './useFormBarangMasuk';

const angka = (value: number) => value.toLocaleString('id-ID', { maximumFractionDigits: 3 });
const TD = `${LINE_TD} ${LINE_CARD_CELL}`;

type TableForm = Pick<ReturnType<typeof useFormBarangMasuk>,
  'baris' | 'flash' | 'preview' | 'pilihanMaterial' | 'pilihMaterial' | 'patchBaris' | 'hapusBaris' | 'tambahManual'>;

export default function BarisBarangMasukTable({ f }: { f: TableForm }) {
  const adaBaris = f.baris.length > 0;
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  // Pilih material dengan Enter: fokus pindah ke Kedatangan baris itu.
  const fokusKedatangan = (i: number) =>
    tbodyRef.current?.querySelectorAll('tr')[i]?.querySelector<HTMLInputElement>("input[aria-label^='Jumlah Sesuai Kedatangan']")?.focus();
  return (
    <div className={cn(LINE_WRAP, LINE_CARD_WRAP)}>
      <table className={cn(LINE_TABLE, LINE_CARD_BLOCK)}>
        <thead className={cn(LINE_THEAD, LINE_CARD_HEAD)}>
          <tr>
            <th scope="col" className={cn(LINE_TH, 'text-center w-10')}>No</th>
            <th scope="col" className={cn(LINE_TH, 'min-w-40 text-left')}>Nama barang</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-16')}>Satuan/Vol</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-20')}>Kode</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-28')}>Rekap pembelian</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-36')}>Kedatangan</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-24')}>Tidak lolos</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-14')}>Lolos</th>
            <th scope="col" className={cn(LINE_TH, 'text-center min-w-16')}>Sisa PO</th>
            {!f.preview && adaBaris && <th scope="col" className={cn(LINE_TH, 'text-center w-10')}><span className="sr-only">Hapus</span></th>}
          </tr>
        </thead>
        <tbody ref={tbodyRef} className={LINE_CARD_BLOCK}>
          {f.baris.length === 0 && (
            <tr className={LINE_CARD_BLOCK}><td colSpan={9} className={`${LINE_TD} max-md:block max-md:border-0 px-4 py-8 text-center text-gray-400`}>
              Belum ada barang. Muat sisa PO, scan QR barang, atau input manual.
            </td></tr>
          )}
          {f.baris.map((row, index) => {
            const name = row.name || `baris ${index + 1}`;
            const batas = Math.min(row.sisa || MAX_QTY, MAX_QTY);
            const overSisa = Number(row.qtyArrived) > row.sisa;
            const sisaPo = sisaPoSetelah(row);
            const lolos = qtyLolos(row);
            const gagal = Number(row.qtyGagal) || 0;
            const siap = !!row.itemId && !peringatanJumlahMasuk(row.qtyArrived, 'kedatangan');
            const sudahBertahap = row.purchaseOrderLineId > 0 && row.sisa < Number(row.qtyPurchased || 0);
            return (
              <tr key={row.key} className={cn(LINE_CARD_ROW, overSisa && 'bg-red-50', f.flash?.itemId === row.itemId && (f.flash.n % 2 ? 'flash-ok' : 'flash-ok-b'))}>
                <td className={`${LINE_TD} text-center text-gray-700 max-md:hidden`}>{index + 1}</td>
                <td className={`${LINE_TD} font-medium text-gray-800 max-md:block max-md:border-0`}>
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
                <td data-label="Satuan/Vol" className={`${TD} text-center text-gray-700`}>{row.unit || '-'}</td>
                <td data-label="Kode" className={`${TD} text-center font-mono text-xs text-gray-600`}>{row.code || '-'}</td>
                <td data-label="Rekap pembelian" className={`${TD} text-center`}>
                  <span>{Number(row.qtyPurchased || 0).toLocaleString('id-ID')}</span>
                  {sudahBertahap && (
                    <span className="block text-xs text-gray-500 mt-0.5">Sisa sebelumnya: {row.sisa.toLocaleString('id-ID')}</span>
                  )}
                </td>
                <td data-label="Kedatangan" className={`${TD} text-center`}>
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
                        className={cn('p-1 text-gray-500 hover:text-gray-900 disabled:opacity-30', TOUCH_BTN)}><Minus className="w-4 h-4" /></button>
                      <JumlahInput validate={(value) => peringatanJumlahMasuk(value, 'kedatangan')} placeholder="0" value={row.qtyArrived}
                        aria-label={`Jumlah Sesuai Kedatangan ${name}`}
                        onValueChange={(qtyArrived) => f.patchBaris(row.key, { qtyArrived })}
                        className={cn('w-16 border border-gray-300 rounded-md py-1.5 px-2 text-center text-sm max-md:w-20', TOUCH_INPUT)} />
                      <button type="button" aria-label={`Tambah ${name}`} disabled={!!peringatanJumlahMasuk(row.qtyArrived, 'kedatangan') || Number(row.qtyArrived) >= batas}
                        onClick={() => f.patchBaris(row.key, { qtyArrived: String(Number(Math.min((Number(row.qtyArrived) || 0) + 1, batas).toFixed(3))) })}
                        className={cn('p-1 text-gray-500 hover:text-gray-900 disabled:opacity-30', TOUCH_BTN)}><Plus className="w-4 h-4" /></button>
                    </div>
                  )}
                </td>
                <td data-label="Tidak lolos" className={`${TD} text-center max-md:items-start`}>
                  {f.preview ? <span className={cn('font-semibold', gagal > 0 && 'text-red-600')}>
                    {angka(gagal)}{gagal > 0 && <span className="block text-xs font-normal">{row.alasan}</span>}
                  </span> : (
                    <div className="max-md:w-44">
                      <JumlahInput validate={(value) => peringatanQc(value) || (Number(value) > Number(row.qtyArrived) ? 'Melebihi kedatangan.' : '')}
                        placeholder="0" value={row.qtyGagal} disabled={!siap} aria-label={`Tidak lolos ${name}`}
                        onValueChange={(qtyGagal) => f.patchBaris(row.key, { qtyGagal })}
                        className={cn('w-20 border border-gray-300 rounded-md py-1.5 px-2 text-center text-sm disabled:bg-gray-100 max-md:w-full', TOUCH_INPUT)} />
                      {gagal > 0 && (
                        <input type="text" aria-label={`Alasan tidak lolos ${name}`} value={row.alasan} maxLength={MAX_ALASAN} placeholder="Alasan tidak lolos"
                          onChange={(event) => f.patchBaris(row.key, { alasan: event.target.value })} className={cn(LINE_INPUT, 'mt-1 min-w-36', TOUCH_INPUT)} />
                      )}
                    </div>
                  )}
                </td>
                <td data-label="Lolos" className={`${TD} text-center font-semibold`}>{siap ? angka(lolos) : '-'}</td>
                <td data-label="Sisa PO" className={`${TD} text-center font-semibold ${sisaPo === null ? 'text-gray-400' : sisaPo === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {sisaPo === null ? '-' : sisaPo.toLocaleString('id-ID')}
                </td>
                {!f.preview && <td className={`${LINE_TD} text-center max-md:flex max-md:justify-end max-md:border-0`}>
                  <button type="button" aria-label={`Hapus ${name}`} onClick={() => f.hapusBaris(row.key)} className={cn('text-gray-400 hover:text-red-600', TOUCH_BTN)}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>}
              </tr>
            );
          })}
        </tbody>
        {f.preview && <tfoot className={cn('bg-gray-50 font-semibold text-gray-900', LINE_CARD_BLOCK)}><tr className={cn(LINE_CARD_BLOCK, 'max-md:p-2')}>
          <td colSpan={4} className={`${LINE_TD} px-2 max-md:block max-md:border-0`}>Total</td>
          <td data-label="Rekap pembelian" className={`${TD} text-center`}>{angka(f.baris.reduce((sum, row) => sum + Number(row.qtyPurchased || 0), 0))}</td>
          <td data-label="Kedatangan" className={`${TD} text-center`}>{angka(f.baris.reduce((sum, row) => sum + Number(row.qtyArrived), 0))}</td>
          <td data-label="Tidak lolos" className={`${TD} text-center`}>{angka(f.baris.reduce((sum, row) => sum + (Number(row.qtyGagal) || 0), 0))}</td>
          <td data-label="Lolos" className={`${TD} text-center`}>{angka(f.baris.reduce((sum, row) => sum + qtyLolos(row), 0))}</td>
          <td data-label="Sisa PO" className={`${TD} text-center`}>{angka(f.baris.reduce((sum, row) => sum + (sisaPoSetelah(row) ?? 0), 0))}</td>
        </tr></tfoot>}
      </table>
    </div>
  );
}
