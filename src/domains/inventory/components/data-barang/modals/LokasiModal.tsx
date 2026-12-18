import { useRef, type FormEvent } from 'react';
import Modal from '@/shared/components/Modal';
import SearchableSelect from '@/shared/components/SearchableSelect';
import type { Location } from '@/domains/inventory/types';
import { Button } from '@/components/ui/button';
import { FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from '@/shared/components/form-styles';

type Common = {
  locations: Location[];
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
  error: string;
};

function LokasiForm({ locations, value, onChange, onSave, onClose, saving, error, submitLabel, children }: Common & { submitLabel: string; children?: React.ReactNode }) {
  const submit = (e: FormEvent) => { e.preventDefault(); onSave(); };
  const saveRef = useRef<HTMLButtonElement>(null);
  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
        <span className={LABEL}>Lokasi</span>
        <SearchableSelect
          value={value}
          onChange={onChange}
          options={locations.map((loc) => ({ value: String(loc.id), label: loc.code }))}
          placeholder="Pilih Lokasi"
          aria-label="Lokasi"
          emptyText="Lokasi tidak ditemukan"
          autoFocus
          // Setelah memilih, fokus ke Simpan: Enter sekali lagi langsung menyimpan.
          onPicked={() => saveRef.current?.focus()}
          className={INPUT}
        />
        {children}
        {error && <div role="alert" className={`${FORM_ERROR} mt-4 mb-0`}>{error}</div>}
        <div className={`${FORM_FOOTER} mt-6`}>
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button ref={saveRef} type="submit" disabled={saving}>{saving ? 'Menyimpan...' : submitLabel}</Button>
        </div>
      </fieldset>
    </form>
  );
}

// Tambah/edit lokasi satu barang.
export function LokasiModal({ itemName, hasLocation = false, ...common }: Common & { itemName: string; hasLocation?: boolean }) {
  return (
    <Modal title={`${hasLocation ? 'Ubah' : 'Tambah'} lokasi · ${itemName}`} onClose={() => { if (!common.saving) common.onClose(); }}>
      <LokasiForm {...common} submitLabel="Simpan" />
    </Modal>
  );
}

// Atur lokasi sekaligus untuk barang yang dipilih.
export function LokasiBulkModal({ count, withLocation, ...common }: Common & { count: number; withLocation: number }) {
  return (
    <Modal title={`Atur lokasi · ${count} barang`} onClose={() => { if (!common.saving) common.onClose(); }}>
      <LokasiForm {...common} submitLabel={`Simpan ${count} barang`}>
        <p className="mt-2 text-xs text-gray-500">Kode tiap barang dibuat otomatis dari lokasi ini.</p>
        {withLocation > 0 && (
          <div className="mt-4 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg">
            {withLocation} barang sudah punya lokasi. Kodenya akan diganti, label QR lama perlu dicetak ulang.
          </div>
        )}
      </LokasiForm>
    </Modal>
  );
}
