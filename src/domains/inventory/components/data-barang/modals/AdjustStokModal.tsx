import type { FormEvent } from 'react';
import FormModal from '@/shared/components/FormModal';
import { decimalOnlyMax } from '@/shared/lib/input';
import type { ItemListRow } from '@/domains/inventory/types';
import { Button } from '@/components/ui/button';
import { FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from '@/shared/components/form-styles';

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
  const submit = (e: FormEvent) => { e.preventDefault(); onSave(); };
  return (
    <FormModal title={`Sesuaikan stok · ${item.name}`} dirtyValue={{ delta, reason }} onClose={() => { if (!saving) onClose(); }}>{(requestClose) => (
      <form onSubmit={submit} noValidate>
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          <p className="text-sm text-gray-500 mb-4">
            Stok saat ini: <span className="font-semibold text-gray-800">{item.stock} {item.unit}</span>
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="adjust-delta" className={LABEL}>Perubahan jumlah</label>
              <input
                id="adjust-delta"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                maxLength={12}
                placeholder="Contoh: 10 atau -5"
                className={INPUT}
                value={delta}
                onChange={(e) => setDelta((e.target.value.startsWith('-') ? '-' : '') + decimalOnlyMax(e.target.value, 3))}
              />
            </div>
            <div>
              <label htmlFor="adjust-reason" className={LABEL}>Alasan</label>
              <input
                id="adjust-reason"
                type="text"
                placeholder="Contoh: Penerimaan PO-2026-09-001"
                className={INPUT}
                value={reason}
                maxLength={255}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          </div>

          {error && <div role="alert" className={`${FORM_ERROR} mt-4 mb-0`}>{error}</div>}

          <div className={`${FORM_FOOTER} mt-6`}>
            <Button type="button" variant="outline" onClick={requestClose}>Batal</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button>
          </div>
        </fieldset>
      </form>
    )}</FormModal>
  );
}
