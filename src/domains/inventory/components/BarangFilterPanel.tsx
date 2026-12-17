"use client";

import SelectField from '@/shared/components/SelectField';
import type { ItemFilterParams } from "@/domains/inventory/types";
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

const selectClass = "min-w-36 h-9 bg-white";

export default function BarangFilterPanel({ value, onChange, categories, units, suppliers, locations }: Props) {
  const set = (patch: Partial<BarangFilters>) => onChange({ ...value, ...patch });
  return (
    <div className="px-5 py-4 border-b border-gray-100 bg-white flex flex-wrap items-end gap-3" role="group" aria-label="Filter barang">
      <label className="text-xs font-semibold text-gray-500 flex flex-col gap-1">Kategori
        <SelectField aria-label="Filter kategori" className={selectClass} value={value.category} onValueChange={(v) => set({ category: v })} options={[{ value: '', label: 'Semua' }, ...categories.map((c) => ({ value: c, label: c }))]} />
      </label>
      <label className="text-xs font-semibold text-gray-500 flex flex-col gap-1">Satuan
        <SelectField aria-label="Filter satuan" className={selectClass} value={value.unit} onValueChange={(v) => set({ unit: v })} options={[{ value: '', label: 'Semua' }, ...units.map((u) => ({ value: u, label: u }))]} />
      </label>
      <label className="text-xs font-semibold text-gray-500 flex flex-col gap-1">Supplier
        <SelectField aria-label="Filter supplier" className={selectClass} value={value.supplier} onValueChange={(v) => set({ supplier: v })} options={[{ value: '', label: 'Semua' }, { value: 'none', label: 'Belum ada supplier' }, ...suppliers.map((x) => ({ value: String(x.id), label: x.name }))]} />
      </label>
      <label className="text-xs font-semibold text-gray-500 flex flex-col gap-1">Lokasi
        <SelectField aria-label="Filter lokasi" className={selectClass} value={value.location} onValueChange={(v) => set({ location: v })} options={[{ value: '', label: 'Semua' }, { value: 'none', label: 'Belum ada lokasi' }, ...locations.map((l) => ({ value: String(l.id), label: l.code }))]} />
      </label>
      <label className="flex items-center gap-2 text-sm text-gray-600 pb-2">
        <input type="checkbox" checked={value.stockEmpty} onChange={(e) => set({ stockEmpty: e.target.checked })} /> Stok kosong
      </label>
      {countActiveFilters(value) > 0 && (
        <Button type="button" onClick={() => onChange(emptyBarangFilters)} variant="link" className="pb-2 text-gray-500">Reset filter</Button>
      )}
    </div>
  );
}
