import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bluetooth, Printer } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { useToast } from '@/components/ui/toast';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import type { PaperWidth } from '@/features/invoicing/types';

const WIDTHS: PaperWidth[] = [58, 70, 80];

export default function PrinterScreen() {
  const router = useRouter();
  const toast = useToast();
  const { state, dispatch } = useInvoicing();

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      title="Printer settings"
      withTabBar={false}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    >
      <View style={styles.card}>
        <View style={styles.cardIcon}>
          <Printer size={24} color={colors.white} strokeWidth={1.4} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>BT-80 Thermal</Text>
          <View style={styles.status}>
            <Bluetooth size={14} color={colors.onImageMuted} strokeWidth={1.5} />
            <Text style={styles.cardCaption}>Paired</Text>
          </View>
        </View>
      </View>
      <Text style={styles.help}>Pair new printers in Android Bluetooth settings first.</Text>

      <Text style={styles.section} accessibilityRole="header">
        Paper width
      </Text>
      <ChipRow>
        {WIDTHS.map((w) => (
          <Chip key={w} label={`${w} mm`} selected={state.paperWidth === w} onPress={() => dispatch({ type: 'setPaperWidth', width: w })} />
        ))}
      </ChipRow>

      <View style={styles.cta}>
        <Button label="Print test page" Icon={Printer} onPress={() => toast(`Test page sent to ${state.paperWidth} mm printer (demo)`)} />
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.xl, borderRadius: radii.card, backgroundColor: colors.black },
  cardIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.onImageFaint, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { ...type.title, color: colors.white },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  cardCaption: { ...type.caption, color: colors.onImageMuted },
  help: { ...type.caption, color: colors.slate, marginTop: spacing.md },
  section: { ...type.title, color: colors.ink, marginTop: spacing.xxl, marginBottom: spacing.md },
  cta: { marginTop: spacing.xxl },
});
