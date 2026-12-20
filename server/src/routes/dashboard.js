import express from "express";
import Budget from "../models/Budget.js";
import Expense from "../models/Expense.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

// GET /api/dashboard?budgetId=...
// Returns summary for a budget (or the most recent active budget if none specified)
router.get("/", async (req, res, next) => {
  try {
    const { budgetId } = req.query;
    let budget;
    if (budgetId) {
      budget = await Budget.findOne({ _id: budgetId, user: req.user._id });
    } else {
      // pick active budget whose period contains today, else most recent
      const today = new Date();
      budget = await Budget.findOne({
        user: req.user._id,
        isActive: true,
        startDate: { $lte: today },
        endDate: { $gte: today },
      }).sort({ startDate: -1 });
      if (!budget) {
        budget = await Budget.findOne({ user: req.user._id }).sort({ startDate: -1, createdAt: -1 });
      }
    }

    if (!budget) {
      return res.json({
        budget: null,
        summary: null,
        byCategory: [],
        byDate: [],
        recentTransactions: [],
        alerts: [],
      });
    }

    const bId = budget._id;
    const match = { user: req.user._id, budget: bId };

    const [totals, byCategory, byDate, recentTransactions] = await Promise.all([
      Expense.aggregate([
        { $match: match },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: match },
        { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      Expense.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Expense.find(match).sort({ date: -1, createdAt: -1 }).limit(8).lean(),
    ]);

    const spent = totals[0]?.total || 0;
    const count = totals[0]?.count || 0;
    const remaining = budget.amount - spent;
    const percentUsed = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;

    const alerts = [];
    if (remaining < 0) {
      alerts.push({
        type: "danger",
        message: `You have exceeded your "${budget.name}" budget by ${formatMoney(Math.abs(remaining))}.`,
      });
    } else if (percentUsed >= budget.alertThreshold) {
      alerts.push({
        type: "warning",
        message: `You have used ${percentUsed.toFixed(1)}% of your "${budget.name}" budget (threshold: ${budget.alertThreshold}%).`,
      });
    }

    res.json({
      budget: {
        ...budget.toObject(),
        spent,
        remaining,
        percentUsed: Math.round(percentUsed * 100) / 100,
        isOverBudget: remaining < 0,
        isNearThreshold: percentUsed >= budget.alertThreshold && remaining >= 0,
      },
      summary: {
        totalBudget: budget.amount,
        totalSpent: spent,
        remaining,
        transactionCount: count,
        percentUsed: Math.round(percentUsed * 100) / 100,
      },
      byCategory: byCategory.map((c) => ({ category: c._id, total: c.total, count: c.count })),
      byDate: byDate.map((d) => ({ date: d._id, total: d.total, count: d.count })),
      recentTransactions,
      alerts,
    });
  } catch (err) {
    next(err);
  }
});

function formatMoney(n) {
  return Number(n).toFixed(2);
}

export default router;
