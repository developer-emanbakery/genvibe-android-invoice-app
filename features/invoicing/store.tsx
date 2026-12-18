import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import type { CartLine, PaperWidth, RunOutcome, RunSession } from './types';
import type { OdooSession } from '@/services/odoo/config';
import { getOdooConfig, OdooIntegrationError } from '@/services/odoo/config';
import { odooSessionManager } from '@/services/odoo/session-runtime';

export type AuthStatus = 'restoring' | 'signed_out' | 'signed_in' | 'configuration_error' | 'session_error';

export type PickMode = 'invoice' | 'payment' | null;

interface State {
  authStatus: AuthStatus;
  authError: string | null;
  signedIn: boolean;
  username: string | null;
  name: string | null;
  companyId: number | null;
  customerId: string | null;
  pickMode: PickMode;
  draftKind: PickMode;
  cart: CartLine[];
  run: RunSession | null;
  paperWidth: PaperWidth;
}

type Action =
  | { type: 'signIn'; session: OdooSession }
  | { type: 'authStatus'; status: AuthStatus; error?: string | null }
  | { type: 'signOut' }
  | { type: 'selectCustomer'; id: string }
  | { type: 'setPickMode'; mode: PickMode }
  | { type: 'beginDraft'; kind: Exclude<PickMode, null>; customerId: string }
  | { type: 'addLine'; line: CartLine }
  | { type: 'resetDraft' }
  | { type: 'startRun'; session: RunSession }
  | { type: 'retryRun' }
  | { type: 'setOutcome'; outcome: RunOutcome | null }
  | { type: 'updateRun'; patch: Partial<RunSession> }
  | { type: 'setPaperWidth'; width: PaperWidth };

function emptyDraft() {
  return {
    customerId: null,
    pickMode: null,
    draftKind: null,
    cart: [],
    run: null,
  };
}

const initialState: State = {
  authStatus: 'restoring',
  authError: null,
  signedIn: false,
  username: null,
  name: null,
  companyId: null,
  customerId: null,
  pickMode: null,
  draftKind: null,
  cart: [],
  run: null,
  paperWidth: 80,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'signIn':
      return {
        ...state,
        authStatus: 'signed_in',
        authError: null,
        signedIn: true,
        username: action.session.username,
        name: action.session.name,
        companyId: action.session.companyId,
      };
    case 'authStatus':
      return {
        ...state,
        authStatus: action.status,
        authError: action.error ?? null,
        signedIn: action.status === 'signed_in',
      };
    case 'signOut':
      return { ...initialState, authStatus: 'signed_out' };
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
    case 'startRun':
      return { ...state, run: action.session };
    case 'retryRun':
      return state.run
        ? {
            ...state,
            run: {
              ...state.run,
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
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const config = getOdooConfig();
        const session = await odooSessionManager.restore(config);
        if (active) {
          if (session) dispatch({ type: 'signIn', session });
          else dispatch({ type: 'authStatus', status: 'signed_out' });
        }
      } catch (error) {
        if (!active) return;
        const configurationError =
          error instanceof OdooIntegrationError && error.kind === 'configuration';
        dispatch({
          type: 'authStatus',
          status: configurationError ? 'configuration_error' : 'session_error',
          error: error instanceof Error ? error.message : 'Could not restore the Odoo session.',
        });
      }
    })();
    return () => {
      active = false;
    };
  }, []);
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
    state.cart.length > 0
  );
}
