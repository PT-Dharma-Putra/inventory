import type { ReactNode } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type SelectOption = { value: string; label: string; icon?: ReactNode };

type Props = {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  disabled?: boolean;
  className?: string;
  /** Label di trigger: "Kategori" saat kosong, "Kategori: Lembaran" saat terpilih. */
  prefix?: string;
};

export default function SelectField({ value, onValueChange, options, placeholder, disabled, className, prefix, ...rest }: Props) {
  // An option with value '' acts as "all"; with none, '' shows the placeholder.
  const current = value === '' && !options.some((o) => o.value === '') ? null : value;
  return (
    <Select items={options} value={current} onValueChange={(v) => onValueChange((v as string | null) ?? '')} disabled={disabled}>
      <SelectTrigger aria-label={rest['aria-label']} aria-invalid={rest['aria-invalid']} className={className}>
        {prefix
          ? <span className="truncate">{prefix}{value !== '' && options.some((o) => o.value === value) ? `: ${options.find((o) => o.value === value)!.label}` : ''}</span>
          : <SelectValue placeholder={placeholder} />}
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.icon ? <span className="flex items-center gap-2">{o.icon}{o.label}</span> : o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
