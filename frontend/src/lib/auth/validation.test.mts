import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  classifyProfileAccess,
  isEmailNotConfirmedError,
  mapCallbackErrorCode,
  mapLoginErrorMessage,
  mapRegistrationErrorMessage,
  sanitizeNextPath,
  validateEmailInput,
  validateLoginInput,
  validatePasswordUpdateInput,
  validateRegistrationInput,
} from "./validation.ts";

const USER_ID = "11111111-1111-4111-8111-111111111111";

describe("validateLoginInput", () => {
  it("accepts valid email and password", () => {
    assert.deepEqual(validateLoginInput({ email: "user@college.edu", password: "secret" }), {});
  });

  it("rejects empty email and password", () => {
    const errors = validateLoginInput({ email: "   ", password: "" });
    assert.ok(errors.email);
    assert.ok(errors.password);
  });

  it("rejects malformed email", () => {
    const errors = validateLoginInput({ email: "not-an-email", password: "secret" });
    assert.ok(errors.email);
    assert.equal(errors.password, undefined);
  });
});

describe("validateRegistrationInput", () => {
  it("accepts valid registration data", () => {
    const errors = validateRegistrationInput({
      fullName: "Ritesh Kolate",
      email: "student@college.edu",
      password: "Password123!",
      confirmPassword: "Password123!",
    });
    assert.deepEqual(errors, {});
  });

  it("rejects short full name, short password, and mismatched confirmation", () => {
    const errors = validateRegistrationInput({
      fullName: "A",
      email: "bad-email",
      password: "short",
      confirmPassword: "different",
    });
    assert.ok(errors.fullName);
    assert.ok(errors.email);
    assert.ok(errors.password);
    assert.ok(errors.confirmPassword);
  });
});

describe("validateEmailInput & validatePasswordUpdateInput", () => {
  it("validates forgot-password email", () => {
    assert.deepEqual(validateEmailInput("user@college.edu"), {});
    assert.ok(validateEmailInput("").email);
    assert.ok(validateEmailInput("invalid").email);
  });

  it("validates password update input", () => {
    assert.deepEqual(
      validatePasswordUpdateInput({ password: "new-password-1", confirmPassword: "new-password-1" }),
      {},
    );
    assert.ok(validatePasswordUpdateInput({ password: "123", confirmPassword: "123" }).password);
    assert.ok(
      validatePasswordUpdateInput({ password: "new-password-1", confirmPassword: "new-password-2" })
        .confirmPassword,
    );
  });
});

describe("sanitizeNextPath", () => {
  it("allows safe relative paths", () => {
    assert.equal(sanitizeNextPath("/dashboard"), "/dashboard");
    assert.equal(sanitizeNextPath("/reset-password"), "/reset-password");
    assert.equal(sanitizeNextPath("/dashboard/deadlines?tab=all"), "/dashboard/deadlines?tab=all");
  });

  it("rejects open-redirect attempts and falls back safely", () => {
    assert.equal(sanitizeNextPath("https://evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("//evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/\\evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%5cevil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%5Cevil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%09/evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%0a/evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%00/evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/\tevil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/..//evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%2f/evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/%E0%A4%A"), "/dashboard");
    assert.equal(sanitizeNextPath("dashboard"), "/dashboard");
    assert.equal(sanitizeNextPath("/dashboard\r\nSet-Cookie: x=1"), "/dashboard");
    assert.equal(sanitizeNextPath(null, "/reset-password"), "/reset-password");
  });
});

describe("error mapping", () => {
  it("detects unconfirmed email errors", () => {
    assert.equal(isEmailNotConfirmedError("Email not confirmed"), true);
    assert.equal(isEmailNotConfirmedError("Invalid login credentials"), false);
    assert.match(mapLoginErrorMessage("Email not confirmed"), /not been confirmed/i);
  });

  it("maps login, registration, and callback errors safely", () => {
    assert.equal(mapLoginErrorMessage("Invalid login credentials"), "Incorrect email or password.");
    assert.match(mapRegistrationErrorMessage("User already registered"), /try signing in/i);
    assert.ok(mapCallbackErrorCode("auth_callback_failed"));
    assert.equal(mapCallbackErrorCode("unknown_code"), null);
  });
});

describe("classifyProfileAccess", () => {
  it("classifies valid active, pending, rejected, and suspended profiles", () => {
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: "admin", status: "active" }]),
      { state: "active", userId: USER_ID, role: "admin", status: "active" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: "student", status: "pending" }]),
      { state: "pending", userId: USER_ID, role: "student", status: "pending" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: "student", status: "rejected" }]),
      { state: "rejected", userId: USER_ID, role: "student", status: "rejected" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: "student", status: "suspended" }]),
      { state: "suspended", userId: USER_ID, role: "student", status: "suspended" },
    );
  });

  it("returns missing_profile for empty array", () => {
    assert.deepEqual(classifyProfileAccess(USER_ID, []), {
      state: "missing_profile",
      userId: USER_ID,
    });
  });

  it("fails closed on malformed rows, mismatches, multiple rows, or invalid types", () => {
    assert.deepEqual(classifyProfileAccess(USER_ID, null), { state: "error" });
    assert.deepEqual(classifyProfileAccess(USER_ID, {}), { state: "error" });
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [
        { user_id: USER_ID, role: "student", status: "active" },
        { user_id: USER_ID, role: "admin", status: "active" },
      ]),
      { state: "error" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [
        { user_id: "22222222-2222-4222-8222-222222222222", role: "admin", status: "active" },
      ]),
      { state: "error" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: ["admin"], status: "active" }]),
      { state: "error" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: "student", status: { s: "active" } }]),
      { state: "error" },
    );
    assert.deepEqual(
      classifyProfileAccess(USER_ID, [{ user_id: USER_ID, role: "superadmin", status: "active" }]),
      { state: "error" },
    );
  });
});
