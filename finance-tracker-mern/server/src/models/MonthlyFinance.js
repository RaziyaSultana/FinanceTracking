import mongoose from "mongoose";

const liabilitySchema = new mongoose.Schema(
  { name: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } },
  { _id: false }
);
const assetSchema = new mongoose.Schema(
  { name: { type: String, required: true }, type: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } },
  { _id: false }
);
const categoryBudgetSchema = new mongoose.Schema(
  { name: { type: String, required: true }, amount: { type: Number, required: true, min: 0 } },
  { _id: false }
);

const monthlyFinanceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    budget: { type: Number, min: 0, default: null },
    netWorth: { type: Number, default: null },
    liabilities: { type: [liabilitySchema], default: null },
    assets: { type: [assetSchema], default: null },
    categoryBudgets: { type: [categoryBudgetSchema], default: null },
  },
  { timestamps: true }
);

monthlyFinanceSchema.index({ user: 1, month: 1 }, { unique: true });

export default mongoose.model("MonthlyFinance", monthlyFinanceSchema);
