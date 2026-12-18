import type { RunKind, RunSession } from './types';

/** Pure helpers for the invoice processing and result screens. */

export function buildSteps(_kind: RunKind): string[] {
  return ['Connecting to Odoo', 'Creating invoice draft', 'Posting customer invoice'];
}

export function createSession(
  customerId: string,
  total: number,
): RunSession {
  return {
    kind: 'invoice',
    reference: 'New invoice',
    customerId,
    total,
    outcome: null,
    archived: false,
  };
}

export function archivedSession(reference: string, customerId: string, total: number): RunSession {
  return {
    kind: 'invoice',
    reference,
    customerId,
    total,
    outcome: 'ok',
    archived: true,
  };
}
