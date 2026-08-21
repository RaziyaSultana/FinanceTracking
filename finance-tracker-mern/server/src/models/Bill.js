import mongoose from "mongoose";

const billSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    dueDay: { type: Number, required: true, min: 1, max: 31 },
    category: { type: String, required: true },
    autoEntry: { type: Boolean, default: false },
    reminder: { type: Boolean, default: true },
    lastPaidMonth: { type: String, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("Bill", billSchema);
