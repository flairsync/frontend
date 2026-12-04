import dayjs from 'dayjs';
// Explicit .js extension: dayjs has no "exports" map, so Node's native ESM resolver (used by
// `node --test`, unlike the bundler) requires it to find these subpath imports at all.
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

dayjs.extend(utc);
dayjs.extend(timezone);

/**
 * Formats a given date string or Date object into the specified explicit timezone.
 * If no timezone is provided or it's invalid, it falls back to the local browser timezone.
 * 
 * @param date - The datetime string or Date object (usually from the backend, treated as UTC or absolute time).
 * @param tz - The IANA timezone string, e.g., 'Europe/Andorra'.
 * @param formatStr - The desired format string, e.g., 'MMMM D, YYYY h:mm A'.
 * @returns The formatted date string.
 */
export const formatInTimezone = (
    date: string | Date | undefined | null,
    formatStr: string,
    tz?: string | null
): string => {
    if (!date) return '';

    try {
        let dz = dayjs(date);

        if (tz) {
            // Apply the explicit timezone
            dz = dz.tz(tz);
        }

        return dz.format(formatStr);
    } catch (e) {
        console.error(`Error formatting date in timezone ${tz}:`, e);
        // Fallback to local formatting if the explicit timezone fails (e.g., unsupported timezone string)
        return dayjs(date).format(formatStr);
    }
};

/**
 * Parses a local date/time string as if it occurred in the given timezone, returning its absolute UTC ISO string.
 * Useful for handling forms where a user inputs "19:00" and it needs to be interpreted directly in the business's timezone.
 */
export const parseInTimezone = (
    localDateString: string,
    tz?: string | null
): string => {
    try {
        if (tz) {
            return dayjs.tz(localDateString, tz).toISOString();
        }
        return dayjs(localDateString).toISOString();
    } catch (e) {
        console.error(`Error parsing date in timezone ${tz}:`, e);
        return dayjs(localDateString).toISOString();
    }
};

/**
 * Formats the time-of-day portion of a date using the browser's locale-preferred
 * hour cycle (12h AM/PM vs 24h) instead of a hardcoded format, so displayed times
 * are consistent with the viewer's own browser/OS language settings.
 */
export const formatTime = (
    date: string | Date | undefined | null,
    tz?: string | null
): string => {
    if (!date) return '';

    try {
        const d = (tz ? dayjs(date).tz(tz) : dayjs(date)).toDate();
        return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    } catch (e) {
        console.error(`Error formatting time in timezone ${tz}:`, e);
        return dayjs(date).toDate().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
};

/**
 * Like formatTime, but prefixes the clock time with the date whenever `date` doesn't fall
 * on today (in `tz`, or the browser's local zone if omitted) — "Jun 12, 2:30 PM" instead of
 * a bare time that gives no clue the order is from an earlier day (KAN-131). Uses the
 * browser's own locale (like formatTime) rather than a hardcoded English string, so this
 * stays correct without plumbing i18n into a plain date-formatting util.
 */
export const formatOrderTimestamp = (
    date: string | Date | undefined | null,
    tz?: string | null
): string => {
    if (!date) return '';

    try {
        const d = (tz ? dayjs(date).tz(tz) : dayjs(date)).toDate();
        const now = tz ? dayjs().tz(tz).toDate() : new Date();
        const time = formatTime(date, tz);

        const isToday = d.getFullYear() === now.getFullYear()
            && d.getMonth() === now.getMonth()
            && d.getDate() === now.getDate();
        if (isToday) return time;

        const datePart = d.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
        });
        return `${datePart}, ${time}`;
    } catch (e) {
        console.error(`Error formatting order timestamp in timezone ${tz}:`, e);
        return formatTime(date, tz);
    }
};

export default dayjs;
