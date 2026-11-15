import bcrypt from 'bcryptjs';
import config from './env.js';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { AuditService } from '../services/audit.service.js';
import { logger } from '../utils/logger.js';

import { migrateStudentAcademicBranches } from '../migrations/migrateStudentAcademicBranches.js';
import { syncLegacyDocuments } from '../migrations/syncLegacyDocuments.js';

export const INITIAL_DEPARTMENTS = [
  {
    name: 'Scholarship',
    code: 'SCHOLARSHIP',
    description: 'State and central scholarship programs, freeship guidelines, eligibility notices, and application forms.',
    location: 'Main Administrative Block, Room 102',
  },
  {
    name: 'Sports',
    code: 'SPORTS',
    description: 'Inter-collegiate sports tournaments, gymnasium schedules, trial notifications, and sports quota guidelines.',
    location: 'Student Activity & Sports Complex',
  },
  {
    name: 'Bus Transport',
    code: 'BUS',
    description: 'College bus routes, pickup points, transport fee schedules, bus passes, and route circulars.',
    location: 'Transport Office, Gate 2',
  },
  {
    name: 'Placement',
    code: 'PLACEMENT',
    description: 'Campus recruitment drives, company eligibility criteria, training schedules, and internship notices.',
    location: 'Training & Placement Cell, 2nd Floor',
  },
  {
    name: 'Library',
    code: 'LIBRARY',
    description: 'Book cataloging rules, borrowing quotas, digital library access, library hours, and clearance processes.',
    location: 'Central Library Building',
  },
  {
    name: 'Office',
    code: 'OFFICE',
    description: 'Administrative circulars, fee payment schedules, bonafide certificate procedures, hall tickets, and general college notices.',
    location: 'Registrar & Student Affairs Office',
  },
];

/**
 * Ensures initial college departments exist.
 * Uses idempotent bulk upserts matching on 'code'.
 */
export async function seedDepartments() {
  const operations = INITIAL_DEPARTMENTS.map((dept) => ({
    updateOne: {
      filter: { code: dept.code },
      update: {
        $setOnInsert: {
          name: dept.name,
          code: dept.code,
          description: dept.description,
          location: dept.location,
          isActive: true,
        },
      },
      upsert: true,
    },
  }));

  const result = await Department.bulkWrite(operations);
  const count = await Department.countDocuments({ isActive: true });
  logger.info(`Departments verified. Active departments in database: ${count} (${result.upsertedCount} newly inserted).`);
  return count;
}

/**
 * Bootstraps initial Main Admin account safely.
 * Never resets or overwrites password if admin already exists.
 */
export async function bootstrapAdmin() {
  const adminExists = await User.findOne({ role: 'admin' });

  if (adminExists) {
    if (adminExists.approvalStatus !== 'approved' || !adminExists.isApproved) {
      adminExists.approvalStatus = 'approved';
      adminExists.isApproved = true;
      adminExists.accountStatus = 'active';
      await adminExists.save();
    }
    logger.info(`Main Admin account exists: ${adminExists.email}`);
    return adminExists;
  }

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(config.admin.defaultPassword, salt);

  const admin = await User.create({
    name: config.admin.defaultName,
    email: config.admin.defaultEmail.toLowerCase(),
    passwordHash,
    role: 'admin',
    department: null,
    isEmailVerified: true,
    isApproved: true,
    approvalStatus: 'approved',
    accountStatus: 'active',
  });

  logger.info(`Bootstrap: Initial Main Admin account created with email "${admin.email}".`);

  await AuditService.log({
    userId: admin._id,
    userEmail: admin.email,
    userRole: 'admin',
    action: 'SYSTEM_ADMIN_BOOTSTRAP',
    category: 'system',
    details: { message: 'Initial system administrator bootstrapped successfully' },
  });

  return admin;
}

/**
 * Backfills approvalStatus for legacy student records.
 */
export async function syncStudentApprovalStatuses() {
  try {
    await User.updateMany(
      { role: { $in: ['admin', 'staff'] } },
      { $set: { approvalStatus: 'approved', isApproved: true } }
    );
    await User.updateMany(
      { role: 'student', isApproved: true, approvalStatus: { $ne: 'approved' } },
      { $set: { approvalStatus: 'approved' } }
    );
    await User.updateMany(
      { role: 'student', accountStatus: 'rejected', approvalStatus: { $ne: 'rejected' } },
      { $set: { approvalStatus: 'rejected' } }
    );
    await User.updateMany(
      { role: 'student', isApproved: false, accountStatus: { $ne: 'rejected' }, approvalStatus: { $ne: 'pending' } },
      { $set: { approvalStatus: 'pending' } }
    );
  } catch (err) {
    logger.warn(`Could not sync student approval statuses: ${err.message}`);
  }
}

/**
 * Runs all startup bootstrap tasks.
 */
export async function runBootstrap() {
  await seedDepartments();
  await bootstrapAdmin();
  await syncStudentApprovalStatuses();
  await migrateStudentAcademicBranches();
  await syncLegacyDocuments();
}

export default { seedDepartments, bootstrapAdmin, runBootstrap };
