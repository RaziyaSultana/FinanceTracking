import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { seedNewUser } from "../utils/seedNewUser.js";

const router = Router();

function signToken(userId) {
  return jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, { expiresIn: "30d" });
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "name, email and password are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ error: "An account with that email already exists" });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name, email: email.toLowerCase(), passwordHash,
      investments: 85000,
      liabilities: [{ name: "Car Loan (outstanding)", amount: 180000 }],
    });

    await seedNewUser(user._id);

    const token = signToken(user._id);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "email and password are required" });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ error: "Invalid email or password" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid email or password" });

    const token = signToken(user._id);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  res.json({ user: user.toSafeJSON() });
});

router.patch("/financials", requireAuth, async (req, res) => {
  const { investments, liabilities } = req.body;
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  if (investments !== undefined && (!Number.isFinite(investments) || investments < 0)) {
    return res.status(400).json({ error: "investments must be a non-negative number" });
  }
  if (liabilities !== undefined && (!Array.isArray(liabilities) || liabilities.some((liability) => (
    !liability.name || !Number.isFinite(liability.amount) || liability.amount < 0
  )))) {
    return res.status(400).json({ error: "liabilities must contain names and non-negative amounts" });
  }

  if (investments !== undefined) user.investments = investments;
  if (liabilities !== undefined) user.liabilities = liabilities.map(({ name, amount }) => ({ name, amount }));
  await user.save();
  res.json({ user: user.toSafeJSON() });
});

router.patch("/settings", requireAuth, async (req, res) => {
  const { pinEnabled, pin } = req.body;
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  if (typeof pinEnabled === "boolean") user.settings.pinEnabled = pinEnabled;
  if (typeof pin === "string" && pin.length === 4) user.settings.pin = pin;
  await user.save();
  res.json({ user: user.toSafeJSON() });
});

router.post("/verify-pin", requireAuth, async (req, res) => {
  const { pin } = req.body;
  const user = await User.findById(req.userId).select("+settings.pin");
  if (!user || typeof pin !== "string" || pin !== user.settings.pin) {
    return res.status(401).json({ error: "Incorrect PIN" });
  }
  res.json({ ok: true });
});

export default router;
