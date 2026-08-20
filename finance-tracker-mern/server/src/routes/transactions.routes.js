import { Router } from "express";
import Transaction from "../models/Transaction.js";
import Account from "../models/Account.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

// GET /api/transactions?month=2026-08  (optional filter, otherwise returns everything)
router.get("/", async (req, res) => {
  const { month } = req.query;
  const filter = { user: req.userId };
  if (month) filter.date = { $regex: `^${month}` };
  const transactions = await Transaction.find(filter).sort({ date: -1, createdAt: -1 });
  res.json({ transactions });
});

router.post("/", async (req, res) => {
  const { type, amount, category, account, date, note } = req.body;
  if (!type || !Number.isFinite(amount) || amount <= 0 || !category || !date) {
    return res.status(400).json({ error: "type, amount, category and date are required" });
  }
  if (!["income", "expense"].includes(type)) return res.status(400).json({ error: "invalid transaction type" });
  if (account) {
    const ownedAccount = await Account.exists({ _id: account, user: req.userId });
    if (!ownedAccount) return res.status(404).json({ error: "Account not found" });
  }
  const transaction = await Transaction.create({
    user: req.userId, type, amount, category, account: account || null, date, note: note || "",
  });
  if (account) {
    const delta = type === "income" ? amount : -amount;
    await Account.updateOne({ _id: account, user: req.userId }, { $inc: { balance: delta } });
  }
  res.status(201).json({ transaction });
});

router.delete("/:id", async (req, res) => {
  const result = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Transaction not found" });
  if (result.account) {
    const delta = result.type === "income" ? -result.amount : result.amount;
    await Account.updateOne({ _id: result.account, user: req.userId }, { $inc: { balance: delta } });
  }
  res.json({ ok: true });
});

export default router;
