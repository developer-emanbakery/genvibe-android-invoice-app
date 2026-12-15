import { StyleSheet, Text, View } from 'react-native';
import { Delete } from 'lucide-react-native';
import { colors, radii, tabular, type } from '@/constants/theme';
import type { KeypadKey } from '@/features/invoicing/keypad';
import { PressableScale } from './pressable-scale';

const KEY_H = 60;
const GAP = 5;

interface KeyProps {
  keyId: KeypadKey;
  label?: string;
  tone?: 'default' | 'primary';
  disabled?: boolean;
  tall?: boolean;
  onKey: (key: KeypadKey) => void;
  a11y: string;
}

function Key({ keyId, label, tone = 'default', disabled, tall, onKey, a11y }: KeyProps) {
  const primary = tone === 'primary';
  return (
    <PressableScale
      haptic
      scaleTo={0.95}
      disabled={disabled}
      onPress={() => onKey(keyId)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[styles.key, tall && styles.keyTall, primary ? styles.keyPrimary : styles.keyDefault, disabled && styles.hidden]}
    >
      {keyId === 'back' ? (
        <Delete size={26} color={colors.ink} strokeWidth={1.4} />
      ) : (
        <Text style={[type.keypad, tabular, { color: primary ? colors.white : colors.ink }]}>{label ?? keyId}</Text>
      )}
    </PressableScale>
  );
}

/** The custom numeric keypad: 1-9, decimal, 0, clear, backspace and a tall OK key. */
export function Keypad({ onKey, decimalEnabled }: { onKey: (key: KeypadKey) => void; decimalEnabled: boolean }) {
  const digit = (d: KeypadKey) => (
    <View style={styles.cell} key={d}>
      <Key keyId={d} onKey={onKey} a11y={d} />
    </View>
  );

  return (
    <View style={styles.pad}>
      <View style={styles.row}>
        {digit('1')}
        {digit('2')}
        {digit('3')}
        <View style={styles.cell}>
          <Key keyId="back" onKey={onKey} a11y="Backspace" />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.leftBlock}>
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
            <View style={styles.cellThird}>
              <Key keyId="." disabled={!decimalEnabled} onKey={onKey} a11y="Decimal point" />
            </View>
            {digit('0')}
            <View style={styles.cellThird}>
              <Key keyId="clear" label="C" onKey={onKey} a11y="Clear" />
            </View>
          </View>
        </View>
        <View style={styles.cell}>
          <Key keyId="ok" label="OK" tone="primary" tall onKey={onKey} a11y="Confirm" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { marginHorizontal: -GAP },
  row: { flexDirection: 'row' },
  leftBlock: { width: '75%' },
  cell: { width: '25%', padding: GAP },
  cellThird: { width: '33.3333%', padding: GAP },
  key: { height: KEY_H, borderRadius: radii.key, alignItems: 'center', justifyContent: 'center' },
  keyTall: { height: KEY_H * 3 + GAP * 4 },
  keyDefault: { backgroundColor: colors.mist },
  keyPrimary: { backgroundColor: colors.black },
  hidden: { opacity: 0.25 },
});
