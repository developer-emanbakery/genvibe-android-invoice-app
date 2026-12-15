import { StyleSheet, Text, View } from 'react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { DEMO_USER, CUSTOMERS } from '@/data/mock';
import { CustomerList } from '@/features/home/customer-list';
import { HeroStats } from '@/features/home/hero-stats';
import { PromoCard } from '@/features/home/promo-card';
import { QuickActionGrid } from '@/features/home/quick-action-grid';

function SectionHeader({ title, note }: { title: string; note?: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle} accessibilityRole="header">
        {title}
      </Text>
      {note ? <Text style={styles.headerNote}>{note}</Text> : null}
    </View>
  );
}

export default function HomeScreen() {
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <HeroSheet
      image={IMAGES.hero}
      eyebrow={today}
      title={DEMO_USER.name}
      titleLight="Welcome back."
      heroFooter={<HeroStats />}
    >
      <SectionHeader title="Quick actions" />
      <QuickActionGrid />

      <View style={styles.gap} />
      <PromoCard />

      <View style={styles.gap} />
      <SectionHeader title="My customers" note={`${CUSTOMERS.length} accounts`} />
      <CustomerList />
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: spacing.lg },
  headerTitle: { ...type.title, color: colors.ink },
  headerNote: { ...type.caption, color: colors.slate },
  gap: { height: spacing.xxl },
});
