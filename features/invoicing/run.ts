import type { DemoScenario, InvoiceProvider, RunKind, RunOutcome, RunSession } from './types';

/** Pure helpers for the multi-step processing screen. */

export function buildSteps(
  kind: RunKind,
  scenario: DemoScenario,
  paid: boolean,
  provider: InvoiceProvider = 'demo',
): string[] {
  if (provider === 'odoo') return ['Connecting to Odoo', 'Creating invoice draft', 'Posting customer invoice'];
  const queue = scenario === 'queue' ? ['Waiting in line: 2 invoices ahead of you'] : [];
  const core =
    kind === 'invoice'
      ? [
          'Request sent to server',
          'Odoo: invoice created and posted',
          'ZATCA: waiting for clearance',
          ...(paid ? ['Odoo: cash payment recorded'] : []),
        ]
      : ['Request sent to server', 'Odoo: payment created', 'Odoo: payment posted'];
  return [...queue, ...core];
}

/** Which demo failure (if any) strikes when the given step is reached. */
export function failureAt(kind: RunKind, scenario: DemoScenario, paid: boolean, step: number): RunOutcome | null {
  if (scenario === 'off' && step === 1) return 'off';
  if (kind === 'payment' && scenario === 'pay' && step === 2) return 'pay';
  if (kind === 'invoice' && scenario === 'zatca' && step === 2) return 'zatca';
  if (kind === 'invoice' && scenario === 'pay' && paid && step === 3) return 'pay';
  return null;
}

export function createSession(
  kind: RunKind,
  customerId: string,
  total: number,
  paid: boolean,
  scenario: DemoScenario,
  provider: InvoiceProvider = 'demo',
): RunSession {
  const reference =
    kind === 'invoice' ? `INV/${10510 + Math.floor(Math.random() * 400)}` : `PAY/${2300 + Math.floor(Math.random() * 90)}`;
  return { kind, reference, customerId, total, scenario, provider, paid, outcome: null, archived: false };
}

export function archivedSession(reference: string, customerId: string, total: number): RunSession {
  return {
    kind: 'invoice',
    reference,
    customerId,
    total,
    scenario: 'ok',
    provider: 'demo',
    paid: true,
    outcome: 'ok',
    archived: true,
  };
}
