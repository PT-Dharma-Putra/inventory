"use client";

import DatePicker from '@/shared/components/DatePicker';
import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useCan } from '@/domains/auth/user-context';
import { getItemReceipts } from '@/domains/inventory/api';
import { useApiData } from '@/shared/lib/use-api-data';
import SelectField from '@/shared/components/SelectField';
import ListToolbar from '@/shared/components/ListToolbar';
import { SupplierCell } from './DataBarangTable';
import { formatDate } from '@/shared/lib/format-date';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TABLE, TD, TD_EMPTY, TH, THEAD, TR, CELL_NUMBER } from '@/shared/components/table-styles';
import PageTitle from '@/shared/components/PageTitle';

const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

function ReceiptDetail({ itemId }: { itemId: number }) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [supplier, setSupplier] = useState('');
  const hasFilter = !!(startDate || endDate || supplier);
  const { data, loading, error } = useApiData(() => getItemReceipts(itemId), `item-receipt-detail:${itemId}`, 'Gagal memuat detail barang.');
  if (loading) return <><PageTitle title="Detail barang" /><p role="status" className="px-6 py-4 text-sm text-gray-500">Memuat detail barang...</p></>;
  if (error) return <><PageTitle title="Detail barang" /><p role="alert" className="mx-6 my-4 rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</p></>;
  if (!data) return <><PageTitle title="Detail barang" /><p role="alert" className="px-6 py-4">Barang tidak ditemukan.</p></>;
  const { item, stockValue } = data;
  const supplierOptions = [...new Set(data.receipts.flatMap((receipt) => receipt.supplierName ?? []))].map((name) => ({ value: name, label: name }));
  const receipts = data.receipts.filter((receipt) => (!startDate || receipt.date >= startDate) && (!endDate || receipt.date <= endDate) && (!supplier || receipt.supplierName === supplier));

  return (
    <>
      <PageTitle title={item.name} description={`${item.code || '-'} · ${item.unit}`} />
      <ListToolbar>
        <div role="group" aria-label="Filter penerimaan barang" className="flex flex-wrap items-center gap-2">
          <DatePicker aria-label="Dari tanggal" placeholder="Dari tanggal" value={startDate} onChange={setStartDate} />
          <DatePicker aria-label="Sampai tanggal" placeholder="Sampai tanggal" value={endDate} onChange={setEndDate} />
          <SelectField aria-label="Filter supplier" value={supplier} onValueChange={setSupplier} options={[{ value: '', label: 'Semua supplier' }, ...supplierOptions]} placeholder="Semua supplier" className="h-9 w-auto min-w-44 rounded-lg border-gray-200 bg-white text-gray-700 shadow-sm" />
          {hasFilter && <Button type="button" onClick={() => { setStartDate(''); setEndDate(''); setSupplier(''); }} variant="link">Reset filter</Button>}
        </div>
      </ListToolbar>
      <div className="overflow-x-auto">
        <table className={cn(TABLE, 'whitespace-nowrap')}>
          <caption className="sr-only">Riwayat penerimaan {item.name}</caption>
          <thead className={THEAD}>
            <tr>
              <th scope="col" className={TH}>Tanggal masuk</th>
              <th scope="col" className={cn(TH, CELL_NUMBER)}>Jumlah</th>
              <th scope="col" className={cn(TH, CELL_NUMBER)}>Sisa stok</th>
              <th scope="col" className={cn(TH, CELL_NUMBER)}>Harga per satuan</th>
              <th scope="col" className={cn(TH, CELL_NUMBER)}>Nilai stok</th>
              <th scope="col" className={cn(TH, 'w-full')}>Supplier</th>
            </tr>
          </thead>
          <tbody>
            {receipts.length === 0 && <tr><td colSpan={6} className={TD_EMPTY}>{hasFilter ? 'Tidak ada penerimaan yang sesuai filter.' : 'Belum ada riwayat penerimaan barang.'}</td></tr>}
            {receipts.map((receipt) => (
              <tr key={receipt.id} className={TR}>
                <td className={TD}>{formatDate(receipt.date)}</td>
                <td className={cn(TD, CELL_NUMBER)}>{receipt.qty} {item.unit}</td>
                <td className={cn(TD, CELL_NUMBER)}>{receipt.remainingQty} {item.unit}</td>
                <td className={cn(TD, CELL_NUMBER)}>{rupiah.format(receipt.unitPrice)}</td>
                <td className={cn(TD, CELL_NUMBER)}>{rupiah.format(receipt.remainingQty * receipt.unitPrice)}</td>
                <td className={TD}>{receipt.supplierName ? <SupplierCell name={receipt.supplierName} /> : <span className="text-gray-400">–</span>}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-gray-200">
            <tr className="h-(--row-h)">
              <th scope="row" colSpan={4} className="px-(--cell-x) py-2 text-right text-sm font-normal text-gray-500">Total nilai stok{hasFilter && <span className="block text-xs">Seluruh penerimaan</span>}</th>
              <td className={cn(TD, CELL_NUMBER, 'text-gray-800')}>{rupiah.format(stockValue)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

export default function ItemReceiptDetail() {
  const { id } = useParams<{ id: string }>();
  const canView = useCan('item.view');
  const itemId = Number(id);
  const validId = /^\d+$/.test(id) && Number.isSafeInteger(itemId) && itemId > 0;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      {!canView ? <><PageTitle title="Detail barang" /><p role="alert" className="px-6 py-4">Anda tidak memiliki izin melihat detail barang.</p></> : !validId ? <><PageTitle title="Detail barang" /><p role="alert" className="px-6 py-4">ID barang tidak valid.</p></> : <ReceiptDetail key={itemId} itemId={itemId} />}
    </div>
  );
}
