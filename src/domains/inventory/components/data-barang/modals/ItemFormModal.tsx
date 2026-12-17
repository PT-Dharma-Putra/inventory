import type { FormEvent } from 'react';
import Modal from '@/shared/components/Modal';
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
// ponytail: Satuan/Kategori tetap <select> native (tes ppic memilihnya lewat nilai); pindah ke SelectField bila tes itu ikut diubah.
export default function ItemFormModal({ form, setForm, units, categories, error, saving, onSave, onCancel }: Props) {
  const submit = (e: FormEvent) => { e.preventDefault(); onSave(); };
  return (
    <Modal title="Data barang" onClose={() => { if (!saving) onCancel(); }} size="md">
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
                placeholder="Masukan nama barang"
                className={INPUT}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="item-unit" className={LABEL}>Satuan</label>
                <select id="item-unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={INPUT}>
                  <option value="" disabled>Pilih satuan</option>
                  {units.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="item-category" className={LABEL}>Kategori</label>
                <select id="item-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={INPUT}>
                  <option value="" disabled>Pilih Kategori</option>
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
          </div>

          {error && <div role="alert" className={`${FORM_ERROR} mt-4 mb-0`}>{error}</div>}

          <div className={`${FORM_FOOTER} mt-6`}>
            <Button type="button" onClick={onCancel} variant="outline">Batal</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
