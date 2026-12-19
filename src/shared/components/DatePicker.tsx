import { useState } from 'react';
import { format, parse } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { CalendarIcon } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const FMT = 'yyyy-MM-dd';
const toDate = (s?: string) => (s ? parse(s, FMT, new Date()) : undefined);

type Props = {
  /** 'yyyy-MM-dd' or '' */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  'aria-label'?: string;
  /** 'yyyy-MM-dd' bounds, inclusive */
  min?: string;
  max?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
};

export default function DatePicker({ value, onChange, placeholder = 'Pilih tanggal', min, max, disabled, id, className, ...rest }: Props) {
  const [open, setOpen] = useState(false);
  const selected = toDate(value);
  const from = toDate(min);
  const to = toDate(max);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        value={value}
        disabled={disabled}
        aria-label={rest['aria-label']}
        className={cn(
          'flex h-9 pointer-coarse:h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 text-base md:text-sm text-gray-700 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50',
          !selected && 'text-gray-400',
          className,
        )}
      >
        <CalendarIcon className="h-4 w-4 text-gray-400" />
        <span>{selected ? format(selected, 'dd MMM yyyy', { locale: localeId }) : placeholder}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={localeId}
          selected={selected}
          defaultMonth={selected ?? from ?? to}
          disabled={[...(from ? [{ before: from }] : []), ...(to ? [{ after: to }] : [])]}
          onSelect={(d) => { onChange(d ? format(d, FMT) : ''); setOpen(false); }}
        />
        {value && (
          <button type="button" onClick={() => { onChange(''); setOpen(false); }} className="w-full border-t border-gray-100 py-1.5 text-xs font-bold text-primary hover:bg-gray-50">
            Hapus
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
