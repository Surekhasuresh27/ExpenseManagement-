import mongoose from "mongoose";

export const EXPENSE_CATEGORIES = [
  "Food",
  "Transport",
  "Housing",
  "Utilities",
  "Health",
  "Entertainment",
  "Shopping",
  "Education",
  "Travel",
  "Other",
];

export const PAYMENT_METHODS = ["Cash", "Card", "UPI", "Bank Transfer", "Other"];

const expenseSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    budget: { type: mongoose.Schema.Types.ObjectId, ref: "Budget", required: true, index: true },
    amount: { type: Number, required: true, min: [0.01, "Amount must be greater than 0"] },
    date: { type: Date, required: true },
    category: { type: String, required: true, enum: EXPENSE_CATEGORIES },
    paymentMethod: { type: String, required: true, enum: PAYMENT_METHODS },
    description: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("Expense", expenseSchema);
