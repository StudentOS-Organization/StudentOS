import { User } from '../models/user.model.js';
import { logger } from '../utils/logger.js';
import { ACADEMIC_BRANCHES } from '../config/academicBranches.js';

/**
 * Migrates existing student records to the corrected Academic Branch architecture.
 *
 * Requirements addressed:
 * 1. Decouples students from administrative Staff document departments.
 * 2. Ensures every student has a valid academicBranch string.
 * 3. Preserves all existing user records, password hashes, and verification statuses.
 * 4. Is completely idempotent: safe to run multiple times.
 *
 * @returns {Promise<{ totalStudents: number, migratedCount: number }>}
 */
export async function migrateStudentAcademicBranches() {
  try {
    const defaultBranch = ACADEMIC_BRANCHES[0].name; // 'Computer Science and Engineering'

    const students = await User.find({ role: 'student' });
    let migratedCount = 0;

    for (const student of students) {
      let needsSave = false;

      // 1. Assign academicBranch if missing or empty
      if (!student.academicBranch) {
        student.academicBranch = defaultBranch;
        needsSave = true;
      }

      if (!student.studentProfile) {
        student.studentProfile = {};
        needsSave = true;
      }

      if (!student.studentProfile.academicBranch) {
        student.studentProfile.academicBranch = student.academicBranch;
        needsSave = true;
      }

      // 2. Clear administrative department on student records
      // Administrative departments belong strictly to Staff and Documents
      if (student.department !== null && student.department !== undefined) {
        student.department = null;
        needsSave = true;
      }

      // 3. Ensure rollNumber and division default to strings
      if (student.studentProfile.rollNumber === undefined) {
        student.studentProfile.rollNumber = '';
        needsSave = true;
      }
      if (student.studentProfile.division === undefined) {
        student.studentProfile.division = '';
        needsSave = true;
      }

      if (needsSave) {
        await student.save({ validateBeforeSave: false });
        migratedCount++;
      }
    }

    if (migratedCount > 0) {
      logger.info(
        `[Migration] Successfully decoupled ${migratedCount} of ${students.length} student records from administrative departments to Academic Branches.`
      );
    }

    return { totalStudents: students.length, migratedCount };
  } catch (error) {
    logger.error(`[Migration Error] Failed to migrate student academic branches: ${error.message}`);
    throw error;
  }
}

export default migrateStudentAcademicBranches;
