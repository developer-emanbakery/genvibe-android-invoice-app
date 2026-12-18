import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { HIT, colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useInvoicing } from '@/features/invoicing/store';
import type { Customer } from '@/features/invoicing/types';
import { formatSar, initials } from '@/lib/format';

export function CustomerList({ onSelect }: { onSelect?: (customer: Customer) => void }) {
  const router = useRouter();
  const { state, dispatch, refreshCustomers } = useInvoicing();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const searchTerm = query.trim();
  const loading = state.customersStatus === 'idle' || state.customersStatus === 'loading';

  const results = useMemo(
    () => state.customers.filter((c) => c.name.toLowerCase().includes(searchTerm.toLowerCase())),
    [searchTerm, state.customers],
  );

  return (
    <View>
      {loading && state.customers.length === 0 ? (
        <View style={styles.status}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.statusText}>Loading customers from Odoo…</Text>
        </View>
      ) : null}
      {loading && state.customers.length > 0 ? (
        <Text style={styles.statusText}>Refreshing Odoo customer data…</Text>
      ) : null}
      {state.customersStatus === 'error' ? (
        <View style={styles.errorState}>
          <Text style={styles.errorText}>{state.customersError}</Text>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Retry customer sync"
            onPress={() => void refreshCustomers()}
            style={styles.retry}
          >
            <Text style={styles.retryText}>Retry</Text>
          </PressableScale>
        </View>
      ) : null}

      <View style={[styles.search, focused && styles.searchFocused]}>
        <Search size={20} color={colors.slate} strokeWidth={1.5} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Search customers"
          placeholderTextColor={colors.slate}
          accessibilityLabel="Search customers"
          style={styles.input}
        />
      </View>

      {state.customersStatus === 'ready' && state.customers.length === 0 ? (
        <Text style={styles.empty}>No customers were found in Odoo.</Text>
      ) : state.customers.length === 0 && state.customersStatus !== 'ready' ? null : results.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.empty}>No customers match “{searchTerm}”.</Text>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Clear customer search"
            onPress={() => setQuery('')}
            style={styles.clearSearch}
          >
            <Text style={styles.clearSearchText}>Clear search</Text>
          </PressableScale>
        </View>
      ) : (
        results.map((customer, index) => (
          <PressableScale
            key={customer.id}
            scaleTo={0.985}
            accessibilityRole="button"
            accessibilityLabel={`${customer.name}, ${customer.balance > 0 ? `owes ${formatSar(customer.balance)}` : 'settled'}`}
            style={[styles.row, index > 0 && styles.rowDivider]}
            onPress={() => {
              dispatch({ type: 'selectCustomer', id: customer.id });
              if (onSelect) {
                onSelect(customer);
                return;
              }
              router.push({ pathname: '/customer/[id]', params: { id: customer.id } });
            }}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(customer.name)}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>
                {customer.name}
              </Text>
              <Text style={[styles.vat, tabular]}>VAT {customer.vat || '—'}</Text>
            </View>
            <View style={styles.right}>
              {customer.balance > 0 ? <Text style={[styles.balance, tabular]}>{formatSar(customer.balance)}</Text> : null}
              <View style={[styles.pill, customer.balance > 0 ? styles.pillOwed : styles.pillSettled]}>
                <Text style={[styles.pillText, { color: customer.balance > 0 ? colors.white : colors.muted }]}>
                  {customer.balance > 0 ? 'Owed' : 'Settled'}
                </Text>
              </View>
            </View>
          </PressableScale>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.mist,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: spacing.sm,
  },
  searchFocused: { borderColor: colors.ink, backgroundColor: colors.white },
  input: { flex: 1, height: 52, fontFamily: fonts.regular, fontSize: 16, color: colors.ink, outlineWidth: 0 },
  empty: { ...type.body, color: colors.muted, paddingVertical: spacing.xl },
  status: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  statusText: { ...type.caption, color: colors.slate, paddingVertical: spacing.sm },
  errorState: { paddingVertical: spacing.md },
  errorText: { ...type.caption, color: colors.danger },
  retry: { alignSelf: 'flex-start', minHeight: HIT, justifyContent: 'center', paddingHorizontal: spacing.md },
  retryText: { ...type.bodyMedium, color: colors.ink, textDecorationLine: 'underline' },
  emptyState: { alignItems: 'flex-start' },
  clearSearch: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: spacing.md },
  clearSearchText: { ...type.bodyMedium, color: colors.ink, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 76, paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  avatar: {
    width: HIT + 6,
    height: HIT + 6,
    borderRadius: (HIT + 6) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mist,
  },
  avatarText: { fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  name: { ...type.headline, color: colors.ink },
  vat: { ...type.caption, color: colors.slate, marginTop: 2 },
  right: { alignItems: 'flex-end', gap: 6 },
  balance: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  pill: { paddingHorizontal: 10, height: 24, borderRadius: radii.pill, justifyContent: 'center' },
  pillOwed: { backgroundColor: colors.black },
  pillSettled: { backgroundColor: colors.mist },
  pillText: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 0.3 },
});
