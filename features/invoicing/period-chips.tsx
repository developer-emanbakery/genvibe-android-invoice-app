import { Chip, ChipRow } from '@/components/ui/chip';
import { useToast } from '@/components/ui/toast';

export type Period = 'today' | 'yesterday' | 'custom';

export function PeriodChips({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const toast = useToast();
  return (
    <ChipRow>
      <Chip label="Today" selected={value === 'today'} onPress={() => onChange('today')} />
      <Chip label="Yesterday" selected={value === 'yesterday'} onPress={() => onChange('yesterday')} />
      <Chip
        label="Pick date"
        selected={value === 'custom'}
        onPress={() => {
          onChange('custom');
          toast('Date picker opens here (demo)');
        }}
      />
    </ChipRow>
  );
}
