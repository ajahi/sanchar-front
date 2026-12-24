// All dates are shown in Nepal time, wherever the server or browser is.
export const DAY = 86_400_000;
export const NEPAL = 345 * 60_000; // UTC+5:45, no daylight saving
const TZ = 'Asia/Kathmandu';
const dayNumber = (t: number) => Math.floor((t + NEPAL) / DAY);

export const nextMidnight = (now = Date.now()) => (dayNumber(now) + 1) * DAY - NEPAL;

/** "2:05 PM" */
export const timeLabel = (t: number) =>
  new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }).replace('\u202f', ' ');

/** "Today", "Yesterday", "Fri, Dec 4", or "Fri, Dec 4, 2025" for another year. */
export function dayLabel(t: number, now = Date.now()): string {
  const days = dayNumber(now) - dayNumber(t);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const year = new Date(t + NEPAL).getUTCFullYear() === new Date(now + NEPAL).getUTCFullYear() ? undefined : 'numeric';
  return new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year, timeZone: TZ });
}

/** For lists: the time if it was today, otherwise the day. */
export const listLabel = (t: number, now = Date.now()) => (dayNumber(now) === dayNumber(t) ? timeLabel(t) : dayLabel(t, now));
