"use client";

import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { gudangBasePath } from '../base-path';
import { listStockOpname, openStockOpname } from '@/domains/inventory/api';
import type { StockOpnameRow, StockOpnameScope, StockOpnameStatus } from '@/domains/inventory/types';
import { CancelOpnameModal, ProgressBar, opnameScope, opnameStatus, useOpnameFilterOptions } from './stock-opname-common';
import { useCan } from '@/domains/auth/user-context';
import { ApiError } from '@/shared/lib/api-client';
import { randomId } from '@/shared/lib/random-id';
import { useApiData } from '@/shared/lib/use-api-data';
import { usePageSize } from '@/shared/lib/use-page-size';
import { useClampPage, usePage } from '@/shared/lib/use-page';
import { useUrlFilter } from '@/shared/hooks/useUrlFilter';
import { formatDate } from '@/shared/lib/format-date';
import DataTable from '@/shared/components/DataTable';
import DateFilter from '@/shared/components/DateFilter';
import ListToolbar from '@/shared/components/ListToolbar';
import SelectField from '@/shared/components/SelectField';
import FormModal from '@/shared/components/FormModal';
import Pagination from '@/shared/components/Pagination';
import PageTitle from '@/shared/components/PageTitle';
import RowActions from '@/shared/components/RowActions';
import ActionIcon from '@/shared/components/ActionIcon';
import ScrollableTable from '@/shared/components/ScrollableTable';
import StatusBadge from '@/shared/components/StatusBadge';
import { useSort } from '@/shared/components/SortableTh';
import { FORM_ERROR, INPUT, LABEL } from '@/shared/components/form-styles';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STATUSES: StockOpnameStatus[] = ['OPEN', 'SUBMITTED', 'CANCELLED'];
const STATUS_OPTION: Record<StockOpnameStatus, string> = { OPEN: 'Sedang dihitung', SUBMITTED: 'Dikirim ke PPIC', CANCELLED: 'Dibatalkan' };
const SCOPES: { value: StockOpnameScope; title: string; hint: string }[] = [
  { value: 'MOVED_TODAY', title: 'Barang yang bergerak hari ini', hint: 'Barang yang masuk atau keluar hari ini.' },
  { value: 'FILTER', title: 'Per rak atau kategori', hint: 'Pilih rak, kategori, atau keduanya.' },
  { value: 'ALL', title: 'Semua barang', hint: 'Seluruh barang. Butuh waktu lebih lama.' },
];

type Props = { basePath: string; mode: 'gudang' | 'ppic' };

export function StockOpnameList({ basePath, mode }: Props) {
  const router = useRouter();
  const canOpen = useCan('stock-opname.open');
  const canCount = useCan('stock-opname.create') && mode === 'gudang';
  const seesDiff = useCan('stock-reconciliation.create');
  const { sort, toggle, params: sortParams } = useSort();
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useUrlFilter<StockOpnameStatus>('status', STATUSES);
  const [starting, setStarting] = useState(false);
  const [cancelling, setCancelling] = useState<StockOpnameRow | null>(null);

  const filterKey = JSON.stringify([search, month, year, status, sortParams]);
  const pageSize = usePageSize();
  const [page, setPage] = usePage(filterKey);
  const { data, loading, error, reload } = useApiData(
    () => listStockOpname({ page, pageSize, search: search.trim() || undefined, month: month ? Number(month) : undefined, year: year ? Number(year) : undefined, status: status || undefined, ...sortParams }),
    `${filterKey}|${page}`,
    'Gagal memuat data stok opname.',
  );
  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);

  const countHref = (id: number) => `${basePath}/transaksi/stock-opname/isi/${id}`;
  const detailHref = (id: number) => `${basePath}/transaksi/stock-opname/${id}`;
  const open = (row: StockOpnameRow) => router.push(row.status === 'OPEN' && canCount ? countHref(row.id) : detailHref(row.id));
  const cancellable = (row: StockOpnameRow) => canOpen && row.status !== 'CANCELLED' && row.reconciliationId === null;

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <PageTitle title="Stock opname" actions={canOpen ? (
        <Button type="button" size="lg" onClick={() => setStarting(true)} className="flex shrink-0 items-center justify-center gap-2"><Plus className="size-4" /><span>Mulai</span></Button>
      ) : undefined} />

      <div className="list-card">
        <ListToolbar searchValue={search} onSearchChange={setSearch} placeholder="Cari cakupan atau catatan" searchLabel="Cari opname">
          <DateFilter className="flex items-center gap-2" day="" month={month} year={year} onDayChange={() => undefined} onMonthChange={setMonth} onYearChange={setYear} onReset={() => { setMonth(''); setYear(''); }} showDay={false} />
          <SelectField aria-label="Status" prefix="Status" className="h-9 w-auto min-w-28 bg-white" value={status} onValueChange={(v) => setStatus(v as StockOpnameStatus | '')} options={[{ value: '', label: 'Semua' }, ...STATUSES.map((s) => ({ value: s, label: STATUS_OPTION[s] }))]} />
        </ListToolbar>
        <ScrollableTable ariaLabel="Tabel stok opname" reserve={40}>
          <DataTable
            cards
            stickyHeader
            loading={loading}
            empty={error || 'Belum ada stock opname.'}
            rows={rows}
            rowKey={(row) => row.id}
            sort={sort}
            onSort={toggle}
            onRowClick={open}
            columns={[
              { key: 'tanggal', label: 'Tanggal', sortKey: 'createdAt', width: '130px', render: (row) => <span className="font-semibold text-primary">{formatDate(row.createdAt)}</span> },
              { key: 'cakupan', label: 'Cakupan', clamp: true, grow: true, render: (row) => opnameScope(row) },
              { key: 'progres', label: 'Progres', width: '140px', render: (row) => (
                <div className="min-w-24"><span>{row.progress.filled} / {row.progress.total}</span><ProgressBar filled={row.progress.filled} total={row.progress.total} className="mt-1" /></div>
              ) },
              { key: 'dibuat', label: 'Dibuat oleh', sortKey: 'createdBy', render: (row) => row.createdByName ?? '-' },
              { key: 'status', label: 'Status', render: (row) => { const s = opnameStatus(row); return <StatusBadge tone={s.tone}>{s.label}</StatusBadge>; } },
              ...(seesDiff ? [{ key: 'selisih', label: 'Selisih', align: 'right' as const, render: (row: StockOpnameRow) => row.status === 'CANCELLED' ? '-' : `${(row.diffCount ?? 0).toLocaleString('id-ID')} barang` }] : []),
              { key: 'aksi', label: 'Aksi', align: 'center', width: '72px', render: (row) => (
                <RowActions label={`Aksi stok opname ${row.id}`} items={[
                  { key: 'buka', label: row.status === 'OPEN' && canCount ? 'Hitung' : 'Lihat', icon: <ActionIcon action={row.status === 'OPEN' && canCount ? 'edit' : 'detail'} />, onClick: () => open(row) },
                  { key: 'batal', label: 'Batalkan', icon: <ActionIcon action="close" />, onClick: () => setCancelling(row), hidden: !cancellable(row) },
                ]} />
              ) },
            ]}
          />
        </ScrollableTable>
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>

      {starting && <StartOpnameModal onClose={() => setStarting(false)} onStarted={(id) => { setStarting(false); router.push(canCount ? countHref(id) : detailHref(id)); }} />}
      {cancelling && <CancelOpnameModal opname={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); toast.success('Opname dibatalkan.'); reload(); }} />}
    </div>
  );
}

function StartOpnameModal({ onClose, onStarted }: { onClose: () => void; onStarted: (id: number) => void }) {
  const [scope, setScope] = useState<StockOpnameScope>('MOVED_TODAY');
  const [categories, setCategories] = useState<string[]>([]);
  const [racks, setRacks] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const options = useOpnameFilterOptions();
  // Satu kunci per percobaan: dipakai ulang saat mengulang dengan isian yang sama.
  const attempt = useRef({ body: '', key: '' });

  const submit = async () => {
    if (busy) return;
    const input = { scope, notes: notes.trim() || undefined, ...(scope === 'FILTER' ? { categories: categories.length ? categories : undefined, racks: racks.length ? racks : undefined } : {}) };
    if (scope === 'FILTER' && !input.categories && !input.racks) { setError('Pilih minimal satu rak atau kategori.'); return; }
    const body = JSON.stringify(input);
    if (attempt.current.body !== body) attempt.current = { body, key: randomId() };
    setBusy(true);
    setError('');
    try {
      onStarted((await openStockOpname(input, attempt.current.key)).id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memulai stock opname.');
      setBusy(false);
    }
  };
  const toggle = (list: string[], set: (next: string[]) => void, name: string) => set(list.includes(name) ? list.filter((n) => n !== name) : [...list, name]);
  const checks = (title: string, all: string[], list: string[], set: (next: string[]) => void) => (
    <fieldset className="min-w-0 flex-1">
      <legend className="mb-1 text-sm font-medium text-gray-800">{title}</legend>
      <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2">
        {all.map((name) => <label key={name} className="flex min-h-8 items-center gap-2 text-sm pointer-coarse:min-h-11"><input type="checkbox" className="size-4 accent-primary" checked={list.includes(name)} onChange={() => toggle(list, set, name)} />{name}</label>)}
        {all.length === 0 && <p className="text-xs text-gray-400">Tidak ada pilihan.</p>}
      </div>
    </fieldset>
  );

  return (
    <FormModal title="Mulai stock opname" dirtyValue={[scope, categories, racks, notes]} onClose={() => { if (!busy) onClose(); }} footer={(close) => <>
      <Button type="button" variant="outline" disabled={busy} onClick={close}>Batal</Button>
      <Button type="button" disabled={busy} onClick={() => void submit()}>{busy ? 'Memulai...' : 'Mulai'}</Button>
    </>}>
      <div role="radiogroup" aria-label="Cakupan" className="space-y-2">
        {SCOPES.map((s) => (
          <label key={s.value} className={cn('block min-h-14 cursor-pointer rounded-xl border p-3 has-checked:border-primary has-checked:bg-primary-tint', scope === s.value ? 'border-primary' : 'border-gray-200')}>
            <input type="radio" name="scope" value={s.value} checked={scope === s.value} onChange={() => setScope(s.value)} className="sr-only" />
            <span className="block text-sm font-semibold text-gray-900">{s.title}</span>
            <span className="block text-xs text-gray-500">{s.hint}</span>
          </label>
        ))}
      </div>
      {scope === 'FILTER' && <div className="mt-3 flex flex-col gap-3 sm:flex-row">{checks('Rak', options.racks, racks, setRacks)}{checks('Kategori', options.categories, categories, setCategories)}</div>}
      <label className={`${LABEL} mt-3`}>Catatan (boleh kosong)
        <input type="text" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${INPUT} mt-1.5`} />
      </label>
      {error && <p role="alert" className={`${FORM_ERROR} mt-3`}>{error}</p>}
    </FormModal>
  );
}

export default function StockOpnameMasterGudang() {
  return <StockOpnameList basePath={gudangBasePath(usePathname())} mode="gudang" />;
}
