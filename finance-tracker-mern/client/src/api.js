const TOKEN_KEY = "finance-tracker-token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

const res = await fetch(`${API_BASE_URL}/api${path}`, {    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try { data = await res.json(); } catch (e) { /* empty body */ }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  register: (body) => request("/auth/register", { method: "POST", body }),
  login: (body) => request("/auth/login", { method: "POST", body }),
  me: () => request("/auth/me"),
  updateFinancials: (body) => request("/auth/financials", { method: "PATCH", body }),
  updateSettings: (body) => request("/auth/settings", { method: "PATCH", body }),
  verifyPin: (pin) => request("/auth/verify-pin", { method: "POST", body: { pin } }),
  listMonthlyFinances: () => request("/monthly-finances"),
  updateMonthlyFinance: (month, body) => request(`/monthly-finances/${month}`, { method: "PATCH", body }),

  listAccounts: () => request("/accounts"),
  createAccount: (body) => request("/accounts", { method: "POST", body }),
  updateAccount: (id, body) => request(`/accounts/${id}`, { method: "PATCH", body }),
  deleteAccount: (id) => request(`/accounts/${id}`, { method: "DELETE" }),

  listCategories: () => request("/categories"),
  updateCategory: (id, body) => request(`/categories/${id}`, { method: "PATCH", body }),

  listTransactions: (month) => request(`/transactions${month ? `?month=${month}` : ""}`),
  createTransaction: (body) => request("/transactions", { method: "POST", body }),
  deleteTransaction: (id) => request(`/transactions/${id}`, { method: "DELETE" }),

  listGoals: () => request("/goals"),
  createGoal: (body) => request("/goals", { method: "POST", body }),
  contributeGoal: (id, amount, account) => request(`/goals/${id}/contribute`, { method: "POST", body: { amount, account } }),

  listBills: () => request("/bills"),
  createBill: (body) => request("/bills", { method: "POST", body }),
  payBill: (id) => request(`/bills/${id}/pay`, { method: "POST" }),
  updateBill: (id, body) => request(`/bills/${id}`, { method: "PATCH", body }),
  deleteBill: (id) => request(`/bills/${id}`, { method: "DELETE" }),
};
