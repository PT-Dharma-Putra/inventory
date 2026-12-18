import SelectField from './SelectField';

const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const MONTHS = [
  { v: '01', l: 'Januari' }, { v: '02', l: 'Februari' }, { v: '03', l: 'Maret' },
  { v: '04', l: 'April' }, { v: '05', l: 'Mei' }, { v: '06', l: 'Juni' },
  { v: '07', l: 'Juli' }, { v: '08', l: 'Agustus' }, { v: '09', l: 'September' },
  { v: '10', l: 'Oktober' }, { v: '11', l: 'November' }, { v: '12', l: 'Desember' },
];
const YEARS = ['2024', '2025', '2026'];

const MONTH_OPTIONS = MONTHS.map((m) => ({ value: m.v, label: m.l }));
const DAY_OPTIONS = DAYS.map((d) => ({ value: d, label: d }));
const YEAR_OPTIONS = YEARS.map((y) => ({ value: y, label: y }));
const trigger = 'h-9 rounded-lg border-gray-200 bg-white text-gray-700 shadow-sm';

type Props = {
  day: string;
  month: string;
  year: string;
  onDayChange: (v: string) => void;
  onMonthChange: (v: string) => void;
  onYearChange: (v: string) => void;
  onReset: () => void
  className?: string;
  // Set false when the API only filters by month and year (e.g. stock opname).
  showDay?: boolean;
};

export default function DateFilter({ day, month, year, onDayChange, onMonthChange, onYearChange, onReset, className, showDay = true }: Props) {
  return (
    <div className={className ?? 'flex flex-wrap items-center gap-2 px-5 py-3 border-b border-gray-100 bg-white'}>
      {showDay && <SelectField aria-label="Filter tanggal" value={day} onValueChange={onDayChange} options={DAY_OPTIONS} placeholder="Tanggal" className={`${trigger} w-28`} />}
      <SelectField aria-label="Filter bulan" value={month} onValueChange={onMonthChange} options={MONTH_OPTIONS} placeholder="Bulan" className={`${trigger} w-36`} />
      <SelectField aria-label="Filter tahun" value={year} onValueChange={onYearChange} options={YEAR_OPTIONS} placeholder="Tahun" className={`${trigger} w-28`} />

      {((showDay && day) || month || year) && (
        <button type="button" onClick={onReset} className="text-xs text-orange-600 font-bold hover:underline ml-1">
          Semua tanggal
        </button>
      )}
    </div>
  );
}