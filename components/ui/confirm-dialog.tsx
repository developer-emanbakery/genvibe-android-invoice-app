import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadows, spacing, type } from '@/constants/theme';
import { Button } from './button';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  cancelLabel: string;
  confirmLabel: string;
}

type Confirm = (options: ConfirmDialogOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

interface PendingDialog {
  options: ConfirmDialogOptions;
  resolve: (confirmed: boolean) => void;
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<PendingDialog | null>(null);
  const pending = useRef<PendingDialog | null>(null);
  const insets = useSafeAreaInsets();

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise((resolve) => {
        pending.current?.resolve(false);
        const next = { options, resolve };
        pending.current = next;
        setDialog(next);
      }),
    [],
  );

  const close = useCallback((confirmed: boolean) => {
    const current = pending.current;
    if (!current) return;
    pending.current = null;
    setDialog(null);
    current.resolve(confirmed);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        visible={dialog !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => close(false)}
      >
        <View
          style={[
            styles.overlay,
            {
              paddingTop: Math.max(spacing.xl, insets.top + spacing.sm),
              paddingBottom: Math.max(spacing.xl, insets.bottom + spacing.sm),
            },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Dismiss confirmation"
            onPress={() => close(false)}
          />
          <ScrollView
            pointerEvents="box-none"
            style={styles.scroll}
            contentContainerStyle={styles.centered}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {dialog ? (
              <View style={[styles.card, shadows.float]} accessibilityViewIsModal>
                <Text style={styles.title} accessibilityRole="header">
                  {dialog.options.title}
                </Text>
                <Text style={styles.message}>{dialog.options.message}</Text>
                <View style={styles.actions}>
                  <Button
                    label={dialog.options.cancelLabel}
                    variant="outline"
                    style={styles.action}
                    onPress={() => close(false)}
                  />
                  <Button
                    label={dialog.options.confirmLabel}
                    style={styles.action}
                    onPress={() => close(true)}
                  />
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirmDialog(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirmDialog must be used inside ConfirmDialogProvider');
  return confirm;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    padding: spacing.xl,
    backgroundColor: colors.scrim,
  },
  scroll: { flex: 1 },
  centered: { flexGrow: 1, justifyContent: 'center' },
  card: {
    padding: spacing.xl,
    borderRadius: radii.sheet,
    backgroundColor: colors.white,
  },
  title: { ...type.title, color: colors.ink },
  message: { ...type.body, color: colors.muted, marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  action: { flex: 1, paddingHorizontal: spacing.sm },
});
