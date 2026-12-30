"use server";

import { revalidatePath } from "next/cache";

import {
  assignAdminDepartmentHead,
  removeAdminDepartmentHead,
  setAdminAccountRole,
  setAdminAccountStatus,
  setAdminDepartmentStatus,
} from "@/lib/admin/api";
import {
  executeAdminMutation,
  validateAssignHeadMutationInput,
  validateDepartmentStatusMutationInput,
  validateRoleMutationInput,
  validateStatusMutationInput,
  validateTargetUser,
} from "@/lib/admin/response-parsers";
import type {
  AccountMutationResult,
  AdminAccountStatus,
  AdminActionResult,
  AdminRole,
  AssignDepartmentHeadResult,
  DepartmentSummary,
} from "@/lib/admin/types";
import { requireActiveAdmin } from "@/lib/auth/dal";

const ADMIN_PATH = "/dashboard/admin";
const ADMIN_DEPARTMENTS_PATH = "/dashboard/admin/departments";

export async function setAccountStatusAction(
  targetUserId: string,
  status: string,
): Promise<AdminActionResult<AccountMutationResult>> {
  return executeAdminMutation({
    requireAdmin: requireActiveAdmin,
    validate: (adminUserId) => validateStatusMutationInput(targetUserId, status, adminUserId),
    call: () => setAdminAccountStatus(targetUserId.trim(), status as AdminAccountStatus),
    revalidate: () => revalidatePath(ADMIN_PATH),
  });
}

export async function setAccountRoleAction(
  targetUserId: string,
  role: string,
): Promise<AdminActionResult<AccountMutationResult>> {
  return executeAdminMutation({
    requireAdmin: requireActiveAdmin,
    validate: (adminUserId) => validateRoleMutationInput(targetUserId, role, adminUserId),
    call: () => setAdminAccountRole(targetUserId.trim(), role as AdminRole),
    revalidate: () => revalidatePath(ADMIN_PATH),
  });
}

export async function assignDepartmentHeadAction(
  targetUserId: string,
  departmentId: string,
): Promise<AdminActionResult<AssignDepartmentHeadResult>> {
  return executeAdminMutation({
    requireAdmin: requireActiveAdmin,
    validate: (adminUserId) =>
      validateAssignHeadMutationInput(targetUserId, departmentId, adminUserId),
    call: () => assignAdminDepartmentHead(targetUserId.trim(), departmentId.trim()),
    revalidate: () => revalidatePath(ADMIN_PATH),
  });
}

export async function removeDepartmentHeadAction(
  targetUserId: string,
): Promise<AdminActionResult<AccountMutationResult>> {
  return executeAdminMutation({
    requireAdmin: requireActiveAdmin,
    validate: (adminUserId) => validateTargetUser(targetUserId, adminUserId),
    call: () => removeAdminDepartmentHead(targetUserId.trim()),
    revalidate: () => revalidatePath(ADMIN_PATH),
  });
}

export async function setDepartmentStatusAction(
  departmentId: string,
  isActive: boolean,
): Promise<AdminActionResult<DepartmentSummary>> {
  return executeAdminMutation({
    requireAdmin: requireActiveAdmin,
    validate: () => validateDepartmentStatusMutationInput(departmentId, isActive),
    call: () => setAdminDepartmentStatus(departmentId.trim(), isActive),
    revalidate: () => {
      revalidatePath(ADMIN_DEPARTMENTS_PATH);
      revalidatePath(ADMIN_PATH);
    },
  });
}
