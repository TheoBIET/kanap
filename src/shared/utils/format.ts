const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

/** "12,5 Mo" / "12.5 MB", in the UI language. */
export function formatBytes(bytes: number, locale: string): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const exponent =
    safe === 0 ? 0 : Math.min(BYTE_UNITS.length - 1, Math.floor(Math.log(safe) / Math.log(1024)));
  const value = safe / 1024 ** exponent;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: BYTE_UNITS[exponent],
    unitDisplay: "short",
    maximumFractionDigits: exponent === 0 ? 0 : 1,
  }).format(value);
}

/** SQLite "YYYY-MM-DD HH:MM:SS" timestamps are UTC without a zone marker. */
export function parseUtcTimestamp(value: string): Date {
  const iso = value.includes("T") ? value : value.replace(" ", "T");
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
}

/** "il y a 5 minutes" / "5 minutes ago". */
export function formatRelativeTime(value: string, locale: string, now: number = Date.now()) {
  const seconds = Math.round((parseUtcTimestamp(value).getTime() - now) / 1000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(seconds);
  if (abs < 60) return formatter.format(seconds, "second");
  if (abs < 3600) return formatter.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return formatter.format(Math.round(seconds / 3600), "hour");
  return formatter.format(Math.round(seconds / 86400), "day");
}
