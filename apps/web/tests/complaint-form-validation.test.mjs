import assert from "node:assert/strict";
import test from "node:test";
import { getComplaintStepError } from "../src/lib/complaint-form-validation.mjs";

test("contact step can continue before a category is entered", () => {
  assert.equal(
    getComplaintStepError(0, { category: "", title: "", description: "" }),
    null,
  );
});

test("complaint step requires a category, subject, and description", () => {
  assert.match(
    getComplaintStepError(1, { category: "", title: "", description: "" }),
    /category/,
  );
  assert.match(
    getComplaintStepError(1, { category: "Conduct", title: "Short", description: "" }),
    /30 characters/,
  );
});

test("complaint step accepts complete trimmed content", () => {
  assert.equal(
    getComplaintStepError(1, {
      category: "Conduct",
      title: "  Unresolved matter  ",
      description: `  ${"A".repeat(30)}  `,
    }),
    null,
  );
});
