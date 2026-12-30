/**
 * Pure authentication validation, redirect sanitization, and error-mapping helpers.
 * Safe to use in both Client and Server Components.
 */

export type Role = "student" | "department_head" | "admin";
export type AccountStatus = "pending" | "active" | "rejected" | "suspended";

export const VALID_ROLES: ReadonlySet<string> = new Set(["student", "department_head", "admin"]);
export const VALID_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "active",
  "rejected",
  "suspended",
]);

export type FieldErrors = Record<string, string>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function validateEmailInput(email: string): FieldErrors {
  const errors: FieldErrors = {};
  const trimmed = email.trim();
  if (!trimmed) {
    errors.email = "Enter your email address.";
  } else if (!isValidEmail(trimmed)) {
    errors.email = "Enter a valid email address.";
  }
  return errors;
}

export function validateLoginInput(input: { email: string; password: string }): FieldErrors {
  const errors: FieldErrors = validateEmailInput(input.email);
  if (!input.password) {
    errors.password = "Enter your password.";
  }
  return errors;
}

export function validateRegistrationInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): FieldErrors {
  const errors: FieldErrors = validateEmailInput(input.email);
  const name = input.fullName.trim();

  if (!name) {
    errors.fullName = "Enter your full name.";
  } else if (name.length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  } else if (name.length > 120) {
    errors.fullName = "Full name must be 120 characters or fewer.";
  }

  if (!input.password) {
    errors.password = "Enter a password.";
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export function validatePasswordUpdateInput(input: {
  password: string;
  confirmPassword: string;
}): FieldErrors {
  const errors: FieldErrors = {};

  if (!input.password) {
    errors.password = "Enter a new password.";
  } else if (input.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = "Confirm your new password.";
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

const INTERNAL_ORIGIN_SENTINEL = "https://studentos.invalid";
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
const ENCODED_UNSAFE_PATTERN = /%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i;

/**
 * Sanitize post-auth redirect paths to prevent open-redirect vulnerabilities.
 * Only allows same-origin relative paths starting with a single `/`.
 */
export function sanitizeNextPath(rawNext: string | null | undefined, fallback = "/dashboard"): string {
  if (!rawNext || typeof rawNext !== "string") {
    return fallback;
  }
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (trimmed.includes("\\") || CONTROL_CHAR_PATTERN.test(trimmed) || ENCODED_UNSAFE_PATTERN.test(trimmed)) {
    return fallback;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }

  if (
    !decoded.startsWith("/") ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    CONTROL_CHAR_PATTERN.test(decoded)
  ) {
    return fallback;
  }

  const pathOnly = trimmed.split(/[?#]/, 1)[0] ?? "";
  if (pathOnly.includes("//")) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, INTERNAL_ORIGIN_SENTINEL);
    if (
      parsed.origin !== INTERNAL_ORIGIN_SENTINEL ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  return trimmed;
}

export function isEmailNotConfirmedError(message: string | null | undefined): boolean {
  if (!message) return false;
  return message.toLowerCase().includes("email not confirmed");
}

export function mapLoginErrorMessage(message: string | null | undefined): string {
  if (!message) return "Unable to sign in. Please check your details and try again.";
  const lower = message.toLowerCase();
  if (lower.includes("email not confirmed")) {
    return "Your email address has not been confirmed yet. Check your inbox for the confirmation link before signing in.";
  }
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }
  if (lower.includes("too many requests") || lower.includes("rate limit")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  return "Unable to sign in. Please check your details and try again.";
}

export function mapRegistrationErrorMessage(message: string | null | undefined): string {
  if (!message) return "Unable to create your account. Please try again.";
  const lower = message.toLowerCase();
  if (lower.includes("password")) {
    return "Choose a stronger password and try again.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many requests. Please wait a moment and try again.";
  }
  // Keep generic to avoid unnecessarily leaking whether an email is already registered.
  return "Unable to complete registration. If you already have an account, try signing in or resetting your password.";
}

export function mapCallbackErrorCode(code: string | null | undefined): string | null {
  if (code === "auth_callback_failed") {
    return "That verification or recovery link is invalid or has expired. Please request a new one.";
  }
  if (code === "missing_config") {
    return "Authentication is not configured in this environment yet.";
  }
  return null;
}

export type AccessCheckResult =
  | { state: "active"; userId: string; role: Role; status: "active" }
  | { state: "pending"; userId: string; role: Role; status: "pending" }
  | { state: "rejected"; userId: string; role: Role; status: "rejected" }
  | { state: "suspended"; userId: string; role: Role; status: "suspended" }
  | { state: "missing_profile"; userId: string }
  | { state: "email_unconfirmed" }
  | { state: "unauthenticated" }
  | { state: "unconfigured" }
  | { state: "error" };

/**
 * Pure classifier for the RPC row returned by `public.get_my_access_status()`.
 * Validates exact shape, matching user ID, and string allowlists before returning.
 */
export function classifyProfileAccess(
  verifiedUserId: string,
  rpcData: unknown,
): AccessCheckResult {
  if (!Array.isArray(rpcData)) {
    return { state: "error" };
  }
  if (rpcData.length === 0) {
    return { state: "missing_profile", userId: verifiedUserId };
  }
  if (rpcData.length !== 1) {
    return { state: "error" };
  }

  const row = rpcData[0];
  if (!row || typeof row !== "object") {
    return { state: "error" };
  }

  const record = row as Record<string, unknown>;
  const rpcUserId = record.user_id;
  const role = record.role;
  const status = record.status;

  if (typeof rpcUserId !== "string" || rpcUserId.trim() !== verifiedUserId) {
    return { state: "error" };
  }
  if (typeof role !== "string" || typeof status !== "string") {
    return { state: "error" };
  }
  if (!VALID_ROLES.has(role) || !VALID_STATUSES.has(status)) {
    return { state: "error" };
  }

  const typedRole = role as Role;
  if (status === "active") {
    return { state: "active", userId: verifiedUserId, role: typedRole, status: "active" };
  }
  if (status === "pending") {
    return { state: "pending", userId: verifiedUserId, role: typedRole, status: "pending" };
  }
  if (status === "rejected") {
    return { state: "rejected", userId: verifiedUserId, role: typedRole, status: "rejected" };
  }
  return { state: "suspended", userId: verifiedUserId, role: typedRole, status: "suspended" };
}
