import { resolveDocumentLocale } from "../utils/locale";

export { formatDatetime, type FormatDatetimeOptions } from "../utils/format-datetime";
export { formatDuration, type FormatDurationOptions } from "../utils/format-duration";
export { formatNumber, type FormatNumberOptions } from "../utils/format-number";
export { formatRelativeTime, type FormatRelativeTimeOptions } from "../utils/format-relative-time";
export { subscribeToLocaleChanges } from "../utils/locale";

/**
 * The locale use-wc components render in when they have no `lang` of their own: `<html lang>`, then
 * the browser's language.
 */
export function resolveLocale(): string {
  return resolveDocumentLocale();
}
