import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";

// Resolve Next.js `@/` alias for Node 24's built-in test runner without modifying tsconfig.
const SRC_ROOT = resolve(import.meta.dirname, "..", "..");
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = pathToFileURL(resolve(SRC_ROOT, `${specifier.slice(2)}.ts`)).href;
      return nextResolve(target, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  executeAdminMutation,
  parseDepartmentHeadInfo,
  parseDepartmentOverviewItem,
  parseDepartmentOverviewListResponse,
  validateDepartmentStatusMutationInput,
} = await import("./response-parsers.ts");
const { mapAdminApiErrorCode } = await import("./types.ts");

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const DEPT_ID = "22222222-2222-4222-8222-222222222222";
const HEAD_1_ID = "33333333-3333-4333-8333-333333333333";
const HEAD_2_ID = "44444444-4444-4444-8444-444444444444";
const NOW_ISO = "2026-12-30T10:00:00Z";

function makeHead(overrides: Record<string, unknown> = {}) {
  return {
    user_id: HEAD_1_ID,
    full_name: "Prof. One",
    email: "head1@example.com",
    slot: 1,
    assigned_at: NOW_ISO,
    ...overrides,
  };
}

function makeDepartment(overrides: Record<string, unknown> = {}) {
  return {
    department_id: DEPT_ID,
    code: "CSE",
    name: "Computer Science",
    is_active: true,
    max_heads: 2,
    occupied_slots: 0,
    available_slots: 2,
    heads: [],
    ...overrides,
  };
}

describe("department overview parsers", () => {
  it("parses department with empty heads array", () => {
    const parsed = parseDepartmentOverviewListResponse({ items: [makeDepartment()] });
    assert.ok(parsed);
    assert.equal(parsed.items.length, 1);
    assert.deepEqual(parsed.items[0]?.heads, []);
    assert.equal(parsed.items[0]?.occupied_slots, 0);
    assert.equal(parsed.items[0]?.available_slots, 2);
  });

  it("parses departments with one and two assigned heads", () => {
    const oneHead = parseDepartmentOverviewItem(
      makeDepartment({ occupied_slots: 1, available_slots: 1, heads: [makeHead()] }),
    );
    assert.ok(oneHead);
    assert.equal(oneHead.heads.length, 1);
    assert.equal(oneHead.heads[0]?.slot, 1);

    const twoHeads = parseDepartmentOverviewItem(
      makeDepartment({
        occupied_slots: 2,
        available_slots: 0,
        heads: [
          makeHead({ user_id: HEAD_1_ID, slot: 1 }),
          makeHead({ user_id: HEAD_2_ID, full_name: "Prof. Two", email: "head2@example.com", slot: 2 }),
        ],
      }),
    );
    assert.ok(twoHeads);
    assert.equal(twoHeads.heads.length, 2);
    assert.equal(twoHeads.heads[1]?.slot, 2);
  });

  it("allows null full_name and email for assigned heads", () => {
    const head = parseDepartmentHeadInfo(makeHead({ full_name: null, email: null }));
    assert.ok(head);
    assert.equal(head.full_name, null);
    assert.equal(head.email, null);
  });

  it("rejects invalid slot 3 and invalid UUIDs", () => {
    assert.equal(parseDepartmentHeadInfo(makeHead({ slot: 3 })), null);
    assert.equal(parseDepartmentHeadInfo(makeHead({ slot: 0 })), null);
    assert.equal(parseDepartmentHeadInfo(makeHead({ user_id: "not-a-uuid" })), null);
    assert.equal(parseDepartmentOverviewItem(makeDepartment({ department_id: "bad-id" })), null);
  });

  it("enforces max_heads === 2 and rejects duplicate user_id or duplicate slot", () => {
    assert.equal(
      parseDepartmentOverviewItem(makeDepartment({ max_heads: 1, occupied_slots: 0, available_slots: 1 })),
      null,
    );
    assert.equal(
      parseDepartmentOverviewItem(makeDepartment({ max_heads: 3, occupied_slots: 0, available_slots: 3 })),
      null,
    );
    // Duplicate user_id (including case-insensitive UUID match)
    assert.equal(
      parseDepartmentOverviewItem(
        makeDepartment({
          occupied_slots: 2,
          available_slots: 0,
          heads: [
            makeHead({ user_id: HEAD_1_ID, slot: 1 }),
            makeHead({ user_id: HEAD_1_ID.toUpperCase(), slot: 2 }),
          ],
        }),
      ),
      null,
    );
    // Duplicate slot
    assert.equal(
      parseDepartmentOverviewItem(
        makeDepartment({
          occupied_slots: 2,
          available_slots: 0,
          heads: [
            makeHead({ user_id: HEAD_1_ID, slot: 1 }),
            makeHead({ user_id: HEAD_2_ID, slot: 1 }),
          ],
        }),
      ),
      null,
    );
  });

  it("rejects inconsistent slot counts and malformed fields", () => {
    // occupied_slots !== heads.length
    assert.equal(
      parseDepartmentOverviewItem(makeDepartment({ occupied_slots: 1, available_slots: 1, heads: [] })),
      null,
    );
    // occupied_slots + available_slots !== max_heads
    assert.equal(
      parseDepartmentOverviewItem(makeDepartment({ occupied_slots: 0, available_slots: 1, heads: [] })),
      null,
    );
    // missing / wrong types
    assert.equal(parseDepartmentOverviewItem(makeDepartment({ is_active: "yes" })), null);
    assert.equal(parseDepartmentOverviewItem(makeDepartment({ heads: null })), null);
    assert.equal(parseDepartmentOverviewListResponse({ items: "not-an-array" }), null);
    assert.equal(parseDepartmentOverviewListResponse(null), null);
  });
});

describe("department status mutation validation & error mapping", () => {
  it("validates UUID and boolean status strictly", () => {
    assert.deepEqual(validateDepartmentStatusMutationInput(DEPT_ID, false), {
      ok: true,
      data: { departmentId: DEPT_ID, isActive: false },
    });
    assert.deepEqual(validateDepartmentStatusMutationInput(` ${DEPT_ID} `, true), {
      ok: true,
      data: { departmentId: DEPT_ID, isActive: true },
    });

    const badId = validateDepartmentStatusMutationInput("bad-uuid", false);
    assert.equal(badId.ok, false);
    if (!badId.ok) assert.equal(badId.code, "invalid_department_status");

    const badBool = validateDepartmentStatusMutationInput(DEPT_ID, "false");
    assert.equal(badBool.ok, false);
    if (!badBool.ok) assert.equal(badBool.code, "invalid_department_status");
  });

  it("maps new department error codes without changing existing account mappings", () => {
    assert.match(mapAdminApiErrorCode("department_not_found"), /department could not be found/i);
    assert.match(mapAdminApiErrorCode("department_status_conflict"), /department heads are still assigned/i);
    assert.match(mapAdminApiErrorCode("invalid_department_status"), /department status/i);

    // Existing account mappings preserved
    assert.match(mapAdminApiErrorCode("account_not_found"), /target account/i);
    assert.match(mapAdminApiErrorCode("self_modification_forbidden"), /own account/i);
    assert.match(mapAdminApiErrorCode("conflict"), /conflicts with an account rule/i);
  });
});

describe("setDepartmentStatusAction execution flow", () => {
  it("blocks unauthorized caller before validation, API call, or revalidation", async () => {
    let called = false;
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: false, state: "forbidden" }),
      validate: () => validateDepartmentStatusMutationInput(DEPT_ID, false),
      call: async () => {
        called = true;
        return { ok: true, data: null };
      },
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "admin_required");
    assert.equal(called, false);
    assert.equal(revalidated, false);
  });

  it("prevents API call and revalidation on invalid input", async () => {
    let called = false;
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: true, userId: ADMIN_ID }),
      validate: () => validateDepartmentStatusMutationInput("bad-uuid", false),
      call: async () => {
        called = true;
        return { ok: true, data: null };
      },
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "invalid_department_status");
    assert.equal(called, false);
    assert.equal(revalidated, false);
  });

  it("prevents revalidation when API mutation fails", async () => {
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: true, userId: ADMIN_ID }),
      validate: () => validateDepartmentStatusMutationInput(DEPT_ID, false),
      call: async () => ({
        ok: false,
        code: "department_status_conflict",
        message: "Cannot deactivate",
      }),
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.equal(result.ok, false);
    assert.equal(revalidated, false);
  });

  it("revalidates both department and account admin paths on success", async () => {
    const paths: string[] = [];

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: true, userId: ADMIN_ID }),
      validate: () => validateDepartmentStatusMutationInput(DEPT_ID, false),
      call: async () => ({
        ok: true,
        data: { department_id: DEPT_ID, code: "CSE", name: "Computer Science", is_active: false },
      }),
      revalidate: () => {
        paths.push("/dashboard/admin/departments");
        paths.push("/dashboard/admin");
      },
    });

    assert.deepEqual(result, {
      ok: true,
      data: { department_id: DEPT_ID, code: "CSE", name: "Computer Science", is_active: false },
    });
    assert.deepEqual(paths, ["/dashboard/admin/departments", "/dashboard/admin"]);
  });
});
