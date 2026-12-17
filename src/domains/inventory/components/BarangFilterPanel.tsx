"use client";

import SelectField from '@/shared/components/SelectField';
import type { ItemFilterParams } from "@/domains/inventory/types";
import { Filter, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';

export type BarangFilters = { category: string; unit: string; supplier: string; location: string; stockEmpty: boolean };
export const emptyBarangFilters: BarangFilters = { category: "", unit: "", supplier: "", location: "", stockEmpty: false };

// supplier/location: "" semua, "none" belum ada, selain itu id
export const toItemFilterParams = (f: BarangFilters): ItemFilterParams => ({
  category: f.category || undefined,
  unit: f.unit || undefined,
  supplierId: f.supplier ? (f.supplier === "none" ? "none" : Number(f.supplier)) : undefined,
  locationId: f.location ? (f.location === "none" ? "none" : Number(f.location)) : undefined,
  stock: f.stockEmpty ? "empty" : undefined,
});

export const countActiveFilters = (f: BarangFilters) => Object.values(f).filter(Boolean).length;

type Props = {
  value: BarangFilters;
  onChange: (next: BarangFilters) => void;
  categories: string[];
  units: string[];
  suppliers: { id: number; name: string }[];
  locations: { id: number; code: string }[];
};

const selectClass = "h-9 w-auto min-w-28 bg-white";

// Filter inline di toolbar: Kategori dan Satuan tampil langsung ("Kategori: Lembaran", ✕ untuk menghapus);
// sisanya (Supplier, Lokasi, Stok kosong) ada di popover "Filter" dengan lencana jumlah yang aktif.
export default function BarangFilterPanel({ value, onChange, categories, units, suppliers, locations }: Props) {
  const set = (patch: Partial<BarangFilters>) => onChange({ ...value, ...patch });
  const clear = (key: 'category' | 'unit', label: string) => (
    <button type="button" onClick={() => set({ [key]: '' })} aria-label={`Hapus filter ${label.toLowerCase()}`} className="inline-flex size-6 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100">
      <X className="size-3.5" />
    </button>
  );
  const inline = (key: 'category' | 'unit', label: string, options: { value: string; label: string }[]) => (
    <div className="inline-flex shrink-0 items-center gap-0.5" key={key}>
      <SelectField aria-label={`Filter ${label.toLowerCase()}`} prefix={label} className={selectClass} value={value[key]} onValueChange={(v) => set({ [key]: v })} options={[{ value: '', label: 'Semua' }, ...options]} />
      {value[key] && clear(key, label)}
    </div>
  );
  const hidden = [value.supplier, value.location, value.stockEmpty].filter(Boolean).length;
  const label = `Filter${hidden > 0 ? ` (${hidden})` : ''}`;
  return (
    <>
      {inline('category', 'Kategori', categories.map((c) => ({ value: c, label: c })))}
      {inline('unit', 'Satuan', units.map((u) => ({ value: u, label: u })))}
      <Popover>
        <PopoverTrigger render={<Button type="button" variant="outline" aria-label={label} className="h-9 shrink-0" />}>
          <Filter className="size-4" />
          Filter
          {hidden > 0 && <span aria-hidden="true" className="ml-0.5 inline-flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{hidden}</span>}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 space-y-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">Supplier
            <SelectField aria-label="Filter supplier" className="h-9 w-full bg-white" value={value.supplier} onValueChange={(v) => set({ supplier: v })} options={[{ value: '', label: 'Semua' }, { value: 'none', label: 'Belum ada supplier' }, ...suppliers.map((x) => ({ value: String(x.id), label: x.name }))]} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">Lokasi
            <SelectField aria-label="Filter lokasi" className="h-9 w-full bg-white" value={value.location} onValueChange={(v) => set({ location: v })} options={[{ value: '', label: 'Semua' }, { value: 'none', label: 'Belum ada lokasi' }, ...locations.map((l) => ({ value: String(l.id), label: l.code }))]} />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={value.stockEmpty} onChange={(e) => set({ stockEmpty: e.target.checked })} /> Stok kosong
          </label>
        </PopoverContent>
      </Popover>
      {countActiveFilters(value) > 0 && (
        <Button type="button" onClick={() => onChange(emptyBarangFilters)} variant="link" className="h-9 shrink-0 text-gray-500">Reset filter</Button>
      )}
    </>
  );
}
