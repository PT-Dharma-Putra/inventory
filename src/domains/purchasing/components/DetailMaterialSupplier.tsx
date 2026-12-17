"use client";

import { TABLE, THEAD, TH, TD, TD_EMPTY, TR, CELL_NUMBER } from '@/shared/components/table-styles';
import { useParams } from 'next/navigation';
import { getItem } from '@/domains/inventory/api';
import { SupplierCell } from '@/domains/inventory/components/data-barang/DataBarangTable';
import { useCan } from '@/domains/auth/user-context';
import { useApiData } from '@/shared/lib/use-api-data';
import { formatSupplierAmount, isSupplierAmount, materialSuppliers, supplierPriceSummary } from '../material-suppliers';
import Notice from '@/shared/components/Notice';
import PageTitle from '@/shared/components/PageTitle';

function MaterialSuppliers({ itemId }: { itemId: number }) {
  const { data: item, loading, error } = useApiData(() => getItem(itemId), `purchasing-material-suppliers:${itemId}`, 'Gagal memuat detail supplier material.');
  if (loading) return <><PageTitle title="Detail supplier material" /><p role="status" className="px-6 py-4 text-sm text-gray-500">Memuat detail supplier material...</p></>;
  if (error) return <><PageTitle title="Detail supplier material" /><p role="alert" className="mx-6 my-4 rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</p></>;
  if (!item) return <><PageTitle title="Detail supplier material" /><p role="alert" className="px-6 py-4">Material tidak ditemukan.</p></>;

  const suppliers = materialSuppliers(item);
  const summary = supplierPriceSummary(suppliers);

  return (
    <>
      <PageTitle title={item.name} description={`${item.code || '-'} · ${item.unit}`} />
      <p className="px-6 py-2 text-sm text-gray-500">Harga rata-rata = total harga supplier ÷ jumlah supplier.</p>
      {suppliers.length > 0 && summary.average === null && <Notice tone="warning" title="Harga sebagian supplier belum tersedia" className="mx-6 mb-4">Harga sebagian supplier belum tersedia. Total dan rata-rata ditampilkan setelah seluruh harga tersedia.</Notice>}
      <div className="overflow-x-auto">
        <table className={TABLE}>
          <caption className="sr-only">Supplier material {item.name}</caption>
          <thead className={THEAD}>
            <tr>
              <th scope="col" className={`${TH} w-16`}>No</th>
              <th scope="col" className={TH}>Supplier</th>
              <th scope="col" className={`${TH} text-right`}>Sisa Stok ({item.unit})</th>
              <th scope="col" className={`${TH} text-right`}>Harga Material (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((supplier, index) => (
              <tr key={supplier.id} className={TR}>
                <td className={`${TD} text-gray-500`}>{index + 1}</td>
                <td className={`${TD} min-w-48`}><SupplierCell name={supplier.name} /></td>
                <td className={`${TD} ${CELL_NUMBER}`}>{isSupplierAmount(supplier.remainingStock) ? supplier.remainingStock.toLocaleString('id-ID') : '-'}</td>
                <td className={`${TD} ${CELL_NUMBER}`}>{formatSupplierAmount(supplier.price)}</td>
              </tr>
            ))}
            {suppliers.length === 0 && <tr><td colSpan={4} className={TD_EMPTY}>Belum ada supplier untuk material ini.</td></tr>}
          </tbody>
          <tfoot className="border-t border-gray-200 text-gray-900">
            <tr><th scope="row" colSpan={3} className="px-4 py-3 text-right">Total Harga Supplier</th><td className="px-4 py-3 text-right font-semibold">{formatSupplierAmount(summary.total)}</td></tr>
            <tr><th scope="row" colSpan={3} className="px-4 py-3 text-right">Jumlah Supplier</th><td className="px-4 py-3 text-right">{suppliers.length}</td></tr>
            <tr><th scope="row" colSpan={3} className="px-4 py-3 text-right">Harga Rata-rata</th><td className="px-4 py-3 text-right font-bold text-primary">{formatSupplierAmount(summary.average)}</td></tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

export default function DetailMaterialSupplier() {
  const { id } = useParams<{ id: string }>();
  const canView = useCan('item.view');
  const itemId = Number(id);
  const validId = /^\d+$/.test(id) && Number.isSafeInteger(itemId) && itemId > 0;

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      {!canView ? <><PageTitle title="Detail supplier material" /><p role="alert" className="px-6 py-4">Anda tidak memiliki izin melihat detail supplier material.</p></> : !validId ? <><PageTitle title="Detail supplier material" /><p role="alert" className="px-6 py-4">ID barang tidak valid.</p></> : <MaterialSuppliers key={itemId} itemId={itemId} />}
    </div>
  );
}
