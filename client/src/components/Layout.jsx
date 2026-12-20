import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/", label: "Dashboard", icon: DashboardIcon },
  { to: "/budgets", label: "Budgets", icon: BudgetIcon },
  { to: "/expenses", label: "Expenses", icon: ExpenseIcon },
  { to: "/reports", label: "Reports", icon: ReportIcon },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-stone-50/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2.5 group">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white">
                <LogoIcon />
              </span>
              <span className="font-display text-lg font-semibold tracking-tight text-stone-900 whitespace-nowrap">
                Expense Management
              </span>
            </NavLink>
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-brand-50 text-brand-800"
                        : "text-stone-600 hover:text-stone-900 hover:bg-stone-100"
                    }`
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-stone-900 leading-tight">{user?.name}</p>
              <p className="text-xs text-stone-500">{user?.email}</p>
            </div>
            <div className="h-9 w-9 rounded-full bg-brand-100 text-brand-800 flex items-center justify-center text-sm font-semibold uppercase">
              {user?.name?.[0] || "U"}
            </div>
            <button onClick={handleLogout} className="btn-ghost px-3 py-2 text-sm">
              <span className="hidden sm:inline">Log out</span>
              <LogoutIcon className="h-4 w-4 sm:hidden" />
            </button>
          </div>
        </div>
        {/* Mobile nav */}
        <nav className="md:hidden border-t border-stone-200/70 px-2 py-1.5 flex gap-1 overflow-x-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive ? "bg-brand-50 text-brand-800" : "text-stone-600 hover:bg-stone-100"
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8">{children}</main>
    </div>
  );
}

function LogoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" strokeWidth="1.6"/>
      <path d="M8 9h5M8 13h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
      <circle cx="16.5" cy="13" r="0.8" fill="currentColor"/>
    </svg>
  );
}
function DashboardIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.8V21h13V9.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function BudgetIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" />
      <path d="M8 12h4m-2-2v4" strokeLinecap="round" />
    </svg>
  );
}
function ExpenseIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M7 3v3M17 3v3M4.5 9h15" strokeLinecap="round" />
      <rect x="4" y="6" width="16" height="15" rx="2.5" />
      <path d="M9 14h6M9 17h3.5" strokeLinecap="round" />
    </svg>
  );
}
function ReportIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M7 20V10M12 20V4M17 20v-7" strokeLinecap="round" />
    </svg>
  );
}
function LogoutIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M9 21H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3H9" strokeLinecap="round" />
      <path d="M16 16l4-4-4-4M20 12H9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
