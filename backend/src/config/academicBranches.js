/**
 * =============================================================================
 * STUDENTOS ACADEMIC BRANCHES CONFIGURATION
 * =============================================================================
 *
 * Configurable list of academic disciplines / branches for Student Registration.
 *
 * ARCHITECTURAL DISTINCTION:
 * 1. ACADEMIC BRANCHES (Configured here):
 *    - Represent student degree disciplines / programs of study.
 *    - Examples: Computer Science and Engineering, Information Technology, etc.
 *    - Applied exclusively to Student profiles (`user.academicBranch`).
 *
 * 2. ADMINISTRATIVE DEPARTMENTS (Managed via MongoDB Department model):
 *    - Represent college administrative services and document silos.
 *    - Examples: Scholarship, Sports, Bus Transport, Placement, Library, Office.
 *    - Applied exclusively to Staff assignments (`user.department`) and Documents.
 *
 * Institutions can customize or expand this list by adding or updating programs.
 */

export const ACADEMIC_BRANCHES = [
  {
    code: 'CSE',
    name: 'Computer Science and Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'IT',
    name: 'Information Technology',
    category: 'Engineering & Technology',
  },
  {
    code: 'AIDS',
    name: 'Artificial Intelligence and Data Science',
    category: 'Engineering & Technology',
  },
  {
    code: 'ECE',
    name: 'Electronics and Communication Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'MECH',
    name: 'Mechanical Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'CIVIL',
    name: 'Civil Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'ELECTRICAL',
    name: 'Electrical Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'OTHER',
    name: 'Other / General Engineering',
    category: 'General',
  },
];

/**
 * Validates whether candidate branch name or code is recognized.
 * Case-insensitive comparison against canonical codes and names.
 *
 * @param {string} candidate
 * @returns {boolean}
 */
export function isValidAcademicBranch(candidate) {
  if (!candidate || typeof candidate !== 'string') return false;
  const clean = candidate.trim().toLowerCase();
  return ACADEMIC_BRANCHES.some(
    (b) => b.name.toLowerCase() === clean || b.code.toLowerCase() === clean
  );
}

/**
 * Normalizes branch name or code to its canonical official name.
 *
 * @param {string} candidate
 * @returns {string|null}
 */
export function getCanonicalAcademicBranch(candidate) {
  if (!candidate || typeof candidate !== 'string') return null;
  const clean = candidate.trim().toLowerCase();
  const matched = ACADEMIC_BRANCHES.find(
    (b) => b.name.toLowerCase() === clean || b.code.toLowerCase() === clean
  );
  return matched ? matched.name : null;
}

/**
 * Returns full list of configurable academic branches.
 * @returns {Array<{ code: string, name: string, category: string }>}
 */
export function getAcademicBranchList() {
  return [...ACADEMIC_BRANCHES];
}

export default {
  ACADEMIC_BRANCHES,
  isValidAcademicBranch,
  getCanonicalAcademicBranch,
  getAcademicBranchList,
};
