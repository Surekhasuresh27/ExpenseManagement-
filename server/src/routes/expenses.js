import express from "express";
import mongoose from "mongoose";
import Expense, { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "../models/Expense.js";
import Budget from "../models/Budget.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

// GET /api/expenses/meta
router.get("/meta", (_req, res) => {
  res.json({ categories: EXPENSE_CATEGORIES, paymentMethods: PAYMENT_METHODS });
});

// Helper to compute budget status after a change
const budgetStatus = async (budgetId) => {
  const budget = await Budget.findById(budgetId);
  if (!budget) return null;
  const result = await Expense.aggregate([
    { $match: { budget: budget._id } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const spent = result[0]?.total || 0;
  const remaining = budget.amount - spent;
  const percentUsed = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
  return {
    budgetId: budget._id,
    budgetName: budget.name,
    budgetAmount: budget.amount,
    spent,
    remaining,
    percentUsed: Math.round(percentUsed * 100) / 100,
    alertThreshold: budget.alertThreshold,
    isOverBudget: remaining < 0,
    isNearThreshold: percentUsed >= budget.alertThreshold && remaining >= 0,
  };
};

// POST /api/expenses
router.post("/", async (req, res, next) => {
  try {
    const { budgetId, amount, date, category, paymentMethod, description } = req.body;
    if (!budgetId || amount === undefined || !date || !category || !paymentMethod) {
      return res.status(400).json({ message: "budgetId, amount, date, category and paymentMethod are required" });
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({ message: "Amount must be a positive number" });
    }
    const budget = await Budget.findOne({ _id: budgetId, user: req.user._id });
    if (!budget) return res.status(404).json({ message: "Budget not found" });

    const expense = await Expense.create({
      user: req.user._id,
      budget: budget._id,
      amount: amt,
      date,
      category,
      paymentMethod,
      description: description || "",
    });

    const status = await budgetStatus(budget._id);
    res.status(201).json({ expense, budgetStatus: status });
  } catch (err) {
    next(err);
  }
});

// GET /api/expenses  (filters: budgetId, category, paymentMethod, from, to, minAmount, maxAmount, q, sort)
router.get("/", async (req, res, next) => {
  try {
    const {
      budgetId,
      category,
      paymentMethod,
      from,
      to,
      minAmount,
      maxAmount,
      q,
      sort = "-date",
      limit,
    } = req.query;

    const filter = { user: req.user._id };
    if (budgetId) {
      if (!mongoose.isValidObjectId(budgetId)) return res.status(400).json({ message: "Invalid budgetId" });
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
    if (q) {
      filter.description = { $regex: q, $options: "i" };
    }

    const sortMap = {
      "-date": { date: -1, createdAt: -1 },
      date: { date: 1, createdAt: 1 },
      "-amount": { amount: -1 },
      amount: { amount: 1 },
    };
    const sortSpec = sortMap[sort] || sortMap["-date"];
    const lim = Math.min(Math.max(parseInt(limit, 10) || 500, 1), 2000);

    const expenses = await Expense.find(filter)
      .populate("budget", "name periodType")
      .sort(sortSpec)
      .limit(lim);

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    res.json({ expenses, count: expenses.length, total });
  } catch (err) {
    next(err);
  }
});

// GET /api/expenses/:id
router.get("/:id", async (req, res, next) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id }).populate(
      "budget",
      "name periodType"
    );
    if (!expense) return res.status(404).json({ message: "Expense not found" });
    res.json({ expense });
  } catch (err) {
    next(err);
  }
});

// PUT /api/expenses/:id
router.put("/:id", async (req, res, next) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id });
    if (!expense) return res.status(404).json({ message: "Expense not found" });

    const { amount, date, category, paymentMethod, description, budgetId } = req.body;

    if (budgetId && budgetId !== String(expense.budget)) {
      const budget = await Budget.findOne({ _id: budgetId, user: req.user._id });
      if (!budget) return res.status(404).json({ message: "Budget not found" });
      expense.budget = budget._id;
    }
    if (amount !== undefined) {
      const amt = Number(amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        return res.status(400).json({ message: "Amount must be a positive number" });
      }
      expense.amount = amt;
    }
    if (date !== undefined) expense.date = date;
    if (category !== undefined) expense.category = category;
    if (paymentMethod !== undefined) expense.paymentMethod = paymentMethod;
    if (description !== undefined) expense.description = description;

    await expense.save();
    const status = await budgetStatus(expense.budget);
    res.json({ expense, budgetStatus: status });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/expenses/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const expense = await Expense.findOne({ _id: req.params.id, user: req.user._id });
    if (!expense) return res.status(404).json({ message: "Expense not found" });
    const budgetId = expense.budget;
    await expense.deleteOne();
    const status = await budgetStatus(budgetId);
    res.json({ message: "Expense deleted", budgetStatus: status });
  } catch (err) {
    next(err);
  }
});

export default router;
