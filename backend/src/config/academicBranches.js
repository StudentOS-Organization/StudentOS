/**
 * =============================================================================
 * STUDENTOS ACADEMIC BRANCHES CONFIGURATION
 * =============================================================================
 *
 * Configurable list of academic disciplines / branches for Student Registration.
 *
 * The institution currently offers the following 4 academic programs:
 * 1. Civil Engineering
 * 2. Computer Science & Engineering
 * 3. Computer Science & Engineering (Data Science)
 * 4. Electrical Engineering
 *
 * ARCHITECTURAL DISTINCTION:
 * 1. ACADEMIC BRANCHES (Configured here):
 *    - Represent student degree disciplines / programs of study.
 *    - Applied exclusively to Student profiles (`user.academicBranch`).
 *
 * 2. ADMINISTRATIVE DEPARTMENTS (Managed via MongoDB Department model):
 *    - Represent college administrative services and document silos.
 *    - Examples: Scholarship, Sports, Bus Transport, Placement, Library, Office.
 *    - Applied exclusively to Staff assignments (`user.department`) and Documents.
 */

export const ACADEMIC_BRANCHES = [
  {
    code: 'CIVIL',
    name: 'Civil Engineering',
    category: 'Engineering & Technology',
    aliases: ['Civil', 'CE'],
  },
  {
    code: 'CSE',
    name: 'Computer Science & Engineering',
    category: 'Engineering & Technology',
    aliases: [
      'Computer Science and Engineering',
      'Computer Science & Engineering',
      'CSE',
      'CS',
    ],
  },
  {
    code: 'CSE_DS',
    name: 'Computer Science & Engineering (Data Science)',
    category: 'Engineering & Technology',
    aliases: [
      'Computer Science and Engineering (Data Science)',
      'Computer Science & Engineering (Data Science)',
      'CSE (Data Science)',
      'CSE-DS',
      'CSE_DS',
      'Data Science',
      'AIDS',
    ],
  },
  {
    code: 'ELECTRICAL',
    name: 'Electrical Engineering',
    category: 'Engineering & Technology',
    aliases: ['Electrical', 'EE', 'EEE'],
  },
];

/**
 * Validates whether candidate branch name or code is recognized.
 * Case-insensitive comparison against canonical names, codes, and aliases.
 *
 * @param {string} candidate
 * @returns {boolean}
 */
export function isValidAcademicBranch(candidate) {
  if (!candidate || typeof candidate !== 'string') return false;
  const clean = candidate.trim().toLowerCase();
  return ACADEMIC_BRANCHES.some(
    (b) =>
      b.name.toLowerCase() === clean ||
      b.code.toLowerCase() === clean ||
      (b.aliases && b.aliases.some((alias) => alias.toLowerCase() === clean))
  );
}

/**
 * Normalizes branch name, code, or alias to its canonical official name.
 *
 * @param {string} candidate
 * @returns {string|null}
 */
export function getCanonicalAcademicBranch(candidate) {
  if (!candidate || typeof candidate !== 'string') return null;
  const clean = candidate.trim().toLowerCase();
  const matched = ACADEMIC_BRANCHES.find(
    (b) =>
      b.name.toLowerCase() === clean ||
      b.code.toLowerCase() === clean ||
      (b.aliases && b.aliases.some((alias) => alias.toLowerCase() === clean))
  );
  return matched ? matched.name : null;
}

/**
 * Returns full list of configurable academic branches.
 * @returns {Array<{ code: string, name: string, category: string }>}
 */
export function getAcademicBranchList() {
  return ACADEMIC_BRANCHES.map(({ code, name, category }) => ({
    code,
    name,
    category,
  }));
}

export default {
  ACADEMIC_BRANCHES,
  isValidAcademicBranch,
  getCanonicalAcademicBranch,
  getAcademicBranchList,
};
