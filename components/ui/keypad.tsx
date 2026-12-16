import { StyleSheet, Text, View } from 'react-native';
import { Delete } from 'lucide-react-native';
import { colors, radii, tabular, type } from '@/constants/theme';
import type { KeypadKey } from '@/features/invoicing/keypad';
import { PressableScale } from './pressable-scale';

const KEY_H = 64;
const GAP = 5;

interface KeyProps {
  keyId: KeypadKey;
  label?: string;
  onKey: (key: KeypadKey) => void;
  a11y: string;
}

function Key({ keyId, label, onKey, a11y }: KeyProps) {
  return (
    <PressableScale
      haptic
      scaleTo={0.95}
      onPress={() => onKey(keyId)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.key, styles.keyDefault]}
    >
      {keyId === 'back' ? (
        <Delete size={26} color={colors.ink} strokeWidth={1.4} />
      ) : (
        <Text style={[type.keypad, tabular, styles.keyLabel]}>{label ?? keyId}</Text>
      )}
    </PressableScale>
  );
}

/** Uniform 3-column numeric grid. Confirmation and cancellation live below the grid. */
export function Keypad({ onKey, decimalEnabled }: { onKey: (key: KeypadKey) => void; decimalEnabled: boolean }) {
  const digit = (d: KeypadKey) => (
    <View style={styles.cell} key={d}>
      <Key keyId={d} onKey={onKey} a11y={d} />
    </View>
  );
  const control = (keyId: KeypadKey, a11y: string) => (
    <View style={styles.cell} key={keyId}>
      <Key keyId={keyId} onKey={onKey} a11y={a11y} />
    </View>
  );

  return (
    <View style={styles.pad}>
      <View style={styles.row}>
        {digit('1')}
        {digit('2')}
        {digit('3')}
      </View>
      <View style={styles.row}>
        {digit('4')}
        {digit('5')}
        {digit('6')}
      </View>
      <View style={styles.row}>
        {digit('7')}
        {digit('8')}
        {digit('9')}
      </View>
      <View style={styles.row}>
        {decimalEnabled ? (
          control('.', 'Decimal point')
        ) : (
          <View key="decimal-spacer" style={styles.cell} accessible={false} />
        )}
        {digit('0')}
        {control('back', 'Backspace')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { marginHorizontal: -GAP },
  row: { flexDirection: 'row', marginBottom: GAP * 2 },
  cell: { width: '33.3333%', padding: GAP },
  key: { height: KEY_H, borderRadius: radii.key, alignItems: 'center', justifyContent: 'center' },
  keyDefault: { backgroundColor: colors.mist },
  keyLabel: { color: colors.ink, fontSize: 28, lineHeight: 34 },
});
