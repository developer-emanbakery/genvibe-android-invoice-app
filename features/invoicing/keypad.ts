import { validatePrice } from './calc';
import type { Product } from './types';

/** Pure state machine behind the numeric keypad bottom sheet. */

export type KeypadStage = 'quantity' | 'price' | 'amount';

export type KeypadKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | '.' | 'back' | 'clear' | 'ok';

export interface KeypadState {
  stage: KeypadStage;
  value: string;
  error: string;
  /** Quantity captured in the first step; shown while entering the price. */
  quantity: number;
}

export type KeypadResult =
  | { kind: 'line'; quantity: number; price: number }
  | { kind: 'amount'; amount: number };

export interface KeypadOutcome {
  state: KeypadState;
  result: KeypadResult | null;
}

export const MAX_DIGITS = 8;
export const MAX_DECIMALS = 2;

export function initialKeypadState(stage: KeypadStage): KeypadState {
  return { stage, value: '', error: '', quantity: 0 };
}

/** Quantity only takes decimals for products sold by weight; price and amount always do. */
export function canUseDecimal(stage: KeypadStage, product?: Product): boolean {
  return stage === 'quantity' ? Boolean(product?.allowDecimalQty) : true;
}

function submit(state: KeypadState, product?: Product): KeypadOutcome {
  const n = parseFloat(state.value);
  if (!(n > 0)) {
    return { state: { ...state, error: 'Enter a number greater than 0.' }, result: null };
  }
  if (state.stage === 'quantity') {
    return { state: { ...state, stage: 'price', value: '', error: '', quantity: n }, result: null };
  }
  if (state.stage === 'price') {
    const check = validatePrice(n, product?.maxPrice ?? Number.POSITIVE_INFINITY);
    if (!check.ok) {
      return { state: { ...state, value: '', error: check.message }, result: null };
    }
    return { state, result: { kind: 'line', quantity: state.quantity, price: n } };
  }
  return { state, result: { kind: 'amount', amount: n } };
}

export function pressKey(state: KeypadState, key: KeypadKey, product?: Product): KeypadOutcome {
  const cleared: KeypadState = { ...state, error: '' };
  if (key === 'ok') return submit(cleared, product);

  let value = cleared.value;
  if (key === 'back') {
    value = value.slice(0, -1);
  } else if (key === 'clear') {
    value = '';
  } else if (key === '.') {
    if (canUseDecimal(state.stage, product) && !value.includes('.')) value = `${value || '0'}.`;
  } else {
    const decimals = value.includes('.') ? value.split('.')[1].length : 0;
    const blocked =
      value.length >= MAX_DIGITS || (value === '0' && key === '0') || (value.includes('.') && decimals >= MAX_DECIMALS);
    if (!blocked) value += key;
  }
  return { state: { ...cleared, value }, result: null };
}
