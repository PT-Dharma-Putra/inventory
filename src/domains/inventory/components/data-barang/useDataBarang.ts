import { useEffect, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { getItem, listItemCategories, listItems, listItemUnits, listLocations } from '@/domains/inventory/api';
import type { ItemListRow } from '@/domains/inventory/types';
import { listSuppliers } from '@/domains/purchasing/api';
import { emptyBarangFilters, toItemFilterParams } from '@/domains/inventory/components/BarangFilterPanel';
import { useSort } from '@/shared/components/SortableTh';
import { useApiData } from '@/shared/lib/use-api-data';
import { fetchAllPages, fetchAllPagesResult } from '@/shared/lib/fetch-all';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useSelection } from '@/shared/lib/use-selection';
import { useClientPage } from '@/shared/lib/use-page';
import { usePageSize } from '@/shared/lib/use-page-size';

// Preset dari dashboard: /…/data-barang?filter=<nama>. Disaring di klien dari baris yang sudah dimuat.
export const ITEM_PRESETS = {
  'tanpa-kode': { label: 'Tanpa kode', test: (i: ItemListRow) => !i.code },
  'tanpa-lokasi': { label: 'Tanpa lokasi', test: (i: ItemListRow) => i.locationId === null },
  'tanpa-minimum': { label: 'Tanpa stok minimum', test: (i: ItemListRow) => i.minimumStock == null },
  'tanpa-foto': { label: 'Tanpa foto', test: (i: ItemListRow) => !i.photo },
  'stok-kosong': { label: 'Stok kosong', test: (i: ItemListRow) => i.stock <= 0 },
  'di-bawah-minimum': { label: 'Di bawah stok minimum', test: (i: ItemListRow) => i.minimumStock != null && i.stock < i.minimumStock },
} as const;
export type ItemPreset = keyof typeof ITEM_PRESETS;

// Barang untuk ?detail=<id>: dari baris yang sudah dimuat, atau diambil lewat GET /items/:id bila id tidak ada di sana
// (terfilter, pencarian Ctrl+K, scan).
export function useItemDetail(detailId: number | null, rows: ItemListRow[]) {
  const inRows = detailId === null ? undefined : rows.find((r) => r.id === detailId);
  const [fetched, setFetched] = useState<ItemListRow | null>(null);
  const need = detailId !== null && !inRows;
  useEffect(() => {
    if (!need || detailId === null) return;
    let cancelled = false;
    getItem(detailId).then((it) => !cancelled && setFetched({ ...it, locationCode: null, supplierName: null })).catch(() => {});
    return () => { cancelled = true; };
  }, [need, detailId]);
  return inRows ?? (need && fetched?.id === detailId ? fetched : null);
}

const REFERENCE_CACHE_MS = 60_000;

// Bagian yang sama di layar Data Barang Gudang, PPIC dan Superadmin: data, cari, filter, dan pilihan baris.
// Semua baris terfilter dimuat sekaligus dan dirender dalam satu tabel scroll.
export function useDataBarang({ cacheReferenceLists = false, clientSortKeys = [] }: { cacheReferenceLists?: boolean; clientSortKeys?: readonly string[] } = {}) {
  const { sort, toggle, params } = useSort();
  const sortParams = sort && clientSortKeys.includes(sort.by) ? {} : params;
  const [filters, setFilters] = useState(emptyBarangFilters);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery);

  const filterKey = JSON.stringify([debouncedSearch, filters, sortParams]);
  const { data: loaded, loading, error, reload } = useApiData(
    () => fetchAllPagesResult((page, pageSize) => listItems({ page, pageSize, search: debouncedSearch || undefined, ...toItemFilterParams(filters), ...sortParams })),
    `${filterKey}|all`,
    'Gagal memuat data barang.',
  );
  const urlParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const presetParam = urlParams?.get('filter') ?? '';
  const preset = (presetParam in ITEM_PRESETS ? presetParam : '') as ItemPreset | '';
  const clearPreset = () => {
    const next = new URLSearchParams(urlParams?.toString() ?? '');
    next.delete('filter');
    router.replace(next.toString() ? `${pathname}?${next}` : pathname);
  };
  const allRows = loaded?.rows;
  const dataBarang = !allRows ? [] : preset ? allRows.filter(ITEM_PRESETS[preset].test) : allRows;
  const total = preset ? dataBarang.length : loaded?.total ?? 0;
  const pageSize = usePageSize();
  const { page, setPage, pageRows } = useClientPage(dataBarang, `${filterKey}|${preset}`, pageSize);

  // Pilihan bertahan lintas pencarian/filter; hilang saat layar ditutup.
  const selection = useSelection<ItemListRow>();
  const selected = selection.map;

  // Urutan pemanggilan sama seperti sebelumnya (lokasi, supplier, kategori, satuan). Hanya kategori dan satuan yang boleh di-cache.
  const cacheMs = cacheReferenceLists ? REFERENCE_CACHE_MS : 0;
  // Lokasi dan supplier berpaginasi: ambil semua halaman agar nama dan pilihan lengkap.
  const { data: locationData, error: locationError } = useApiData(() => fetchAllPages((page, pageSize) => listLocations({ page, pageSize })), 'locations', 'Gagal memuat daftar lokasi.');
  const { data: supplierData, error: supplierError } = useApiData(() => fetchAllPages((page, pageSize) => listSuppliers({ page, pageSize })), 'suppliers', 'Gagal memuat daftar supplier.');
  const { data: categoryData } = useApiData(() => listItemCategories(), 'categories', 'Gagal memuat daftar kategori.', cacheMs);
  const { data: unitData } = useApiData(() => listItemUnits(), 'units', 'Gagal memuat daftar satuan.', cacheMs);
  const locations = locationData ?? [];
  const suppliers = supplierData ?? [];
  const categories = (categoryData ?? []).map((c) => c.name);
  const units = (unitData ?? []).map((u) => u.name);

  const supplierName = (id: number | null) => suppliers.find((s) => s.id === id)?.name ?? '-';
  const locationCode = (id: number | null) => (id === null ? '-' : locations.find((loc) => loc.id === id)?.code ?? `#${id}`);

  return {
    sort, toggle, sortParams,
    filters, setFilters,
    searchQuery, setSearchQuery, debouncedSearch,
    dataBarang, total, loaded, pageRows, page, setPage, pageSize, preset, clearPreset, loading, error: error || locationError || supplierError, reload,
    locations, suppliers, categories, units, supplierName, locationCode,
    selected, setSelected: selection.setMap, toggleRow: selection.toggle, toggleAll: () => selection.toggleMany(pageRows),
    clearSelection: selection.clear,
    // Semua baris hasil sudah dimuat, jadi "Pilih semua N hasil" cukup memilih seluruhnya tanpa panggilan baru.
    selectAllResults: () => selection.setMap((prev) => { const next = new Map(prev); dataBarang.forEach((r) => next.set(r.id, r)); return next; }),

    allSelected: selection.allSelected(pageRows), someSelected: pageRows.some((item) => selected.has(item.id)),
  };
}
