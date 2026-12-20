import mongoose from "mongoose";

const budgetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    periodType: {
      type: String,
      enum: ["monthly", "weekly", "yearly", "custom"],
      default: "monthly",
    },
    amount: { type: Number, required: true, min: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    // Alert threshold as percentage of budget (e.g. 80 means alert at 80% spent)
    alertThreshold: { type: Number, default: 80, min: 1, max: 100 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

budgetSchema.pre("validate", function (next) {
  if (this.endDate < this.startDate) {
    return next(new Error("End date must be on or after start date"));
  }
  next();
});

export default mongoose.model("Budget", budgetSchema);
