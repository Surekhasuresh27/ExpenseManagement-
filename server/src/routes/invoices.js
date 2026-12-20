import express from "express";
import mongoose from "mongoose";
import Expense from "../models/Expense.js";
import Budget from "../models/Budget.js";
import { protect } from "../middleware/auth.js";
import { sendExpenseInvoicePdf, sendReportInvoicePdf } from "../utils/invoicePdf.js";

const router = express.Router();
router.use(protect);

const buildFilter = (query, userId) => {
  const { budgetId, category, paymentMethod, from, to, q, minAmount, maxAmount } = query;
  const filter = { user: userId };

  if (budgetId) {
    if (!mongoose.isValidObjectId(budgetId)) {
      return { error: "Invalid budgetId" };
    }
    filter.budget = budgetId;
  }
  if (category) filter.category = category;
  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }
  if (minAmount || maxAmount) {
    filter.amount = {};
    if (minAmount) filter.amount.$gte = Number(minAmount);
    if (maxAmount) filter.amount.$lte = Number(maxAmount);
  }
  if (q) filter.description = { $regex: q, $options: "i" };

  return { filter };
};

const sortMap = {
  "-date": { date: -1, createdAt: -1 },
  date: { date: 1, createdAt: 1 },
  "-amount": { amount: -1 },
  amount: { amount: 1 },
};

const budgetStats = async (budget) => {
  if (!budget) return null;
  const result = await Expense.aggregate([
    { $match: { budget: budget._id } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const spent = result[0]?.total || 0;
  const remaining = budget.amount - spent;
  const percentUsed = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
  return {
    budgetAmount: budget.amount,
    spent,
    remaining,
    percentUsed: Math.round(percentUsed * 100) / 100,
  };
};

// GET /api/invoices/expense/:id/pdf?download=1
router.get("/expense/:id/pdf", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid expense id" });
    }
    const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id }).populate(
      "budget",
      "name periodType startDate endDate"
    );
    if (!expense) return res.status(404).json({ message: "Expense not found" });

    const status = await budgetStats(expense.budget);
    sendExpenseInvoicePdf(res, {
      expense,
      budget: expense.budget,
      user: req.user,
      status,
      download: req.query.download === "1" || req.query.download === "true",
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/invoices/report/pdf?download=1&budgetId=...&category=...&from=...&to=...
router.get("/report/pdf", async (req, res, next) => {
  try {
    const { filter, error } = buildFilter(req.query, req.user._id);
    if (error) return res.status(400).json({ message: error });

    const sort = sortMap[req.query.sort] || sortMap["-date"];
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 1000, 1), 2000);
    const [expenses, budgets] = await Promise.all([
      Expense.find(filter).populate("budget", "name periodType").sort(sort).limit(limit),
      Budget.find({ user: req.user._id }).select("name"),
    ]);

    sendReportInvoicePdf(res, {
      expenses,
      budgets,
      user: req.user,
      filters: {
        budgetId: req.query.budgetId || "",
        category: req.query.category || "",
        from: req.query.from || "",
        to: req.query.to || "",
      },
      download: req.query.download === "1" || req.query.download === "true",
    });
  } catch (err) {
    next(err);
  }
});

export default router;
