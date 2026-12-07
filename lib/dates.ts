const riyadhDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit"
});
export const todayRiyadh = (now = new Date()) => riyadhDate.format(now);
const dateMs = (date: string) => Date.parse(date + "T00:00:00Z");
export function validDate(date: string) {
  const time = dateMs(date);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === date;
}
export const nightsBetween = (start: string, end: string) => (dateMs(end) - dateMs(start)) / 86400000;
export function nextDate(date: string) {
  return validDate(date) ? new Date(dateMs(date) + 86400000).toISOString().slice(0,10) : "";
}
export function calculate(nightly: number, nights: number, basisPoints: number) {
  const subtotal = nightly * nights;
  const tax = Math.round(subtotal * basisPoints / 10000);
  return { subtotal, tax, total: subtotal + tax };
}
export const sar = (amount: number) => new Intl.NumberFormat("ar-SA", {
  numberingSystem: "latn", maximumFractionDigits: 2
}).format(amount / 100);
export const displayDate = (date: string) => new Intl.DateTimeFormat("ar-SA", {
  calendar: "gregory", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
}).format(new Date(dateMs(date)));
