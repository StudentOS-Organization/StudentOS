import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computePagination,
  filterAccountsOnPage,
  getRoleLabel,
  getStatusLabel,
  isAdminAccountStatus,
  isAdminRole,
  isSelfTarget,
  isValidUuid,
  mapAdminApiErrorCode,
  parseAdminPageParam,
  parseAdminStatusParam,
  type AccountSummary,
} from "./types.ts";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ID = "22222222-2222-4222-8222-222222222222";
const HEAD_ID = "33333333-3333-4333-8333-333333333333";

const SAMPLE_ACCOUNTS: AccountSummary[] = [
  {
    user_id: ADMIN_ID,
    full_name: "Ritesh Kolate",
    email: "ritesh@example.com",
    role: "admin",
    status: "active",
    department_id: null,
    department_code: null,
    department_name: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    user_id: STUDENT_ID,
    full_name: "Sandipa Kadam",
    email: "sandipa@example.com",
    role: "student",
    status: "pending",
    department_id: null,
    department_code: null,
    department_name: null,
    created_at: "2026-01-02T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
  },
  {
    user_id: HEAD_ID,
    full_name: "Prof. Deshmukh",
    email: "hod.cse@example.com",
    role: "department_head",
    status: "active",
    department_id: "44444444-4444-4444-8444-444444444444",
    department_code: "CSE",
    department_name: "Computer Science",
    created_at: "2026-01-03T00:00:00Z",
    updated_at: "2026-01-03T00:00:00Z",
  },
];

describe("labels and guards", () => {
  it("returns readable role and status labels", () => {
    assert.equal(getRoleLabel("student"), "Student");
    assert.equal(getRoleLabel("department_head"), "Department Head");
    assert.equal(getRoleLabel("admin"), "Admin");

    assert.equal(getStatusLabel("pending"), "Pending");
    assert.equal(getStatusLabel("active"), "Active");
    assert.equal(getStatusLabel("rejected"), "Rejected");
    assert.equal(getStatusLabel("suspended"), "Suspended");
  });

  it("validates roles, statuses, and UUIDs", () => {
    assert.equal(isAdminRole("admin"), true);
    assert.equal(isAdminRole("superadmin"), false);
    assert.equal(isAdminAccountStatus("suspended"), true);
    assert.equal(isAdminAccountStatus("deleted"), false);
    assert.equal(isValidUuid(ADMIN_ID), true);
    assert.equal(isValidUuid("not-a-uuid"), false);
    assert.equal(isValidUuid(null), false);
  });
});

describe("isSelfTarget", () => {
  it("detects self-modification case-insensitively and handles empty values", () => {
    assert.equal(isSelfTarget(ADMIN_ID, ADMIN_ID), true);
    assert.equal(isSelfTarget(ADMIN_ID.toUpperCase(), ADMIN_ID), true);
    assert.equal(isSelfTarget(` ${ADMIN_ID} `, ADMIN_ID), true);
    assert.equal(isSelfTarget(STUDENT_ID, ADMIN_ID), false);
    assert.equal(isSelfTarget(null, ADMIN_ID), false);
    assert.equal(isSelfTarget(ADMIN_ID, undefined), false);
  });
});

describe("filterAccountsOnPage", () => {
  it("returns all items when no filters are active", () => {
    assert.equal(filterAccountsOnPage(SAMPLE_ACCOUNTS, {}).length, 3);
    assert.equal(filterAccountsOnPage(SAMPLE_ACCOUNTS, { role: "all", search: "  " }).length, 3);
  });

  it("filters by role", () => {
    const result = filterAccountsOnPage(SAMPLE_ACCOUNTS, { role: "department_head" });
    assert.deepEqual(
      result.map((a) => a.user_id),
      [HEAD_ID],
    );
  });

  it("filters by name, email, and department case-insensitively", () => {
    assert.deepEqual(
      filterAccountsOnPage(SAMPLE_ACCOUNTS, { search: "SANDIPA" }).map((a) => a.user_id),
      [STUDENT_ID],
    );
    assert.deepEqual(
      filterAccountsOnPage(SAMPLE_ACCOUNTS, { search: "hod.cse@" }).map((a) => a.user_id),
      [HEAD_ID],
    );
    assert.deepEqual(
      filterAccountsOnPage(SAMPLE_ACCOUNTS, { search: "computer science" }).map((a) => a.user_id),
      [HEAD_ID],
    );
  });

  it("combines search and role filter", () => {
    assert.equal(
      filterAccountsOnPage(SAMPLE_ACCOUNTS, { role: "student", search: "ritesh" }).length,
      0,
    );
    assert.deepEqual(
      filterAccountsOnPage(SAMPLE_ACCOUNTS, { role: "student", search: "kadam" }).map(
        (a) => a.user_id,
      ),
      [STUDENT_ID],
    );
  });
});

describe("pagination helpers", () => {
  it("parses page and status query params safely", () => {
    assert.equal(parseAdminPageParam("3"), 3);
    assert.equal(parseAdminPageParam("0"), 1);
    assert.equal(parseAdminPageParam("-2"), 1);
    assert.equal(parseAdminPageParam("abc"), 1);
    assert.equal(parseAdminPageParam(null), 1);

    assert.equal(parseAdminStatusParam("pending"), "pending");
    assert.equal(parseAdminStatusParam(" ACTIVE "), "active");
    assert.equal(parseAdminStatusParam("invalid"), undefined);
    assert.equal(parseAdminStatusParam(undefined), undefined);
  });

  it("computes offsets, totalPages, and navigation flags", () => {
    assert.deepEqual(computePagination(45, 2, 20), {
      page: 2,
      pageSize: 20,
      totalPages: 3,
      offset: 20,
      hasPrevious: true,
      hasNext: true,
    });
    assert.deepEqual(computePagination(0, 1, 20), {
      page: 1,
      pageSize: 20,
      totalPages: 1,
      offset: 0,
      hasPrevious: false,
      hasNext: false,
    });
    assert.equal(computePagination(500, 1, 999).pageSize, 200);
  });
});

describe("mapAdminApiErrorCode", () => {
  it("maps known backend error codes to safe messages", () => {
    assert.match(mapAdminApiErrorCode("self_modification_forbidden"), /own account/i);
    assert.match(mapAdminApiErrorCode("admin_required"), /administrator access/i);
    assert.match(mapAdminApiErrorCode("conflict"), /conflicts/i);
    assert.match(mapAdminApiErrorCode("unknown_code"), /unable to complete/i);
  });
});
