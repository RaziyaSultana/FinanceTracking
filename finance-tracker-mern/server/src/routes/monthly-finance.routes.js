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
  const { budget, netWorth, liabilities, assets, categoryBudgets } = req.body;
  if (!validMonth(month)) return res.status(400).json({ error: "month must use YYYY-MM format" });
  if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
    return res.status(400).json({ error: "budget must be a non-negative number" });
  }
  if (netWorth !== undefined && netWorth !== null && !Number.isFinite(netWorth)) {
    return res.status(400).json({ error: "netWorth must be a number" });
  }
  if (liabilities !== undefined && (!Array.isArray(liabilities) || liabilities.some((liability) => (
    !liability.name || !Number.isFinite(liability.amount) || liability.amount < 0
  )))) {
    return res.status(400).json({ error: "liabilities must contain names and non-negative amounts" });
  }
  if (assets !== undefined && (!Array.isArray(assets) || assets.some((asset) => (
    !asset.name || !asset.type || !Number.isFinite(asset.amount) || asset.amount < 0
  )))) return res.status(400).json({ error: "assets must contain names, types and non-negative amounts" });
  if (categoryBudgets !== undefined && (!Array.isArray(categoryBudgets) || categoryBudgets.some((item) => (
    !item.name || !Number.isFinite(item.amount) || item.amount < 0
  )))) return res.status(400).json({ error: "category budgets must contain names and non-negative amounts" });

  const current = await MonthlyFinance.findOne({ user: req.userId, month });
  const finance = current || new MonthlyFinance({ user: req.userId, month });
  if (budget !== undefined) finance.budget = budget;
  if (netWorth !== undefined) finance.netWorth = netWorth;
  if (liabilities !== undefined) finance.liabilities = liabilities.map(({ name, amount }) => ({ name, amount }));
  if (assets !== undefined) finance.assets = assets.map(({ name, type, amount }) => ({ name, type, amount }));
  if (categoryBudgets !== undefined) finance.categoryBudgets = categoryBudgets.map(({ name, amount }) => ({ name, amount }));
  await finance.save();
  res.json({ finance });
});

export default router;
