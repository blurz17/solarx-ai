function formatNumber(value: number, maximumFractionDigits = 2, locale = 'en-US'): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
}

export function formatInt(value: number, locale = 'en-US'): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

export function formatKw(value: number, locale = 'en-US'): string {
  return `${formatNumber(value, 2, locale)} kW`;
}

export function formatKwh(value: number, locale = 'en-US'): string {
  return `${formatNumber(value, 2, locale)} kWh`;
}

export function formatPercent(value: number, fractionDigits = 1, locale = 'en-US'): string {
  if (!Number.isFinite(value)) return '—';
  return `${formatNumber(value, fractionDigits, locale)}%`;
}

export function formatRatio(value: number, fractionDigits = 1, locale = 'en-US'): string {
  if (!Number.isFinite(value)) return '—';
  return formatPercent(value * 100, fractionDigits, locale);
}
