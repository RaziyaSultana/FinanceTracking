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
  if (!name || !amount || !dueDay || !category) {
    return res.status(400).json({ error: "name, amount, dueDay and category are required" });
  }
  const bill = await Bill.create({ user: req.userId, name, amount, dueDay, category, autoEntry: !!autoEntry, reminder: reminder !== false });
  res.status(201).json({ bill });
});

router.patch("/:id", async (req, res) => {
  const { reminder, autoEntry } = req.body;
  const bill = await Bill.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { ...(reminder !== undefined && { reminder }), ...(autoEntry !== undefined && { autoEntry }) },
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
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const transaction = await Transaction.create({
    user: req.userId, type: "expense", amount: bill.amount, category: bill.category,
    account: account ? account._id : null, date, note: `${bill.name} (bill)`,
  });
  if (account) await Account.updateOne({ _id: account._id }, { $inc: { balance: -bill.amount } });

  res.status(201).json({ transaction });
});

router.delete("/:id", async (req, res) => {
  const result = await Bill.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!result) return res.status(404).json({ error: "Bill not found" });
  res.json({ ok: true });
});

export default router;
