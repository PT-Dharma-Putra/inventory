import PilihJenisBarangKeluarModal from "./PilihJenisBarangKeluarModal";
import { FileUp, Filter, Plus, Printer, Search } from "lucide-react";
import DateFilter from "@/shared/components/DateFilter";
import type { ModeKeluar } from "./types";
import { Button } from '@/components/ui/button';
import ColumnChooser from '@/shared/components/ColumnChooser';

type Props = {
  searchQuery: string;
  onSearch: (value: string) => void;
  printing: boolean;
  printDisabled: boolean;
  onPrint: () => void;
  canCreate: boolean;
  pilihJenis: boolean;
  onPilihJenis: (open: boolean) => void;
  onOpenForm: (mode: ModeKeluar) => void;
  canExport: boolean;
  downloading: boolean;
  exportDisabled: boolean;
  onExport: () => void;
  showFilter: boolean;
  onToggleFilter: () => void;
  day: string;
  month: string;
  year: string;
  onDayChange: (value: string) => void;
  onMonthChange: (value: string) => void;
  onYearChange: (value: string) => void;
  onResetFilter: () => void;
  tableId?: string;
};

export default function BarangKeluarToolbar(p: Props) {
  const openForm = (mode: ModeKeluar) => {
    p.onPilihJenis(false);
    p.onOpenForm(mode);
  };
  const activeDateFilters = [p.day, p.month, p.year].filter(Boolean).length;
  const exportLabel = p.downloading ? "Mengekspor..." : "Ekspor";
  const filterLabel = `Filter${activeDateFilters > 0 ? ` (${activeDateFilters})` : ""}`;
  return (
    <>
      <div className="px-6 py-3 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-gray-400" />
          </div>
          <input
            id="barang-keluar-cari"
            type="text"
            value={p.searchQuery}
            maxLength={100}
            onChange={(e) => p.onSearch(e.target.value)}
            placeholder="Cari SPK, client, atau barang"
            aria-label="Cari barang keluar"
            className="block w-full pl-10 pr-3 h-9 py-1.5 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary sm:text-sm transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end">
          {p.tableId && <ColumnChooser tableId={p.tableId} />}
          <Button type="button" variant="outline" size="lg" onClick={p.onPrint} disabled={p.printDisabled}>
            <Printer className="w-4 h-4" />
            <span>{p.printing ? "Menyiapkan cetak..." : "Cetak"}</span>
          </Button>
          {p.canCreate && (
            <Button type="button" size="lg" onClick={() => p.onPilihJenis(true)}>
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </Button>
          )}

          {p.canExport && (
            <Button type="button" variant="ghost" size="icon-lg" onClick={p.onExport} disabled={p.exportDisabled} aria-label={exportLabel} title={exportLabel}>
              <FileUp className="h-4 w-4" />
            </Button>
          )}

          <button
            type="button"
            onClick={p.onToggleFilter}
            aria-expanded={p.showFilter}
            aria-label={filterLabel}
            title={filterLabel}
            className={`relative inline-flex size-9 items-center justify-center rounded-lg transition-colors ${p.showFilter || activeDateFilters > 0
              ? "bg-primary-tint text-primary"
              : "text-gray-600 hover:bg-gray-100"
              }`}
          >
            <Filter className="w-4 h-4" />
            {activeDateFilters > 0 && <span aria-hidden="true" className="absolute right-1 top-1 size-2 rounded-full bg-primary" />}
          </button>
        </div>
      </div>

      {p.canCreate && p.pilihJenis && (
        <PilihJenisBarangKeluarModal onClose={() => p.onPilihJenis(false)} onSelect={openForm} />
      )}

      {p.showFilter && (
        <DateFilter
          day={p.day}
          month={p.month}
          year={p.year}
          onDayChange={p.onDayChange}
          onMonthChange={p.onMonthChange}
          onYearChange={p.onYearChange}
          onReset={p.onResetFilter}
        />
      )}
    </>
  );
}
