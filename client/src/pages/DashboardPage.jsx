import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import api from "../services/api";
import { formatCurrency, formatDate, categoryColor } from "../utils/format";

export default function DashboardPage() {
  const [budgets, setBudgets] = useState([]);
  const [selectedBudgetId, setSelectedBudgetId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/budgets")
      .then((res) => {
        setBudgets(res.data.budgets || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const url = selectedBudgetId ? `/dashboard?budgetId=${selectedBudgetId}` : "/dashboard";
    api
      .get(url)
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || "Failed to load dashboard.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBudgetId]);

  const budget = data?.budget;
  const summary = data?.summary;
  const byCategory = data?.byCategory || [];
  const byDate = data?.byDate || [];
  const recent = data?.recentTransactions || [];
  const alerts = data?.alerts || [];

  const percent = summary ? Math.min(Math.max(summary.percentUsed, 0), 100) : 0;
  const over = summary ? summary.remaining < 0 : false;

  const dateChartData = useMemo(() => {
    // show last 14 points max for readability
    const slice = byDate.slice(-14);
    return slice.map((d) => ({
      ...d,
      label: d.date.slice(5), // MM-DD
    }));
  }, [byDate]);

  if (loading && !data) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-700 mb-1">Overview</p>
          <h1 className="font-display text-3xl font-semibold text-stone-900 tracking-tight">Dashboard</h1>
          <p className="mt-1 text-stone-600">See your budget status and recent spending at a glance.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="min-w-[220px]">
            <label className="label sr-only" htmlFor="budgetSelect">Budget</label>
            <select
              id="budgetSelect"
              className="input"
              value={selectedBudgetId}
              onChange={(e) => setSelectedBudgetId(e.target.value)}
            >
              <option value="">Current budget (auto)</option>
              {budgets.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.periodType})
                </option>
              ))}
            </select>
          </div>
          <Link to="/expenses" className="btn-primary whitespace-nowrap">
            <PlusIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Add expense</span>
            <span className="sm:hidden">Add</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      {alerts.length > 0 && (
        <div className="space-y-3">
          {alerts.map((a, i) => (
            <div
              key={i}
              className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-3 ${
                a.type === "danger"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <AlertIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">{a.type === "danger" ? "Budget exceeded" : "Spending alert"}</p>
                <p className="mt-0.5 opacity-90">{a.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {!budget ? (
        <div className="card p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <WalletIcon className="h-7 w-7" />
          </div>
          <h2 className="font-display text-xl font-semibold text-stone-900">No budget yet</h2>
          <p className="mt-2 text-stone-600 max-w-md mx-auto">
            Create a budget to start tracking your spending and see your remaining balance here.
          </p>
          <Link to="/budgets" className="btn-primary mt-6 inline-flex">
            Create a budget
          </Link>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label="Total budget"
              value={formatCurrency(summary.totalBudget)}
              note={budget.name}
              tone="neutral"
              icon={<WalletIcon className="h-5 w-5" />}
            />
            <StatCard
              label="Amount spent"
              value={formatCurrency(summary.totalSpent)}
              note={`${summary.transactionCount} transaction${summary.transactionCount === 1 ? "" : "s"}`}
              tone="neutral"
              icon={<TrendUpIcon className="h-5 w-5" />}
            />
            <StatCard
              label="Remaining"
              value={formatCurrency(summary.remaining)}
              note={over ? "Over budget" : "Available to spend"}
              tone={over ? "danger" : "good"}
              icon={<BalanceIcon className="h-5 w-5" />}
            />
            <StatCard
              label="Budget used"
              value={`${summary.percentUsed.toFixed(1)}%`}
              note={`Alert at ${budget.alertThreshold}%`}
              tone={over ? "danger" : summary.percentUsed >= budget.alertThreshold ? "warn" : "neutral"}
              icon={<PercentIcon className="h-5 w-5" />}
            />
          </div>

          {/* Progress */}
          <div className="card p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-stone-900">Budget progress</h2>
                <p className="text-sm text-stone-500 mt-0.5">
                  {formatDate(budget.startDate)} — {formatDate(budget.endDate)}{" "}
                  <span className="text-stone-400">·</span>{" "}
                  <span className="capitalize">{budget.periodType}</span>
                </p>
              </div>
              <div className="text-sm text-stone-600">
                <span className="font-semibold text-stone-900">{formatCurrency(summary.totalSpent)}</span>
                <span className="text-stone-400"> of </span>
                <span>{formatCurrency(summary.totalBudget)}</span>
              </div>
            </div>
            <div className="h-3 w-full rounded-full bg-stone-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  over ? "bg-rose-500" : summary.percentUsed >= budget.alertThreshold ? "bg-amber-500" : "bg-brand-600"
                }`}
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-stone-500">
              <span>0%</span>
              <span className={over ? "text-rose-600 font-medium" : ""}>
                {over ? `Exceeded by ${formatCurrency(Math.abs(summary.remaining))}` : `${formatCurrency(summary.remaining)} left`}
              </span>
              <span>100%</span>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="card p-5 sm:p-6 lg:col-span-3">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-stone-900">Spending over time</h2>
                <p className="text-sm text-stone-500 mt-0.5">Daily totals for this budget period.</p>
              </div>
              {dateChartData.length === 0 ? (
                <EmptyChart message="No expenses recorded yet." />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dateChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e5e4" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#78716c" }} tickLine={false} axisLine={{ stroke: "#e7e5e4" }} />
                      <YAxis tick={{ fontSize: 12, fill: "#78716c" }} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${(v/1000).toFixed(1)}k` : v}`} width={52} />
                      <Tooltip
                        cursor={{ fill: "#f5f5f4" }}
                        contentStyle={{ borderRadius: "10px", border: "1px solid #e7e5e4", boxShadow: "0 4px 12px rgba(0,0,0,0.06)", fontSize: "13px" }}
                        formatter={(value) => [formatCurrency(value), "Spent"]}
                        labelFormatter={(label, payload) => payload?.[0]?.payload?.date || label}
                      />
                      <Bar dataKey="total" fill="#3a8481" radius={[5, 5, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card p-5 sm:p-6 lg:col-span-2">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-stone-900">By category</h2>
                <p className="text-sm text-stone-500 mt-0.5">Where your money went.</p>
              </div>
              {byCategory.length === 0 ? (
                <EmptyChart message="No category data yet." />
              ) : (
                <div className="flex flex-col items-center">
                  <div className="h-52 w-full">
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
                  <ul className="w-full mt-2 space-y-2">
                    {byCategory.slice(0, 5).map((c) => {
                      const pct = summary.totalSpent > 0 ? (c.total / summary.totalSpent) * 100 : 0;
                      return (
                        <li key={c.category} className="flex items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: categoryColor(c.category) }} />
                            <span className="text-stone-700 truncate">{c.category}</span>
                          </span>
                          <span className="text-stone-500 tabular-nums whitespace-nowrap">
                            {formatCurrency(c.total)} <span className="text-stone-400">({pct.toFixed(0)}%)</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Recent transactions */}
          <div className="card">
            <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-stone-900">Recent transactions</h2>
                <p className="text-sm text-stone-500 mt-0.5">Your latest expenses for this budget.</p>
              </div>
              <Link to="/expenses" className="text-sm font-medium text-brand-700 hover:text-brand-800">
                View all
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-stone-500">
                No transactions yet.{" "}
                <Link to="/expenses" className="text-brand-700 font-medium hover:underline">Add your first expense</Link>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-stone-500 border-b border-stone-100">
                      <th className="font-medium px-5 sm:px-6 py-3">Date</th>
                      <th className="font-medium px-5 sm:px-6 py-3">Category</th>
                      <th className="font-medium px-5 sm:px-6 py-3">Description</th>
                      <th className="font-medium px-5 sm:px-6 py-3">Method</th>
                      <th className="font-medium px-5 sm:px-6 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {recent.map((t) => (
                      <tr key={t._id} className="hover:bg-stone-50/70">
                        <td className="px-5 sm:px-6 py-3 text-stone-700 whitespace-nowrap">{formatDate(t.date)}</td>
                        <td className="px-5 sm:px-6 py-3">
                          <span className="inline-flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: categoryColor(t.category) }} />
                            <span className="text-stone-800">{t.category}</span>
                          </span>
                        </td>
                        <td className="px-5 sm:px-6 py-3 text-stone-600 max-w-[240px] truncate">{t.description || <span className="text-stone-400">—</span>}</td>
                        <td className="px-5 sm:px-6 py-3 text-stone-600">{t.paymentMethod}</td>
                        <td className="px-5 sm:px-6 py-3 text-right font-medium text-stone-900 tabular-nums">{formatCurrency(t.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, note, tone = "neutral", icon }) {
  const toneStyles = {
    neutral: "bg-brand-50 text-brand-700",
    good: "bg-emerald-50 text-emerald-700",
    warn: "bg-amber-50 text-amber-700",
    danger: "bg-rose-50 text-rose-700",
  };
  const valueTone = {
    neutral: "text-stone-900",
    good: "text-emerald-700",
    warn: "text-amber-700",
    danger: "text-rose-700",
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-stone-500">{label}</p>
          <p className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${valueTone[tone]}`}>{value}</p>
          <p className="mt-1.5 text-xs text-stone-500">{note}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${toneStyles[tone]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <div className="h-56 flex items-center justify-center rounded-xl bg-stone-50 border border-dashed border-stone-200">
      <p className="text-sm text-stone-500">{message}</p>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-10 w-64 bg-stone-200 rounded-lg" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-stone-200/70 rounded-2xl" />)}
      </div>
      <div className="h-28 bg-stone-200/70 rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-80 bg-stone-200/70 rounded-2xl" />
        <div className="h-80 bg-stone-200/70 rounded-2xl" />
      </div>
    </div>
  );
}

function PlusIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>);
}
function AlertIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 8v5l3 2" strokeLinecap="round"/><circle cx="12" cy="12" r="8.5"/></svg>);
}
function WalletIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z"/><path d="M16 12h1.5" strokeLinecap="round"/></svg>);
}
function TrendUpIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 17l6-6 4 4 6-8" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 7h6v6" strokeLinecap="round" strokeLinejoin="round"/></svg>);
}
function BalanceIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3v18M7 7c0 2.2-1.8 4-4 4m8-4c0 2.2 1.8 4 4 4M5 7h6m2 0h6M8 21h8" strokeLinecap="round"/></svg>);
}
function PercentIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M7 17 17 7" strokeLinecap="round"/><circle cx="8" cy="8" r="1.5"/><circle cx="16" cy="16" r="1.5"/></svg>);
}
