import { Router } from "express";
import Category from "../models/Category.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const categories = await Category.find({ user: req.userId }).sort({ createdAt: 1 });
  res.json({ categories });
});

router.post("/", async (req, res) => {
  const { name, budget } = req.body;
  if (!name || !Number.isFinite(budget) || budget < 0) return res.status(400).json({ error: "name and a non-negative budget are required" });
  try {
    const category = await Category.create({ user: req.userId, name, budget });
    res.status(201).json({ category });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "A category with that name already exists" });
    res.status(500).json({ error: "Could not create category" });
  }
});

router.patch("/:id", async (req, res) => {
  const { budget, name } = req.body;
  if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
    return res.status(400).json({ error: "budget must be a non-negative number" });
  }
  const category = await Category.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { ...(budget !== undefined && { budget }), ...(name !== undefined && { name }) },
    { new: true }
  );
  if (!category) return res.status(404).json({ error: "Category not found" });
  res.json({ category });
});

router.delete("/:id", async (req, res) => {
  const result = await Category.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Category not found" });
  res.json({ ok: true });
});

export default router;
