import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, required: true, trim: true },
    account: { type: mongoose.Schema.Types.ObjectId, ref: "Account", default: null },
    date: { type: String, required: true }, // stored as 'YYYY-MM-DD' to keep month/day filtering simple
    note: { type: String, default: "" },
  },
  { timestamps: true }
);

transactionSchema.index({ user: 1, date: -1 });

export default mongoose.model("Transaction", transactionSchema);
