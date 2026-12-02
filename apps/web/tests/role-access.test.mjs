import assert from "node:assert/strict";
import test from "node:test";
import { isRoleAllowed } from "../src/lib/role-access.mjs";

test("role access accepts the assigned role and denies other or missing roles", () => {
  assert.equal(isRoleAllowed("investigator", "investigator"), true);
  assert.equal(isRoleAllowed("complainant", "investigator"), false);
  assert.equal(isRoleAllowed(null, ["admin", "investigator"]), false);
});

test("role access supports explicitly permitted role sets", () => {
  assert.equal(isRoleAllowed("admin", ["admin", "registry_officer"]), true);
  assert.equal(isRoleAllowed("advocate", ["admin", "registry_officer"]), false);
});
