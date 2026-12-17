import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Tombol Cetak ikon untuk toolbar halaman daftar; teksnya tetap jadi aria-label.
export default function CetakIconButton({ onClick, disabled, label = 'Cetak' }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return (
    <Button type="button" variant="ghost" size="icon-lg" onClick={onClick} disabled={disabled} title={label} aria-label={label}>
      <Printer />
    </Button>
  );
}
