import { Router } from "express";
import MonthlyFinance from "../models/MonthlyFinance.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

function validMonth(month) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

router.get("/", async (req, res) => {
  const finances = await MonthlyFinance.find({ user: req.userId }).sort({ month: -1 });
  res.json({ finances });
});

router.patch("/:month", async (req, res) => {
  const { month } = req.params;
  const { budget, netWorth } = req.body;
  if (!validMonth(month)) return res.status(400).json({ error: "month must use YYYY-MM format" });
  if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
    return res.status(400).json({ error: "budget must be a non-negative number" });
  }
  if (netWorth !== undefined && netWorth !== null && !Number.isFinite(netWorth)) {
    return res.status(400).json({ error: "netWorth must be a number" });
  }

  const current = await MonthlyFinance.findOne({ user: req.userId, month });
  const finance = current || new MonthlyFinance({ user: req.userId, month });
  if (budget !== undefined) finance.budget = budget;
  if (netWorth !== undefined) finance.netWorth = netWorth;
  await finance.save();
  res.json({ finance });
});

export default router;
