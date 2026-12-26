/** Date helpers. Dates are ISO strings (YYYY-MM-DD) with no time zone attached. */

const weekdayFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });
const longFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

// Noon avoids any day shift from time zones.
const at = (iso: string) => new Date(`${iso}T12:00:00`);

export const weekdayShort = (iso: string) => weekdayFormat.format(at(iso)).replace(".", "");
export const dayNumber = (iso: string) => iso.slice(8, 10);
export const longDate = (iso: string) => longFormat.format(at(iso));
