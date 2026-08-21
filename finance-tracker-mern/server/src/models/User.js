import mongoose from "mongoose";

const liabilitySchema = new mongoose.Schema(
  { name: { type: String, required: true }, amount: { type: Number, required: true, default: 0 } },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },

    // net worth / settings live directly on the user doc — they're single values, not collections
    investments: { type: Number, default: 0 },
    liabilities: { type: [liabilitySchema], default: [] },
    settings: {
      pinEnabled: { type: Boolean, default: false },
      pin: { type: String, default: "1234", select: false },
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    investments: this.investments,
    liabilities: this.liabilities,
    settings: { pinEnabled: this.settings.pinEnabled },
  };
};

export default mongoose.model("User", userSchema);
