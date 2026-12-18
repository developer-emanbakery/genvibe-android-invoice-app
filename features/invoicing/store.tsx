import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import type { CartLine, DemoScenario, InvoiceProvider, PaperWidth, PaymentDraft, RunOutcome, RunSession } from './types';

/** Shared in-memory state for the whole demo flow (no backend). */

export type PickMode = 'invoice' | 'payment' | null;

interface State {
  signedIn: boolean;
  username: string | null;
  provider: InvoiceProvider;
  customerId: string | null;
  pickMode: PickMode;
  draftKind: PickMode;
  cart: CartLine[];
  paid: boolean | null;
  payment: PaymentDraft;
  run: RunSession | null;
  scenario: DemoScenario;
  paperWidth: PaperWidth;
}

type Action =
  | { type: 'signIn'; provider: InvoiceProvider; username: string }
  | { type: 'signOut' }
  | { type: 'selectCustomer'; id: string }
  | { type: 'setPickMode'; mode: PickMode }
  | { type: 'beginDraft'; kind: Exclude<PickMode, null>; customerId: string }
  | { type: 'addLine'; line: CartLine }
  | { type: 'resetDraft' }
  | { type: 'setPaid'; paid: boolean | null }
  | { type: 'setPayment'; patch: Partial<PaymentDraft> }
  | { type: 'startRun'; session: RunSession }
  | { type: 'retryRun' }
  | { type: 'setOutcome'; outcome: RunOutcome | null }
  | { type: 'updateRun'; patch: Partial<RunSession> }
  | { type: 'setScenario'; scenario: DemoScenario }
  | { type: 'setPaperWidth'; width: PaperWidth };

const emptyPayment: PaymentDraft = { amount: 0, type: 'cash', bank: 0, reference: '' };

function emptyDraft() {
  return {
    customerId: null,
    pickMode: null,
    draftKind: null,
    cart: [],
    paid: null,
    payment: emptyPayment,
    run: null,
  };
}

const initialState: State = {
  signedIn: false,
  username: null,
  provider: 'demo',
  customerId: null,
  pickMode: null,
  draftKind: null,
  cart: [],
  paid: null,
  payment: emptyPayment,
  run: null,
  scenario: 'ok',
  paperWidth: 80,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'signIn':
      return { ...state, signedIn: true, username: action.username, provider: action.provider };
    case 'signOut':
      return initialState;
    case 'selectCustomer':
      return { ...state, customerId: action.id };
    case 'setPickMode':
      return action.mode
        ? { ...state, ...emptyDraft(), pickMode: action.mode, draftKind: action.mode }
        : { ...state, pickMode: null };
    case 'beginDraft':
      return {
        ...state,
        ...emptyDraft(),
        customerId: action.customerId,
        draftKind: action.kind,
      };
    case 'addLine':
      return { ...state, cart: [...state.cart, action.line] };
    case 'resetDraft':
      return { ...state, ...emptyDraft() };
    case 'setPaid':
      return { ...state, paid: action.paid };
    case 'setPayment':
      return { ...state, payment: { ...state.payment, ...action.patch } };
    case 'startRun':
      return { ...state, run: action.session, scenario: 'ok' };
    case 'retryRun':
      return state.run
        ? {
            ...state,
            run: {
              ...state.run,
              scenario: 'ok',
              outcome: null,
              errorMessage: undefined,
              operationUncertain: false,
            },
          }
        : state;
    case 'setOutcome':
      return state.run ? { ...state, run: { ...state.run, outcome: action.outcome } } : state;
    case 'updateRun':
      return state.run ? { ...state, run: { ...state.run, ...action.patch } } : state;
    case 'setScenario':
      return { ...state, scenario: action.scenario };
    case 'setPaperWidth':
      return { ...state, paperWidth: action.width };
  }
}

interface InvoicingContextValue {
  state: State;
  dispatch: Dispatch<Action>;
}

const InvoicingContext = createContext<InvoicingContextValue | null>(null);

export function InvoicingProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <InvoicingContext.Provider value={value}>{children}</InvoicingContext.Provider>;
}

export function useInvoicing(): InvoicingContextValue {
  const ctx = useContext(InvoicingContext);
  if (!ctx) throw new Error('useInvoicing must be used inside InvoicingProvider');
  return ctx;
}

export function hasUnsavedDraft(state: State): boolean {
  if (state.run && !state.run.archived && state.run.outcome === 'ok') return false;
  return (
    state.pickMode !== null ||
    state.draftKind !== null ||
    state.cart.length > 0 ||
    state.paid !== null ||
    state.payment.amount > 0 ||
    state.payment.reference.trim().length > 0
  );
}
