import { localeOf } from "./i18n.js";

export const MAX_HUNDIS = 6;
export const PLANS = [
  { months: 6, price: 199 },
  { months: 12, price: 299 },
  { months: 24, price: 499 },
  { months: 36, price: 699 },
  { months: 48, price: 849 },
  { months: 60, price: 999 },
  { months: 72, price: 1099 },
];
export const COOLING_MS = 72 * 3600 * 1000;

export const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

export const formatDate = (d, lang) =>
  new Date(d).toLocaleDateString(localeOf(lang), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export function unwrap(res) {
  return res?.data?.data ?? res?.data?.hundi ?? res?.data;
}

// Days in a row (ending today or yesterday) that have at least one saving
export function streakOf(deposits, now = Date.now()) {
  const days = new Set(deposits.map((d) => new Date(d.createdAt).toDateString()));
  const day = new Date(now);
  if (!days.has(day.toDateString())) day.setDate(day.getDate() - 1);
  let n = 0;
  while (days.has(day.toDateString())) {
    n += 1;
    day.setDate(day.getDate() - 1);
  }
  return n;
}

export function toHundi(raw, txs = [], now = Date.now()) {
  const deposits = txs
    .filter((t) => t.hundiId === raw.id)
    .map((t) => ({ id: t.id, amount: t.amount == null ? null : Number(t.amount), note: t.note || "", createdAt: t.createdAt }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const created = new Date(raw.createdAt || now).getTime();
  const matures = new Date(raw.maturityDate).getTime();
  const total = Math.max(1, matures - created);
  return {
    id: raw.id,
    title: raw.title || "Hundi",
    lockMonths: Number(raw.lockMonths),
    maturityDate: raw.maturityDate,
    daysLeft: Math.max(0, Math.ceil((matures - now) / 86400000)),
    progress: Math.min(100, Math.max(0, Math.round(((now - created) / total) * 100))),
    matured: now >= matures,
    coolingEndsAt:
      raw.status === "COOLING_OFF" && raw.breakGlassStartedAt
        ? new Date(raw.breakGlassStartedAt).getTime() + COOLING_MS
        : null,
    deposits,
  };
}

export function downloadCSV(hundi) {
  const cell = (v) => {
    const s = String(v).replace(/"/g, '""');
    // Stop spreadsheet apps from running a note as a formula
    return `"${/^[=+\-@]/.test(s) ? "'" : ""}${s}"`;
  };
  const rows = hundi.deposits.map((d) =>
    [cell(new Date(d.createdAt).toLocaleString("en-IN")), cell(d.note), d.amount].join(",")
  );
  const blob = new Blob(["\ufeffDate & Time,Note,Amount (INR)\n" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sanchay_${hundi.title.replace(/\s+/g, "_")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
