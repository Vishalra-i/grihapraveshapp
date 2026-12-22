export const EXPENSE_CATEGORIES = ["Transport","Mistri Commission", "Labour", "Electricity", "Food and tea", "Repairs", "Stationery", "Rent", "Other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Expense = {
  id: string;
  date: string;
  category: ExpenseCategory;
  amount: number;
  paidTo: string;
  description: string;
  paymentMode: "cash" | "upi" | "card";
  addedByEmail: string;
  createdAt?: string;
};

export type MonthlyClosing = {
  month: string;
  from: string;
  to: string;
  sales: { cash: number; upi: number; card: number; credit: number; creditPaidNow: number; bills: number; cancelledBills: number };
  payments: { cash: number; upi: number; card: number };
  collected: number;
  expenses: { total: number; cash: number; byCategory: Record<string, number> };
  netAfterExpenses: number;
  cashInDrawerForMonth: number;
};
