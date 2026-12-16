import { Chip, ChipRow } from '@/components/ui/chip';

export type Period = 'today' | 'yesterday' | 'all';

export function PeriodChips({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <ChipRow>
      <Chip label="Today" selected={value === 'today'} onPress={() => onChange('today')} />
      <Chip label="Yesterday" selected={value === 'yesterday'} onPress={() => onChange('yesterday')} />
      <Chip label="All" selected={value === 'all'} onPress={() => onChange('all')} />
    </ChipRow>
  );
}
