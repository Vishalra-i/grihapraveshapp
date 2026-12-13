import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { filterStock, formatQty, ledgerLabel, parseQuantity, parseQuantityOrZero, storeName, transferTone, type StockRow } from "../src/lib/inventory";

const rows: StockRow[] = [
  { itemId: "1", sku: "GP-001", name: "Calacatta Gold", category: "Floor Tiles", unit: "box", salePrice: 45, quantity: 4, lowStockLevel: 5, isLow: true, isOutOfStock: false },
  { itemId: "2", sku: "GP-002", name: "Marble Ivory Slab", category: "Marble", unit: "sq ft", salePrice: 120, quantity: 10, lowStockLevel: 0, isLow: false, isOutOfStock: false },
  { itemId: "3", sku: "GP-003", name: "Matte Grey", category: "Floor Tiles", unit: "box", salePrice: 30, quantity: 0, lowStockLevel: 0, isLow: true, isOutOfStock: true },
];

describe("quantity input", () => {
  it("accepts positive numbers with up to 3 decimals", () => {
    assert.deepEqual(parseQuantity("3"), { ok: true, value: 3 });
    assert.deepEqual(parseQuantity(" 0.5 "), { ok: true, value: 0.5 });
    assert.deepEqual(parseQuantity("12.125"), { ok: true, value: 12.125 });
  });

  it("rejects zero, negatives (unless allowed), and too many decimals", () => {
    assert.equal(parseQuantity("0").ok, false);
    assert.equal(parseQuantity("-2").ok, false);
    assert.equal(parseQuantity("1.2345").ok, false);
    assert.equal(parseQuantity("abc").ok, false);
    assert.equal(parseQuantity("").ok, false);
  });

  it("allows negatives for adjustments when asked", () => {
    assert.deepEqual(parseQuantity("-5", { allowNegative: true }), { ok: true, value: -5 });
    assert.equal(parseQuantity("0", { allowNegative: true }).ok, false);
  });

  it("zero is fine for opening stock and blank means zero", () => {
    assert.deepEqual(parseQuantityOrZero(""), { ok: true, value: 0 });
    assert.deepEqual(parseQuantityOrZero("0"), { ok: true, value: 0 });
    assert.equal(parseQuantityOrZero("-1").ok, false);
  });

  it("formats quantities without trailing zeros", () => {
    assert.equal(formatQty(10.5), "10.5");
    assert.equal(formatQty(4), "4");
    assert.equal(formatQty(0.1 + 0.2), "0.3");
  });
});

describe("stock filtering", () => {
  it("returns everything with no filters", () => {
    assert.equal(filterStock(rows, {}).length, 3);
  });

  it("filters to low-stock items", () => {
    const low = filterStock(rows, { lowOnly: true });
    assert.deepEqual(low.map((r) => r.sku), ["GP-001", "GP-003"]);
  });

  it("searches name, SKU and category, ignoring case", () => {
    assert.deepEqual(filterStock(rows, { search: "marble" }).map((r) => r.sku), ["GP-002"]);
    assert.deepEqual(filterStock(rows, { search: "gp-003" }).map((r) => r.sku), ["GP-003"]);
    assert.deepEqual(filterStock(rows, { search: "floor" }).length, 2);
  });
});

describe("labels and tones", () => {
  it("maps transfer status to a colour tone", () => {
    assert.equal(transferTone("pending"), "warn");
    assert.equal(transferTone("approved"), "good");
    assert.equal(transferTone("rejected"), "bad");
    assert.equal(transferTone("cancelled"), "neutral");
  });

  it("labels ledger entries in plain words", () => {
    assert.equal(ledgerLabel("transfer_out"), "Transfer out");
    assert.equal(ledgerLabel("adjustment"), "Stock adjustment");
  });

  it("names a store from the directory, or says another store", () => {
    const dir = [{ id: "s1", name: "Griha Pravesh Jashpur", code: "JASH1" }];
    assert.equal(storeName(dir, "s1"), "Griha Pravesh Jashpur (JASH1)");
    assert.equal(storeName(dir, "zzz"), "Another store");
  });
});
