import { Router } from "express";
import Account from "../models/Account.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const accounts = await Account.find({ user: req.userId }).sort({ createdAt: 1 });
  res.json({ accounts });
});

router.post("/", async (req, res) => {
  const { name, type, balance } = req.body;
  if (!name || !["bank", "cash", "upi", "credit"].includes(type) || !Number.isFinite(balance) || (balance < 0 && type !== "credit")) {
    return res.status(400).json({ error: "name, valid type and balance are required" });
  }
  const account = await Account.create({ user: req.userId, name, type, balance: balance || 0 });
  res.status(201).json({ account });
});

router.patch("/:id", async (req, res) => {
  const { name, balance } = req.body;
  if (balance !== undefined && (!Number.isFinite(balance) || balance < 0)) {
    return res.status(400).json({ error: "balance must be a non-negative number" });
  }
  const account = await Account.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { ...(name !== undefined && { name }), ...(balance !== undefined && { balance }) },
    { new: true }
  );
  if (!account) return res.status(404).json({ error: "Account not found" });
  res.json({ account });
});

router.delete("/:id", async (req, res) => {
  const result = await Account.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Account not found" });
  res.json({ ok: true });
});

export default router;
