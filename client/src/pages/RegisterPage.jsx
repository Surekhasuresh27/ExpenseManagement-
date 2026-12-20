import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { monthRange } from "../utils/format";
import api from "../services/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const defaultRange = monthRange();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    budgetName: "Monthly Budget",
    budgetAmount: "",
    periodType: "monthly",
    startDate: defaultRange.start,
    endDate: defaultRange.end,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => {
      const next = { ...f, [name]: value };
      // auto-adjust dates when period type changes (for monthly)
      if (name === "periodType" && value === "monthly") {
        const r = monthRange(new Date(next.startDate || Date.now()));
        next.startDate = r.start;
        next.endDate = r.end;
        if (!next.budgetName || next.budgetName === "Weekly Budget" || next.budgetName === "Yearly Budget" || next.budgetName === "Custom Budget") {
          next.budgetName = "Monthly Budget";
        }
      } else if (name === "periodType" && value === "weekly") {
        if (!next.budgetName || next.budgetName.endsWith("Budget")) next.budgetName = "Weekly Budget";
      } else if (name === "periodType" && value === "yearly") {
        if (!next.budgetName || next.budgetName.endsWith("Budget")) next.budgetName = "Yearly Budget";
      } else if (name === "periodType" && value === "custom") {
        if (!next.budgetName || next.budgetName.endsWith("Budget")) next.budgetName = "Custom Budget";
      }
      return next;
    });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    const amount = Number(form.budgetAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Budget amount must be a valid non-negative number.");
      return;
    }
    if (!form.startDate || !form.endDate) {
      setError("Please select a budget start and end date.");
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError("Budget end date must be on or after the start date.");
      return;
    }

    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      // Create initial budget (best-effort; user ends up logged in either way)
      try {
        await api.post("/budgets", {
          name: form.budgetName,
          periodType: form.periodType,
          amount,
          startDate: form.startDate,
          endDate: form.endDate,
          alertThreshold: 80,
        });
      } catch (budgetErr) {
        // Budget creation failed but account exists; send them to budgets page
        console.error("Initial budget creation failed:", budgetErr);
        navigate("/budgets");
        return;
      }
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 flex">
      <div className="hidden lg:flex lg:w-[42%] bg-brand-800 text-brand-50 p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.07]" style={{backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize: "28px 28px"}} />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/20">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" strokeWidth="1.6"/>
                <path d="M8 9h5M8 13h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
              </svg>
            </span>
            <span className="font-display text-2xl font-semibold tracking-tight text-white">Expense Management</span>
          </div>
        </div>
        <div className="relative max-w-md">
          <p className="text-brand-200 text-sm font-medium tracking-wide uppercase mb-4">Start with a plan</p>
          <h1 className="font-display text-4xl xl:text-5xl font-semibold leading-tight text-white mb-5">
            A budget is clarity, not restriction.
          </h1>
          <p className="text-brand-100/80 text-lg leading-relaxed">
            Create your account and set your first budget in one step. You can always add more later.
          </p>
          <ul className="mt-8 space-y-3 text-brand-50/90">
            {["Track daily spending by category", "See remaining balance in real time", "Get alerts before you overspend"].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-brand-100 flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5 10 17l9-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </span>
                <span className="text-sm">{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-200/70">Free to use. Your data stays yours.</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg">
          <div className="lg:hidden flex items-center gap-2.5 mb-10">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" strokeWidth="1.6"/>
                <path d="M8 9h5M8 13h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
              </svg>
            </span>
            <span className="font-display text-xl font-semibold text-stone-900">Expense Management</span>
          </div>

          <div className="mb-8">
            <h2 className="font-display text-3xl font-semibold text-stone-900 tracking-tight">Create your account</h2>
            <p className="mt-2 text-stone-600">Set up your profile and your first budget.</p>
          </div>

          {error && (
            <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wider text-stone-500 uppercase">Your details</p>
              <div>
                <label className="label" htmlFor="name">Full name</label>
                <input id="name" name="name" className="input" placeholder="Your name" value={form.name} onChange={onChange} required />
              </div>
              <div>
                <label className="label" htmlFor="email">Email address</label>
                <input id="email" name="email" type="email" className="input" placeholder="you@example.com" value={form.email} onChange={onChange} required autoComplete="email" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="password">Password</label>
                  <input id="password" name="password" type="password" className="input" placeholder="At least 6 characters" value={form.password} onChange={onChange} required minLength={6} autoComplete="new-password" />
                </div>
                <div>
                  <label className="label" htmlFor="confirmPassword">Confirm password</label>
                  <input id="confirmPassword" name="confirmPassword" type="password" className="input" placeholder="Re-enter password" value={form.confirmPassword} onChange={onChange} required autoComplete="new-password" />
                </div>
              </div>
            </div>

            <div className="border-t border-stone-200 pt-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs font-semibold tracking-wider text-stone-500 uppercase">Your first budget</p>
                <span className="text-xs text-stone-400">You can change this later</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="budgetName">Budget name</label>
                  <input id="budgetName" name="budgetName" className="input" placeholder="e.g. Monthly Budget" value={form.budgetName} onChange={onChange} required />
                </div>
                <div>
                  <label className="label" htmlFor="periodType">Period</label>
                  <select id="periodType" name="periodType" className="input" value={form.periodType} onChange={onChange}>
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="yearly">Yearly</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="budgetAmount">Budget amount (₹)</label>
                <input id="budgetAmount" name="budgetAmount" type="number" min="0" step="0.01" className="input" placeholder="e.g. 25000" value={form.budgetAmount} onChange={onChange} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="startDate">Start date</label>
                  <input id="startDate" name="startDate" type="date" className="input" value={form.startDate} onChange={onChange} required />
                </div>
                <div>
                  <label className="label" htmlFor="endDate">End date</label>
                  <input id="endDate" name="endDate" type="date" className="input" value={form.endDate} onChange={onChange} required />
                </div>
              </div>
            </div>

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? "Creating account…" : "Create account & start tracking"}
            </button>
          </form>

          <p className="mt-8 text-sm text-stone-600">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-800">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
