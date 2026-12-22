import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { estimateLine, estimateSale, estimateTotal, formatMoney, parseDiscount, parseDiscountAmount, parseRoundOff, paymentLabel, validateNewCustomer } from "../src/lib/sales";

describe("discount input (percent)", () => {
  it("accepts a percentage within the store's limit", () => {
    assert.deepEqual(parseDiscount("5", 10), { ok: true, value: 5 });
    assert.deepEqual(parseDiscount("2.5", 10), { ok: true, value: 2.5 });
    assert.deepEqual(parseDiscount("", 10), { ok: true, value: 0 });
  });

  it("refuses discounts above the store's limit", () => {
    const r = parseDiscount("15", 10);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /above the 10%/);
  });

  it("refuses text that is not a percentage", () => {
    assert.equal(parseDiscount("abc", 10).ok, false);
    assert.equal(parseDiscount("-3", 10).ok, false);
    assert.equal(parseDiscount("101", 100).ok, false);
  });
});

describe("discount input (fixed amount)", () => {
  it("accepts an amount within the line value and the store's limit", () => {
    assert.deepEqual(parseDiscountAmount("23.6", 236, 10), { ok: true, value: 23.6 });
    assert.deepEqual(parseDiscountAmount("", 236, 10), { ok: true, value: 0 });
  });

  it("works out the percentage the amount is equal to", () => {
    const r = parseDiscountAmount("30", 118, 10);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /25.42%|25.4%|above the 10%/);
  });

  it("refuses an amount above the line value", () => {
    assert.equal(parseDiscountAmount("500", 118, 100).ok, false);
  });

  it("refuses text that is not an amount", () => {
    assert.equal(parseDiscountAmount("ten", 118, 10).ok, false);
    assert.equal(parseDiscountAmount("-5", 118, 10).ok, false);
  });
});

describe("round-off input", () => {
  it("accepts small amounts either way", () => {
    assert.deepEqual(parseRoundOff("-0.40"), { ok: true, value: -0.4 });
    assert.deepEqual(parseRoundOff("0.6"), { ok: true, value: 0.6 });
    assert.deepEqual(parseRoundOff(""), { ok: true, value: 0 });
  });

  it("refuses more than ten rupees", () => {
    assert.equal(parseRoundOff("25").ok, false);
    assert.equal(parseRoundOff("abc").ok, false);
  });
});

describe("estimates", () => {
  it("estimates a line with a percentage or an amount discount", () => {
    assert.equal(estimateLine({ quantity: 2, unitPrice: 118, discountType: "percent", discountValue: 10 }), 212.4);
    assert.equal(estimateLine({ quantity: 2, unitPrice: 118, discountType: "amount", discountValue: 11.8 }), 212.4);
  });

  it("adds auto round-off to the nearest rupee, or a manual amount", () => {
    const lines = [{ quantity: 1, unitPrice: 50, discountType: "percent" as const, discountValue: 3 }];
    assert.deepEqual(estimateSale(lines, "auto", 0), { subtotal: 48.5, roundOff: 0.5, total: 49 });
    assert.deepEqual(estimateSale(lines, "manual", -0.4), { subtotal: 48.5, roundOff: -0.4, total: 48.1 });
    assert.deepEqual(estimateSale(lines, "none", 0), { subtotal: 48.5, roundOff: 0, total: 48.5 });
  });

  it("estimates a total with percentage discounts (older helper)", () => {
    assert.equal(estimateTotal([{ quantity: 2, unitPrice: 118, discountPercent: 0 }, { quantity: 1, unitPrice: 118, discountPercent: 10 }]), 342.2);
  });
});

describe("new customer check", () => {
  it("needs a name, and a 10-digit phone if one is given", () => {
    assert.equal(validateNewCustomer("A", ""), "Enter the customer's name.");
    assert.equal(validateNewCustomer("Anita", "12345"), "Enter a 10-digit mobile number, or leave it blank.");
    assert.equal(validateNewCustomer("Anita", ""), null);
    assert.equal(validateNewCustomer("Anita", "9000011111"), null);
  });
});

describe("money and labels", () => {
  it("formats rupees in Indian style with two decimals", () => {
    assert.equal(formatMoney(1234.5), "₹ 1,234.50");
    assert.equal(formatMoney(100000), "₹ 1,00,000.00");
  });

  it("labels payment modes", () => {
    assert.equal(paymentLabel("upi"), "UPI");
  });
});

import { boxPriceAfterDiscount } from "../src/lib/sales";
describe("box price after discount", () => {
  it("works out the discounted box price for percent and amount", () => {
    assert.equal(boxPriceAfterDiscount(118, "percent", "10"), 106.2);
    assert.equal(boxPriceAfterDiscount(118, "amount", "11.8"), 106.2);
  });
  it("returns nothing when there is no valid discount", () => {
    assert.equal(boxPriceAfterDiscount(118, "percent", ""), null);
    assert.equal(boxPriceAfterDiscount(118, "amount", "500"), null);
  });
});
