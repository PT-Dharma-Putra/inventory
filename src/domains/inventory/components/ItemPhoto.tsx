"use client";

import React, { useRef, useState } from 'react';
import { Eye, ImageOff, ImagePlus, Loader2, Pencil, Trash2, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { deleteItemPhoto, uploadItemPhoto } from '@/domains/inventory/api';
import { ApiError, fileUrl } from '@/shared/lib/api-client';
import { confirmAction } from '@/shared/components/ConfirmHost';

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

// Ditolak di sisi klien sebelum dikirim; backend tetap memvalidasi ulang.
export function photoError(file: File): string | null {
  if (!PHOTO_TYPES.includes(file.type)) return 'Foto harus berformat JPG, PNG, atau WEBP.';
  if (file.size > PHOTO_MAX_BYTES) return 'Ukuran foto maksimal 10 MB.';
  return null;
}

// Thumbnail mengikuti kerapatan: persegi setinggi baris dikurangi 0,5rem.
const THUMB = { width: 'calc(var(--row-h) - 0.5rem)', height: 'calc(var(--row-h) - 0.5rem)' };

type Props = {
  item: { id: number; name: string; photo?: { thumb: string; display: string } | null };
  // Hanya layar Superadmin dan PPIC yang mengisi ini; divisi lain cuma bisa melihat foto.
  canUpload?: boolean;
  onUploaded?: () => void;
};

// Sel kolom Foto di tabel Data Barang: thumbnail yang bisa diperbesar, plus tombol upload/ganti bila diizinkan.
export default function ItemPhoto({ item, canUpload = false, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const src = item.photo ? fileUrl(item.photo.thumb) : null;
  const displaySrc = item.photo ? fileUrl(item.photo.display) : null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // supaya file yang sama bisa dipilih lagi
    if (!file) return;
    const invalid = photoError(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    setUploading(true);
    setError('');
    try {
      await uploadItemPhoto(item.id, file);
      onUploaded?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!(await confirmAction({ title: 'Hapus foto?', description: `Foto ${item.name} akan dihapus.`, confirmLabel: 'Hapus', destructive: true }))) return;
    setUploading(true);
    setError('');
    try {
      await deleteItemPhoto(item.id);
      onUploaded?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus foto.');
    } finally {
      setUploading(false);
    }
  };

  const pickFile = () => inputRef.current?.click();
  const thumb = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto dilayani oleh host API, bukan aset Next
    <img src={src} alt={`Foto ${item.name}`} loading="lazy" className="w-full h-full object-cover" />
  ) : uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : canUpload ? <ImagePlus className="w-4 h-4" aria-hidden="true" /> : <ImageOff className="w-4 h-4" aria-label={`Belum ada foto ${item.name}`} />;
  const box = `shrink-0 rounded-md overflow-hidden flex items-center justify-center ${src ? 'border border-gray-200 bg-gray-50' : 'border border-dashed border-gray-300 bg-gray-50 text-gray-400'}`;

  return (
    <div className="relative inline-flex">
      {/* Kosong + boleh upload: klik = tambah foto. Ada foto + boleh upload: klik = menu Lihat/Ganti. Tanpa izin: klik = lihat. */}
      {src && canUpload ? (
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`Foto ${item.name}: lihat, ganti, atau hapus`} style={THUMB} className={`${box} hover:ring-2 hover:ring-primary/40`}>{thumb}</DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => setPreview(true)}><Eye className="w-4 h-4" />Lihat foto</DropdownMenuItem>
            <DropdownMenuItem onClick={pickFile} disabled={uploading}><Pencil className="w-4 h-4" />Ganti foto</DropdownMenuItem>
            <DropdownMenuItem onClick={handleDelete} disabled={uploading} className="text-red-600 focus:text-red-600"><Trash2 className="w-4 h-4" />Hapus foto</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : src ? (
        <button type="button" onClick={() => setPreview(true)} title={`Lihat foto ${item.name}`} style={THUMB} className={`${box} hover:ring-2 hover:ring-primary/40`}>{thumb}</button>
      ) : canUpload ? (
        <button type="button" onClick={pickFile} disabled={uploading} title="Tambah foto" aria-label={`Tambah foto ${item.name}`} style={THUMB} className={`${box} hover:border-primary hover:text-primary`}>{thumb}</button>
      ) : (
        <div style={THUMB} className={box} title="Belum ada foto">{thumb}</div>
      )}
      {canUpload && <input ref={inputRef} type="file" accept={PHOTO_TYPES.join(',')} className="hidden" aria-label={`Upload foto ${item.name}`} onChange={handleFile} />}
      {error && <span role="alert" title={error} className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500"><span className="sr-only">{error}</span></span>}

      {preview && displaySrc && (
        <div data-row-click-ignore role="dialog" aria-label={`Foto ${item.name}`} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={() => setPreview(false)}>
          <div className="relative bg-white rounded-2xl p-3 shadow-2xl max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPreview(false)} aria-label="Tutup foto" className="absolute top-2 right-2 w-8 h-8 flex items-center justify-center rounded-full bg-white/90 text-gray-500 hover:text-gray-800 shadow">
              <X className="w-4 h-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element -- foto dilayani oleh host API, bukan aset Next */}
            <img src={displaySrc} alt={`Foto ${item.name}`} loading="lazy" className="w-full max-h-[75vh] object-contain rounded-xl" />
            <p className="mt-2 text-sm font-semibold text-gray-700 text-center whitespace-normal">{item.name}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// Foto besar di panel detail barang. Dengan izin upload: tombol Tambah/Ganti/Hapus foto di bawahnya.
export function ItemPhotoPanel({ item, canUpload = false, onChanged }: Pick<Props, 'item' | 'canUpload'> & { onChanged?: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const src = item.photo ? fileUrl(item.photo.display) : null;
  const run = async (job: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError('');
    try {
      await job();
      onChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  };
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const invalid = photoError(file);
    if (invalid) return setError(invalid);
    void run(() => uploadItemPhoto(item.id, file), 'Gagal mengunggah foto.');
  };
  const remove = async () => {
    if (!(await confirmAction({ title: 'Hapus foto?', description: `Foto ${item.name} akan dihapus.`, confirmLabel: 'Hapus', destructive: true }))) return;
    void run(() => deleteItemPhoto(item.id), 'Gagal menghapus foto.');
  };
  return (
    <div className="mb-4">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto dilayani oleh host API, bukan aset Next
        <img src={src} alt={`Foto ${item.name}`} className="max-h-64 w-full rounded-lg border border-gray-200 bg-gray-50 object-contain" />
      ) : canUpload ? (
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="flex h-32 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-xs text-gray-500 hover:border-primary hover:text-primary">
          {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" aria-hidden="true" />}Tambah foto
        </button>
      ) : (
        <div className="flex h-32 w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-200 bg-gray-50 text-xs text-gray-400">
          <ImageOff className="h-6 w-6" aria-hidden="true" />Belum ada foto
        </div>
      )}
      {canUpload && src && (
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 px-2.5 text-xs text-gray-700 hover:bg-gray-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />}Ganti foto
          </button>
          <button type="button" onClick={remove} disabled={busy} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 px-2.5 text-xs text-red-600 hover:bg-red-50">
            <Trash2 className="h-3.5 w-3.5" />Hapus foto
          </button>
        </div>
      )}
      {canUpload && <input ref={inputRef} type="file" accept={PHOTO_TYPES.join(',')} className="hidden" aria-label={`Upload foto ${item.name}`} onChange={onFile} />}
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
