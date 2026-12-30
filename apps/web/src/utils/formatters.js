export function formatDateTime(isoString) {
  if (!isoString) return "-";
  const d = new Date(isoString);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export function exportTransactionsCSV(transactions, filename = "sanchay-statement.csv") {
  const headers = ["Date & Time", "Hundi", "Type", "Amount (INR)", "Note", "Reference ID"];
  const rows = transactions.map((tx) => [
    `"${formatDateTime(tx.createdAt)}"`,
    `"${tx.hundi?.title || ""}"`,
    tx.type,
    tx.amount,
    `"${(tx.note || "").replace(/"/g, '""')}"`,
    `"${tx.referenceId || ""}"`,
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
