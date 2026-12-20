export function formatCurrency(amount, currency = "INR") {
  const n = Number(amount) || 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `₹${n.toFixed(2)}`;
  }
}

export function formatDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function toInputDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60000);
  return local.toISOString().slice(0, 10);
}

export function todayInput() {
  return toInputDate(new Date());
}

export function monthRange(date = new Date()) {
  const d = new Date(date);
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { start: toInputDate(start), end: toInputDate(end) };
}

export function categoryColor(category) {
  const map = {
    Food: "#3a8481",
    Transport: "#5b7fb8",
    Housing: "#b07d62",
    Utilities: "#8a7ab5",
    Health: "#6a9a6d",
    Entertainment: "#d4a04a",
    Shopping: "#c76b7e",
    Education: "#5a9aa8",
    Travel: "#7a8f5a",
    Other: "#8c8680",
  };
  return map[category] || "#8c8680";
}

export function escapeCsv(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
