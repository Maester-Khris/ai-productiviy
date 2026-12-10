const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-US", options);
  return (iso: string): string => formatter.format(new Date(iso));
};

export const weekday = format({ weekday: "short" });
export const dayOfMonth = format({ day: "numeric" });
export const time = format({ hour: "numeric", minute: "2-digit" });
export const dayAndTime = format({
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
// A YYYY-MM-DD string parses as UTC midnight, so pin it to local noon.
export const shortDate = (day: string): string => format({ month: "short", day: "numeric" })(`${day}T12:00:00`);

export const isToday = (iso: string): boolean => new Date(iso).toDateString() === new Date().toDateString();

export function toLocalDateKey(date: Date = new Date()): string {
  return date.toLocaleDateString("en-CA");
}

export function offsetDateKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toLocalDateKey(d);
}

export function isoToLocalDateKey(iso: string): string {
  return toLocalDateKey(new Date(iso));
}

export function dateInputToIso(dateStr: string): string {
  return new Date(`${dateStr}T09:00:00`).toISOString();
}

export function lastNDaysKeys(n: number): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    keys.push(offsetDateKey(-i));
  }
  return keys;
}

export function shortWeekday(dateKey: string): string {
  return weekday(`${dateKey}T12:00:00`);
}
