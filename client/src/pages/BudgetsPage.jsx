import { useEffect, useState } from "react";
import api from "../services/api";
import { formatCurrency, formatDate, toInputDate, monthRange } from "../utils/format";

const emptyForm = () => {
  const r = monthRange();
  return {
    name: "",
    periodType: "monthly",
    amount: "",
    startDate: r.start,
    endDate: r.end,
    alertThreshold: 80,
  };
};

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // budget object or null
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/budgets");
      setBudgets(res.data.budgets || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load budgets.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      name: b.name,
      periodType: b.periodType,
      amount: String(b.amount),
      startDate: toInputDate(b.startDate),
      endDate: toInputDate(b.endDate),
      alertThreshold: b.alertThreshold ?? 80,
    });
    setFormError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setFormError("");
  };

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => {
      const next = { ...f, [name]: value };
      if (name === "periodType" && value === "monthly") {
        const r = monthRange(new Date(next.startDate || Date.now()));
        next.startDate = r.start;
        next.endDate = r.end;
      }
      return next;
    });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setFormError("Amount must be a valid non-negative number.");
      return;
    }
    if (!form.startDate || !form.endDate) {
      setFormError("Start and end dates are required.");
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      setFormError("End date must be on or after start date.");
      return;
    }
    const threshold = Number(form.alertThreshold);
    if (!Number.isFinite(threshold) || threshold < 1 || threshold > 100) {
      setFormError("Alert threshold must be between 1 and 100.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        periodType: form.periodType,
        amount,
        startDate: form.startDate,
        endDate: form.endDate,
        alertThreshold: threshold,
      };
      if (editing) {
        await api.put(`/budgets/${editing._id}`, payload);
        setNotice("Budget updated.");
      } else {
        await api.post("/budgets", payload);
        setNotice("Budget created.");
      }
      closeForm();
      await load();
      setTimeout(() => setNotice(""), 3000);
    } catch (err) {
      setFormError(err.response?.data?.message || "Failed to save budget.");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (b) => {
    const ok = window.confirm(
      `Delete "${b.name}"? This will also delete all expenses recorded against it. This cannot be undone.`
    );
    if (!ok) return;
    try {
      await api.delete(`/budgets/${b._id}`);
      setNotice("Budget deleted.");
      await load();
      setTimeout(() => setNotice(""), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete budget.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-700 mb-1">Planning</p>
          <h1 className="font-display text-3xl font-semibold text-stone-900 tracking-tight">Budgets</h1>
          <p className="mt-1 text-stone-600">Create and manage budgets for different periods.</p>
        </div>
        <button onClick={openCreate} className="btn-primary self-start">
          <PlusIcon className="h-4 w-4" />
          New budget
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      {/* Form */}
      {showForm && (
        <div className="card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">{editing ? "Edit budget" : "Create a new budget"}</h2>
              <p className="text-sm text-stone-500 mt-0.5">
                {editing ? "Update the details for this budget." : "Define the amount and period you want to track."}
              </p>
            </div>
            <button onClick={closeForm} className="btn-ghost p-2 -mr-2" aria-label="Close form">
              <XIcon className="h-5 w-5" />
            </button>
          </div>

          {formError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {formError}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-1">
                <label className="label" htmlFor="name">Budget name</label>
                <input id="name" name="name" className="input" placeholder="e.g. Monthly Budget" value={form.name} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="periodType">Period type</label>
                <select id="periodType" name="periodType" className="input" value={form.periodType} onChange={onChange}>
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="amount">Amount (₹)</label>
                <input id="amount" name="amount" type="number" min="0" step="0.01" className="input" placeholder="0.00" value={form.amount} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="startDate">Start date</label>
                <input id="startDate" name="startDate" type="date" className="input" value={form.startDate} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="endDate">End date</label>
                <input id="endDate" name="endDate" type="date" className="input" value={form.endDate} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="alertThreshold">Alert threshold (%)</label>
                <input id="alertThreshold" name="alertThreshold" type="number" min="1" max="100" className="input" value={form.alertThreshold} onChange={onChange} required />
                <p className="mt-1.5 text-xs text-stone-500">Get notified when spending reaches this percentage.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create budget"}
              </button>
              <button type="button" onClick={closeForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(2)].map((_, i) => <div key={i} className="h-48 bg-stone-200/70 rounded-2xl animate-pulse" />)}
        </div>
      ) : budgets.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <WalletIcon className="h-7 w-7" />
          </div>
          <h2 className="font-display text-xl font-semibold text-stone-900">No budgets yet</h2>
          <p className="mt-2 text-stone-600 max-w-md mx-auto">Create a budget to define how much you plan to spend in a period.</p>
          <button onClick={openCreate} className="btn-primary mt-6">Create your first budget</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((b) => (
            <BudgetCard key={b._id} budget={b} onEdit={() => openEdit(b)} onDelete={() => onDelete(b)} />
          ))}
        </div>
      )}
    </div>
  );
}

function BudgetCard({ budget: b, onEdit, onDelete }) {
  const percent = b.amount > 0 ? Math.min(Math.max((b.spent / b.amount) * 100, 0), 100) : 0;
  const over = b.remaining < 0;
  const near = !over && b.percentUsed >= b.alertThreshold;

  return (
    <div className="card p-5 sm:p-6 flex flex-col">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-semibold text-stone-900 truncate">{b.name}</h3>
            <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 capitalize">
              {b.periodType}
            </span>
            {over && (
              <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                Over budget
              </span>
            )}
            {near && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                Near limit
              </span>
            )}
          </div>
          <p className="text-sm text-stone-500 mt-1">
            {formatDate(b.startDate)} — {formatDate(b.endDate)}
          </p>
        </div>
        <div className="flex items-center gap-1 -mr-2 -mt-1 flex-shrink-0">
          <button onClick={onEdit} className="btn-ghost p-2" aria-label="Edit budget" title="Edit">
            <EditIcon className="h-4 w-4" />
          </button>
          <button onClick={onDelete} className="btn-ghost p-2 text-stone-500 hover:text-rose-600 hover:bg-rose-50" aria-label="Delete budget" title="Delete">
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-stone-500 mb-1">Budget</p>
          <p className="text-sm font-semibold text-stone-900 tabular-nums">{formatCurrency(b.amount)}</p>
        </div>
        <div>
          <p className="text-xs text-stone-500 mb-1">Spent</p>
          <p className="text-sm font-semibold text-stone-900 tabular-nums">{formatCurrency(b.spent)}</p>
        </div>
        <div>
          <p className="text-xs text-stone-500 mb-1">Remaining</p>
          <p className={`text-sm font-semibold tabular-nums ${over ? "text-rose-600" : "text-emerald-700"}`}>
            {formatCurrency(b.remaining)}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-xs text-stone-500 mb-1.5">
          <span>{b.percentUsed.toFixed(1)}% used</span>
          <span>Alert at {b.alertThreshold}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
          <div
            className={`h-full rounded-full ${over ? "bg-rose-500" : near ? "bg-amber-500" : "bg-brand-600"}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function PlusIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>);
}
function XIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round"/></svg>);
}
function EditIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 20h4l10.2-10.2a1 1 0 0 0 0-1.4l-2.6-2.6a1 1 0 0 0-1.4 0L4 16v4Z" strokeLinejoin="round"/><path d="M12.5 6.5l5 5" strokeLinecap="round"/></svg>);
}
function TrashIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 7h14" strokeLinecap="round"/><path d="M9 7V5h6v2M7 7l1 12h8l1-12" strokeLinecap="round" strokeLinejoin="round"/></svg>);
}
function WalletIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z"/><path d="M16 12h1.5" strokeLinecap="round"/></svg>);
}
