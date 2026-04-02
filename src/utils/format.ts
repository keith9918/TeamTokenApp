export function formatTokenAmount(amount: number | undefined | null, decimals: number = 2): string {
  const val = Number(amount) || 0;
  if (val >= 1_000_000) {
    return (val / 1_000_000).toFixed(decimals) + 'M';
  }
  if (val >= 1_000) {
    return (val / 1_000).toFixed(decimals) + 'K';
  }
  return val.toFixed(decimals);
}

export function formatPrice(price: number | undefined | null): string {
  const val = Number(price) || 0;
  if (val < 0.0001) {
    return '$' + val.toExponential(2);
  }
  if (val < 1) {
    return '$' + val.toFixed(6);
  }
  return '$' + val.toFixed(2);
}

export function formatPercentage(value: number | undefined | null): string {
  const val = Number(value) || 0;
  const sign = val >= 0 ? '+' : '';
  return sign + val.toFixed(2) + '%';
}

export function shortenAddress(address: string | undefined | null, chars: number = 4): string {
  if (!address || address.length < chars * 2) return address || '';
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function formatDuration(seconds: number | undefined | null): string {
  const val = Math.floor(Number(seconds) || 0);
  const h = Math.floor(val / 3600);
  const m = Math.floor((val % 3600) / 60);
  const s = val % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
