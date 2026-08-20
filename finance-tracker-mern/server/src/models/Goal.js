import mongoose from "mongoose";

const goalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    target: { type: Number, required: true, min: 1 },
    saved: { type: Number, required: true, default: 0 },
    deadline: { type: String, required: true }, // 'YYYY-MM-DD'
  },
  { timestamps: true }
);

export default mongoose.model("Goal", goalSchema);
