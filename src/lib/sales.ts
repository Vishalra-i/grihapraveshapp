// Types and pure helpers for sales, customers, purchases and dashboards. No React here, so they can be unit tested.

export type PaymentMode = "cash" | "upi" | "card" | "credit";

export type InvoiceLine = {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  hsnCode: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  discountType?: "percent" | "amount";
  discountValue?: number;
  gstRate: number;
  discountAmount: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  taxAmount: number;
  lineTotal: number;
};

export type Invoice = {
  id: string;
  invoiceNo: string;
  financialYear: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerGstin: string;
  deliveryAddress?: string;
  gstEnabled: boolean;
  isInterState: boolean;
  lines: InvoiceLine[];
  subtotal: number;
  roundOff?: number;
  roundOffMode?: "none" | "auto" | "manual";
  discountTotal: number;
  taxTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  grandTotal: number;
  paymentMode: PaymentMode;
  paidAmount: number;
  dueAmount: number;
  approvedOversell: boolean;
  status: "active" | "cancelled";
  cancelReason: string;
  createdByEmail: string;
  createdAt: string;
};

export type LedgerRow = {
  date: string;
  type: "sale" | "received" | "payment" | "cancelled";
  reference: string;
  description: string;
  paymentMode: string;
  invoiceId: string | null;
  debit: number;
  credit: number;
  balance: number;
};

export type CustomerLedger = {
  customer: { id: string; name: string; phone: string; address: string; creditLimit: number };
  openingBalance: number;
  rows: LedgerRow[];
  totals: { debit: number; credit: number };
  closingBalance: number;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  stateCode: string;
  creditLimit: number;
  isActive: boolean;
  balance: number;
};

export type LedgerEntry = {
  id: string;
  type: "sale" | "payment" | "adjustment";
  amount: number;
  balanceAfter: number;
  reference: string;
  note: string;
  actorEmail: string;
  createdAt: string;
};

export type CustomerDetail = {
  customer: Customer;
  cashPurchases: number;
  creditPurchases: number;
  invoices: Invoice[];
  ledger: LedgerEntry[];
};

export type Purchase = {
  id: string;
  purchaseNo: string;
  supplierName: string;
  supplierInvoiceNo: string;
  purchaseDate: string;
  lines: { itemId: string; sku: string; name: string; unit: string; quantity: number; unitCost: number; lineTotal: number }[];
  total: number;
  createdByEmail: string;
  createdAt: string;
};

export type PurchaseRequest = {
  id: string;
  note: string;
  status: "open" | "closed";
  requestedByEmail: string;
  closedByEmail: string;
  closedAt: string | null;
  createdAt: string;
  lines: { itemId: string; sku: string; name: string; unit: string; quantity: number }[];
};

export type Shortage = { itemId: string; name: string; unit: string; available: number; needed: number };

export type SaleRequest = {
  id: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  requestedByEmail: string;
  lines: { itemId: string; quantity: number; discountPercent: number }[];
  paymentMode: PaymentMode;
  customerName: string;
  shortages: Shortage[];
  reviewedByEmail: string;
  reviewedAt: string | null;
  reviewNote: string;
  invoiceId: string | null;
  createdAt: string;
};

export type StoreDashboard = {
  storeName: string;
  todaySales: number;
  todayOrders: number;
  monthSales: number;
  allTimeSales: number;
  allTimeOrders: number;
  lowStockCount: number;
  negativeStockCount: number;
  lowStock: { itemId: string; name: string; sku: string; unit: string; quantity: number; lowStockLevel: number }[];
  negativeStock: { itemId: string; name: string; sku: string; unit: string; quantity: number }[];
  notSold90Days: { itemId: string; name: string; sku: string; unit: string; quantity: number }[];
  recentInvoices: Invoice[];
};

export type AllStoresDashboard = {
  totals: { todaySales: number; monthSales: number; allTimeSales: number; allTimeOrders: number; lowStockCount: number };
  stores: {
    storeId: string; name: string; code: string; status: string; gstEnabled: boolean;
    todaySales: number; todayOrders: number; monthSales: number; allTimeSales: number; allTimeOrders: number; lowStockCount: number;
  }[];
};

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "credit", label: "Credit" },
];

export function paymentLabel(mode: PaymentMode): string {
  return PAYMENT_MODES.find((m) => m.value === mode)?.label ?? mode;
}

// Discount typed by the user: a whole or decimal percentage, not above the store's limit.
export function parseDiscount(text: string, maxPercent: number): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: true, value: 0 };
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(trimmed)) return { ok: false, error: "Discount must be a percentage, e.g. 5" };
  const value = Number(trimmed);
  if (value > 100) return { ok: false, error: "Discount cannot be more than 100%" };
  if (value > maxPercent) return { ok: false, error: `Discount is above the ${maxPercent}% allowed for this store` };
  return { ok: true, value };
}

export type DiscountType = "percent" | "amount";

// A fixed rupee discount typed per box, not above the box price. The store's percentage limit is checked too.
export function parseDiscountAmount(
  text: string,
  boxPrice: number,
  maxPercent: number,
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: true, value: 0 };
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(trimmed)) return { ok: false, error: "Discount per box must be a number, e.g. 25 or 25.50" };
  const value = Number(trimmed);
  if (value > boxPrice) return { ok: false, error: `Discount per box cannot be more than the box price (${formatMoney(boxPrice)})` };
  const percent = boxPrice > 0 ? (value / boxPrice) * 100 : 0;
  if (percent > maxPercent + 1e-9) return { ok: false, error: `This discount is ${round2(percent)}%, above the ${maxPercent}% allowed for this store` };
  return { ok: true, value };
}

// Round-off typed by the user: up to 10 rupees either way.
export function parseRoundOff(text: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: true, value: 0 };
  if (!/^-?\d{1,2}(\.\d{1,2})?$/.test(trimmed)) return { ok: false, error: "Round-off must be a number, e.g. -0.40 or 0.60" };
  const value = Number(trimmed);
  if (Math.abs(value) > 10) return { ok: false, error: "Round-off cannot be more than ₹10 either way" };
  return { ok: true, value };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// Amount of one line after its discount, before tax. Amount discounts are per box. Used for the on-screen estimate only.
export function estimateLine(line: { quantity: number; unitPrice: number; discountType: DiscountType; discountValue: number }): number {
  const gross = line.quantity * line.unitPrice;
  const discount = line.discountType === "percent" ? (gross * line.discountValue) / 100 : line.discountValue * line.quantity;
  return round2(Math.max(gross - discount, 0));
}

// Rough total shown while the cashier builds the sale. The server calculates the real total, with tax, on save.
export function estimateSale(
  lines: { quantity: number; unitPrice: number; discountType: DiscountType; discountValue: number }[],
  roundMode: "none" | "auto" | "manual",
  manualRoundOff: number,
): { subtotal: number; roundOff: number; total: number } {
  const subtotal = round2(lines.reduce((t, l) => t + estimateLine(l), 0));
  let roundOff = 0;
  if (roundMode === "auto") roundOff = round2(Math.round(subtotal) - subtotal);
  if (roundMode === "manual") roundOff = round2(manualRoundOff);
  return { subtotal, roundOff, total: round2(subtotal + roundOff) };
}

// New customer check, before sending to the server.
export function validateNewCustomer(name: string, phone: string): string | null {
  if (name.trim().length < 2) return "Enter the customer's name.";
  if (phone && !/^\d{10}$/.test(phone)) return "Enter a 10-digit mobile number, or leave it blank.";
  return null;
}

// Rough total for the old discount-percentage helper, kept for existing screens.
export function estimateTotal(lines: { quantity: number; unitPrice: number; discountPercent: number }[]): number {
  return estimateSale(lines.map((l) => ({ quantity: l.quantity, unitPrice: l.unitPrice, discountType: "percent" as const, discountValue: l.discountPercent })), "none", 0).total;
}

export function formatMoney(value: number): string {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return `₹ ${rounded.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function invoiceStatusLabel(status: "active" | "cancelled"): string {
  return status === "active" ? "Active" : "Cancelled";
}

// Price of one box after its discount. Used to show the regular and discounted price side by side.
// Returns null when the discount is empty or not a valid number.
export function boxPriceAfterDiscount(boxPrice: number, discountType: DiscountType, discountText: string): number | null {
  const trimmed = discountText.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  if (Number.isNaN(value) || value < 0) return null;
  const after = discountType === "percent" ? boxPrice * (1 - value / 100) : boxPrice - value;
  if (after < 0) return null;
  return Math.round(after * 100) / 100;
}
