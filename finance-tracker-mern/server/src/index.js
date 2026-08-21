import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";

import authRoutes from "./routes/auth.routes.js";
import accountRoutes from "./routes/accounts.routes.js";
import categoryRoutes from "./routes/categories.routes.js";
import transactionRoutes from "./routes/transactions.routes.js";
import goalRoutes from "./routes/goals.routes.js";
import billRoutes from "./routes/bills.routes.js";
import monthlyFinanceRoutes from "./routes/monthly-finance.routes.js";
import dotenv from 'dotenv';
dotenv.config();

const app = express();

console.log('MONGO_URI (from env) =', process.env.MONGO_URI);

const allowedOrigins = `${process.env.CLIENT_ORIGIN || "http://localhost:5173"},https://finance-tracking-vert.vercel.app`
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ""))) return callback(null, true);
    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
  },
  methods: ["GET", "HEAD", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/accounts", accountRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/bills", billRoutes);
app.use("/api/monthly-finances", monthlyFinanceRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found" }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.MONGO_URI) {
    console.error("Missing MONGO_URI in .env — copy .env.example to .env and fill it in.");
    process.exit(1);
  }
  if (!process.env.JWT_SECRET) {
    console.error("Missing JWT_SECRET in .env — copy .env.example to .env and fill it in.");
    process.exit(1);
  }
  await connectDB(process.env.MONGO_URI);
  app.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT}`));
}

start();
