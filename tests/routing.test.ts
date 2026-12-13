import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { homeFor } from "../src/lib/routing";
import type { CurrentUser } from "../src/lib/types";

function user(overrides: Partial<CurrentUser>): CurrentUser {
  return { id: "u1", email: "a@b.com", name: "A", role: "associate", storeId: "s1", mustChangePassword: false, ...overrides };
}

describe("routing rules", () => {
  it("sends superadmin to the admin area", () => {
    assert.equal(homeFor(user({ role: "superadmin", storeId: null })), "/stores");
  });

  it("sends store managers and associates to the store area", () => {
    assert.equal(homeFor(user({ role: "storeManager" })), "/dashboard");
    assert.equal(homeFor(user({ role: "associate" })), "/dashboard");
  });

  it("sends anyone with a temporary password to change it first", () => {
    assert.equal(homeFor(user({ role: "superadmin", storeId: null, mustChangePassword: true })), "/change-password");
    assert.equal(homeFor(user({ role: "storeManager", mustChangePassword: true })), "/change-password");
  });
});
