import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, ShoppingBag } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { FooterBar, FooterRow } from '@/components/ui/footer-bar';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGES } from '@/constants/images';
import { HIT, colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import { calcTotals } from '@/features/invoicing/calc';
import { KeypadSheet } from '@/features/invoicing/keypad-sheet';
import { useInvoicing } from '@/features/invoicing/store';
import { DRAFT_DISCARD_CONFIRMATION, useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatAmount, formatSar } from '@/lib/format';

export default function ProductsScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { state, dispatch, refreshProducts, refreshCustomers } = useInvoicing();
  const confirm = useConfirmDialog();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const readOnly = mode === 'list';
  useDraftLeaveGuard(!readOnly);
  const customer = state.customers.find((c) => c.id === state.customerId);
  const product = state.products.find((p) => p.id === activeId);
  const { subtotal } = calcTotals(state.cart);
  const canFinish = state.cart.length > 0 && Number.isFinite(subtotal) && subtotal > 0;

  if (state.authStatus === 'restoring') {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Products" withTabBar={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.lead}>Restoring your Odoo session…</Text>
        </View>
      </HeroSheet>
    );
  }
  if (!state.signedIn) return <Redirect href="/login" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const footer = readOnly ? null : (
    <FooterBar>
      <FooterRow
        left={`${state.cart.length} item(s)`}
        right={Number.isFinite(subtotal) ? formatSar(subtotal) : 'Invalid total'}
      />
      {state.cart.length > 0 && !canFinish ? (
        <Text style={styles.validation}>The invoice total must be a valid amount above zero.</Text>
      ) : null}
      <Button
        label="Finish and continue"
        variant="light"
        disabled={!canFinish}
        onPress={() => router.push('/review')}
      />
    </FooterBar>
  );

  if (
    !readOnly &&
    !customer &&
    (state.customersStatus === 'idle' || state.customersStatus === 'loading')
  ) {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Loading customer" withTabBar={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.lead}>Loading the selected customer from Odoo…</Text>
        </View>
      </HeroSheet>
    );
  }
  if (!readOnly && !customer && state.customersStatus === 'error') {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Customer unavailable" withTabBar={false}>
        <Text style={styles.empty}>{state.customersError}</Text>
        <Button label="Retry customer sync" variant="outline" onPress={() => void refreshCustomers()} />
      </HeroSheet>
    );
  }
  if (!readOnly && !customer) return <Redirect href="/customers" />;

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow={readOnly ? 'Maximum unit prices' : customer?.name}
      title={readOnly ? 'Price list' : 'Add products'}
      withTabBar={false}
      extraBottom={readOnly ? undefined : 190}
      onBack={back}
      overlay={
        readOnly ? null : (
          <>
            {footer}
            <KeypadSheet
              visible={open}
              onClose={() => setOpen(false)}
              onCancel={async () => {
                if (!(await confirm(DRAFT_DISCARD_CONFIRMATION))) return;
                dispatch({ type: 'resetDraft' });
                requestAnimationFrame(back);
              }}
              stage="quantity"
              product={product}
              onLine={(quantity, price) => {
                if (!product) return;
                dispatch({ type: 'addLine', line: { productId: product.id, name: product.name, quantity, price } });
                setOpen(false);
              }}
              onAmount={() => undefined}
            />
          </>
        )
      }
    >
      <Text style={styles.lead}>
        {readOnly ? 'The highest price a rep may charge per unit.' : 'Tap a product to enter quantity and price.'}
      </Text>

      {state.productsStatus === 'idle' || (state.productsStatus === 'loading' && state.products.length === 0) ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.empty}>Loading products from Odoo…</Text>
        </View>
      ) : (
        <>
          {state.productsStatus === 'error' ? (
            <View style={styles.errorState}>
              <Text style={styles.errorText}>{state.productsError}</Text>
              <Button
                label="Retry product sync"
                variant="outline"
                onPress={() => void refreshProducts()}
              />
            </View>
          ) : state.productsStatus === 'loading' ? (
            <Text style={styles.statusText}>Refreshing Odoo products…</Text>
          ) : null}
          {state.productsStatus === 'ready' && state.products.length === 0 ? (
            <Text style={styles.empty}>No saleable active products were found in Odoo.</Text>
          ) : state.products.map((p, i) => {
          const count = state.cart.filter((l) => l.productId === p.id).length;
          const content = (
            <>
              <View style={styles.icon}>
                <ShoppingBag size={20} color={colors.ink} strokeWidth={1.4} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.name}>{p.name}</Text>
                <Text style={[styles.caption, tabular]}>
                  {p.defaultCode ? `${p.defaultCode} · ` : ''}Max SAR {formatAmount(p.maxPrice)}
                  {p.uomName ? ` · ${p.uomName}` : ''}
                </Text>
              </View>
              {readOnly ? null : count > 0 ? (
                <View style={styles.added}>
                  <Text style={styles.addedText}>{count} added</Text>
                </View>
              ) : (
                <View style={styles.plus}>
                  <Plus size={18} color={colors.ink} strokeWidth={1.5} />
                </View>
              )}
            </>
          );
          return readOnly ? (
            <View key={p.id} style={[styles.row, i > 0 && styles.divider]}>
              {content}
            </View>
          ) : (
            <PressableScale
              key={p.id}
              scaleTo={0.985}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}, maximum price ${formatAmount(p.maxPrice)} riyals`}
              style={[styles.row, i > 0 && styles.divider]}
              onPress={() => {
                setActiveId(p.id);
                setOpen(true);
              }}
            >
              {content}
            </PressableScale>
          );
          })}
        </>
      )}

      {!readOnly && state.cart.length > 0 ? (
        <View style={styles.cart}>
          <Text style={styles.cartTitle}>In this invoice</Text>
          {state.cart.map((l, i) => (
            <View key={`${l.productId}-${i}`} style={styles.cartRow}>
              <Text style={styles.cartName} numberOfLines={1}>
                {l.name}
              </Text>
              <Text style={[styles.cartQty, tabular]}>
                {l.quantity} × {formatAmount(l.price)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.md },
  empty: { ...type.body, color: colors.muted, marginTop: spacing.xl },
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  errorState: { gap: spacing.md, marginVertical: spacing.md },
  errorText: { ...type.caption, color: colors.danger },
  statusText: { ...type.caption, color: colors.slate, paddingVertical: spacing.sm },
  validation: { ...type.caption, color: colors.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 72, paddingVertical: spacing.sm },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: HIT + 4, height: HIT + 4, borderRadius: (HIT + 4) / 2, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  name: { ...type.headline, color: colors.ink },
  caption: { ...type.caption, color: colors.slate, marginTop: 2 },
  plus: { width: HIT, height: HIT, borderRadius: HIT / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.line },
  added: { paddingHorizontal: 12, height: 30, borderRadius: radii.pill, backgroundColor: colors.black, justifyContent: 'center' },
  addedText: { fontFamily: fonts.medium, fontSize: 12, color: colors.white },
  cart: { marginTop: spacing.xxl, padding: spacing.lg, borderRadius: radii.card, backgroundColor: colors.mist, gap: spacing.sm },
  cartTitle: { ...type.eyebrow, color: colors.slate, marginBottom: 2 },
  cartRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  cartName: { ...type.bodyMedium, color: colors.ink, flex: 1 },
  cartQty: { ...type.body, color: colors.muted },
});
