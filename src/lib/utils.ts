import { differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from "date-fns";
import { fi } from "date-fns/locale";

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/* ── Numbers ─────────────────────────────────────────── */

export function formatCompact(n: number) {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(n));
}

export function formatPercent(n: number, digits = 0) {
  return `${n.toFixed(digits)}%`;
}

const CURRENCY_SYMBOL: Record<string, string> = { EUR: "€", USD: "$", GBP: "£" };

export function currencySymbol(currency: string) {
  return CURRENCY_SYMBOL[currency] ?? "€";
}

export function formatSalary(min?: number, max?: number, currency = "EUR") {
  if (!min && !max) return null;
  const sym = currencySymbol(currency);
  const f = (n: number) => `${sym}${Math.round(n / 1000)}k`;
  if (min && max) return min === max ? f(min) : `${f(min)} – ${f(max)}`;
  return f((min ?? max) as number);
}

/* ── Dates (Finnish locale, Europe/Helsinki) ─────────── */

export const fmtDate = (iso: string) => format(parseISO(iso), "d.M.yyyy");
export const fmtDateShort = (iso: string) => format(parseISO(iso), "d.M");
export const fmtDateLong = (iso: string) => format(parseISO(iso), "d. MMMM yyyy", { locale: fi });
export const fmtMonth = (iso: string) => format(parseISO(iso), "MMM", { locale: fi });
export const fmtTime = (iso: string) => format(parseISO(iso), "H:mm");
export const fmtDateTime = (iso: string) => format(parseISO(iso), "d.M.yyyy · H:mm");

export function daysFromNow(iso: string) {
  return differenceInCalendarDays(parseISO(iso), new Date());
}

export function relativeDays(iso: string) {
  const d = daysFromNow(iso);
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  if (d === -1) return "Yesterday";
  return d > 0 ? `In ${d}d` : `${Math.abs(d)}d ago`;
}

export function timeAgo(iso: string) {
  return `${formatDistanceToNowStrict(parseISO(iso))} ago`;
}

/* ── Identity ────────────────────────────────────────── */

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

const AVATAR_TINTS = [
  "bg-cobalt-100 text-cobalt-700",
  "bg-teal-100 text-teal-700",
  "bg-violet-100 text-violet-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
];

export function avatarTint(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[hash % AVATAR_TINTS.length]!;
}

export function firstName(full: string) {
  return full.split(/\s+/)[0] ?? full;
}

export function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/* ── Links ───────────────────────────────────────────── */

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Cleans up a user-entered web address: "www.firma.fi/jobs" becomes
 * "https://www.firma.fi/jobs". Returns null for anything that is not a
 * plausible http(s) address (e.g. "javascript:…" or plain words).
 */
export function normalizeUrl(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  const withScheme = SCHEME.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return withScheme;
  } catch {
    return null;
  }
}

/** Safe href for a stored link (older records may lack a scheme); undefined when unusable. */
export function safeHref(url: string | undefined): string | undefined {
  return url ? (normalizeUrl(url) ?? undefined) : undefined;
}

