import Modal from '@/shared/components/Modal';
import { decimalOnlyMax } from '@/shared/lib/input';
import type { ItemListRow } from '@/domains/inventory/types';

type Props = {
  item: ItemListRow;
  delta: string;
  setDelta: (value: string) => void;
  reason: string;
  setReason: (value: string) => void;
  error: string;
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
};

// Sesuaikan stok satu barang (Superadmin): perubahan boleh negatif dan wajib ada alasan.
export default function AdjustStokModal({ item, delta, setDelta, reason, setReason, error, saving, onSave, onClose }: Props) {
  return (
    <Modal
      title={`SESUAIKAN STOK · ${item.name}`}
      onClose={onClose}
      footer={
        <button
          onClick={onSave}
          disabled={saving}
          className="px-6 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 shadow-sm shadow-blue-500/20 transition-all text-sm disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : "Simpan"}
        </button>
      }
    >
        <p className="text-sm text-gray-500 mb-6">
          Stok saat ini: <span className="font-bold text-gray-800">{item.stock} {item.unit}</span>
        </p>

        <div className="flex flex-col sm:flex-row gap-6 mb-6">
          <div className="flex-1">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Perubahan Jumlah</label>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={12}
              placeholder="Contoh: 10 atau -5"
              className="w-full border border-gray-200 bg-gray-50/50 rounded-xl py-2.5 px-4 text-gray-700 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200"
              value={delta}
              onChange={(e) => setDelta((e.target.value.startsWith('-') ? '-' : '') + decimalOnlyMax(e.target.value, 3))}
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Alasan</label>
            <input
              type="text"
              placeholder="Contoh: Penerimaan PO-2026-09-001"
              className="w-full border border-gray-200 bg-gray-50/50 rounded-xl py-2.5 px-4 text-gray-700 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200"
              value={reason}
              maxLength={255}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
        )}

    </Modal>
  );
}
