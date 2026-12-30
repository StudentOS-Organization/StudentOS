import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

// Allow Node 24's built-in test runner to resolve Next.js `@/` alias without changing tsconfig.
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
  extractBackendErrorCode,
  parseAccountListResponse,
  parseAccountMutationResult,
  parseAssignDepartmentHeadResult,
  parseDepartmentListResponse,
  validateAssignHeadMutationInput,
  validateRoleMutationInput,
  validateStatusMutationInput,
  validateTargetUser,
} = await import("./response-parsers.ts");

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const TARGET_ID = "22222222-2222-4222-8222-222222222222";
const DEPT_ID = "33333333-3333-4333-8333-333333333333";

const SAMPLE_ACCOUNT = {
  user_id: TARGET_ID,
  full_name: "Sample Student",
  email: "student@example.com",
  role: "student",
  status: "pending",
  department_id: null,
  department_code: null,
  department_name: null,
  created_at: "2026-12-30T10:00:00Z",
  updated_at: "2026-12-30T10:00:00Z",
};

describe("response parsers", () => {
  it("parses valid account list response and rejects malformed payloads", () => {
    const valid = parseAccountListResponse({
      items: [SAMPLE_ACCOUNT],
      total_count: 1,
      limit: 20,
      offset: 0,
    });
    assert.ok(valid);
    assert.equal(valid.total_count, 1);
    assert.equal(valid.items[0]?.user_id, TARGET_ID);

    assert.equal(parseAccountListResponse(null), null);
    assert.equal(
      parseAccountListResponse({ items: [SAMPLE_ACCOUNT], total_count: -1, limit: 20, offset: 0 }),
      null,
    );
    assert.equal(
      parseAccountListResponse({
        items: [{ ...SAMPLE_ACCOUNT, role: "superadmin" }],
        total_count: 1,
        limit: 20,
        offset: 0,
      }),
      null,
    );
  });

  it("parses department list and mutation responses", () => {
    const depts = parseDepartmentListResponse({
      items: [{ department_id: DEPT_ID, code: "CSE", name: "Computer Science", is_active: true }],
    });
    assert.ok(depts);
    assert.equal(depts[0]?.code, "CSE");
    assert.equal(parseDepartmentListResponse({ items: [{ department_id: "bad" }] }), null);

    assert.deepEqual(
      parseAccountMutationResult({ user_id: TARGET_ID, role: "student", status: "active" }),
      { user_id: TARGET_ID, role: "student", status: "active" },
    );
    assert.equal(
      parseAccountMutationResult({ user_id: TARGET_ID, role: "student", status: "deleted" }),
      null,
    );

    assert.deepEqual(
      parseAssignDepartmentHeadResult({
        user_id: TARGET_ID,
        role: "department_head",
        status: "active",
        department_id: DEPT_ID,
      }),
      { user_id: TARGET_ID, role: "department_head", status: "active", department_id: DEPT_ID },
    );
    assert.equal(
      parseAssignDepartmentHeadResult({
        user_id: TARGET_ID,
        role: "department_head",
        status: "active",
        department_id: "not-a-uuid",
      }),
      null,
    );
  });

  it("extracts only safe backend error codes", () => {
    assert.equal(
      extractBackendErrorCode({ detail: { code: "conflict", message: "SECRET_SQL" } }, 409),
      "conflict",
    );
    assert.equal(extractBackendErrorCode({ detail: "raw error" }, 403), "forbidden");
    assert.equal(extractBackendErrorCode(null, 500), "upstream_unavailable");
    assert.equal(extractBackendErrorCode(null, 422), "invalid_request");
  });
});

describe("action input validation", () => {
  it("blocks invalid UUIDs and self-modification", () => {
    assert.equal(validateTargetUser("bad", ADMIN_ID).ok, false);
    const self = validateTargetUser(ADMIN_ID.toUpperCase(), ADMIN_ID);
    assert.equal(self.ok, false);
    if (!self.ok) assert.equal(self.code, "self_modification_forbidden");

    assert.equal(validateTargetUser(TARGET_ID, ADMIN_ID).ok, true);
  });

  it("validates status, role, and department assignment inputs", () => {
    assert.equal(validateStatusMutationInput(TARGET_ID, "active", ADMIN_ID).ok, true);
    assert.equal(validateStatusMutationInput(TARGET_ID, "deleted", ADMIN_ID).ok, false);

    assert.equal(validateRoleMutationInput(TARGET_ID, "department_head", ADMIN_ID).ok, true);
    assert.equal(validateRoleMutationInput(TARGET_ID, "superadmin", ADMIN_ID).ok, false);

    assert.equal(validateAssignHeadMutationInput(TARGET_ID, DEPT_ID, ADMIN_ID).ok, true);
    assert.equal(validateAssignHeadMutationInput(TARGET_ID, "bad-dept", ADMIN_ID).ok, false);
  });
});

describe("executeAdminMutation", () => {
  it("rejects non-admin callers before validation or API call", async () => {
    let apiCalled = false;
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: false, state: "forbidden" }),
      validate: () => {
        apiCalled = true;
        return { ok: true, data: null };
      },
      call: async () => {
        apiCalled = true;
        return { ok: true, data: "never" };
      },
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "admin_required");
    assert.equal(apiCalled, false);
    assert.equal(revalidated, false);
  });

  it("does not call API or revalidate on validation failure", async () => {
    let apiCalled = false;
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: true, userId: ADMIN_ID }),
      validate: (adminId) => validateStatusMutationInput(adminId, "suspended", adminId),
      call: async () => {
        apiCalled = true;
        return { ok: true, data: "never" };
      },
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.code, "self_modification_forbidden");
    assert.equal(apiCalled, false);
    assert.equal(revalidated, false);
  });

  it("does not revalidate when API call fails", async () => {
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: true, userId: ADMIN_ID }),
      validate: (adminId) => validateTargetUser(TARGET_ID, adminId),
      call: async () => ({ ok: false, code: "conflict", message: "Conflict" }),
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.equal(result.ok, false);
    assert.equal(revalidated, false);
  });

  it("calls API and revalidates on success", async () => {
    let revalidated = false;

    const result = await executeAdminMutation({
      requireAdmin: async () => ({ ok: true, userId: ADMIN_ID }),
      validate: (adminId) => validateStatusMutationInput(TARGET_ID, "active", adminId),
      call: async () => ({
        ok: true,
        data: { user_id: TARGET_ID, role: "student", status: "active" },
      }),
      revalidate: () => {
        revalidated = true;
      },
    });

    assert.deepEqual(result, {
      ok: true,
      data: { user_id: TARGET_ID, role: "student", status: "active" },
    });
    assert.equal(revalidated, true);
  });
});
