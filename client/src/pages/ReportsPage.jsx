import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import api from "../services/api";
import InvoiceModal from "../components/InvoiceModal";
import { downloadPdf } from "../utils/pdf";
import { formatCurrency, formatDate, categoryColor, escapeCsv } from "../utils/format";

export default function ReportsPage() {
  const [budgets, setBudgets] = useState([]);
  const [meta, setMeta] = useState({ categories: [] });
  const [filters, setFilters] = useState({
    budgetId: "",
    category: "",
    from: "",
    to: "",
  });
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewPdf, setPreviewPdf] = useState(false);

  useEffect(() => {
    api.get("/budgets").then((res) => setBudgets(res.data.budgets || [])).catch(() => {});
    api.get("/expenses/meta").then((res) => setMeta(res.data)).catch(() => {});
  }, []);

  const getReportParams = () => {
    const params = {};
    Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v; });
    params.sort = "-date";
    return params;
  };

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/expenses", { params: getReportParams() });
      setExpenses(res.data.expenses || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load report data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.budgetId, filters.category, filters.from, filters.to]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setFilters((f) => ({ ...f, [name]: value }));
  };

  const total = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);

  const byCategory = useMemo(() => {
    const map = new Map();
    for (const e of expenses) {
      const k = e.category || "Other";
      const prev = map.get(k) || { category: k, total: 0, count: 0 };
      prev.total += e.amount;
      prev.count += 1;
      map.set(k, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [expenses]);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const e of expenses) {
      const k = new Date(e.date).toISOString().slice(0, 10);
      const prev = map.get(k) || { date: k, total: 0, count: 0 };
      prev.total += e.amount;
      prev.count += 1;
      map.set(k, prev);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [expenses]);

  const byPayment = useMemo(() => {
    const map = new Map();
    for (const e of expenses) {
      const k = e.paymentMethod || "Other";
      const prev = map.get(k) || { method: k, total: 0, count: 0 };
      prev.total += e.amount;
      prev.count += 1;
      map.set(k, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [expenses]);

  const selectedBudget = budgets.find((b) => b._id === filters.budgetId);

  const exportCsv = () => {
    const header = ["Date", "Budget", "Category", "Payment Method", "Amount", "Description"];
    const rows = expenses.map((e) => [
      new Date(e.date).toISOString().slice(0, 10),
      e.budget?.name || "",
      e.category,
      e.paymentMethod,
      e.amount,
      e.description || "",
    ]);
    const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const namePart = selectedBudget ? selectedBudget.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "all-budgets";
    a.download = `expenses-${namePart}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPdf = async () => {
    setError("");
    try {
      await downloadPdf(
        "/invoices/report/pdf",
        `expense-report-${new Date().toISOString().slice(0, 10)}.pdf`,
        getReportParams()
      );
    } catch (err) {
      setError(err.response?.data?.message || "Failed to export PDF.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-700 mb-1">Insights</p>
          <h1 className="font-display text-3xl font-semibold text-stone-900 tracking-tight">Reports</h1>
          <p className="mt-1 text-stone-600">Analyze spending patterns and export your records.</p>
        </div>
        <div className="flex flex-wrap gap-2 self-start">
          <button onClick={exportCsv} className="btn-secondary" disabled={expenses.length === 0}>
            <DownloadIcon className="h-4 w-4" />
            Export CSV
          </button>
          <button onClick={() => setPreviewPdf(true)} className="btn-secondary" disabled={expenses.length === 0}>
            <EyeIcon className="h-4 w-4" />
            Preview PDF
          </button>
          <button onClick={exportPdf} className="btn-primary" disabled={expenses.length === 0}>
            <DownloadIcon className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      {/* Filters */}
      <div className="card p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="label" htmlFor="r-budget">Budget</label>
            <select id="r-budget" name="budgetId" className="input" value={filters.budgetId} onChange={onChange}>
              <option value="">All budgets</option>
              {budgets.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="r-category">Category</label>
            <select id="r-category" name="category" className="input" value={filters.category} onChange={onChange}>
              <option value="">All categories</option>
              {(meta.categories || []).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="r-from">From date</label>
            <input id="r-from" name="from" type="date" className="input" value={filters.from} onChange={onChange} />
          </div>
          <div>
            <label className="label" htmlFor="r-to">To date</label>
            <input id="r-to" name="to" type="date" className="input" value={filters.to} onChange={onChange} />
          </div>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="text-sm font-medium text-stone-500">Total spent</p>
          <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">{formatCurrency(total)}</p>
          <p className="mt-1.5 text-xs text-stone-500">For the selected filters</p>
        </div>
        <div className="card p-5">
          <p className="text-sm font-medium text-stone-500">Transactions</p>
          <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">{expenses.length}</p>
          <p className="mt-1.5 text-xs text-stone-500">Expense entries</p>
        </div>
        <div className="card p-5">
          <p className="text-sm font-medium text-stone-500">Average expense</p>
          <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">
            {formatCurrency(expenses.length ? total / expenses.length : 0)}
          </p>
          <p className="mt-1.5 text-xs text-stone-500">Per transaction</p>
        </div>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-stone-500">Loading report…</div>
      ) : expenses.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-stone-800 font-medium">No data for the selected filters</p>
          <p className="text-sm text-stone-500 mt-1">Add expenses or adjust the filters to see a report.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="card p-5 sm:p-6 lg:col-span-3">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-stone-900">Spending by date</h2>
                <p className="text-sm text-stone-500 mt-0.5">How much you spent each day.</p>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byDate} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e5e4" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#78716c" }} tickLine={false} axisLine={{ stroke: "#e7e5e4" }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fontSize: 12, fill: "#78716c" }} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${(v/1000).toFixed(1)}k` : v}`} width={52} />
                    <Tooltip
                      cursor={{ fill: "#f5f5f4" }}
                      contentStyle={{ borderRadius: "10px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)", fontSize: "13px" }}
                      formatter={(value) => [formatCurrency(value), "Spent"]}
                      labelFormatter={(label) => formatDate(label)}
                    />
                    <Bar dataKey="total" fill="#3a8481" radius={[5, 5, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 sm:p-6 lg:col-span-2">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-stone-900">Spending by category</h2>
                <p className="text-sm text-stone-500 mt-0.5">Share of total by category.</p>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory} dataKey="total" nameKey="category" innerRadius={55} outerRadius={85} paddingAngle={2} stroke="none">
                      {byCategory.map((entry) => (
                        <Cell key={entry.category} fill={categoryColor(entry.category)} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ borderRadius: "10px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)", fontSize: "13px" }}
                      formatter={(value, name) => [formatCurrency(value), name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2">
                {byCategory.slice(0, 6).map((c) => {
                  const pct = total > 0 ? (c.total / total) * 100 : 0;
                  return (
                    <li key={c.category} className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: categoryColor(c.category) }} />
                        <span className="text-stone-700 truncate">{c.category}</span>
                      </span>
                      <span className="text-stone-600 tabular-nums whitespace-nowrap">{formatCurrency(c.total)} <span className="text-stone-400">({pct.toFixed(0)}%)</span></span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Category breakdown table */}
            <div className="card">
              <div className="px-5 sm:px-6 py-4 border-b border-stone-100">
                <h2 className="text-base font-semibold text-stone-900">Category breakdown</h2>
                <p className="text-sm text-stone-500 mt-0.5">Totals grouped by category.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-stone-500 border-b border-stone-100">
                      <th className="font-medium px-5 sm:px-6 py-3">Category</th>
                      <th className="font-medium px-5 sm:px-6 py-3 text-right">Transactions</th>
                      <th className="font-medium px-5 sm:px-6 py-3 text-right">Total</th>
                      <th className="font-medium px-5 sm:px-6 py-3 text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {byCategory.map((c) => (
                      <tr key={c.category}>
                        <td className="px-5 sm:px-6 py-3">
                          <span className="inline-flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: categoryColor(c.category) }} />
                            <span className="text-stone-800">{c.category}</span>
                          </span>
                        </td>
                        <td className="px-5 sm:px-6 py-3 text-right text-stone-600 tabular-nums">{c.count}</td>
                        <td className="px-5 sm:px-6 py-3 text-right font-medium text-stone-900 tabular-nums">{formatCurrency(c.total)}</td>
                        <td className="px-5 sm:px-6 py-3 text-right text-stone-600 tabular-nums">{total > 0 ? ((c.total / total) * 100).toFixed(1) : 0}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payment method / date summary */}
            <div className="card">
              <div className="px-5 sm:px-6 py-4 border-b border-stone-100">
                <h2 className="text-base font-semibold text-stone-900">Payment methods</h2>
                <p className="text-sm text-stone-500 mt-0.5">How you paid.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-stone-500 border-b border-stone-100">
                      <th className="font-medium px-5 sm:px-6 py-3">Method</th>
                      <th className="font-medium px-5 sm:px-6 py-3 text-right">Transactions</th>
                      <th className="font-medium px-5 sm:px-6 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {byPayment.map((p) => (
                      <tr key={p.method}>
                        <td className="px-5 sm:px-6 py-3 text-stone-800">{p.method}</td>
                        <td className="px-5 sm:px-6 py-3 text-right text-stone-600 tabular-nums">{p.count}</td>
                        <td className="px-5 sm:px-6 py-3 text-right font-medium text-stone-900 tabular-nums">{formatCurrency(p.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 sm:px-6 py-4 border-t border-stone-100 bg-stone-50/50">
                <p className="text-xs text-stone-500">
                  Tip: use the date range filters above to generate a report for a specific period, then export it as CSV.
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {previewPdf && (
        <InvoiceModal
          path="/invoices/report/pdf"
          params={getReportParams()}
          filename={`expense-report-${new Date().toISOString().slice(0, 10)}.pdf`}
          title="Expense report invoice"
          onClose={() => setPreviewPdf(false)}
        />
      )}
    </div>
  );
}

function DownloadIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3v12m0 0 4-4m-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17v2h14v-2" strokeLinecap="round" />
    </svg>
  );
}
function EyeIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}
