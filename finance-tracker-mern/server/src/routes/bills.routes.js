import { Router } from "express";
import Bill from "../models/Bill.js";
import Transaction from "../models/Transaction.js";
import Account from "../models/Account.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const bills = await Bill.find({ user: req.userId }).sort({ dueDay: 1 });
  res.json({ bills });
});

router.post("/", async (req, res) => {
  const { name, amount, dueDay, category, autoEntry, reminder } = req.body;
  if (!name || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31 || !category) {
    return res.status(400).json({ error: "name, amount, dueDay and category are required" });
  }
  const bill = await Bill.create({ user: req.userId, name, amount, dueDay, category, autoEntry: !!autoEntry, reminder: reminder !== false });
  res.status(201).json({ bill });
});

router.patch("/:id", async (req, res) => {
  const { reminder, autoEntry, name, amount, dueDay, category } = req.body;
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) return res.status(400).json({ error: "amount must be positive" });
  if (dueDay !== undefined && (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31)) return res.status(400).json({ error: "dueDay must be between 1 and 31" });
  const bill = await Bill.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { ...(reminder !== undefined && { reminder }), ...(autoEntry !== undefined && { autoEntry }), ...(name !== undefined && { name }), ...(amount !== undefined && { amount }), ...(dueDay !== undefined && { dueDay }), ...(category !== undefined && { category }) },
    { new: true }
  );
  if (!bill) return res.status(404).json({ error: "Bill not found" });
  res.json({ bill });
});

// mark a bill paid -> creates the matching expense transaction today
router.post("/:id/pay", async (req, res) => {
  const bill = await Bill.findOne({ _id: req.params.id, user: req.userId });
  if (!bill) return res.status(404).json({ error: "Bill not found" });

  const account = await Account.findOne({ user: req.userId }).sort({ createdAt: 1 });
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  if (bill.lastPaidMonth === month) return res.status(409).json({ error: "This bill is already marked paid this month" });
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const transaction = await Transaction.create({
    user: req.userId, type: "expense", amount: bill.amount, category: bill.category,
    account: account ? account._id : null, date, note: `${bill.name} (bill)`,
  });
  if (account) await Account.updateOne({ _id: account._id }, { $inc: { balance: -bill.amount } });
  bill.lastPaidMonth = month;
  await bill.save();

  res.status(201).json({ transaction, bill });
});

router.delete("/:id", async (req, res) => {
  const result = await Bill.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Bill not found" });
  res.json({ ok: true });
});

export default router;
