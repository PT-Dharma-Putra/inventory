import type { FormEvent } from 'react';
import FormModal from '@/shared/components/FormModal';
import SelectField from '@/shared/components/SelectField';
import { Button } from '@/components/ui/button';
import { FORM_ERROR, FORM_FOOTER, INPUT, LABEL } from '@/shared/components/form-styles';

export type ItemForm = { name: string; unit: string; category: string };

type Props = {
  form: ItemForm;
  setForm: (next: ItemForm) => void;
  units: string[];
  categories: string[];
  error: string;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
};

// Form tambah/edit barang (PPIC).
export default function ItemFormModal({ form, setForm, units, categories, error, saving, onSave, onCancel }: Props) {
  const submit = (e: FormEvent) => { e.preventDefault(); onSave(); };
  return (
    <FormModal title="Data barang" dirtyValue={form} onClose={() => { if (!saving) onCancel(); }} size="md">{(requestClose) => (
      <form onSubmit={submit} noValidate>
        <fieldset disabled={saving} className="min-w-0 border-0 p-0 m-0">
          <div className="space-y-4">
            <div>
              <label htmlFor="item-name" className={LABEL}>Nama</label>
              <input
                id="item-name"
                type="text"
                value={form.name}
                maxLength={191}
                autoFocus
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Masukkan nama barang"
                className={INPUT}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className={LABEL}>Satuan</div>
                <SelectField aria-label="Satuan" value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })} options={units.map((u) => ({ value: u, label: u }))} placeholder="Pilih satuan" className="w-full" />
              </div>
              <div>
                <div className={LABEL}>Kategori</div>
                <SelectField aria-label="Kategori" value={form.category} onValueChange={(v) => setForm({ ...form, category: v })} options={categories.map((c) => ({ value: c, label: c }))} placeholder="Pilih kategori" className="w-full" />
              </div>
            </div>
          </div>

          {error && <div role="alert" className={`${FORM_ERROR} mt-4 mb-0`}>{error}</div>}

          <div className={`${FORM_FOOTER} mt-6`}>
            <Button type="button" onClick={requestClose} variant="outline">Batal</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button>
          </div>
        </fieldset>
      </form>
    )}</FormModal>
  );
}
