// shared/components/Tombol.tsx
import { FileUp, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

type ButtonProps = { onClick: () => void; disabled?: boolean; label?: string; iconOnly?: boolean };

export function ExportExcellButton({ onClick, disabled, label = 'Ekspor Excel', iconOnly }: ButtonProps) {
  if (iconOnly) {
    return (
      <Button type="button" variant="outline" size="lg" onClick={onClick} disabled={disabled} title={label} aria-label={label}>
        <FileUp />
        Ekspor
      </Button>
    );
  }
  return (
    <Button type="button" variant="outline" size="lg" onClick={onClick} disabled={disabled} title={label}>
      <FileUp />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}

export function PrintPdfButton({ onClick, disabled, label = 'Cetak', iconOnly }: ButtonProps) {
  if (iconOnly) {
    return (
      <Button type="button" variant="outline" size="lg" onClick={onClick} disabled={disabled} title={label} aria-label={label}>
        <Printer />
        {label}
      </Button>
    );
  }
  return (
    <Button type="button" variant="outline" size="lg" onClick={onClick} disabled={disabled} title={label}>
      <Printer />
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
