import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, type } from '@/constants/theme';

interface Props {
  title: string;
  description: string;
  items: string[];
  back?: boolean;
}

/** Route placeholder that already carries the final hero + sheet layout. */
export function StubScreen({ title, description, items, back = false }: Props) {
  const router = useRouter();
  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={240}
      size="md"
      title={title}
      withTabBar={!back}
      onBack={back ? () => (router.canGoBack() ? router.back() : router.replace('/')) : undefined}
    >
      <Text style={styles.eyebrow}>Coming next</Text>
      <Text style={styles.body}>{description}</Text>
      <View style={styles.list}>
        {items.map((item) => (
          <View key={item} style={styles.row}>
            <View style={styles.tick}>
              <Check size={16} color={colors.ink} strokeWidth={1.5} />
            </View>
            <Text style={styles.item}>{item}</Text>
          </View>
        ))}
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  eyebrow: { ...type.eyebrow, color: colors.slate, marginBottom: spacing.sm },
  body: { ...type.body, color: colors.muted },
  list: { marginTop: spacing.xl, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  tick: { width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  item: { ...type.bodyMedium, color: colors.ink, flex: 1 },
});
