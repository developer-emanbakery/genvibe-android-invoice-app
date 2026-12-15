import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';
import type { CartLine, DemoScenario, PaperWidth } from './types';

/** Shared in-memory state for the whole demo flow (no backend). */

export type PickMode = 'invoice' | 'payment' | null;

interface State {
  customerId: string | null;
  pickMode: PickMode;
  cart: CartLine[];
  paid: boolean | null;
  scenario: DemoScenario;
  paperWidth: PaperWidth;
}

type Action =
  | { type: 'selectCustomer'; id: string }
  | { type: 'setPickMode'; mode: PickMode }
  | { type: 'addLine'; line: CartLine }
  | { type: 'resetCart' }
  | { type: 'setPaid'; paid: boolean | null }
  | { type: 'setScenario'; scenario: DemoScenario }
  | { type: 'setPaperWidth'; width: PaperWidth };

const initialState: State = {
  customerId: null,
  pickMode: null,
  cart: [],
  paid: null,
  scenario: 'ok',
  paperWidth: 80,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'selectCustomer':
      return { ...state, customerId: action.id };
    case 'setPickMode':
      return { ...state, pickMode: action.mode };
    case 'addLine':
      return { ...state, cart: [...state.cart, action.line] };
    case 'resetCart':
      return { ...state, cart: [], paid: null };
    case 'setPaid':
      return { ...state, paid: action.paid };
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
