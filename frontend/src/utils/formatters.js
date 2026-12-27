export function formatPrice(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
export function formatEventDate(isoString) {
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
export function isEventStarted(isoString, now = Date.now()) {
  return new Date(isoString).getTime() <= now;
}
export function computeLiveTotal(unitPrice, tickets) {
  const minor = Math.round(unitPrice * 100);
  return (minor * tickets) / 100;
}
