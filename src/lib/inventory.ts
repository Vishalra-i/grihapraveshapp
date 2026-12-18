// Types and pure helpers for inventory, transfers and the catalogue. No React here, so they can be unit tested.

export type StockRow = {
  itemId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  salePrice: number;
  purchasePrice?: number; // superadmin only
  quantity: number;
  lowStockLevel: number;
  isLow: boolean;
  isOutOfStock: boolean;
};

export type LedgerEntry = {
  id: string;
  type: "opening" | "adjustment" | "transfer_out" | "transfer_in" | "purchase" | "sale" | "sale_reversal";
  change: number;
  balanceAfter: number;
  reference: string;
  reason: string;
  actorEmail: string;
  createdAt: string;
};

export type TransferStatus = "pending" | "approved" | "rejected" | "cancelled";

export type TransferLine = { itemId: string; sku: string; name: string; unit: string; quantity: number };

export type Transfer = {
  id: string;
  transferNo: string;
  fromStoreId: string;
  toStoreId: string;
  status: TransferStatus;
  lines: TransferLine[];
  note: string;
  requestedByEmail: string;
  reviewedByEmail: string;
  reviewedAt: string | null;
  reviewNote: string;
  createdAt: string;
};

export type Category = { id: string; name: string; slug: string; sortOrder: number; isActive: boolean };

export type CatalogueItem = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  category: string;
  unit: string;
  salePrice: number;
  purchasePrice: number;
  hsnCode: string;
  gstRate: number;
  maxDiscountPercent?: number | null;
  description: string;
  isActive: boolean;
};

export type DirectoryStore = { id: string; name: string; code: string };

export const UNIT_SUGGESTIONS = ["box", "piece", "sq ft", "sq m", "kg", "bag"] as const;

// Quantities are up to 3 decimal places. Returns a number, or an error message for the user.
export function parseQuantity(input: string, options: { allowNegative?: boolean } = {}): { ok: true; value: number } | { ok: false; error: string } {
  const text = input.trim();
  if (!text) return { ok: false, error: "Enter a quantity." };
  if (!/^-?\d+(\.\d{1,3})?$/.test(text)) return { ok: false, error: "Use a number with at most 3 decimal places." };
  const value = Number(text);
  if (value === 0) return { ok: false, error: "Quantity must be more than zero." };
  if (!options.allowNegative && value < 0) return { ok: false, error: "Quantity must be more than zero." };
  return { ok: true, value };
}

// Non-negative quantity, zero allowed (used for opening stock and low-stock levels).
export function parseQuantityOrZero(input: string): { ok: true; value: number } | { ok: false; error: string } {
  const text = input.trim();
  if (text === "") return { ok: true, value: 0 };
  if (!/^\d+(\.\d{1,3})?$/.test(text)) return { ok: false, error: "Use a number with at most 3 decimal places." };
  return { ok: true, value: Number(text) };
}

export function formatQty(value: number | string | null | undefined): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return String(Number(n.toFixed(3)));
}

export function filterStock(rows: StockRow[], options: { search?: string; lowOnly?: boolean }): StockRow[] {
  const term = options.search?.trim().toLowerCase() ?? "";
  return rows.filter((row) => {
    if (options.lowOnly && !row.isLow) return false;
    if (!term) return true;
    return row.name.toLowerCase().includes(term) || row.sku.toLowerCase().includes(term) || row.category.toLowerCase().includes(term);
  });
}

export function transferTone(status: TransferStatus): "good" | "warn" | "bad" | "neutral" {
  switch (status) {
    case "approved":
      return "good";
    case "pending":
      return "warn";
    case "rejected":
      return "bad";
    default:
      return "neutral";
  }
}

export function ledgerLabel(type: LedgerEntry["type"]): string {
  const labels: Record<LedgerEntry["type"], string> = {
    opening: "Opening stock",
    adjustment: "Stock adjustment",
    transfer_out: "Transfer out",
    transfer_in: "Transfer in",
    purchase: "Purchase",
    sale: "Sale",
    sale_reversal: "Sale reversed",
  };
  return labels[type];
}

export function storeName(directory: DirectoryStore[], id: string): string {
  const store = directory.find((s) => s.id === id);
  return store ? `${store.name} (${store.code})` : "Another store";
}

// Totals for a stock list. Cost value is only available when the purchase price is shown (superadmin).
export function stockTotals(rows: StockRow[]): { items: number; quantity: number; saleValue: number; costValue: number | null; lowCount: number } {
  const positive = (n: number) => Math.max(n, 0);
  const hasCost = rows.some((r) => r.purchasePrice !== undefined);
  return {
    items: rows.length,
    quantity: Math.round(rows.reduce((t, r) => t + r.quantity, 0) * 1000) / 1000,
    saleValue: Math.round(rows.reduce((t, r) => t + positive(r.quantity) * r.salePrice, 0) * 100) / 100,
    costValue: hasCost ? Math.round(rows.reduce((t, r) => t + positive(r.quantity) * (r.purchasePrice ?? 0), 0) * 100) / 100 : null,
    lowCount: rows.filter((r) => r.isLow).length,
  };
}
