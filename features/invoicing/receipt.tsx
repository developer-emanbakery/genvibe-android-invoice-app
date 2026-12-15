import { Platform, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '@/constants/theme';
import { formatAmount } from '@/lib/format';
import type { Totals } from './calc';
import type { CartLine } from './types';

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

function Rule() {
  return (
    <Text style={styles.rule} numberOfLines={1}>
      {'- '.repeat(60)}
    </Text>
  );
}

function Line({ left, right, bold }: { left: string; right: string; bold?: boolean }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.text, bold && styles.bold]}>{left}</Text>
      <Text style={[styles.text, bold && styles.bold]}>{right}</Text>
    </View>
  );
}

/** Thermal-receipt style preview of the invoice. */
export function Receipt({ customer, lines, totals }: { customer: string; lines: readonly CartLine[]; totals: Totals }) {
  return (
    <View style={[styles.paper, shadows.soft]}>
      <Text style={styles.brand}>eman</Text>
      <Text style={[styles.text, styles.center]}>Tax Invoice (preview)</Text>
      <Rule />
      <Text style={styles.text}>{customer}</Text>
      <Rule />
      {lines.map((line, i) => (
        <View key={`${line.productId}-${i}`} style={styles.item}>
          <Text style={styles.text}>{line.name}</Text>
          <Line left={`${line.quantity} x ${formatAmount(line.price)}`} right={formatAmount(line.quantity * line.price)} />
        </View>
      ))}
      <Rule />
      <Line left="Subtotal" right={formatAmount(totals.subtotal)} />
      <Line left="VAT 15%" right={formatAmount(totals.vat)} />
      <Line left="Total SAR" right={formatAmount(totals.total)} bold />
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    backgroundColor: colors.white,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  brand: { fontFamily: 'Outfit_600SemiBold', fontSize: 26, letterSpacing: -0.6, color: colors.ink, textAlign: 'center', marginBottom: 4 },
  text: { fontFamily: MONO, fontSize: 13, lineHeight: 20, color: colors.ink },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  rule: { fontFamily: MONO, fontSize: 13, color: colors.stone, marginVertical: spacing.xs },
  item: { marginBottom: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
});
