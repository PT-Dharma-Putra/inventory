import Modal from '@/shared/components/Modal';
import type { Location } from '@/domains/inventory/types';

type Common = {
  locations: Location[];
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
  error: string;
};

// Tambah/edit lokasi satu barang.
export function LokasiModal({ itemName, ...common }: Common & { itemName: string }) {
  const { locations, value, onChange, onSave, onClose, saving, error } = common;
  return (
    <Modal
      title={`TAMBAH LOKASI · ${itemName}`}
      onClose={onClose}
      footer={
        <button
          onClick={onSave}
          disabled={saving}
          className="px-6 py-2.5 bg-[#FF8A00] text-white font-medium rounded-xl hover:bg-[#E67A00] shadow-sm shadow-[#FF8A00]/20 transition-all text-sm disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : "Simpan"}
        </button>
      }
    >
        <div className="flex flex-col sm:flex-row gap-6 mb-6">
          <div className="flex-1">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Lokasi</label>
            <select
              className="w-full border border-gray-200 bg-gray-50/50 rounded-xl py-2.5 pl-4 pr-10 text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-[#FF8A00] focus:bg-white appearance-none text-sm transition-all duration-200"
              value={value}
              onChange={(e) => onChange(e.target.value)}
            >
              <option value="" disabled>Pilih Lokasi</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>{loc.code}</option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

    </Modal>
  );
}

// Atur lokasi sekaligus untuk barang yang dipilih.
export function LokasiBulkModal({ count, withLocation, ...common }: Common & { count: number; withLocation: number }) {
  const { locations, value, onChange, onSave, onClose, saving, error } = common;
  return (
    <Modal
      title={`ATUR LOKASI · ${count} BARANG`}
      onClose={onClose}
      footer={
        <button
          onClick={onSave}
          disabled={saving}
          className="px-6 py-2.5 bg-[#FF8A00] text-white font-medium rounded-xl hover:bg-[#E67A00] shadow-sm transition-all text-sm disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : `Simpan ${count} barang`}
        </button>
      }
    >
        <label htmlFor="bulk-lokasi" className="block text-sm font-semibold text-gray-700 mb-2">Lokasi</label>
        <select
          id="bulk-lokasi"
          className="w-full border border-gray-200 bg-gray-50/50 rounded-xl py-2.5 pl-4 pr-10 text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#FF8A00]/20 focus:border-[#FF8A00] focus:bg-white text-sm mb-3"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="" disabled>Pilih Lokasi</option>
          {locations.map((loc) => (
            <option key={loc.id} value={loc.id}>{loc.code}</option>
          ))}
        </select>
        <p className="text-xs text-gray-500 mb-4">Kode tiap barang dibuat otomatis dari lokasi ini.</p>
        {withLocation > 0 && (
          <div className="mb-4 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg">
            {withLocation} barang sudah punya lokasi. Kodenya akan diganti, label QR lama perlu dicetak ulang.
          </div>
        )}
        {error && <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>}
    </Modal>
  );
}
