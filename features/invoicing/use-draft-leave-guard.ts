import { useCallback } from 'react';
import { useIsFocused, usePreventRemove } from 'expo-router';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { hasUnsavedDraft, useInvoicing } from './store';

export const DRAFT_DISCARD_CONFIRMATION = {
  title: 'Discard current entry?',
  message: 'Your current unsaved items and amounts will be cleared.',
  cancelLabel: 'Keep Editing',
  confirmLabel: 'Discard & Leave',
} as const;

export function useDraftLeaveGuard(enabled = true): () => void {
  const { state, dispatch } = useInvoicing();
  const confirm = useConfirmDialog();
  const isFocused = useIsFocused();
  const preventRemove = enabled && isFocused && hasUnsavedDraft(state);
  const confirmDiscard = useCallback(
    async (repeat: () => void) => {
      const discard = await confirm(DRAFT_DISCARD_CONFIRMATION);
      if (!discard) return;
      dispatch({ type: 'resetDraft' });
      repeat();
    },
    [confirm, dispatch],
  );

  return usePreventRemove(preventRemove, ({ repeat }) => {
    void confirmDiscard(repeat);
  });
}
