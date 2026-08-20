import Account from "../models/Account.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import Goal from "../models/Goal.js";
import Bill from "../models/Bill.js";

/**
 * Creates default accounts, budget categories, a couple of goals/bills, and
 * two months of realistic sample transactions for a freshly registered user,
 * so the app isn't empty on first login. Called once at registration.
 */
export async function seedNewUser(userId) {
  const accounts = await Account.insertMany([
    { user: userId, name: "Primary Bank", type: "bank", balance: 42500 },
    { user: userId, name: "Cash", type: "cash", balance: 3200 },
    { user: userId, name: "UPI", type: "upi", balance: 8100 },
    { user: userId, name: "Credit Card", type: "credit", balance: -12500 },
  ]);
  const byType = Object.fromEntries(accounts.map((a) => [a.type, a._id]));

  await Category.insertMany([
    { user: userId, name: "Food", budget: 8000 },
    { user: userId, name: "Rent", budget: 15000 },
    { user: userId, name: "Travel", budget: 3000 },
    { user: userId, name: "EMI", budget: 8200 },
    { user: userId, name: "Shopping", budget: 4000 },
    { user: userId, name: "Entertainment", budget: 2000 },
    { user: userId, name: "Utilities", budget: 2500 },
    { user: userId, name: "Health", budget: 1500 },
    { user: userId, name: "Groceries", budget: 5000 },
    { user: userId, name: "Subscriptions", budget: 1000 },
  ]);

  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-indexed
  const pad = (n) => String(n).padStart(2, "0");
  const dCur = (day) => `${y}-${pad(m + 1)}-${pad(day)}`;
  const prevY = m === 0 ? y - 1 : y;
  const prevM = m === 0 ? 12 : m; // 1-indexed previous month
  const dPrev = (day) => `${prevY}-${pad(prevM)}-${pad(day)}`;

  const curRows = [
    [dCur(1), "Rent", 15000, byType.bank, "House rent"],
    [dCur(1), "Salary", 68000, null, "Monthly salary", "income"],
    [dCur(2), "Groceries", 1450, byType.upi, "Grocery order"],
    [dCur(2), "Food", 380, byType.upi, "Lunch with team"],
    [dCur(3), "Travel", 220, byType.cash, "Auto to office"],
    [dCur(4), "Food", 650, byType.upi, "Dinner order"],
    [dCur(5), "Subscriptions", 649, byType.bank, "Netflix"],
    [dCur(6), "Food", 920, byType.upi, "Weekend brunch"],
    [dCur(8), "Food", 1150, byType.upi, "Friends dinner out"],
    [dCur(8), "Entertainment", 800, byType.credit, "Movie tickets x2"],
    [dCur(9), "Shopping", 2400, byType.credit, "New shoes"],
    [dCur(10), "EMI", 8200, byType.bank, "Loan EMI"],
    [dCur(11), "Groceries", 1100, byType.upi, "Vegetables + staples"],
    [dCur(12), "Travel", 340, byType.cash, "Cab rides"],
    [dCur(13), "Food", 780, byType.upi, "Dinner + snacks"],
    [dCur(14), "Health", 650, byType.bank, "Pharmacy"],
    [dCur(15), "Utilities", 1850, byType.bank, "Electricity bill"],
    [dCur(16), "Freelance", 6000, null, "Side project", "income"],
    [dCur(17), "Shopping", 1350, byType.credit, "Misc shopping"],
  ];

  const prevRows = [
    [dPrev(1), "Rent", 15000, byType.bank, "House rent"],
    [dPrev(1), "Salary", 68000, null, "Monthly salary", "income"],
    [dPrev(3), "Groceries", 1600, byType.upi, "Monthly groceries"],
    [dPrev(4), "Food", 420, byType.upi, "Lunch"],
    [dPrev(5), "Subscriptions", 649, byType.bank, "Netflix"],
    [dPrev(8), "Travel", 260, byType.cash, "Auto rides"],
    [dPrev(10), "EMI", 8200, byType.bank, "Loan EMI"],
    [dPrev(12), "Shopping", 1800, byType.credit, "Clothes"],
    [dPrev(15), "Utilities", 1700, byType.bank, "Electricity"],
    [dPrev(18), "Entertainment", 600, byType.credit, "Movie night"],
    [dPrev(22), "Health", 500, byType.bank, "Doctor visit"],
    [dPrev(25), "Groceries", 1200, byType.upi, "Vegetables"],
  ];

  const toDoc = (r) => ({
    user: userId, date: r[0], category: r[1], amount: r[2], account: r[3],
    note: r[4], type: r[5] === "income" ? "income" : "expense",
  });

  await Transaction.insertMany([...curRows, ...prevRows].map(toDoc));

  const addMonths = (d, n) => { const r = new Date(d); r.setMonth(r.getMonth() + n); return r; };
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  await Goal.insertMany([
    { user: userId, name: "Emergency Fund", target: 100000, saved: 42000, deadline: iso(addMonths(now, 6)) },
    { user: userId, name: "Trip Fund", target: 25000, saved: 9000, deadline: iso(addMonths(now, 3)) },
  ]);

  await Bill.insertMany([
    { user: userId, name: "House Rent", amount: 15000, dueDay: 1, category: "Rent", autoEntry: true, reminder: true },
    { user: userId, name: "Loan EMI", amount: 8200, dueDay: 10, category: "EMI", autoEntry: true, reminder: true },
    { user: userId, name: "Netflix", amount: 649, dueDay: 5, category: "Subscriptions", autoEntry: true, reminder: false },
    { user: userId, name: "Electricity", amount: 1850, dueDay: 15, category: "Utilities", autoEntry: false, reminder: true },
  ]);
}
