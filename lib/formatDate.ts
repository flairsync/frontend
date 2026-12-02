// KAN-111: dates on /manage/overview, /manage/billing and the My Businesses card each went
// through a different ad-hoc formatter — dayjs "MMM DD, YYYY", a raw toLocaleDateString()
// defaulting to en-US-style M/D/YYYY, and dayjs "MMMM D, YYYY" — so the exact same date
// rendered three different ways depending which screen you were on. One shared helper, one
// style, locale-aware like formatCurrency (pass `locale` as `i18n.language` wherever it's
// available so the format follows the app's language, not just the device's).
export type FormatDateInput = string | number | Date | null | undefined;

export function formatDate(
    date: FormatDateInput,
    locale?: string,
    options: Intl.DateTimeFormatOptions = { dateStyle: "medium" }
): string {
    if (date == null || date === "") return "";
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat(locale, options).format(d);
}
