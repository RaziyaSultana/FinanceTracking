import { Router } from "express";
import Goal from "../models/Goal.js";
import Account from "../models/Account.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const goals = await Goal.find({ user: req.userId }).sort({ createdAt: 1 });
  res.json({ goals });
});

router.post("/", async (req, res) => {
  const { name, target, deadline } = req.body;
  if (!name || !target || !deadline) return res.status(400).json({ error: "name, target and deadline are required" });
  const goal = await Goal.create({ user: req.userId, name, target, deadline, saved: 0 });
  res.status(201).json({ goal });
});

router.post("/:id/contribute", async (req, res) => {
  const { amount, account } = req.body;
  if (!Number.isFinite(amount) || amount <= 0 || !account) return res.status(400).json({ error: "positive amount and source account are required" });
  const goal = await Goal.findOne({ _id: req.params.id, user: req.userId });
  if (!goal) return res.status(404).json({ error: "Goal not found" });
  const source = await Account.findOne({ _id: account, user: req.userId });
  if (!source) return res.status(404).json({ error: "Account not found" });
  if (source.balance < amount) return res.status(400).json({ error: "Account balance is too low" });
  if (goal.saved >= goal.target) return res.status(400).json({ error: "Goal is already complete" });
  goal.saved = Math.min(goal.target, goal.saved + amount);
  source.balance -= amount;
  await source.save();
  await goal.save();
  res.json({ goal, account: source });
});

router.delete("/:id", async (req, res) => {
  const result = await Goal.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Goal not found" });
  res.json({ ok: true });
});

export default router;
