/**
 * =============================================================================
 * STUDENTOS FRONTEND ACADEMIC BRANCHES CONFIGURATION
 * =============================================================================
 *
 * Configurable list of academic disciplines / branches for the Student Registration form.
 *
 * These options correspond to student degree programs (e.g. Computer Science, IT)
 * and are completely distinct from administrative service departments (Scholarship,
 * Sports, Placement, Transport, etc.).
 *
 * This configuration acts as a reliable client-side fallback and synchronizes with
 * the backend via `GET /api/auth/academic-branches`.
 */

export const DEFAULT_ACADEMIC_BRANCHES = [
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

export default DEFAULT_ACADEMIC_BRANCHES;
