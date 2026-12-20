# Expense Management System (MERN)

A full-stack budget and expense management app that lets users define budgets for a period, record daily expenses, and track spending with summaries, alerts, and exportable reports.

## Features

- **User registration & login** — JWT-based authentication with secure password hashing (bcrypt).
- **Budget setup** — Create multiple budgets per user with period type (monthly/weekly/yearly/custom), date range, amount, and an alert threshold.
- **Daily expense entry** — Add expenses with amount, date, category, payment method, and description. Edit or delete entries.
- **Automatic budget calculation** — Spent total and remaining balance are calculated from recorded expenses. Invalid amounts are rejected.
- **Alerts** — Dashboard warns when spending reaches the configured threshold or exceeds the budget.
- **Analysis & reports** — Category-wise and date-wise summaries, payment-method breakdown, filters, CSV export, and **PDF export**.
- **Invoices** — View or download a PDF invoice for any expense, or export a filtered report as a PDF invoice.
- **Dashboard** — Total budget, amount spent, remaining amount, recent transactions, and charts.

## Tech Stack (Base MERN)

- **Frontend:** React.js (Vite), Tailwind CSS, Axios, React Router, Recharts
- **Backend:** Node.js, Express.js, JWT, bcrypt
- **Database:** MongoDB + Mongoose

## Project Structure

```
Expense Management/
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # Layout, ProtectedRoute
│   │   ├── context/        # AuthContext
│   │   ├── pages/          # Login, Register, Dashboard, Budgets, Expenses, Reports
│   │   ├── services/       # Axios API client
│   │   └── utils/          # Formatting helpers
│   └── ...
├── server/                 # Express backend
│   ├── src/
│   │   ├── config/         # MongoDB connection
│   │   ├── middleware/     # Auth & error handling
│   │   ├── models/         # User, Budget, Expense (Mongoose)
│   │   ├── routes/         # auth, budgets, expenses, dashboard
│   │   └── utils/          # JWT helper
│   └── ...
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- npm
- No separate MongoDB install needed for local dev — the backend auto-starts a real MongoDB binary using `mongodb-memory-server` (first run downloads it, then works offline)

## Setup & Run

### 1. Database (easy default)

`server/.env` has:

```env
USE_MEMORY_DB=true
MONGO_PORT=27017
MONGO_BINARY_VERSION=7.0.14
```

On first run, `mongodb-memory-server` downloads a MongoDB binary (or `npm install` does it for you). Data is stored in `server/.mongo-data`, so it persists across restarts. To reset everything, stop the server and delete the `.mongo-data` folder.

To use your own MongoDB/Atlas instead, set:

```env
USE_MEMORY_DB=false
MONGO_URI=mongodb://127.0.0.1:27017/expense_management
```
(For Atlas, paste your `mongodb+srv://...` connection string into `MONGO_URI`.)

### 2. Backend setup

```powershell
cd "C:\Users\surek\OneDrive\Desktop\Expense Management\server"
npm install
```

Other `.env` settings:

```env
PORT=5000
JWT_SECRET=change_this_to_a_long_random_secret
CLIENT_ORIGIN=http://localhost:5173
```

Start the API server:

```powershell
npm run dev
```

You should see:

```text
MongoDB connected
Server running on port 5000
```

Health check: `GET http://localhost:5000/api/health`.

### 3. Frontend setup

Open a new terminal:

```powershell
cd "C:\Users\surek\OneDrive\Desktop\Expense Management\client"
npm install
npm run dev
```

Open the app at `http://localhost:5173`.

## Usage

1. **Register** a new account. The registration form also creates your first budget.
2. **Dashboard** shows the active budget’s total, spent, remaining balance, alerts, charts, and recent transactions.
3. **Budgets** lets you create additional budgets (monthly/weekly/yearly/custom), edit them, or delete them.
4. **Expenses** lets you add expenses against a budget with amount, date, category, payment method, and description. You can filter, edit, delete, and **view/download a PDF invoice** for each entry.
5. **Reports** provides category/date breakdowns with filters, a **CSV export**, and a **PDF invoice export** of the filtered expenses. Use **Preview PDF** to view it in the app first.

## API Endpoints (summary)

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login and receive JWT |
| GET | `/api/auth/me` | Current user (protected) |
| GET/POST | `/api/budgets` | List / create budgets |
| GET/PUT/DELETE | `/api/budgets/:id` | Get / update / delete a budget |
| GET | `/api/expenses/meta` | Categories & payment methods |
| GET/POST | `/api/expenses` | List (with filters) / create expense |
| GET/PUT/DELETE | `/api/expenses/:id` | Get / update / delete expense |
| GET | `/api/dashboard?budgetId=` | Dashboard summary for a budget |
| GET | `/api/invoices/expense/:id/pdf?download=1` | View/download a PDF invoice for one expense |
| GET | `/api/invoices/report/pdf?download=1` | View/download a PDF invoice for filtered expenses |

All budget/expense/dashboard/invoice routes require `Authorization: Bearer <token>`. Use `download=1` for an attachment; omit it to open the PDF inline.

## Notes

- Amounts are validated on the server (budget amount >= 0, expense amount > 0).
- Deleting a budget also removes its expenses.
- Budget remaining/percent-used values are calculated from recorded expenses (not stored stale totals).

## License

For educational/project use.
