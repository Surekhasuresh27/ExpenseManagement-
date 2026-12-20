import express from "express";
import mongoose from "mongoose";
import Budget from "../models/Budget.js";
import Expense from "../models/Expense.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

const computeSpent = async (budgetId) => {
  const result = await Expense.aggregate([
    { $match: { budget: new mongoose.Types.ObjectId(budgetId) } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return result[0]?.total || 0;
};

const withStats = async (budget) => {
  const spent = await computeSpent(budget._id);
  const remaining = budget.amount - spent;
  const percentUsed = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
  return {
    ...budget.toObject(),
    spent,
    remaining,
    percentUsed: Math.round(percentUsed * 100) / 100,
    isOverBudget: remaining < 0,
    isNearThreshold: percentUsed >= budget.alertThreshold && remaining >= 0,
  };
};

// POST /api/budgets
router.post("/", async (req, res, next) => {
  try {
    const { name, periodType, amount, startDate, endDate, alertThreshold } = req.body;
    if (!name || amount === undefined || !startDate || !endDate) {
      return res.status(400).json({ message: "Name, amount, startDate and endDate are required" });
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 0) {
      return res.status(400).json({ message: "Amount must be a non-negative number" });
    }
    const budget = await Budget.create({
      user: req.user._id,
      name,
      periodType: periodType || "monthly",
      amount: amt,
      startDate,
      endDate,
      alertThreshold: alertThreshold ?? 80,
    });
    res.status(201).json({ budget: await withStats(budget) });
  } catch (err) {
    next(err);
  }
});

// GET /api/budgets
router.get("/", async (req, res, next) => {
  try {
    const budgets = await Budget.find({ user: req.user._id }).sort({ startDate: -1, createdAt: -1 });
    const enriched = await Promise.all(budgets.map(withStats));
    res.json({ budgets: enriched });
  } catch (err) {
    next(err);
  }
});

// GET /api/budgets/:id
router.get("/:id", async (req, res, next) => {
  try {
    const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
    if (!budget) return res.status(404).json({ message: "Budget not found" });
    res.json({ budget: await withStats(budget) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/budgets/:id
router.put("/:id", async (req, res, next) => {
  try {
    const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
    if (!budget) return res.status(404).json({ message: "Budget not found" });

    const allowed = ["name", "periodType", "amount", "startDate", "endDate", "alertThreshold", "isActive"];
    for (const key of allowed) {
      if (req.body[key] !== undefined) budget[key] = req.body[key];
    }
    if (budget.amount < 0) return res.status(400).json({ message: "Amount must be non-negative" });
    await budget.save();
    res.json({ budget: await withStats(budget) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/budgets/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const budget = await Budget.findOne({ _id: req.params.id, user: req.user._id });
    if (!budget) return res.status(404).json({ message: "Budget not found" });
    await Expense.deleteMany({ budget: budget._id, user: req.user._id });
    await budget.deleteOne();
    res.json({ message: "Budget deleted" });
  } catch (err) {
    next(err);
  }
});

export default router;
