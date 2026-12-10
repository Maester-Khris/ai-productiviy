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
