/** 1234.5 -> "1,234.50" (always two decimals, tabular-friendly). */
export function formatAmount(value: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 1845.5 -> "1,846" (whole numbers, for compact stats). */
export function formatWhole(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function formatSar(value: number): string {
  return `SAR ${formatAmount(value)}`;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}
