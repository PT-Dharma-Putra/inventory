import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type SelectOption = { value: string; label: string };

type Props = {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  'aria-label'?: string;
  disabled?: boolean;
  className?: string;
};

export default function SelectField({ value, onValueChange, options, placeholder, disabled, className, ...rest }: Props) {
  // An option with value '' acts as "all"; with none, '' shows the placeholder.
  const current = value === '' && !options.some((o) => o.value === '') ? null : value;
  return (
    <Select items={options} value={current} onValueChange={(v) => onValueChange((v as string | null) ?? '')} disabled={disabled}>
      <SelectTrigger aria-label={rest['aria-label']} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
