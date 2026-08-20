import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Home, Plus, PieChart as PieIcon, Target, Menu, X, ChevronRight, ChevronLeft,
  Wallet, Landmark, CreditCard, Smartphone, TrendingUp, TrendingDown, AlertTriangle,
  CheckCircle2, Lock, Fingerprint, Bell, Utensils, Car, ShoppingBag, Film, HeartPulse,
  Zap, ShoppingCart, Repeat, Receipt, ArrowUpRight, ArrowDownRight, Sparkles, Calendar,
  ChevronDown, Check, Eye, EyeOff, LogOut, Loader2, HelpCircle
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, LineChart, Line
} from "recharts";
import { api, getToken, setToken } from "./api.js";

/* ---------------------------------- design tokens ---------------------------------- */
const C = {
  paper: "#EFF3EE",
  paperDim: "#E4E9E2",
  ink: "#12312B",
  inkSoft: "#4B5D57",
  card: "#FFFFFF",
  line: "#D9E1D6",
  primary: "#1E6F5C",
  primaryDeep: "#123F34",
  primarySoft: "#DCEAE4",
  amber: "#C77B3D",
  amberSoft: "#F5E4D3",
  brick: "#B23A48",
  brickSoft: "#F6DEE0",
  gold: "#B69121",
};

const FONT_LINK = (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
    .ff-display { font-family: 'Fraunces', serif; }
    .ff-body { font-family: 'Inter', sans-serif; }
    .ff-mono { font-family: 'IBM Plex Mono', monospace; }
    * { box-sizing: border-box; }
    .app-frame { width: 390px; height: 780px; background: ${C.paper}; border-radius: 40px; border: 8px solid #1B2320; box-shadow: 0 30px 60px rgba(18,49,43,0.35); overflow: hidden; position: relative; }
    .app-notch { position: absolute; top: 0; left: 50%; transform: translateX(-50%); width: 120px; height: 26px; background: #1B2320; border-bottom-left-radius: 16px; border-bottom-right-radius: 16px; z-index: 50; }
    .app-content { height: 100%; color: ${C.ink}; }
    .app-bottom-nav { position: absolute; bottom: 0; left: 0; right: 0; height: 78px; }
    ::-webkit-scrollbar { width: 0px; height: 0px; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    .spin { animation: spin 1s linear infinite; }
    @media (min-width: 768px) {
      .app-frame { width: min(1180px, calc(100vw - 48px)); height: calc(100vh - 48px); border-width: 1px; border-radius: 24px; box-shadow: 0 24px 70px rgba(18,49,43,0.18); }
      .app-notch { display: none; }
      .app-content { max-width: 1120px; margin: 0 auto; }
      .app-bottom-nav { left: 50%; right: auto; width: min(720px, 100%); transform: translateX(-50%); border: 1px solid ${C.line}; border-bottom: none; border-radius: 16px 16px 0 0; box-shadow: 0 -4px 18px rgba(18,49,43,0.08); }
    }
  `}</style>
);

const INR = (n) =>
  "₹" + Math.round(Math.abs(n)).toLocaleString("en-IN") + (n < 0 ? "" : "");

const fmtShort = (n) => {
  const a = Math.abs(n);
  if (a >= 100000) return (n / 100000).toFixed(1) + "L";
  if (a >= 1000) return (n / 1000).toFixed(1) + "k";
  return Math.round(n).toString();
};

/* ---------------------------------- category / icon maps ---------------------------------- */
const CATEGORY_ICONS = {
  Food: Utensils, Rent: Landmark, Travel: Car, EMI: Receipt, Shopping: ShoppingBag,
  Entertainment: Film, Utilities: Zap, Health: HeartPulse, Groceries: ShoppingCart,
  Subscriptions: Repeat, Income: ArrowDownRight,
};
const CATEGORY_COLORS = {
  Food: "#1E6F5C", Rent: "#123F34", Travel: "#C77B3D", EMI: "#B23A48",
  Shopping: "#8A6BB1", Entertainment: "#3B7BB0", Utilities: "#B69121",
  Health: "#D45D79", Groceries: "#5C8A3A", Subscriptions: "#6B7280",
};
const ACCOUNT_ICONS = { bank: Landmark, cash: Wallet, upi: Smartphone, credit: CreditCard };

/* ---------------------------------- illustrative earlier-month trend ---------------------------------- */
// The API only stores real transactions (current + previous month by default),
// so the chart's 4 earlier months are static filler purely for a fuller trend
// line — swap this out once you have >2 months of real data.
const FILLER_TREND = [
  { month: "4mo ago", income: 68000, expense: 41200 },
  { month: "3mo ago", income: 68000, expense: 46800 },
  { month: "2mo ago", income: 71000, expense: 44500 },
];

/* ---------------------------------- data loading from the API ---------------------------------- */
const norm = (doc) => ({ ...doc, id: doc._id });
const normList = (list) => (list || []).map(norm);
const accountId = (account) => typeof account === "object" ? account?._id || account?.id : account;
const transactionAccountDelta = (transaction) => transaction.type === "income" ? transaction.amount : -transaction.amount;
const calculateNetWorth = (state) => {
  const liquidAssets = state.accounts.filter((a) => a.type !== "credit").reduce((sum, a) => sum + a.balance, 0);
  const creditBalance = state.accounts.filter((a) => a.type === "credit").reduce((sum, a) => sum + a.balance, 0);
  const liabilities = state.liabilities.reduce((sum, liability) => sum + liability.amount, 0);
  return liquidAssets + creditBalance + state.investments - liabilities;
};
const monthlyRecord = (state, month) => state.monthlyFinances.find((finance) => finance.month === month);
const monthTitle = (month) => new Date(`${month}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

async function loadAllData() {
  const [accountsRes, categoriesRes, transactionsRes, goalsRes, billsRes, monthlyFinancesRes, meRes] = await Promise.all([
    api.listAccounts(), api.listCategories(), api.listTransactions(), api.listGoals(), api.listBills(), api.listMonthlyFinances(), api.me(),
  ]);
  return {
    accounts: normList(accountsRes.accounts),
    categories: normList(categoriesRes.categories),
    transactions: normList(transactionsRes.transactions).map((t) => ({ ...t, account: t.account || null })),
    goals: normList(goalsRes.goals),
    bills: normList(billsRes.bills),
    monthlyFinances: normList(monthlyFinancesRes.finances),
    trendHistory: FILLER_TREND,
    investments: meRes.user.investments,
    liabilities: meRes.user.liabilities,
    settings: meRes.user.settings,
    user: meRes.user,
  };
}

/* ---------------------------------- small ui atoms ---------------------------------- */
function CategoryIcon({ name, size = 18, color }) {
  const Icon = CATEGORY_ICONS[name] || Receipt;
  return <Icon size={size} color={color || C.ink} strokeWidth={2} />;
}

function ProgressBar({ pct, tone = "primary" }) {
  const colorMap = { primary: C.primary, amber: C.amber, brick: C.brick };
  const bg = colorMap[tone];
  return (
    <div style={{ height: 8, background: C.paperDim, borderRadius: 999, overflow: "hidden" }}>
      <div style={{ width: `${Math.min(100, pct)}%`, height: "100%", background: bg, borderRadius: 999, transition: "width .4s ease" }} />
    </div>
  );
}

function RingGauge({ pct, size = 132, stroke = 12, label, sub, tone = C.primary }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={C.paperDim} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={tone} strokeWidth={stroke} fill="none"
          strokeDasharray={c} strokeDashoffset={c - (clamped / 100) * c} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset .6s ease" }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div className="ff-mono" style={{ fontSize: 20, fontWeight: 600, color: C.ink }}>{label}</div>
        {sub && <div className="ff-body" style={{ fontSize: 10.5, color: C.inkSoft, marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  );
}

function Card({ children, style, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: C.card, borderRadius: 18, padding: 16, border: `1px solid ${C.line}`,
        boxShadow: "0 1px 2px rgba(18,49,43,0.04)", cursor: onClick ? "pointer" : "default", ...style,
      }}
    >
      {children}
    </div>
  );
}

function Pill({ children, tone = "default" }) {
  const map = {
    default: { bg: C.paperDim, fg: C.inkSoft },
    primary: { bg: C.primarySoft, fg: C.primaryDeep },
    amber: { bg: C.amberSoft, fg: "#8A5424" },
    brick: { bg: C.brickSoft, fg: C.brick },
  };
  const s = map[tone];
  return (
    <span className="ff-body" style={{ background: s.bg, color: s.fg, fontSize: 11.5, fontWeight: 600, padding: "3px 9px", borderRadius: 999, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function SectionLabel({ children, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
      <div className="ff-body" style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: 0.4, textTransform: "uppercase", color: C.inkSoft }}>{children}</div>
      {right}
    </div>
  );
}

/* ---------------------------------- date helpers ---------------------------------- */
const TODAY = new Date();
const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthOf = (dateStr) => dateStr.slice(0, 7);
const isWeekend = (dateStr) => { const d = new Date(dateStr + "T12:00:00"); const w = d.getDay(); return w === 0 || w === 6; };
const daysInMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
const percentOf = (value, total) => total > 0 ? (value / total) * 100 : 0;

/* =========================================================================================
   MAIN APP
   ========================================================================================= */
export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [screen, setScreen] = useState("home");
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [toast, setToast] = useState(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2200); };

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const s = await loadAllData();
      setState(s);
      setLocked(!!(s.settings && s.settings.pinEnabled));
      if (!localStorage.getItem("ledger-tutorial-seen")) setTutorialOpen(true);
    } catch (err) {
      // token invalid/expired, or API unreachable — send back to login
      setToken(null);
      setAuthed(false);
      setState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authed) bootstrap();
    else setLoading(false);
  }, [authed, bootstrap]);

  const handleAuthed = () => { setAuthed(true); };
  const logout = () => { setToken(null); setAuthed(false); setState(null); setScreen("home"); };

  /* ---- actions: each calls the API, then patches local state from the response ---- */
  const addTransaction = useCallback(async (payload) => {
    const { transaction } = await api.createTransaction(payload);
    const normalized = norm(transaction);
    setState((prev) => ({
      ...prev,
      transactions: [normalized, ...prev.transactions],
      accounts: prev.accounts.map((account) => account.id === accountId(normalized.account)
        ? { ...account, balance: account.balance + transactionAccountDelta(normalized) }
        : account),
    }));
  }, []);

  const updateCategoryBudget = useCallback(async (id, budget) => {
    const { category } = await api.updateCategory(id, { budget });
    setState((prev) => ({ ...prev, categories: prev.categories.map((c) => (c.id === id ? norm(category) : c)) }));
  }, []);

  const createGoal = useCallback(async (payload) => {
    const { goal } = await api.createGoal(payload);
    setState((prev) => ({ ...prev, goals: [...prev.goals, norm(goal)] }));
  }, []);

  const addGoalFunds = useCallback(async (id, amount) => {
    const { goal } = await api.contributeGoal(id, amount);
    setState((prev) => ({ ...prev, goals: prev.goals.map((g) => (g.id === id ? norm(goal) : g)) }));
  }, []);

  const markBillPaid = useCallback(async (bill) => {
    const { transaction } = await api.payBill(bill.id);
    const normalized = norm(transaction);
    setState((prev) => ({
      ...prev,
      transactions: [normalized, ...prev.transactions],
      accounts: prev.accounts.map((account) => account.id === accountId(normalized.account)
        ? { ...account, balance: account.balance + transactionAccountDelta(normalized) }
        : account),
    }));
  }, []);

  const updateFinancials = useCallback(async (payload) => {
    const { user } = await api.updateFinancials(payload);
    setState((prev) => ({
      ...prev,
      investments: user.investments,
      liabilities: user.liabilities,
      user,
    }));
  }, []);

  const updateMonthlyFinance = useCallback(async (month, payload) => {
    const { finance } = await api.updateMonthlyFinance(month, payload);
    const normalized = norm(finance);
    setState((prev) => ({
      ...prev,
      monthlyFinances: [
        normalized,
        ...prev.monthlyFinances.filter((item) => item.month !== month),
      ],
    }));
  }, []);

  const closeTutorial = () => {
    localStorage.setItem("ledger-tutorial-seen", "1");
    setTutorialOpen(false);
  };

  const togglePin = useCallback(async (enabled) => {
    const { user } = await api.updateSettings({ pinEnabled: enabled, pin: "1234" });
    setState((prev) => ({ ...prev, settings: user.settings }));
  }, []);

  if (!authed) {
    return (
      <PhoneFrame>
        {FONT_LINK}
        <AuthScreen onAuthed={handleAuthed} />
      </PhoneFrame>
    );
  }

  if (loading || !state) {
    return (
      <PhoneFrame>
        {FONT_LINK}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", flexDirection: "column", gap: 10 }}>
          <Loader2 className="spin" color={C.primary} />
          <div className="ff-body" style={{ color: C.inkSoft, fontSize: 13 }}>Loading your ledger…</div>
        </div>
      </PhoneFrame>
    );
  }

  if (locked) {
    return (
      <PhoneFrame>
        {FONT_LINK}
        <LockScreen
          pinInput={pinInput}
          setPinInput={setPinInput}
          correctPin={state.settings.pin || "1234"}
          onUnlock={() => { setLocked(false); setPinInput(""); }}
        />
      </PhoneFrame>
    );
  }

  return (
    <PhoneFrame>
      {FONT_LINK}
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <div className="no-scrollbar" style={{ flex: 1, overflowY: "auto", paddingBottom: 84 }}>
          {screen === "home" && <HomeScreen state={state} setScreen={setScreen} />}
          {screen === "add" && <AddScreen state={state} addTransaction={addTransaction} showToast={showToast} goBack={() => setScreen("home")} />}
          {screen === "budgets" && <BudgetsScreen state={state} updateCategoryBudget={updateCategoryBudget} updateMonthlyFinance={updateMonthlyFinance} />}
          {screen === "analytics" && <AnalyticsScreen state={state} />}
          {screen === "goals" && <GoalsScreen state={state} createGoal={createGoal} addGoalFunds={addGoalFunds} showToast={showToast} />}
          {screen === "more" && <MoreScreen state={state} togglePin={togglePin} markBillPaid={markBillPaid} updateFinancials={updateFinancials} updateMonthlyFinance={updateMonthlyFinance} logout={logout} showToast={showToast} setLocked={setLocked} openTutorial={() => setTutorialOpen(true)} />}
        </div>
        <BottomNav screen={screen} setScreen={setScreen} />
        {toast && <Toast text={toast} />}
        {tutorialOpen && <Tutorial onClose={closeTutorial} />}
      </div>
    </PhoneFrame>
  );
}

/* ---------------------------------- auth screen (login / register) ---------------------------------- */
function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState("login"); // 'login' | 'register'
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email || !password || (mode === "register" && !name)) {
      setError("Fill in all fields");
      return;
    }
    setBusy(true);
    try {
      const res = mode === "login" ? await api.login({ email, password }) : await api.register({ name, email, password });
      setToken(res.token);
      onAuthed();
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 28px", background: C.primaryDeep }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 28 }}>
        <div style={{ width: 52, height: 52, borderRadius: 15, background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
          <Sparkles color="#fff" size={22} />
        </div>
        <div className="ff-display" style={{ fontSize: 24, fontWeight: 600, color: "#fff" }}>Ledger</div>
        <div className="ff-body" style={{ fontSize: 12.5, color: "rgba(255,255,255,0.65)", marginTop: 3 }}>
          {mode === "login" ? "Welcome back" : "Create your account"}
        </div>
      </div>

      <div style={{ background: "#fff", borderRadius: 20, padding: 20 }}>
        {mode === "register" && (
          <input
            placeholder="Name" value={name} onChange={(e) => setName(e.target.value)}
            style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 13.5, marginBottom: 10, fontFamily: "inherit", outline: "none" }}
          />
        )}
        <input
          placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 13.5, marginBottom: 10, fontFamily: "inherit", outline: "none" }}
        />
        <div style={{ position: "relative", marginBottom: mode === "register" ? 6 : 14 }}>
          <input
            placeholder="Password" type={showPw ? "text" : "password"} value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            style={{ width: "100%", padding: "12px 40px 12px 14px", borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 13.5, fontFamily: "inherit", outline: "none" }}
          />
          <div onClick={() => setShowPw((v) => !v)} style={{ position: "absolute", right: 12, top: 0, bottom: 0, display: "flex", alignItems: "center", cursor: "pointer", color: C.inkSoft }}>
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </div>
        </div>
        {mode === "register" && (
          <div style={{ fontSize: 11, color: C.inkSoft, marginBottom: 14 }}>At least 6 characters</div>
        )}

        {error && (
          <div style={{ background: C.brickSoft, color: C.brick, fontSize: 12, borderRadius: 10, padding: "8px 10px", marginBottom: 12 }}>
            {error}
          </div>
        )}

        <button onClick={submit} disabled={busy} style={{
          width: "100%", padding: "13px 0", borderRadius: 12, border: "none", cursor: busy ? "default" : "pointer",
          background: C.primaryDeep, color: "#fff", fontSize: 14, fontWeight: 700, opacity: busy ? 0.7 : 1,
        }}>
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
        </button>
      </div>

      <div style={{ textAlign: "center", marginTop: 18 }}>
        <span style={{ fontSize: 12.5, color: "rgba(255,255,255,0.65)" }}>
          {mode === "login" ? "New here?" : "Already have an account?"}
        </span>{" "}
        <span
          onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}
          style={{ fontSize: 12.5, color: "#fff", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
        >
          {mode === "login" ? "Create an account" : "Log in instead"}
        </span>
      </div>
    </div>
  );
}

/* ---------------------------------- phone frame shell ---------------------------------- */
function PhoneFrame({ children }) {
  return (
    <div style={{ width: "100%", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(180deg, #E4E9E2, #D3DBCF)", padding: "24px 12px" }}>
      <div className="app-frame">
        <div className="app-notch" />
        <div className="app-content ff-body">{children}</div>
      </div>
    </div>
  );
}

function Toast({ text }) {
  return (
    <div style={{
      position: "absolute", bottom: 92, left: 20, right: 20, background: C.primaryDeep, color: "#fff",
      padding: "12px 16px", borderRadius: 14, display: "flex", alignItems: "center", gap: 8,
      fontSize: 13, fontWeight: 500, boxShadow: "0 8px 20px rgba(18,49,43,0.3)", zIndex: 60,
    }}>
      <CheckCircle2 size={16} /> {text}
    </div>
  );
}

/* ---------------------------------- lock screen ---------------------------------- */
function LockScreen({ pinInput, setPinInput, correctPin, onUnlock }) {
  const [error, setError] = useState(false);
  const press = (d) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + d;
    setPinInput(next);
    if (next.length === 4) {
      if (next === correctPin) setTimeout(onUnlock, 150);
      else { setError(true); setTimeout(() => { setPinInput(""); setError(false); }, 500); }
    }
  };
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, background: C.primaryDeep, color: "#fff" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <div style={{ width: 56, height: 56, borderRadius: 16, background: "rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Lock size={26} />
        </div>
        <div className="ff-display" style={{ fontSize: 22, fontWeight: 600, marginTop: 6 }}>Ledger</div>
        <div style={{ fontSize: 12.5, opacity: 0.7 }}>{error ? "Incorrect PIN, try again" : "Enter your PIN to continue"}</div>
      </div>
      <div style={{ display: "flex", gap: 12 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ width: 12, height: 12, borderRadius: 999, background: i < pinInput.length ? "#fff" : "rgba(255,255,255,0.25)", transition: "background .15s" }} />
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 64px)", gap: 16 }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "fp"].map((d, i) =>
          d === "" ? <div key={i} /> : d === "fp" ? (
            <button key={i} onClick={onUnlock} style={{ width: 64, height: 64, borderRadius: 999, background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Fingerprint size={22} />
            </button>
          ) : (
            <button key={i} onClick={() => press(d)} className="ff-mono" style={{ width: 64, height: 64, borderRadius: 999, background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", fontSize: 20 }}>
              {d}
            </button>
          )
        )}
      </div>
      <div style={{ fontSize: 11, opacity: 0.55 }}>Demo PIN: {correctPin}</div>
    </div>
  );
}

/* ---------------------------------- top bar ---------------------------------- */
function TopBar({ title, subtitle, right }) {
  return (
    <div style={{ padding: "20px 20px 14px" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div>
          <div className="ff-display" style={{ fontSize: 26, fontWeight: 600, color: C.ink, lineHeight: 1.1 }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 3 }}>{subtitle}</div>}
        </div>
        {right}
      </div>
    </div>
  );
}

function MonthPicker({ value, onChange }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 6, color: C.inkSoft }}>
      <Calendar size={15} />
      <input type="month" value={value} onChange={(event) => onChange(event.target.value)}
        className="ff-mono" style={{ border: `1px solid ${C.line}`, borderRadius: 8, background: C.card, color: C.ink, padding: "6px 7px", fontSize: 11.5 }} />
    </label>
  );
}

/* =========================================================================================
   HOME / DASHBOARD
   ========================================================================================= */
function useMonthData(state, monthKey) {
  return useMemo(() => {
    const txs = state.transactions.filter((t) => monthOf(t.date) === monthKey);
    const income = txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    const byCategory = {};
    txs.filter((t) => t.type === "expense").forEach((t) => { byCategory[t.category] = (byCategory[t.category] || 0) + t.amount; });
    return { txs, income, expense, byCategory };
  }, [state.transactions, monthKey]);
}

function HomeScreen({ state, setScreen }) {
  const curKey = ym(TODAY);
  const prevDate = new Date(TODAY.getFullYear(), TODAY.getMonth() - 1, 1);
  const prevKey = ym(prevDate);
  const cur = useMonthData(state, curKey);
  const prev = useMonthData(state, prevKey);

  const monthly = monthlyRecord(state, curKey);
  const totalBudget = monthly ? monthly.budget : state.categories.reduce((s, c) => s + c.budget, 0);
  const dim = daysInMonth(TODAY);
  const dayOfMonth = TODAY.getDate();
  const daysLeft = Math.max(1, dim - dayOfMonth + 1);
  const remainingBudget = Math.max(0, totalBudget - cur.expense);
  const safeToSpend = Math.floor(remainingBudget / daysLeft);
  const budgetUsedPct = percentOf(cur.expense, totalBudget);

  const liveNetWorth = useMemo(() => calculateNetWorth(state), [state]);
  const netWorth = monthly?.netWorth ?? liveNetWorth;

  const topCats = Object.entries(cur.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3);

  const insight = useMemo(() => {
    const diffs = Object.keys(cur.byCategory).map((cat) => {
      const now = cur.byCategory[cat] || 0;
      const before = prev.byCategory[cat] || 0;
      const pct = before > 0 ? ((now - before) / before) * 100 : (now > 0 ? 100 : 0);
      return { cat, pct, now, before };
    }).filter((d) => d.now > 300);
    diffs.sort((a, b) => b.pct - a.pct);
    return diffs[0];
  }, [cur, prev]);

  const weekendVsWeekday = useMemo(() => {
    const expenseTxs = cur.txs.filter((t) => t.type === "expense");
    const wknd = expenseTxs.filter((t) => isWeekend(t.date));
    const wkdy = expenseTxs.filter((t) => !isWeekend(t.date));
    const wknd_days = new Set(wknd.map((t) => t.date)).size || 1;
    const wkdy_days = new Set(wkdy.map((t) => t.date)).size || 1;
    const wknd_avg = wknd.reduce((s, t) => s + t.amount, 0) / wknd_days;
    const wkdy_avg = wkdy.reduce((s, t) => s + t.amount, 0) / wkdy_days || 1;
    return wkdy_avg > 0 ? wknd_avg / wkdy_avg : 0;
  }, [cur]);

  const alerts = state.categories.map((c) => {
    const spent = cur.byCategory[c.name] || 0;
    return { ...c, spent, pct: percentOf(spent, c.budget) };
  }).filter((c) => c.pct >= 80);

  const recent = [...cur.txs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);

  return (
    <div>
      <TopBar
        title="Good evening"
        subtitle={TODAY.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        right={<Pill tone="primary">Net worth {INR(netWorth)}</Pill>}
      />

      <div style={{ padding: "0 20px" }}>
        <Card style={{ background: C.primaryDeep, border: "none", padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <RingGauge pct={100 - budgetUsedPct} size={110} stroke={10} tone="#8FD9C4" label={"₹" + fmtShort(safeToSpend)} sub="/ day left" />
            <div style={{ flex: 1, color: "#fff" }}>
              <div style={{ fontSize: 11.5, opacity: 0.7, textTransform: "uppercase", letterSpacing: 0.5, fontWeight: 600 }}>Safe to spend</div>
              <div className="ff-display" style={{ fontSize: 22, fontWeight: 600, marginTop: 2 }}>{INR(safeToSpend)}/day</div>
              <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6, lineHeight: 1.5 }}>
                {daysLeft} days left · {INR(remainingBudget)} of budget remaining
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div style={{ padding: "14px 20px 0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.primary }}>
            <ArrowDownRight size={15} /><span style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>INCOME</span>
          </div>
          <div className="ff-mono" style={{ fontSize: 19, fontWeight: 600, marginTop: 4 }}>{INR(cur.income)}</div>
        </Card>
        <Card>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: C.brick }}>
            <ArrowUpRight size={15} /><span style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>EXPENSE</span>
          </div>
          <div className="ff-mono" style={{ fontSize: 19, fontWeight: 600, marginTop: 4 }}>{INR(cur.expense)}</div>
        </Card>
      </div>

      {alerts.length > 0 && (
        <div style={{ padding: "16px 20px 0" }}>
          <SectionLabel>Budget alerts</SectionLabel>
          {alerts.map((a) => (
            <Card key={a.id} style={{ marginBottom: 8, borderColor: a.pct >= 100 ? C.brick : C.amber }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <AlertTriangle size={15} color={a.pct >= 100 ? C.brick : C.amber} />
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{a.name}</span>
                </div>
                <span className="ff-mono" style={{ fontSize: 12.5, color: C.inkSoft }}>{INR(a.spent)} / {INR(a.budget)}</span>
              </div>
              <ProgressBar pct={a.pct} tone={a.pct >= 100 ? "brick" : "amber"} />
            </Card>
          ))}
        </div>
      )}

      <div style={{ padding: "16px 20px 0" }}>
        <SectionLabel>Smart insights</SectionLabel>
        <div className="no-scrollbar" style={{ display: "flex", gap: 10, overflowX: "auto" }}>
          {insight && (
            <InsightCard icon={insight.pct >= 0 ? TrendingUp : TrendingDown} tone={insight.pct >= 0 ? "amber" : "primary"}>
              You spent {Math.abs(Math.round(insight.pct))}% {insight.pct >= 0 ? "more" : "less"} on {insight.cat} this month
            </InsightCard>
          )}
          {topCats[0] && (
            <InsightCard icon={PieIcon} tone="default">
              Your highest expense is {topCats[0][0]} ({Math.round((topCats[0][1] / cur.expense) * 100)}% of spending)
            </InsightCard>
          )}
          <InsightCard icon={Calendar} tone="default">
            Weekend spending is {weekendVsWeekday.toFixed(1)}x weekdays this month
          </InsightCard>
        </div>
      </div>

      <div style={{ padding: "16px 20px 0" }}>
        <SectionLabel right={<span onClick={() => setScreen("analytics")} style={{ fontSize: 12, color: C.primary, fontWeight: 600, cursor: "pointer" }}>See all</span>}>
          Recent transactions
        </SectionLabel>
        <Card style={{ padding: 6 }}>
          {recent.length === 0 && <div style={{ padding: 14, fontSize: 12.5, color: C.inkSoft, textAlign: "center" }}>No transactions yet.</div>}
          {recent.map((t, i) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 8px", borderBottom: i < recent.length - 1 ? `1px solid ${C.paperDim}` : "none" }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: (CATEGORY_COLORS[t.category] || C.primary) + "22", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <CategoryIcon name={t.category} size={16} color={CATEGORY_COLORS[t.category] || C.primary} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{t.category}</div>
                <div style={{ fontSize: 11, color: C.inkSoft }}>{t.note}</div>
              </div>
              <div className="ff-mono" style={{ fontSize: 13.5, fontWeight: 600, color: t.type === "income" ? C.primary : C.ink }}>
                {t.type === "income" ? "+" : "-"}{INR(t.amount)}
              </div>
            </div>
          ))}
        </Card>
      </div>
      <div style={{ height: 10 }} />
    </div>
  );
}

function InsightCard({ icon: Icon, children, tone }) {
  const bg = tone === "amber" ? C.amberSoft : tone === "primary" ? C.primarySoft : C.paperDim;
  const fg = tone === "amber" ? "#8A5424" : tone === "primary" ? C.primaryDeep : C.ink;
  return (
    <div style={{ minWidth: 200, maxWidth: 200, background: bg, borderRadius: 16, padding: 14, flexShrink: 0 }}>
      <Icon size={16} color={fg} />
      <div style={{ fontSize: 12.5, fontWeight: 500, color: fg, marginTop: 8, lineHeight: 1.4 }}>{children}</div>
    </div>
  );
}

/* =========================================================================================
   ADD TRANSACTION
   ========================================================================================= */
function AddScreen({ state, addTransaction, showToast, goBack }) {
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(state.categories[0].name);
  const [account, setAccount] = useState(state.accounts[0].id);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(ym(TODAY) + "-" + String(TODAY.getDate()).padStart(2, "0"));

  // smart suggestion: look at past transactions with a similar amount, pick most common category
  const suggestion = useMemo(() => {
    const amt = parseFloat(amount);
    if (!amt || amt < 10) return null;
    const near = state.transactions.filter((t) => t.type === "expense" && Math.abs(t.amount - amt) / amt < 0.15);
    if (near.length === 0) return null;
    const counts = {};
    near.forEach((t) => { counts[t.category] = (counts[t.category] || 0) + 1; });
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
  }, [amount, state.transactions]);

  const incomeCats = ["Salary", "Freelance", "Other Income"];

  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { showToast("Enter a valid amount"); return; }
    setSaving(true);
    try {
      await addTransaction({
        date, category, amount: amt,
        account,
        note: note || (type === "income" ? "Income" : "Expense"), type,
      });
      showToast(`${type === "income" ? "Income" : "Expense"} added · ${INR(amt)}`);
      setAmount(""); setNote("");
      goBack();
    } catch (err) {
      showToast(err.message || "Could not save transaction");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <TopBar title="Quick add" subtitle="Two taps, done" />
      <div style={{ padding: "0 20px" }}>
        <div style={{ display: "flex", background: C.paperDim, borderRadius: 14, padding: 4, marginBottom: 18 }}>
          {["expense", "income"].map((t) => (
            <button key={t} onClick={() => { setType(t); setCategory(t === "income" ? incomeCats[0] : state.categories[0].name); }}
              style={{
                flex: 1, padding: "9px 0", borderRadius: 10, border: "none", cursor: "pointer",
                background: type === t ? (t === "income" ? C.primary : C.brick) : "transparent",
                color: type === t ? "#fff" : C.inkSoft, fontWeight: 600, fontSize: 13, textTransform: "capitalize",
              }}>
              {t}
            </button>
          ))}
        </div>

        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ fontSize: 12, color: C.inkSoft, fontWeight: 600 }}>AMOUNT</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 4 }}>
            <span className="ff-mono" style={{ fontSize: 30, color: C.inkSoft }}>₹</span>
            <input
              autoFocus type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder="0" className="ff-mono"
              style={{ fontSize: 40, fontWeight: 600, border: "none", outline: "none", background: "transparent", width: 180, textAlign: "left", color: C.ink }}
            />
          </div>
          {suggestion && type === "expense" && suggestion !== category && (
            <div onClick={() => setCategory(suggestion)} style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 8, cursor: "pointer" }}>
              <Pill tone="amber"><Sparkles size={11} style={{ marginRight: 3, verticalAlign: -1 }} />Suggested: {suggestion}</Pill>
            </div>
          )}
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, marginBottom: 8 }}>CATEGORY</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {(type === "income" ? incomeCats : state.categories.map((c) => c.name)).map((cn) => (
              <button key={cn} onClick={() => setCategory(cn)} style={{
                display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 12,
                border: `1.5px solid ${category === cn ? C.primary : C.line}`,
                background: category === cn ? C.primarySoft : C.card, cursor: "pointer",
              }}>
                {type === "expense" && <CategoryIcon name={cn} size={14} color={category === cn ? C.primaryDeep : C.inkSoft} />}
                <span style={{ fontSize: 12.5, fontWeight: 600, color: category === cn ? C.primaryDeep : C.ink }}>{cn}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, marginBottom: 8 }}>ACCOUNT</div>
            <div style={{ display: "flex", gap: 8, overflowX: "auto" }} className="no-scrollbar">
              {state.accounts.map((a) => {
                const Icon = ACCOUNT_ICONS[a.type];
                return (
                  <button key={a.id} onClick={() => setAccount(a.id)} style={{
                    display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 12, flexShrink: 0,
                    border: `1.5px solid ${account === a.id ? C.primary : C.line}`,
                    background: account === a.id ? C.primarySoft : C.card, cursor: "pointer",
                  }}>
                    <Icon size={14} color={account === a.id ? C.primaryDeep : C.inkSoft} />
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{a.name}</span>
                  </button>
                );
              })}
            </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft, marginBottom: 8 }}>NOTE (optional)</div>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was this for?"
            style={{ width: "100%", padding: "12px 14px", borderRadius: 12, border: `1.5px solid ${C.line}`, fontSize: 13, outline: "none", fontFamily: "inherit" }} />
        </div>

        <button onClick={submit} disabled={saving} style={{
          width: "100%", padding: "15px 0", borderRadius: 14, border: "none", cursor: saving ? "default" : "pointer",
          background: C.primaryDeep, color: "#fff", fontSize: 14.5, fontWeight: 700, marginTop: 6, opacity: saving ? 0.7 : 1,
        }}>
          {saving ? "Saving…" : `Save ${type === "income" ? "income" : "expense"}`}
        </button>
      </div>
    </div>
  );
}

/* =========================================================================================
   BUDGETS
   ========================================================================================= */
function BudgetsScreen({ state, updateCategoryBudget, updateMonthlyFinance }) {
  const [selectedMonth, setSelectedMonth] = useState(ym(TODAY));
  const cur = useMonthData(state, selectedMonth);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState("");
  const monthly = monthlyRecord(state, selectedMonth);
  const categoryBudgetTotal = state.categories.reduce((s, c) => s + c.budget, 0);
  const [monthlyBudgetDraft, setMonthlyBudgetDraft] = useState(String(monthly?.budget ?? categoryBudgetTotal));

  useEffect(() => {
    setMonthlyBudgetDraft(String(monthly?.budget ?? categoryBudgetTotal));
  }, [selectedMonth, monthly?.budget, categoryBudgetTotal]);

  const totalBudget = monthly?.budget ?? categoryBudgetTotal;
  const totalSpent = cur.expense;

  const saveBudget = (id) => {
    const val = parseFloat(draft);
    setEditing(null);
    if (!Number.isFinite(val) || val < 0) return;
    updateCategoryBudget(id, val);
  };

  const saveMonthlyBudget = () => {
    const value = Number(monthlyBudgetDraft);
    if (!Number.isFinite(value) || value < 0) return;
    updateMonthlyFinance(selectedMonth, { budget: value });
  };

  return (
    <div>
      <TopBar title="Budgets" subtitle={`${INR(totalSpent)} of ${INR(totalBudget)} used in ${monthTitle(selectedMonth)}`} right={<MonthPicker value={selectedMonth} onChange={setSelectedMonth} />} />
      <div style={{ padding: "0 20px" }}>
        <Card style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: C.inkSoft }}>Monthly budget</span>
            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span className="ff-mono" style={{ color: C.inkSoft }}>₹</span>
              <input className="ff-mono" type="number" min="0" value={monthlyBudgetDraft} onChange={(event) => setMonthlyBudgetDraft(event.target.value)}
                onBlur={saveMonthlyBudget} onKeyDown={(event) => event.key === "Enter" && saveMonthlyBudget()}
                style={{ width: 100, padding: "5px 7px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 12.5 }} />
              <Check size={15} color={C.primary} style={{ cursor: "pointer" }} onClick={saveMonthlyBudget} />
            </div>
          </div>
          <ProgressBar pct={percentOf(totalSpent, totalBudget)} tone={percentOf(totalSpent, totalBudget) >= 100 ? "brick" : percentOf(totalSpent, totalBudget) >= 80 ? "amber" : "primary"} />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
            <span style={{ fontSize: 11.5, color: C.inkSoft }}>Overall</span>
            <span className="ff-mono" style={{ fontSize: 11.5, color: C.inkSoft }}>{Math.round(percentOf(totalSpent, totalBudget))}%</span>
          </div>
        </Card>

        {state.categories.map((c) => {
          const spent = cur.byCategory[c.name] || 0;
            const pct = percentOf(spent, c.budget);
          const tone = pct >= 100 ? "brick" : pct >= 80 ? "amber" : "primary";
          return (
            <Card key={c.id} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 9, background: CATEGORY_COLORS[c.name] + "22", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <CategoryIcon name={c.name} size={15} color={CATEGORY_COLORS[c.name]} />
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{c.name}</div>
                  {pct >= 80 && <Pill tone={pct >= 100 ? "brick" : "amber"}>{pct >= 100 ? "Over" : `${Math.round(pct)}%`}</Pill>}
                </div>
                {editing === c.id ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <input autoFocus className="ff-mono" value={draft} onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && saveBudget(c.id)}
                      style={{ width: 68, padding: "4px 6px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 12.5 }} />
                    <Check size={16} color={C.primary} style={{ cursor: "pointer" }} onClick={() => saveBudget(c.id)} />
                  </div>
                ) : (
                  <div onClick={() => { setEditing(c.id); setDraft(String(c.budget)); }} className="ff-mono" style={{ fontSize: 12.5, color: C.inkSoft, cursor: "pointer" }}>
                    {INR(spent)} / {INR(c.budget)}
                  </div>
                )}
              </div>
              <ProgressBar pct={pct} tone={tone} />
            </Card>
          );
        })}
      </div>
      <div style={{ height: 10 }} />
    </div>
  );
}

/* =========================================================================================
   ANALYTICS
   ========================================================================================= */
function AnalyticsScreen({ state }) {
  const curKey = ym(TODAY);
  const cur = useMonthData(state, curKey);

  const pieData = Object.entries(cur.byCategory).map(([name, value]) => ({ name, value, color: CATEGORY_COLORS[name] || C.primary }));

  const curMonthLabel = TODAY.toLocaleDateString("en-IN", { month: "short" });
  const trend = useMemo(() => {
    return [...state.trendHistory, { month: curMonthLabel, income: cur.income, expense: cur.expense }];
  }, [state.trendHistory, cur, curMonthLabel]);

  const savingsRate = cur.income > 0 ? Math.round(((cur.income - cur.expense) / cur.income) * 100) : 0;
  const topCats = Object.entries(cur.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <div>
      <TopBar title="Analytics" subtitle="Understand where money goes" />
      <div style={{ padding: "0 20px" }}>
        <SectionLabel>Category breakdown — {TODAY.toLocaleDateString("en-IN", { month: "long" })}</SectionLabel>
        <Card style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 140, height: 140 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2}>
                    {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip formatter={(v) => INR(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6, marginLeft: 6 }}>
              {pieData.sort((a, b) => b.value - a.value).slice(0, 5).map((d) => (
                <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 999, background: d.color }} />
                  <span style={{ fontSize: 11.5, flex: 1 }}>{d.name}</span>
                  <span className="ff-mono" style={{ fontSize: 11, color: C.inkSoft }}>{Math.round((d.value / cur.expense) * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <SectionLabel>Income vs expense — 5 months</SectionLabel>
        <Card style={{ marginBottom: 16 }}>
          <div style={{ width: "100%", height: 160 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ left: -20, top: 5 }}>
                <CartesianGrid vertical={false} stroke={C.paperDim} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: C.inkSoft }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: C.inkSoft }} axisLine={false} tickLine={false} tickFormatter={fmtShort} />
                <Tooltip formatter={(v) => INR(v)} />
                <Bar dataKey="income" fill={C.primary} radius={[4, 4, 0, 0]} barSize={10} />
                <Bar dataKey="expense" fill={C.amber} radius={[4, 4, 0, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ display: "flex", gap: 14, justifyContent: "center", marginTop: 6 }}>
            <LegendDot color={C.primary} label="Income" />
            <LegendDot color={C.amber} label="Expense" />
          </div>
        </Card>

        <SectionLabel>Monthly review</SectionLabel>
        <Card style={{ marginBottom: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 600 }}>SAVINGS RATE</div>
              <div className="ff-mono" style={{ fontSize: 20, fontWeight: 700, color: savingsRate >= 20 ? C.primary : C.brick }}>{savingsRate}%</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: C.inkSoft, fontWeight: 600 }}>NET THIS MONTH</div>
              <div className="ff-mono" style={{ fontSize: 20, fontWeight: 700 }}>{INR(cur.income - cur.expense)}</div>
            </div>
          </div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft, marginBottom: 6 }}>TOP 3 CATEGORIES</div>
          {topCats.map(([name, val], i) => (
            <div key={name} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0" }}>
              <span className="ff-mono" style={{ fontSize: 11, color: C.inkSoft, width: 14 }}>{i + 1}</span>
              <CategoryIcon name={name} size={14} color={CATEGORY_COLORS[name]} />
              <span style={{ fontSize: 12.5, flex: 1 }}>{name}</span>
              <span className="ff-mono" style={{ fontSize: 12 }}>{INR(val)}</span>
            </div>
          ))}
          <div style={{ marginTop: 10, background: savingsRate < 20 ? C.amberSoft : C.primarySoft, borderRadius: 10, padding: 10, fontSize: 12, color: savingsRate < 20 ? "#8A5424" : C.primaryDeep }}>
            {savingsRate < 20
              ? `Trim ${topCats[0]?.[0] || "top spend"} by 10% to bring savings rate above 20%.`
              : "Nice pace — you're saving comfortably. Consider auto-moving the surplus into your goals."}
          </div>
        </Card>
      </div>
      <div style={{ height: 10 }} />
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <div style={{ width: 8, height: 8, borderRadius: 999, background: color }} />
      <span style={{ fontSize: 11, color: C.inkSoft }}>{label}</span>
    </div>
  );
}

/* =========================================================================================
   GOALS
   ========================================================================================= */
function monthsBetween(a, b) {
  return Math.max(1, (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()));
}

function GoalsScreen({ state, createGoal, addGoalFunds, showToast }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("2027-01-01");

  const submitGoal = async () => {
    const t = parseFloat(target);
    if (!name || !t) { showToast("Add a name and target amount"); return; }
    try {
      await createGoal({ name, target: t, deadline });
      setAdding(false); setName(""); setTarget("");
      showToast("Goal created");
    } catch (err) {
      showToast(err.message || "Could not create goal");
    }
  };

  const contribute = async (id, amt) => {
    try {
      await addGoalFunds(id, amt);
      showToast(`Added ${INR(amt)} to goal`);
    } catch (err) {
      showToast(err.message || "Could not update goal");
    }
  };

  return (
    <div>
      <TopBar title="Goals" subtitle="Save with a target in mind"
        right={<button onClick={() => setAdding((v) => !v)} style={{ background: C.primaryDeep, border: "none", color: "#fff", borderRadius: 10, width: 32, height: 32, cursor: "pointer" }}><Plus size={16} /></button>} />
      <div style={{ padding: "0 20px" }}>
        {adding && (
          <Card style={{ marginBottom: 14 }}>
            <input placeholder="Goal name (e.g. Laptop fund)" value={name} onChange={(e) => setName(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${C.line}`, fontSize: 13, marginBottom: 8, fontFamily: "inherit" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <input placeholder="Target ₹" type="number" value={target} onChange={(e) => setTarget(e.target.value)}
                style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${C.line}`, fontSize: 13, fontFamily: "inherit" }} />
              <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)}
                style={{ flex: 1, padding: "10px 12px", borderRadius: 10, border: `1.5px solid ${C.line}`, fontSize: 12.5, fontFamily: "inherit" }} />
            </div>
            <button onClick={submitGoal} style={{ marginTop: 10, width: "100%", padding: "10px 0", borderRadius: 10, border: "none", background: C.primaryDeep, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              Create goal
            </button>
          </Card>
        )}

        {state.goals.map((g) => {
          const pct = (g.saved / g.target) * 100;
          const months = monthsBetween(TODAY, new Date(g.deadline + "T12:00:00"));
          const monthlyNeeded = Math.max(0, Math.ceil((g.target - g.saved) / months));
          return (
            <Card key={g.id} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <RingGauge pct={pct} size={72} stroke={7} label={Math.round(pct) + "%"} tone={C.primary} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700 }}>{g.name}</div>
                  <div className="ff-mono" style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2 }}>{INR(g.saved)} of {INR(g.target)}</div>
                  <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 2 }}>By {new Date(g.deadline).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, background: C.primarySoft, borderRadius: 10, padding: "8px 12px" }}>
                <span style={{ fontSize: 11.5, color: C.primaryDeep, fontWeight: 600 }}>Save {INR(monthlyNeeded)}/month to hit this goal</span>
                <button onClick={() => contribute(g.id, 1000)} style={{ border: "none", background: C.primaryDeep, color: "#fff", borderRadius: 8, padding: "5px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>+₹1,000</button>
              </div>
            </Card>
          );
        })}
      </div>
      <div style={{ height: 10 }} />
    </div>
  );
}

/* =========================================================================================
   MORE: Bills, Net worth, Security, RN/Integration notes
   ========================================================================================= */
function MoreScreen({ state, togglePin, markBillPaid, updateFinancials, updateMonthlyFinance, logout, showToast, setLocked, openTutorial }) {
  const [tab, setTab] = useState("bills");
  const [selectedMonth, setSelectedMonth] = useState(ym(TODAY));
  const [investmentDraft, setInvestmentDraft] = useState(String(state.investments));
  const [liabilityDraft, setLiabilityDraft] = useState(() => state.liabilities.map((liability) => ({ ...liability })));
  const monthly = monthlyRecord(state, selectedMonth);
  const liveNetWorth = calculateNetWorth(state);
  const [monthlyNetWorthDraft, setMonthlyNetWorthDraft] = useState(String(monthly?.netWorth ?? liveNetWorth));

  useEffect(() => {
    setMonthlyNetWorthDraft(String(monthly?.netWorth ?? liveNetWorth));
  }, [selectedMonth, monthly?.netWorth, liveNetWorth]);
  const handleTogglePin = async () => {
    try {
      const enabling = !state.settings.pinEnabled;
      await togglePin(enabling);
      showToast(enabling ? "PIN lock enabled" : "PIN lock disabled");
    } catch (err) {
      showToast(err.message || "Could not update setting");
    }
  };
  const handleMarkPaid = async (bill) => {
    try {
      await markBillPaid(bill);
      showToast(`${bill.name} marked paid`);
    } catch (err) {
      showToast(err.message || "Could not mark bill paid");
    }
  };

  const saveFinancials = async () => {
    const investments = Number(investmentDraft);
    const liabilities = liabilityDraft
      .map((liability) => ({ name: liability.name.trim(), amount: Number(liability.amount) }))
      .filter((liability) => liability.name || liability.amount);
    if (!Number.isFinite(investments) || investments < 0 || liabilities.some((liability) => (
      !liability.name || !Number.isFinite(liability.amount) || liability.amount < 0
    ))) {
      showToast("Enter valid non-negative financial values");
      return;
    }
    try {
      await updateFinancials({ investments, liabilities });
      showToast("Net worth details saved");
    } catch (err) {
      showToast(err.message || "Could not save net worth details");
    }
  };

  const saveMonthlyNetWorth = async () => {
    const netWorth = Number(monthlyNetWorthDraft);
    if (!Number.isFinite(netWorth)) {
      showToast("Enter a valid net worth");
      return;
    }
    try {
      await updateMonthlyFinance(selectedMonth, { netWorth });
      showToast(`Net worth saved for ${monthTitle(selectedMonth)}`);
    } catch (err) {
      showToast(err.message || "Could not save monthly net worth");
    }
  };

  const bankAssets = state.accounts.filter((a) => a.type !== "credit").reduce((s, a) => s + a.balance, 0);
  const creditDue = Math.abs(state.accounts.filter((a) => a.type === "credit").reduce((s, a) => s + a.balance, 0));
  const otherLiab = state.liabilities.reduce((s, l) => s + l.amount, 0);
  const totalAssets = bankAssets + state.investments;
  const totalLiab = creditDue + otherLiab;
  const netWorth = monthly?.netWorth ?? liveNetWorth;

  return (
    <div>
      <TopBar title="More" subtitle="Bills, net worth & settings" right={<MonthPicker value={selectedMonth} onChange={setSelectedMonth} />} />
      <div style={{ padding: "0 20px" }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
          {[["bills", "Bills"], ["networth", "Net worth"], ["settings", "Settings"]].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} style={{
              flex: 1, padding: "8px 0", borderRadius: 10, border: "none", cursor: "pointer",
              background: tab === k ? C.primaryDeep : C.paperDim, color: tab === k ? "#fff" : C.inkSoft, fontSize: 12, fontWeight: 700,
            }}>{l}</button>
          ))}
        </div>

        {tab === "bills" && (
          <>
            <SectionLabel>Recurring bills & subscriptions</SectionLabel>
            {state.bills.map((b) => {
              const daysToDue = b.dueDay - TODAY.getDate();
              return (
                <Card key={b.id} style={{ marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: 10, background: CATEGORY_COLORS[b.category] + "22", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <CategoryIcon name={b.category} size={15} color={CATEGORY_COLORS[b.category]} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{b.name}</div>
                      <div style={{ fontSize: 11, color: C.inkSoft }}>
                        Due on {b.dueDay}{daysToDue >= 0 && daysToDue <= 5 ? ` · in ${daysToDue}d` : ""} {b.autoEntry && "· auto-entry"}
                      </div>
                    </div>
                    <div className="ff-mono" style={{ fontSize: 13.5, fontWeight: 700 }}>{INR(b.amount)}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button onClick={() => handleMarkPaid(b)} style={{ flex: 1, padding: "7px 0", borderRadius: 8, border: "none", background: C.primarySoft, color: C.primaryDeep, fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>Mark paid</button>
                    <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 8, background: b.reminder ? C.amberSoft : C.paperDim, color: b.reminder ? "#8A5424" : C.inkSoft, fontSize: 11.5, fontWeight: 700 }}>
                      <Bell size={12} /> {b.reminder ? "Reminder on" : "No reminder"}
                    </div>
                  </div>
                </Card>
              );
            })}
          </>
        )}

        {tab === "networth" && (
          <>
            <Card style={{ marginBottom: 14, background: C.primaryDeep, border: "none" }}>
              <div style={{ color: "#fff", opacity: 0.75, fontSize: 11.5, fontWeight: 600 }}>TOTAL NET WORTH</div>
              <div className="ff-display" style={{ color: "#fff", fontSize: 28, fontWeight: 700, marginTop: 2 }}>{INR(netWorth)}</div>
            </Card>
            <SectionLabel>Assets</SectionLabel>
            <Card style={{ marginBottom: 14 }}>
              {state.accounts.filter((a) => a.type !== "credit").map((a) => {
                const Icon = ACCOUNT_ICONS[a.type];
                return (
                  <Row key={a.id} icon={Icon} label={a.name} value={INR(a.balance)} />
                );
              })}
              <Row icon={TrendingUp} label="Investments (mutual funds)" value={INR(state.investments)} />
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, marginTop: 4, borderTop: `1px solid ${C.paperDim}` }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>Total assets</span>
                <span className="ff-mono" style={{ fontSize: 12.5, fontWeight: 700, color: C.primary }}>{INR(totalAssets)}</span>
              </div>
            </Card>
            <SectionLabel>Liabilities</SectionLabel>
            <Card>
              <Row icon={CreditCard} label="Credit card due" value={INR(creditDue)} />
              {state.liabilities.map((l, i) => <Row key={i} icon={Receipt} label={l.name} value={INR(l.amount)} />)}
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 8, marginTop: 4, borderTop: `1px solid ${C.paperDim}` }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>Total liabilities</span>
                <span className="ff-mono" style={{ fontSize: 12.5, fontWeight: 700, color: C.brick }}>{INR(totalLiab)}</span>
              </div>
            </Card>
            <SectionLabel>Update details</SectionLabel>
            <Card style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: C.inkSoft, marginBottom: 5 }}>
                Investments
              </label>
              <input className="ff-mono" type="number" min="0" value={investmentDraft} onChange={(e) => setInvestmentDraft(e.target.value)}
                style={{ width: "100%", padding: "9px 10px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 13 }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, marginBottom: 7 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: C.inkSoft }}>Other liabilities</label>
                <button onClick={() => setLiabilityDraft([...liabilityDraft, { name: "", amount: 0 }])}
                  style={{ display: "flex", alignItems: "center", gap: 3, border: "none", background: C.primarySoft, color: C.primaryDeep, borderRadius: 7, padding: "5px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                  <Plus size={12} /> Add
                </button>
              </div>
              {liabilityDraft.map((liability, index) => (
                <div key={index} style={{ display: "flex", gap: 6, marginBottom: 7 }}>
                  <input value={liability.name} placeholder="Loan name" onChange={(e) => setLiabilityDraft(liabilityDraft.map((item, itemIndex) => itemIndex === index ? { ...item, name: e.target.value } : item))}
                    style={{ flex: 1, minWidth: 0, padding: "8px 9px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 12 }} />
                  <input className="ff-mono" type="number" min="0" value={liability.amount} onChange={(e) => setLiabilityDraft(liabilityDraft.map((item, itemIndex) => itemIndex === index ? { ...item, amount: e.target.value } : item))}
                    style={{ width: 92, padding: "8px 9px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 12 }} />
                  <button aria-label="Remove liability" onClick={() => setLiabilityDraft(liabilityDraft.filter((_, itemIndex) => itemIndex !== index))}
                    style={{ border: "none", background: "transparent", color: C.brick, cursor: "pointer", padding: 4 }}><X size={15} /></button>
                </div>
              ))}
              <button onClick={saveFinancials} style={{ width: "100%", marginTop: 7, padding: "9px 0", border: "none", borderRadius: 8, background: C.primaryDeep, color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                Save net worth details
              </button>
            </Card>
            <SectionLabel>Monthly snapshot</SectionLabel>
            <Card style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>Net worth in {monthTitle(selectedMonth)}</div>
                  <div style={{ fontSize: 11, color: C.inkSoft, marginTop: 3 }}>Save a historical value for this month.</div>
                </div>
                <input className="ff-mono" type="number" value={monthlyNetWorthDraft} onChange={(event) => setMonthlyNetWorthDraft(event.target.value)}
                  onKeyDown={(event) => event.key === "Enter" && saveMonthlyNetWorth()} onBlur={saveMonthlyNetWorth}
                  style={{ width: 112, padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 12 }} />
              </div>
              <button onClick={saveMonthlyNetWorth} style={{ width: "100%", marginTop: 10, padding: "8px 0", border: "none", borderRadius: 8, background: C.primarySoft, color: C.primaryDeep, fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}>
                Save monthly snapshot
              </button>
            </Card>
          </>
        )}

        {tab === "settings" && (
          <>
            <SectionLabel>Security</SectionLabel>
            <Card style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Lock size={17} color={C.primary} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>PIN lock</div>
                    <div style={{ fontSize: 11, color: C.inkSoft }}>Demo only · PIN is 1234</div>
                  </div>
                </div>
                <Switch on={state.settings.pinEnabled} onClick={handleTogglePin} />
              </div>
              {state.settings.pinEnabled && (
                <button onClick={() => setLocked(true)} style={{ marginTop: 10, width: "100%", padding: "8px 0", borderRadius: 8, border: `1px solid ${C.line}`, background: "transparent", fontSize: 11.5, fontWeight: 700, color: C.inkSoft, cursor: "pointer" }}>
                  Lock now
                </button>
              )}
            </Card>

            <SectionLabel>Data & connections</SectionLabel>
            <Card style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12.5, lineHeight: 1.6, color: C.inkSoft }}>
                <b style={{ color: C.ink }}>Bank / UPI auto-sync</b> and <b style={{ color: C.ink }}>SMS parsing</b> require native device
                permissions and a secure backend (Account Aggregator / bank APIs), so they're not part of this
                build. Your data lives in your own MongoDB database behind your API — nothing goes to any
                third party.
              </div>
            </Card>

            <SectionLabel>App guide</SectionLabel>
            <Card style={{ marginBottom: 14 }}>
              <button onClick={openTutorial} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 7, padding: "9px 0", border: `1px solid ${C.line}`, borderRadius: 8, background: "transparent", color: C.primaryDeep, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                <HelpCircle size={15} /> Open tutorial
              </button>
            </Card>

            <SectionLabel>Account</SectionLabel>
            <Card>
              <button onClick={logout} style={{
                width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                padding: "10px 0", borderRadius: 10, border: `1px solid ${C.brick}`, background: "transparent",
                color: C.brick, fontSize: 12.5, fontWeight: 700, cursor: "pointer",
              }}>
                <LogOut size={14} /> Log out
              </button>
            </Card>
          </>
        )}
      </div>
      <div style={{ height: 10 }} />
    </div>
  );
}

function Row({ icon: Icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0" }}>
      <Icon size={15} color={C.inkSoft} />
      <span style={{ fontSize: 12.5, flex: 1 }}>{label}</span>
      <span className="ff-mono" style={{ fontSize: 12.5, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function Switch({ on, onClick }) {
  return (
    <div onClick={onClick} style={{ width: 42, height: 24, borderRadius: 999, background: on ? C.primary : C.paperDim, position: "relative", cursor: "pointer", transition: "background .2s" }}>
      <div style={{ width: 18, height: 18, borderRadius: 999, background: "#fff", position: "absolute", top: 3, left: on ? 21 : 3, transition: "left .2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
    </div>
  );
}

function Tutorial({ onClose }) {
  const steps = [
    { icon: Home, title: "Home", text: "See your monthly spending, income, safe-to-spend amount, alerts, and recent activity." },
    { icon: PieIcon, title: "Budgets", text: "Set a monthly budget, adjust category limits, and watch spending progress for any month." },
    { icon: Plus, title: "Add", text: "Quickly record an income or expense and link it to the account that changed." },
    { icon: TrendingUp, title: "Insights", text: "Review category breakdowns, income versus expenses, and savings trends." },
    { icon: Target, title: "Goals", text: "Create savings goals, track progress, and add contributions." },
    { icon: Menu, title: "More", text: "Manage bills, record monthly net worth snapshots, update financial details, and open settings." },
  ];
  const [step, setStep] = useState(0);
  const current = steps[step];
  const Icon = current.icon;

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 80, background: "rgba(18,49,43,0.42)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <Card style={{ width: "100%", maxWidth: 360, padding: 22, boxShadow: "0 18px 45px rgba(18,49,43,0.28)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Pill tone="primary">Getting started</Pill>
          <button aria-label="Close tutorial" onClick={onClose} style={{ border: "none", background: "transparent", color: C.inkSoft, cursor: "pointer", padding: 3 }}><X size={17} /></button>
        </div>
        <div style={{ width: 48, height: 48, borderRadius: 14, background: C.primarySoft, display: "flex", alignItems: "center", justifyContent: "center", marginTop: 22 }}>
          <Icon size={23} color={C.primaryDeep} />
        </div>
        <div className="ff-display" style={{ fontSize: 24, fontWeight: 600, color: C.ink, marginTop: 15 }}>{current.title}</div>
        <div style={{ fontSize: 13, color: C.inkSoft, lineHeight: 1.55, marginTop: 7 }}>{current.text}</div>
        <div style={{ display: "flex", gap: 5, marginTop: 20 }}>
          {steps.map((item, index) => <div key={item.title} style={{ flex: 1, height: 4, borderRadius: 999, background: index === step ? C.primary : C.paperDim }} />)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 20 }}>
          <button onClick={onClose} style={{ border: "none", background: "transparent", color: C.inkSoft, fontSize: 11.5, fontWeight: 700, cursor: "pointer", padding: "8px 0" }}>Skip</button>
          {step < steps.length - 1 ? (
            <button onClick={() => setStep((value) => value + 1)} style={{ display: "flex", alignItems: "center", gap: 5, border: "none", borderRadius: 9, background: C.primaryDeep, color: "#fff", padding: "9px 13px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Next <ChevronRight size={14} /></button>
          ) : (
            <button onClick={onClose} style={{ border: "none", borderRadius: 9, background: C.primaryDeep, color: "#fff", padding: "9px 13px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Done</button>
          )}
        </div>
      </Card>
    </div>
  );
}

/* =========================================================================================
   BOTTOM NAV
   ========================================================================================= */
function BottomNav({ screen, setScreen }) {
  const items = [
    { k: "home", icon: Home, label: "Home" },
    { k: "budgets", icon: PieIcon, label: "Budgets" },
    { k: "add", icon: Plus, label: "Add", center: true },
    { k: "analytics", icon: TrendingUp, label: "Insights" },
    { k: "goals", icon: Target, label: "Goals" },
  ];
  return (
    <div className="app-bottom-nav" style={{
      background: C.card,
      borderTop: `1px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "space-around", padding: "0 8px 14px",
    }}>
      {items.map((it) => {
        const active = screen === it.k;
        if (it.center) {
          return (
            <button key={it.k} onClick={() => setScreen(it.k)} style={{
              width: 52, height: 52, borderRadius: 999, border: "none", background: C.primaryDeep, color: "#fff",
              display: "flex", alignItems: "center", justifyContent: "center", marginTop: -22, boxShadow: "0 6px 16px rgba(18,49,43,0.35)", cursor: "pointer",
            }}>
              <it.icon size={22} />
            </button>
          );
        }
        return (
          <button key={it.k} onClick={() => setScreen(it.k)} style={{ background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", padding: 4 }}>
            <it.icon size={19} color={active ? C.primaryDeep : "#9AA79F"} strokeWidth={active ? 2.4 : 2} />
            <span style={{ fontSize: 9.5, fontWeight: active ? 700 : 500, color: active ? C.primaryDeep : "#9AA79F" }}>{it.label}</span>
          </button>
        );
      })}
      <button onClick={() => setScreen("more")} style={{ background: "none", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", padding: 4 }}>
        <Menu size={19} color={screen === "more" ? C.primaryDeep : "#9AA79F"} strokeWidth={screen === "more" ? 2.4 : 2} />
        <span style={{ fontSize: 9.5, fontWeight: screen === "more" ? 700 : 500, color: screen === "more" ? C.primaryDeep : "#9AA79F" }}>More</span>
      </button>
    </div>
  );
}
