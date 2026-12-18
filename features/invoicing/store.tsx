import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import type { CartLine, Customer, InvoiceSummary, PaperWidth, Product, RunOutcome, RunSession } from './types';
import type { OdooSession } from '@/services/odoo/config';
import { getOdooConfig, OdooIntegrationError, OdooSessionExpiredError } from '@/services/odoo/config';
import { fetchCustomers, fetchProducts } from '@/services/odoo/catalog';
import { fetchInvoices } from '@/services/odoo/invoices';
import { OdooJsonRpcClient } from '@/services/odoo/json-rpc';
import { odooSessionManager } from '@/services/odoo/session-runtime';

export type AuthStatus = 'restoring' | 'signed_out' | 'signed_in' | 'configuration_error' | 'session_error';
export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

export type PickMode = 'invoice' | 'payment' | null;

interface State {
  authStatus: AuthStatus;
  authError: string | null;
  signedIn: boolean;
  username: string | null;
  name: string | null;
  companyId: number | null;
  customers: Customer[];
  customersStatus: CatalogStatus;
  customersError: string | null;
  products: Product[];
  productsStatus: CatalogStatus;
  productsError: string | null;
  invoices: InvoiceSummary[];
  invoicesStatus: CatalogStatus;
  invoicesError: string | null;
  catalogEpoch: number;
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
  | { type: 'customersLoading'; epoch: number }
  | { type: 'customersLoaded'; epoch: number; customers: Customer[] }
  | { type: 'customersError'; epoch: number; error: string }
  | { type: 'productsLoading'; epoch: number }
  | { type: 'productsLoaded'; epoch: number; products: Product[] }
  | { type: 'productsError'; epoch: number; error: string }
  | { type: 'invoicesLoading'; epoch: number }
  | { type: 'invoicesLoaded'; epoch: number; invoices: InvoiceSummary[] }
  | { type: 'invoicesError'; epoch: number; error: string }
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
  customers: [],
  customersStatus: 'idle',
  customersError: null,
  products: [],
  productsStatus: 'idle',
  productsError: null,
  invoices: [],
  invoicesStatus: 'idle',
  invoicesError: null,
  catalogEpoch: 0,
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
        customers: [],
        customersStatus: 'idle',
        customersError: null,
        products: [],
        productsStatus: 'idle',
        productsError: null,
        invoices: [],
        invoicesStatus: 'idle',
        invoicesError: null,
        catalogEpoch: state.catalogEpoch + 1,
      };
    case 'authStatus':
      return {
        ...state,
        authStatus: action.status,
        authError: action.error ?? null,
        signedIn: action.status === 'signed_in',
      };
    case 'signOut':
      return { ...initialState, authStatus: 'signed_out', catalogEpoch: state.catalogEpoch + 1 };
    case 'customersLoading':
      return action.epoch === state.catalogEpoch
        ? { ...state, customersStatus: 'loading', customersError: null }
        : state;
    case 'customersLoaded':
      return action.epoch === state.catalogEpoch
        ? { ...state, customers: action.customers, customersStatus: 'ready', customersError: null }
        : state;
    case 'customersError':
      return action.epoch === state.catalogEpoch
        ? { ...state, customersStatus: 'error', customersError: action.error }
        : state;
    case 'productsLoading':
      return action.epoch === state.catalogEpoch
        ? { ...state, productsStatus: 'loading', productsError: null }
        : state;
    case 'productsLoaded':
      return action.epoch === state.catalogEpoch
        ? { ...state, products: action.products, productsStatus: 'ready', productsError: null }
        : state;
    case 'productsError':
      return action.epoch === state.catalogEpoch
        ? { ...state, productsStatus: 'error', productsError: action.error }
        : state;
    case 'invoicesLoading':
      return action.epoch === state.catalogEpoch
        ? { ...state, invoicesStatus: 'loading', invoicesError: null }
        : state;
    case 'invoicesLoaded':
      return action.epoch === state.catalogEpoch
        ? { ...state, invoices: action.invoices, invoicesStatus: 'ready', invoicesError: null }
        : state;
    case 'invoicesError':
      return action.epoch === state.catalogEpoch
        ? { ...state, invoicesStatus: 'error', invoicesError: action.error }
        : state;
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
  refreshCustomers: () => Promise<void>;
  refreshProducts: () => Promise<void>;
  refreshInvoices: () => Promise<void>;
}

const InvoicingContext = createContext<InvoicingContextValue | null>(null);

export function InvoicingProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const refreshCustomers = useCallback(async () => {
    if (!state.signedIn) return;
    const epoch = state.catalogEpoch;
    dispatch({ type: 'customersLoading', epoch });
    try {
      const client = new OdooJsonRpcClient(getOdooConfig(), odooSessionManager);
      const customers = await fetchCustomers(client);
      dispatch({ type: 'customersLoaded', epoch, customers });
    } catch (error) {
      if (error instanceof OdooSessionExpiredError) {
        dispatch({ type: 'signOut' });
        return;
      }
      dispatch({
        type: 'customersError',
        epoch,
        error: error instanceof Error ? error.message : 'Could not load customers from Odoo.',
      });
    }
  }, [state.catalogEpoch, state.signedIn]);

  const refreshProducts = useCallback(async () => {
    if (!state.signedIn) return;
    const epoch = state.catalogEpoch;
    dispatch({ type: 'productsLoading', epoch });
    try {
      const client = new OdooJsonRpcClient(getOdooConfig(), odooSessionManager);
      const products = await fetchProducts(client);
      dispatch({ type: 'productsLoaded', epoch, products });
    } catch (error) {
      if (error instanceof OdooSessionExpiredError) {
        dispatch({ type: 'signOut' });
        return;
      }
      dispatch({
        type: 'productsError',
        epoch,
        error: error instanceof Error ? error.message : 'Could not load products from Odoo.',
      });
    }
  }, [state.catalogEpoch, state.signedIn]);

  const refreshInvoices = useCallback(async () => {
    if (!state.signedIn) return;
    const epoch = state.catalogEpoch;
    dispatch({ type: 'invoicesLoading', epoch });
    try {
      const client = new OdooJsonRpcClient(getOdooConfig(), odooSessionManager);
      const invoices = await fetchInvoices(client);
      dispatch({ type: 'invoicesLoaded', epoch, invoices });
    } catch (error) {
      if (error instanceof OdooSessionExpiredError) {
        dispatch({ type: 'signOut' });
        return;
      }
      dispatch({
        type: 'invoicesError',
        epoch,
        error: error instanceof Error ? error.message : 'Could not load invoices from Odoo.',
      });
    }
  }, [state.catalogEpoch, state.signedIn]);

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

  useEffect(() => {
    if (!state.signedIn) return;
    if (state.customersStatus === 'idle') void refreshCustomers();
    if (state.productsStatus === 'idle') void refreshProducts();
    if (state.invoicesStatus === 'idle') void refreshInvoices();
  }, [
    refreshCustomers,
    refreshInvoices,
    refreshProducts,
    state.customersStatus,
    state.invoicesStatus,
    state.productsStatus,
    state.signedIn,
  ]);

  const value = useMemo(
    () => ({ state, dispatch, refreshCustomers, refreshProducts, refreshInvoices }),
    [dispatch, refreshCustomers, refreshInvoices, refreshProducts, state],
  );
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
