import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import InvoiceModal from "../components/InvoiceModal";
import { downloadPdf } from "../utils/pdf";
import { formatCurrency, formatDate, toInputDate, todayInput, categoryColor } from "../utils/format";

const emptyForm = (defaultBudgetId = "") => ({
  budgetId: defaultBudgetId,
  amount: "",
  date: todayInput(),
  category: "Food",
  paymentMethod: "Cash",
  description: "",
});

export default function ExpensesPage() {
  const [budgets, setBudgets] = useState([]);
  const [meta, setMeta] = useState({ categories: [], paymentMethods: [] });
  const [expenses, setExpenses] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState("success"); // success | warning | danger

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [previewInvoice, setPreviewInvoice] = useState(null);

  // filters
  const [filters, setFilters] = useState({
    budgetId: "",
    category: "",
    paymentMethod: "",
    from: "",
    to: "",
    q: "",
    sort: "-date",
  });

  const loadBudgets = async () => {
    const res = await api.get("/budgets");
    const list = res.data.budgets || [];
    setBudgets(list);
    return list;
  };

  const loadMeta = async () => {
    try {
      const res = await api.get("/expenses/meta");
      setMeta(res.data);
    } catch {
      // fall back to defaults
      setMeta({
        categories: ["Food","Transport","Housing","Utilities","Health","Entertainment","Shopping","Education","Travel","Other"],
        paymentMethods: ["Cash","Card","UPI","Bank Transfer","Other"],
      });
    }
  };

  const loadExpenses = async (activeFilters = filters) => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      Object.entries(activeFilters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await api.get("/expenses", { params });
      setExpenses(res.data.expenses || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load expenses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      await Promise.all([loadMeta(), loadBudgets()]);
      await loadExpenses(filters);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When filters change, reload.
  useEffect(() => {
    loadExpenses(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.budgetId, filters.category, filters.paymentMethod, filters.from, filters.to, filters.sort]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => loadExpenses(filters), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.q]);

  const defaultBudgetId = useMemo(() => {
    if (filters.budgetId) return filters.budgetId;
    const today = new Date();
    const current = budgets.find((b) => b.isActive && new Date(b.startDate) <= today && new Date(b.endDate) >= today);
    return current?._id || budgets[0]?._id || "";
  }, [budgets, filters.budgetId]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(defaultBudgetId));
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (e) => {
    setEditing(e);
    setForm({
      budgetId: e.budget?._id || e.budget || "",
      amount: String(e.amount),
      date: toInputDate(e.date),
      category: e.category,
      paymentMethod: e.paymentMethod,
      description: e.description || "",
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
    setForm((f) => ({ ...f, [name]: value }));
  };

  const onFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((f) => ({ ...f, [name]: value }));
  };

  const resetFilters = () => {
    setFilters({ budgetId: "", category: "", paymentMethod: "", from: "", to: "", q: "", sort: "-date" });
  };

  const showBudgetNotice = (status, action) => {
    if (!status) {
      setNoticeTone("success");
      setNotice(`Expense ${action} successfully.`);
      setTimeout(() => setNotice(""), 3000);
      return;
    }
    if (status.isOverBudget) {
      setNoticeTone("danger");
      setNotice(`Expense ${action}. Warning: "${status.budgetName}" is over budget by ${formatCurrency(Math.abs(status.remaining))}.`);
    } else if (status.isNearThreshold) {
      setNoticeTone("warning");
      setNotice(`Expense ${action}. Heads up: you've used ${status.percentUsed.toFixed(1)}% of "${status.budgetName}".`);
    } else {
      setNoticeTone("success");
      setNotice(`Expense ${action}. Remaining in "${status.budgetName}": ${formatCurrency(status.remaining)}.`);
    }
    setTimeout(() => setNotice(""), 5000);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Amount must be a number greater than 0.");
      return;
    }
    if (!form.budgetId) {
      setFormError("Please select a budget.");
      return;
    }
    if (!form.date) {
      setFormError("Please select a date.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        budgetId: form.budgetId,
        amount,
        date: form.date,
        category: form.category,
        paymentMethod: form.paymentMethod,
        description: form.description.trim(),
      };
      let res;
      if (editing) {
        res = await api.put(`/expenses/${editing._id}`, payload);
        showBudgetNotice(res.data.budgetStatus, "updated");
      } else {
        res = await api.post("/expenses", payload);
        showBudgetNotice(res.data.budgetStatus, "added");
      }
      closeForm();
      await Promise.all([loadExpenses(filters), loadBudgets()]); // refresh budget stats too
    } catch (err) {
      setFormError(err.response?.data?.message || "Failed to save expense.");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (expense) => {
    const ok = window.confirm(`Delete this ${expense.category} expense of ${formatCurrency(expense.amount)}?`);
    if (!ok) return;
    try {
      const res = await api.delete(`/expenses/${expense._id}`);
      showBudgetNotice(res.data.budgetStatus, "deleted");
      await Promise.all([loadExpenses(filters), loadBudgets()]);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete expense.");
    }
  };

  const selectedBudgetName = budgets.find((b) => b._id === filters.budgetId)?.name;

  const invoiceFilename = (e) => `invoice-${e._id}.pdf`;

  const downloadInvoice = async (e) => {
    try {
      await downloadPdf(`/invoices/expense/${e._id}/pdf`, invoiceFilename(e), { download: "1" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to download invoice PDF.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-700 mb-1">Tracking</p>
          <h1 className="font-display text-3xl font-semibold text-stone-900 tracking-tight">Expenses</h1>
          <p className="mt-1 text-stone-600">Record daily spending and keep your budget on track.</p>
        </div>
        <button onClick={openCreate} className="btn-primary self-start" disabled={budgets.length === 0}>
          <PlusIcon className="h-4 w-4" />
          Add expense
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            noticeTone === "danger"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : noticeTone === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {notice}
        </div>
      )}
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      {budgets.length === 0 && !loading && (
        <div className="card p-8 text-center">
          <h2 className="text-lg font-semibold text-stone-900">Create a budget first</h2>
          <p className="mt-2 text-stone-600 text-sm">Expenses are tracked against a budget. Create one to get started.</p>
          <Link to="/budgets" className="btn-primary mt-5 inline-flex">Go to Budgets</Link>
        </div>
      )}

      {/* Add/Edit form */}
      {showForm && (
        <div className="card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-semibold text-stone-900">{editing ? "Edit expense" : "Add an expense"}</h2>
              <p className="text-sm text-stone-500 mt-0.5">Enter the details of your spending.</p>
            </div>
            <button onClick={closeForm} className="btn-ghost p-2 -mr-2" aria-label="Close">
              <XIcon className="h-5 w-5" />
            </button>
          </div>
          {formError && <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{formError}</div>}
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="label" htmlFor="budgetId">Budget</label>
                <select id="budgetId" name="budgetId" className="input" value={form.budgetId} onChange={onChange} required>
                  <option value="">Select a budget</option>
                  {budgets.map((b) => (
                    <option key={b._id} value={b._id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="amount">Amount (₹)</label>
                <input id="amount" name="amount" type="number" min="0.01" step="0.01" className="input" placeholder="0.00" value={form.amount} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="date">Date</label>
                <input id="date" name="date" type="date" className="input" value={form.date} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="category">Category</label>
                <select id="category" name="category" className="input" value={form.category} onChange={onChange} required>
                  {(meta.categories.length ? meta.categories : ["Food","Transport","Housing","Utilities","Health","Entertainment","Shopping","Education","Travel","Other"]).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="paymentMethod">Payment method</label>
                <select id="paymentMethod" name="paymentMethod" className="input" value={form.paymentMethod} onChange={onChange} required>
                  {(meta.paymentMethods.length ? meta.paymentMethods : ["Cash","Card","UPI","Bank Transfer","Other"]).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="label" htmlFor="description">Description <span className="text-stone-400 font-normal">(optional)</span></label>
                <input id="description" name="description" className="input" placeholder="e.g. Groceries at local market" value={form.description} onChange={onChange} maxLength={300} />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Add expense"}
              </button>
              <button type="button" onClick={closeForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-sm font-semibold text-stone-900">Filter expenses</h2>
          <button onClick={resetFilters} className="text-sm text-stone-500 hover:text-stone-800">Clear filters</button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="label" htmlFor="f-budget">Budget</label>
            <select id="f-budget" name="budgetId" className="input" value={filters.budgetId} onChange={onFilterChange}>
              <option value="">All budgets</option>
              {budgets.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-category">Category</label>
            <select id="f-category" name="category" className="input" value={filters.category} onChange={onFilterChange}>
              <option value="">All categories</option>
              {(meta.categories.length ? meta.categories : []).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-method">Payment method</label>
            <select id="f-method" name="paymentMethod" className="input" value={filters.paymentMethod} onChange={onFilterChange}>
              <option value="">All methods</option>
              {(meta.paymentMethods.length ? meta.paymentMethods : []).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-sort">Sort by</label>
            <select id="f-sort" name="sort" className="input" value={filters.sort} onChange={onFilterChange}>
              <option value="-date">Date (newest first)</option>
              <option value="date">Date (oldest first)</option>
              <option value="-amount">Amount (high to low)</option>
              <option value="amount">Amount (low to high)</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-from">From date</label>
            <input id="f-from" name="from" type="date" className="input" value={filters.from} onChange={onFilterChange} />
          </div>
          <div>
            <label className="label" htmlFor="f-to">To date</label>
            <input id="f-to" name="to" type="date" className="input" value={filters.to} onChange={onFilterChange} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="f-q">Search description</label>
            <input id="f-q" name="q" className="input" placeholder="Search by description…" value={filters.q} onChange={onFilterChange} />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              {selectedBudgetName ? `Expenses — ${selectedBudgetName}` : "All expenses"}
            </h2>
            <p className="text-sm text-stone-500 mt-0.5">
              {expenses.length} {expenses.length === 1 ? "entry" : "entries"} · Total {formatCurrency(total)}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-stone-500">Loading expenses…</div>
        ) : expenses.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-stone-700 font-medium">No expenses found</p>
            <p className="text-sm text-stone-500 mt-1">
              {budgets.length > 0 ? "Try adjusting filters or add a new expense." : "Create a budget, then add your first expense."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-stone-500 border-b border-stone-100 bg-stone-50/50">
                  <th className="font-medium px-5 sm:px-6 py-3">Date</th>
                  <th className="font-medium px-5 sm:px-6 py-3">Category</th>
                  <th className="font-medium px-5 sm:px-6 py-3">Description</th>
                  <th className="font-medium px-5 sm:px-6 py-3">Budget</th>
                  <th className="font-medium px-5 sm:px-6 py-3">Method</th>
                  <th className="font-medium px-5 sm:px-6 py-3 text-right">Amount</th>
                  <th className="font-medium px-5 sm:px-6 py-3 text-right">Invoice</th>
                  <th className="font-medium px-5 sm:px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {expenses.map((e) => (
                  <tr key={e._id} className="hover:bg-stone-50/70">
                    <td className="px-5 sm:px-6 py-3 text-stone-700 whitespace-nowrap">{formatDate(e.date)}</td>
                    <td className="px-5 sm:px-6 py-3">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: categoryColor(e.category) }} />
                        <span className="text-stone-800">{e.category}</span>
                      </span>
                    </td>
                    <td className="px-5 sm:px-6 py-3 text-stone-600 max-w-[260px]">
                      <span className="block truncate" title={e.description || ""}>
                        {e.description || <span className="text-stone-400">—</span>}
                      </span>
                    </td>
                    <td className="px-5 sm:px-6 py-3 text-stone-600 whitespace-nowrap">{e.budget?.name || "—"}</td>
                    <td className="px-5 sm:px-6 py-3 text-stone-600 whitespace-nowrap">{e.paymentMethod}</td>
                    <td className="px-5 sm:px-6 py-3 text-right font-medium text-stone-900 tabular-nums whitespace-nowrap">{formatCurrency(e.amount)}</td>
                    <td className="px-5 sm:px-6 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setPreviewInvoice({ id: e._id, category: e.category, filename: invoiceFilename(e) })}
                          className="p-2 rounded-lg text-stone-500 hover:text-brand-700 hover:bg-brand-50"
                          aria-label="View invoice PDF"
                          title="View invoice PDF"
                        >
                          <EyeIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => downloadInvoice(e)}
                          className="p-2 rounded-lg text-stone-500 hover:text-brand-700 hover:bg-brand-50"
                          aria-label="Download invoice PDF"
                          title="Download invoice PDF"
                        >
                          <FileDownIcon className="h-4 w-4" />
                        </button>
                        <button onClick={() => openEdit(e)} className="p-2 rounded-lg text-stone-500 hover:text-brand-700 hover:bg-brand-50" aria-label="Edit expense" title="Edit">
                          <EditIcon className="h-4 w-4" />
                        </button>
                        <button onClick={() => onDelete(e)} className="p-2 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50" aria-label="Delete expense" title="Delete">
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewInvoice && (
        <InvoiceModal
          path={`/invoices/expense/${previewInvoice.id}/pdf`}
          filename={previewInvoice.filename}
          title={`Invoice — ${previewInvoice.category}`}
          onClose={() => setPreviewInvoice(null)}
        />
      )}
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
function EyeIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" strokeLinejoin="round"/><circle cx="12" cy="12" r="2.5"/></svg>);
}
function FileDownIcon({ className }) {
  return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M14 3v5h5" strokeLinejoin="round"/><path d="M14 3H6v18h12V8l-4-5Z" strokeLinejoin="round"/><path d="M12 12v5m0 0 2-2m-2 2-2-2" strokeLinecap="round" strokeLinejoin="round"/></svg>);
}
