export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function isEventStarted(isoString: string, now = Date.now()): boolean {
  return new Date(isoString).getTime() <= now;
}

export function computeLiveTotal(unitPrice: number, tickets: number): number {
  const minor = Math.round(unitPrice * 100);
  return (minor * tickets) / 100;
}
