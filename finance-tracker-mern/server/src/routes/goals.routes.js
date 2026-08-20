import { Router } from "express";
import Goal from "../models/Goal.js";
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

// add (or subtract, with a negative amount) funds towards a goal
router.post("/:id/contribute", async (req, res) => {
  const { amount } = req.body;
  const goal = await Goal.findOne({ _id: req.params.id, user: req.userId });
  if (!goal) return res.status(404).json({ error: "Goal not found" });
  goal.saved = Math.max(0, Math.min(goal.target, goal.saved + Number(amount || 0)));
  await goal.save();
  res.json({ goal });
});

router.delete("/:id", async (req, res) => {
  const result = await Goal.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Goal not found" });
  res.json({ ok: true });
});

export default router;
